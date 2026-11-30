import React, { useState, useEffect } from "react";
import { Order } from "@/entities/Order";
import { Settings } from "@/entities/Settings";
import { User } from "@/entities/User";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useTenant } from "@/lib/TenantContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { 
  ArrowLeft, Clock, Sparkles, Store, 
  CheckCircle2, Bike, PackageCheck, RefreshCw,
  UtensilsCrossed, MapPin, User as UserIcon, Phone, CreditCard,
  ChevronRight, XCircle, MessageCircle, AlertCircle, ShoppingBag
} from "lucide-react";
import { formatPhoneBR } from "@/services/clientsService";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { formatInBrasilia } from "@/utils/dateTime";
import OrderCountdownTimer from "@/components/admin/OrderCountdownTimer";
import { getPaymentBrandInfo } from "@/constants/paymentBrands";

// --- Utilitários de Segurança e Formatação Resiliente ---
function safeFormatCurrency(val) {
  const num = Number(val);
  return isNaN(num) ? "0,00" : num.toFixed(2).replace(".", ",");
}

function formatPaymentMethodLabel(method) {
  if (!method) return "Não informado";
  const m = String(method).toLowerCase().trim();
  if (m === "pix" || m === "pix_online") return "PIX";
  if (m.includes("debito")) return "Cartão de Débito";
  if (m.includes("credito")) return "Cartão de Crédito";
  if (m.includes("dinheiro")) return "Dinheiro";
  if (m.includes("refeicao") || m.includes("alimentacao") || m.includes("vale")) return "Vale Refeição";
  if (m.includes("cashback")) return "Saldo de Cashback";
  return method.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function safeFormatDate(val) {
  if (!val) return "";
  try {
    const str = String(val).trim();
    const isoStr = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;
    const parsed = new Date(isoStr);
    if (isNaN(parsed.getTime())) return "";
    return formatInBrasilia(parsed, { separator: " às " });
  } catch {
    return "";
  }
}

function safeGetItems(items) {
  if (!items) return [];
  if (Array.isArray(items)) return items;
  if (typeof items === "string") {
    try {
      const parsed = JSON.parse(items);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function safeOrderId(id) {
  if (!id) return "000000";
  return String(id).slice(-6).toUpperCase();
}

function getOrderTypeBadge(order) {
  const type = order?.order_type;
  const isTable = type === "dine_in" || Boolean(order?.table_number);
  if (isTable) {
    return {
      label: order.table_number ? `Mesa ${order.table_number.replace(/\D/g, '') || order.table_number}` : "Mesa / Salão",
      icon: UtensilsCrossed,
      color: "bg-purple-50 text-purple-700 border-purple-200"
    };
  }
  if (type === "pickup") {
    return {
      label: "Retirada",
      icon: Store,
      color: "bg-amber-50 text-amber-700 border-amber-200"
    };
  }
  return {
    label: "Delivery",
    icon: Bike,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200"
  };
}

const getOrderSteps = (orderType) => [
  { status: "pendente", label: "Recebido", icon: Clock },
  { status: "confirmado", label: "Confirmado", icon: CheckCircle2 },
  { 
    status: "enviado", 
    label: orderType === 'delivery' ? "A Caminho" : (orderType === 'dine_in' ? "Servindo" : "Pronto"), 
    icon: orderType === 'delivery' ? Bike : Store 
  },
  { status: "entregue", label: "Entregue", icon: PackageCheck },
];

function getStepIndex(status, orderType) {
  switch (status) {
    case "pendente": return 0;
    case "confirmado":
    case "preparando": return 1;
    case "pronto": return orderType === "delivery" ? 1 : 2;
    case "enviado": return 2;
    case "entregue": return 3;
    default: return -1;
  }
}

function getStatusDetails(status, order = null) {
  switch (status) {
    case "pendente":
      return {
        text: "Recebido",
        desc: "Seu pedido foi registrado e está na fila de espera da cozinha.",
        badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
        dotColor: "bg-amber-500",
        isActive: true,
      };
    case "confirmado":
    case "preparando":
      return {
        text: "Em Preparo",
        desc: "Pedido aceito! A equipe já está preparando os seus itens.",
        badgeColor: "bg-blue-100 text-blue-800 border-blue-300",
        dotColor: "bg-blue-500",
        isActive: true,
      };
    case "pronto":
      if (order?.order_type === "delivery") {
        return {
          text: "Pronto • Aguardando Entregador",
          desc: "Seus produtos estão embalados e aguardando a saída do entregador.",
          badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
          dotColor: "bg-emerald-500",
          isActive: true,
        };
      }
      return {
        text: order?.order_type === "dine_in" || order?.table_number ? "Pronto p/ Servir" : "Pronto p/ Retirada",
        desc: "Seu pedido está prontinho! Pode retirar ou aguardar na mesa.",
        badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
        dotColor: "bg-emerald-500",
        isActive: true,
      };
    case "enviado":
      if (order?.order_type === "delivery") {
        return {
          text: "A Caminho",
          desc: "O entregador já saiu com seu pedido! Fique atento à sua porta.",
          badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-300",
          dotColor: "bg-indigo-500",
          isActive: true,
        };
      }
      return {
        text: "Sendo Servido",
        desc: "Seus pratos estão a caminho da sua mesa.",
        badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-300",
        dotColor: "bg-indigo-500",
        isActive: true,
      };
    case "entregue":
      return {
        text: "Entregue",
        desc: "Pedido entregue e finalizado com sucesso. Bom apetite!",
        badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
        dotColor: "bg-emerald-500",
        isActive: false,
      };
    case "cancelado":
      return {
        text: "Cancelado",
        desc: order?.cancel_reason ? `Motivo: ${order.cancel_reason}` : "Este pedido foi cancelado.",
        badgeColor: "bg-red-100 text-red-800 border-red-300",
        dotColor: "bg-red-500",
        isActive: false,
      };
    default:
      return {
        text: status || "Pendente",
        desc: "Acompanhe as etapas de preparo em tempo real.",
        badgeColor: "bg-gray-100 text-gray-800 border-gray-300",
        dotColor: "bg-gray-400",
        isActive: false,
      };
  }
}

export default function MyOrdersPage() {
  const [searchParams] = useSearchParams();
  const highlightOrderId = searchParams.get("id");
  const { tenant } = useTenant();

  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState(null);
  const [_user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const requestNotificationPermission = async () => {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {}
  };

  useEffect(() => {
    loadOrders(true);
    requestNotificationPermission();

    // Polling inteligente e seguro a cada 12s enquanto a aba estiver visível
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadOrders(false);
      }
    }, 12000);

    return () => {
      clearInterval(interval);
    };
  }, [highlightOrderId]);

  const loadOrders = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      let loggedUser = null;
      try {
        loggedUser = await User.me();
        if (loggedUser) setUser(loggedUser);
      } catch {}

      // Coletar número de telefone do usuário logado ou salvo no navegador
      const storedPhone = loggedUser?.phone || 
        localStorage.getItem("vrumburguer_customer_phone") || 
        localStorage.getItem(`customer_phone_${tenant?.slug || "vrumm"}`) || "";
      const cleanPhone = storedPhone.replace(/\D/g, "");

      // Coletar tokens e IDs de pedidos salvos localmente
      const localIds = JSON.parse(localStorage.getItem("vrumburguer_recent_orders") || "[]");
      const tokenEntries = JSON.parse(localStorage.getItem("vrumburguer_recent_orders_tokens") || "[]");

      const [settingsData] = await Promise.all([
        Settings.list().catch(() => [])
      ]);

      if (settingsData && settingsData.length > 0) {
        setSettings(settingsData[0]);
      }

      let filtered = [];

      if (isSupabaseConfigured() && supabase) {
        try {
          const { data: rpcOrders, error: rpcErr } = await supabase.rpc("get_public_orders_by_tokens", {
            p_tokens: Array.isArray(tokenEntries) ? tokenEntries : [],
            p_phone: cleanPhone.length >= 8 ? cleanPhone : null,
            p_order_ids: Array.isArray(localIds) && localIds.length > 0 ? localIds : null,
          });

          if (!rpcErr && Array.isArray(rpcOrders)) {
            filtered = [...filtered, ...rpcOrders];
          }

          // Se tiver pedido destacado na URL via tracking token
          if (highlightOrderId) {
            const urlParams = new URLSearchParams(window.location.search);
            const urlToken = urlParams.get("token");
            const matchedEntry = Array.isArray(tokenEntries)
              ? tokenEntries.find((t) => t && t.id === highlightOrderId)
              : null;
            const effectiveToken = urlToken || matchedEntry?.tracking_token;

            if (effectiveToken) {
              const { data: trackRes } = await supabase.rpc("get_order_by_tracking_token", {
                p_order_id: highlightOrderId,
                p_tracking_token: effectiveToken,
              });
              if (trackRes?.success && trackRes?.order) {
                filtered.push(trackRes.order);
              }
            }
          }
        } catch (err) {
          console.error("Erro ao buscar pedidos no Supabase:", err);
        }
      } else {
        const allOrders = await Order.list("-created_date", 25);
        if (highlightOrderId) {
          filtered = (allOrders || []).filter(o => o.id === highlightOrderId);
        }
        if (loggedUser?.email) {
          filtered = [...filtered, ...(allOrders || []).filter(o => o.user_email === loggedUser.email)];
        }
        if (cleanPhone) {
          filtered = [...filtered, ...(allOrders || []).filter(o => (o.customer_phone || "").replace(/\D/g, "") === cleanPhone)];
        }
        if (localIds.length > 0) {
          filtered = [...filtered, ...(allOrders || []).filter(o => localIds.includes(o.id))];
        }
      }

      // Remover duplicatas e ordenar por mais recente
      const unique = Array.from(new Map(filtered.map(item => [item.id, item])).values())
        .sort((a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0));

      setOrders(unique);

      // Se houver highlightOrderId, abre o modal de rastreamento automaticamente para esse pedido!
      if (highlightOrderId) {
        const match = unique.find(o => o.id === highlightOrderId);
        if (match) {
          setSelectedOrder(match);
        }
      } else if (selectedOrder) {
        // Se o modal estiver aberto, atualiza com a versão mais recente em tempo real
        const refreshed = unique.find(o => o.id === selectedOrder.id);
        if (refreshed) {
          setSelectedOrder(refreshed);
        }
      }
    } catch (error) {
      console.error("Erro ao carregar pedidos:", error);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  const activeOrders = orders.filter(o => ['pendente', 'confirmado', 'preparando', 'pronto', 'enviado'].includes(o.status));
  const completedOrders = orders.filter(o => ['entregue', 'cancelado'].includes(o.status));

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-3 border-[#047857] border-t-transparent mx-auto mb-4"></div>
          <p className="text-stone-800 font-bold text-base">Carregando seus pedidos...</p>
          <p className="text-stone-500 text-xs mt-1">Conectando ao sistema em tempo real</p>
        </div>
      </div>
    );
  }

  const restaurantPhone = tenant?.phone || settings?.phone || "";
  const cleanRestaurantPhone = restaurantPhone.replace(/\D/g, "");

  return (
    <div className="min-h-screen bg-stone-50/60 pb-24 font-sans text-stone-900">
      {/* Header Fixo e Elegante */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 shadow-xs backdrop-blur-md bg-white/95">
        <div className="container mx-auto px-4 py-3.5 max-w-3xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link to={createPageUrl("Menu")}>
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-stone-100 h-9 w-9">
                  <ArrowLeft className="w-5 h-5 text-stone-700" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-stone-900 leading-tight">Acompanhar Pedidos</h1>
                <p className="text-xs text-stone-500">Rastreamento ao vivo e histórico de compras</p>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => loadOrders(true)} 
              className="gap-1.5 text-xs font-semibold rounded-full border-stone-200 hover:bg-stone-100 hover:text-stone-900 shadow-2xs h-8 px-3"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Atualizar</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <div className="container mx-auto px-4 py-5 max-w-3xl space-y-6">
        {orders.length === 0 ? (
          <div className="text-center py-16 px-6 bg-white rounded-3xl border border-stone-200 shadow-sm max-w-md mx-auto my-8">
            <div className="w-20 h-20 bg-emerald-50 text-[#047857] rounded-3xl flex items-center justify-center mx-auto mb-5 shadow-inner">
              <Bike className="w-10 h-10 stroke-[1.75]" />
            </div>
            <h3 className="text-xl font-black text-stone-900 mb-2">Nenhum pedido encontrado</h3>
            <p className="text-stone-600 mb-6 text-sm leading-relaxed">
              Você ainda não tem pedidos registrados neste aparelho ou número. Escolha seus itens favoritos e peça agora!
            </p>
            <Link to={createPageUrl("Menu")}>
              <Button className="bg-[#047857] hover:bg-[#065f46] text-white font-bold px-6 py-2.5 rounded-xl shadow-md w-full sm:w-auto">
                Abrir Cardápio
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Seção: Pedidos em Andamento */}
            {activeOrders.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-stone-900">
                      Em Andamento ({activeOrders.length})
                    </h2>
                  </div>
                  <span className="text-xs text-stone-500 font-medium">Toque para rastrear</span>
                </div>

                <div className="space-y-2.5">
                  {activeOrders.map((order) => {
                    const statusInfo = getStatusDetails(order.status, order);
                    const typeBadge = getOrderTypeBadge(order);
                    const TypeIcon = typeBadge.icon;
                    const items = safeGetItems(order.items);
                    const itemsSummary = items.map(i => `${i.quantity}x ${i.product_name || i.name}`).join(", ");

                    return (
                      <motion.div
                        key={order.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => setSelectedOrder(order)}
                        className="group relative bg-white hover:bg-emerald-50/30 border border-stone-200/90 hover:border-emerald-300 rounded-2xl p-4 sm:p-4.5 shadow-2xs hover:shadow-md transition-all cursor-pointer overflow-hidden"
                      >
                        {/* Linha decorativa esquerda verde ativa */}
                        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#047857]" />

                        <div className="flex items-start sm:items-center justify-between gap-3 pl-1.5">
                          {/* Coluna Esquerda: Ícone + Detalhes do Pedido */}
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#047857] flex items-center justify-center shrink-0 border border-emerald-100/80 shadow-2xs group-hover:scale-105 transition-transform">
                              <TypeIcon className="w-5 h-5 stroke-[2]" />
                            </div>

                            <div className="min-w-0 flex-1">
                              {/* Linha 1: Pedido #, Tipo e Data */}
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="font-black text-sm text-stone-900">
                                  #{safeOrderId(order.id)}
                                </span>
                                <Badge variant="outline" className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${typeBadge.color}`}>
                                  {typeBadge.label}
                                </Badge>
                                <span className="text-[11px] text-stone-400 font-medium">
                                  {safeFormatDate(order.created_date)}
                                </span>
                              </div>

                              {/* Linha 2: Resumo dos Itens */}
                              <p className="text-xs text-stone-600 line-clamp-1 font-medium">
                                {itemsSummary || "1 pedido"}
                              </p>

                              {/* Linha 3: Endereço ou Detalhe do Destino */}
                              <div className="flex items-center gap-1 text-[11px] text-stone-400 mt-1 truncate">
                                <MapPin className="w-3 h-3 text-stone-400 shrink-0" />
                                <span className="truncate">
                                  {order.order_type === 'delivery' 
                                    ? (order.customer_address || order.delivery_address || "Delivery")
                                    : (order.table_number ? `Mesa: ${order.table_number}` : "Retirada no Balcão")}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Coluna Direita: Status, Valor e Ação */}
                          <div className="flex flex-col items-end shrink-0 justify-between gap-1.5 text-right">
                            <Badge className={`${statusInfo.badgeColor} font-bold text-[11px] px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-2xs`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotColor} animate-pulse`} />
                              {statusInfo.text}
                            </Badge>

                            <span className="text-sm sm:text-base font-black text-stone-950">
                              R$ {safeFormatCurrency(order.total_amount || order.total)}
                            </span>

                            <div className="flex items-center gap-1 text-[#047857] group-hover:text-[#065f46] font-bold text-xs mt-0.5">
                              <span>Rastrear</span>
                              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Seção: Histórico de Pedidos Anteriores */}
            {completedOrders.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-stone-400" />
                    <h2 className="text-base sm:text-lg font-black text-stone-900">
                      Histórico Anterior ({completedOrders.length})
                    </h2>
                  </div>
                  <span className="text-xs text-stone-400 font-medium">Concluídos ou cancelados</span>
                </div>

                <div className="space-y-2">
                  {completedOrders.map((order) => {
                    const statusInfo = getStatusDetails(order.status, order);
                    const typeBadge = getOrderTypeBadge(order);
                    const TypeIcon = typeBadge.icon;
                    const items = safeGetItems(order.items);
                    const itemsSummary = items.map(i => `${i.quantity}x ${i.product_name || i.name}`).join(", ");
                    const isCancelled = order.status === "cancelado";

                    return (
                      <motion.div
                        key={order.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => setSelectedOrder(order)}
                        className="group bg-white hover:bg-stone-50/80 border border-stone-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                      >
                        <div className="flex items-start sm:items-center justify-between gap-3">
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border shadow-2xs ${
                              isCancelled 
                                ? "bg-red-50 text-red-600 border-red-100" 
                                : "bg-stone-100 text-stone-600 border-stone-200/60"
                            }`}>
                              {isCancelled ? <XCircle className="w-5 h-5" /> : <TypeIcon className="w-5 h-5" />}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="font-bold text-sm text-stone-900">
                                  #{safeOrderId(order.id)}
                                </span>
                                <Badge variant="outline" className={`text-[10px] px-2 py-0.5 rounded-md font-medium ${typeBadge.color}`}>
                                  {typeBadge.label}
                                </Badge>
                                <span className="text-[11px] text-stone-400">
                                  {safeFormatDate(order.created_date)}
                                </span>
                              </div>

                              <p className="text-xs text-stone-500 line-clamp-1">
                                {itemsSummary || "Itens do pedido"}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end shrink-0 justify-between gap-1 text-right">
                            <Badge className={`${statusInfo.badgeColor} font-semibold text-[10px] px-2 py-0.5 rounded-md`}>
                              {statusInfo.text}
                            </Badge>

                            <span className="text-sm font-bold text-stone-800">
                              R$ {safeFormatCurrency(order.total_amount || order.total)}
                            </span>

                            <span className="text-[11px] text-stone-400 group-hover:text-stone-700 flex items-center gap-0.5 transition-colors">
                              Ver detalhes <ChevronRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL DE RASTREAMENTO AO VIVO (OrderTrackingModal) */}
      <Dialog open={Boolean(selectedOrder)} onOpenChange={(open) => !open && setSelectedOrder(null)}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto p-0 rounded-2xl sm:rounded-3xl border-stone-200 shadow-2xl">
          {selectedOrder && (
            <div>
              {/* Topo do Modal com Gradiente e Identificação */}
              <div className="bg-gradient-to-r from-[#064e3b] to-[#047857] p-5 sm:p-6 text-white rounded-t-2xl sm:rounded-t-3xl relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold">
                      Rastreamento em Tempo Real
                    </span>
                    <DialogTitle className="text-xl sm:text-2xl font-black mt-0.5 text-white">
                      Pedido #{safeOrderId(selectedOrder.id)}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-emerald-100/90 mt-0.5">
                      Realizado em {safeFormatDate(selectedOrder.created_date)}
                    </DialogDescription>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    {/* Cronômetro regressivo inteligente para delivery e balcão */}
                    {selectedOrder.order_type !== 'dine_in' && !selectedOrder.table_number && selectedOrder.status !== 'entregue' && selectedOrder.status !== 'cancelado' && (
                      <OrderCountdownTimer 
                        order={selectedOrder} 
                        deliveryTimeSetting={tenant?.delivery_time || settings?.delivery_time || "40-50 min"} 
                      />
                    )}
                    <Badge className={`${getStatusDetails(selectedOrder.status, selectedOrder).badgeColor} font-black text-xs px-3 py-1 shadow-sm`}>
                      {getStatusDetails(selectedOrder.status, selectedOrder).text}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Corpo do Modal */}
              <div className="p-5 sm:p-6 space-y-6 bg-white">
                {/* Linha do Tempo / Stepper Animado */}
                {selectedOrder.status !== 'cancelado' && (
                  (selectedOrder.order_type === 'dine_in' || selectedOrder.table_number) ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-emerald-950">Pedido Confirmado na Mesa</p>
                        <p className="text-xs text-emerald-800">
                          {selectedOrder.status === 'entregue' 
                            ? "Pedido servido e finalizado com sucesso." 
                            : "Seu pedido foi registrado e enviado diretamente para a cozinha."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-stone-50/70 border border-stone-200/80 rounded-2xl p-4 pt-3 space-y-3">
                      {/* Descrição textual do status */}
                      <p className="text-xs font-semibold text-stone-600 text-center">
                        {getStatusDetails(selectedOrder.status, selectedOrder).desc}
                      </p>

                      <div className="pt-2 pb-2">
                        {(() => {
                          const currentStep = getStepIndex(selectedOrder.status, selectedOrder.order_type);
                          const steps = getOrderSteps(selectedOrder.order_type);
                          const progressPct = currentStep >= 0 
                            ? (currentStep / (steps.length - 1)) * 100 
                            : 0;

                          return (
                            <div className="relative flex justify-between">
                              {/* Barra de fundo */}
                              <div className="absolute top-4 left-4 right-4 h-1 bg-stone-200 -translate-y-1/2 z-0" />
                              {/* Barra de progresso verde preenchida */}
                              <div 
                                className="absolute top-4 left-4 h-1 bg-[#047857] -translate-y-1/2 z-0 transition-all duration-500"
                                style={{ width: `calc(${progressPct}% * 0.88)` }}
                              />

                              {steps.map((step, idx) => {
                                const StepIcon = step.icon;
                                const isPassed = currentStep >= idx;
                                const isCurrent = currentStep === idx;

                                return (
                                  <div key={step.status} className="relative z-10 flex flex-col items-center">
                                    <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-300 ${
                                      isPassed 
                                        ? 'bg-[#047857] text-white shadow-md ring-3 ring-emerald-100' 
                                        : 'bg-stone-200 text-stone-400'
                                    } ${isCurrent ? 'scale-110 ring-4 ring-emerald-200 animate-pulse' : ''}`}>
                                      <StepIcon className="w-4 h-4" />
                                    </div>
                                    <span className={`text-[10px] sm:text-xs mt-1.5 text-center font-bold ${
                                      isPassed ? 'text-stone-900' : 'text-stone-400'
                                    }`}>
                                      {step.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )
                )}

                {/* Card de Informações: Destino, Cliente e Pagamento */}
                <div className="bg-stone-50/80 rounded-2xl p-4 border border-stone-200/90 space-y-3">
                  {/* Destino do Pedido */}
                  {selectedOrder.order_type === 'delivery' ? (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#047857] flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                          Endereço de Entrega
                        </span>
                        <p className="text-xs sm:text-sm font-semibold text-stone-900 leading-snug mt-0.5">
                          {selectedOrder.customer_address || selectedOrder.delivery_address || "Endereço não informado"}
                        </p>
                      </div>
                    </div>
                  ) : (selectedOrder.order_type === 'dine_in' || selectedOrder.table_number) ? (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                        <UtensilsCrossed className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                          Consumo no Local
                        </span>
                        <div className="mt-0.5">
                          <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-900 font-black text-xs inline-block">
                            {selectedOrder.table_number ? `Mesa ${selectedOrder.table_number.replace(/\D/g, '') || selectedOrder.table_number}` : "Salão"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Store className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                          Retirada no Balcão
                        </span>
                        <p className="text-xs sm:text-sm font-semibold text-stone-900 mt-0.5">
                          Retire seu pedido diretamente no balcão da loja assim que estiver pronto.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Detalhes do Cliente e Pagamento */}
                  <div className="border-t border-stone-200/70 pt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 flex items-center gap-1.5 font-medium">
                        <UserIcon className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        Cliente
                      </span>
                      <span className="font-semibold text-stone-900">
                        {selectedOrder.customer_name || "Cliente"}
                      </span>
                    </div>

                    {selectedOrder.customer_phone && (
                      <div className="flex items-center justify-between">
                        <span className="text-stone-500 flex items-center gap-1.5 font-medium">
                          <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          WhatsApp
                        </span>
                        <span className="font-mono font-medium text-stone-800">
                          {formatPhoneBR(selectedOrder.customer_phone)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 flex items-center gap-1.5 font-medium">
                        <CreditCard className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        Pagamento
                      </span>
                      <span className="font-semibold text-stone-800 bg-white border border-stone-200 px-2 py-0.5 rounded-md text-[11px] shadow-2xs inline-flex items-center gap-1.5">
                        {selectedOrder.card_brand ? (
                          <>
                            {(() => {
                              const bInfo = getPaymentBrandInfo(selectedOrder.card_brand);
                              return bInfo?.image ? (
                                <img src={bInfo.image} alt={selectedOrder.card_brand} className="h-3.5 w-auto object-contain shrink-0" />
                              ) : null;
                            })()}
                            <span>{formatPaymentMethodLabel(selectedOrder.payment_method)} ({selectedOrder.card_brand})</span>
                          </>
                        ) : (
                          formatPaymentMethodLabel(selectedOrder.payment_method)
                        )}
                      </span>
                    </div>

                    {selectedOrder.notes && (
                      <div className="pt-1.5 border-t border-stone-100 text-stone-600 text-[11px]">
                        <span className="font-bold text-stone-700">Observações: </span>
                        {selectedOrder.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* Itens do Pedido */}
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase text-stone-400 tracking-wider">
                    Itens do Pedido ({safeGetItems(selectedOrder.items).length})
                  </p>
                  <div className="divide-y divide-stone-100 bg-stone-50/50 rounded-2xl p-3 border border-stone-100">
                    {safeGetItems(selectedOrder.items).map((item, index) => {
                      const itemSubtotal = item.subtotal ?? (Number(item.price || item.product_price || 0) * Number(item.quantity || 1));
                      return (
                        <div key={index} className="py-2 first:pt-0 last:pb-0 flex justify-between items-start text-xs sm:text-sm">
                          <div className="pr-2">
                            <span className="font-bold text-stone-900">
                              {item.quantity}x {item.product_name || item.name}
                            </span>
                            {item.additionals && item.additionals.length > 0 && (
                              <p className="text-[11px] text-stone-500 mt-0.5">
                                + {item.additionals.map(a => a.name).join(', ')}
                              </p>
                            )}
                          </div>
                          <span className="text-stone-800 font-black shrink-0">
                            R$ {safeFormatCurrency(itemSubtotal)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Detalhamento Financeiro */}
                <div className="space-y-1.5 text-xs pt-1">
                  {selectedOrder.subtotal && (
                    <div className="flex justify-between text-stone-500">
                      <span>Subtotal</span>
                      <span>R$ {safeFormatCurrency(selectedOrder.subtotal)}</span>
                    </div>
                  )}

                  {Number(selectedOrder.delivery_fee || 0) > 0 && (
                    <div className="flex justify-between text-stone-500">
                      <span>Taxa de Entrega</span>
                      <span>R$ {safeFormatCurrency(selectedOrder.delivery_fee)}</span>
                    </div>
                  )}

                  {Number(selectedOrder.discount || selectedOrder.discount_amount || 0) > 0 && (
                    <div className="flex justify-between text-emerald-600 font-semibold">
                      <span>Desconto</span>
                      <span>- R$ {safeFormatCurrency(selectedOrder.discount || selectedOrder.discount_amount)}</span>
                    </div>
                  )}

                  {Number(selectedOrder.cashback_discount || 0) > 0 && (
                    <div className="flex justify-between text-emerald-600 font-semibold">
                      <span>Abatimento Cashback</span>
                      <span>- R$ {safeFormatCurrency(selectedOrder.cashback_discount)}</span>
                    </div>
                  )}

                  <Separator className="my-2" />

                  <div className="flex justify-between items-center text-sm sm:text-base font-black text-stone-950">
                    <span>Total Pago</span>
                    <span className="text-xl sm:text-2xl font-black text-[#047857]">
                      R$ {safeFormatCurrency(selectedOrder.total_amount || selectedOrder.total)}
                    </span>
                  </div>

                  {Number(selectedOrder.cashback_earned || 0) > 0 && (
                    <div className="mt-2 p-2 bg-emerald-50 rounded-xl border border-emerald-200/80 flex items-center gap-2 text-xs text-emerald-900 font-bold">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Você acumulou R$ {safeFormatCurrency(selectedOrder.cashback_earned)} de cashback neste pedido!</span>
                    </div>
                  )}
                </div>

                {/* Ações do Rodapé */}
                <div className="pt-3 space-y-2 border-t border-stone-100">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Link to={createPageUrl("Menu")} className="flex-1">
                      <Button 
                        className="w-full bg-[#047857] hover:bg-[#065f46] text-white font-bold h-11 rounded-xl shadow-xs gap-2 text-xs"
                      >
                        <UtensilsCrossed className="w-4 h-4" />
                        Fazer Novo Pedido
                      </Button>
                    </Link>

                    {cleanRestaurantPhone && (
                      <a 
                        href={`https://wa.me/55${cleanRestaurantPhone}?text=Ol%C3%A1%2C%20gostaria%20de%20informa%C3%A7%C3%B5es%20sobre%20o%20pedido%20%23${safeOrderId(selectedOrder.id)}`}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="flex-1"
                      >
                        <Button 
                          variant="outline" 
                          className="w-full border-stone-200 text-stone-700 hover:bg-stone-50 font-bold h-11 rounded-xl gap-2 text-xs"
                        >
                          <MessageCircle className="w-4 h-4 text-emerald-600" />
                          Ajuda no WhatsApp
                        </Button>
                      </a>
                    )}
                  </div>

                  <Button 
                    variant="ghost" 
                    onClick={() => setSelectedOrder(null)} 
                    className="w-full text-stone-500 hover:text-stone-800 text-xs font-semibold h-9 rounded-xl"
                  >
                    Fechar Rastreamento
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
