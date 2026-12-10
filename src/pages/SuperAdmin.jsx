import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { createPageUrl } from "@/utils";
import {
  Building2,
  Plus,
  ExternalLink,
  Power,
  RefreshCw,
  DollarSign,
  ShoppingBag,
  Store,
  CheckCircle2,
  XCircle,
  LogOut,
  ChevronRight,
  Flame,
  Search,
  Sparkles,
  Pencil,
  Trash2,
  AlertTriangle,
  CreditCard,
  Copy,
  Check,
  MessageSquare,
  Phone,
  X,
  ArrowUpRight,
  Mail,
  FileText,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Zap,
  Calendar
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { createAsaasCustomerAndSubscription } from "@/services/asaasService";
import IssuesCenter from "@/components/superadmin/IssuesCenter";
import TenantBackupSection from "@/components/superadmin/TenantBackupSection";
import { listAvailableTemplates } from "@/custom-menus/registry";
import { TERMS_VERSION } from "@/components/legal/LegalPageShell";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { invalidateCache, clearAllTenantCaches } from "@/entities/storage";

export default function SuperAdminPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("tenants"); // 'tenants' | 'issues'
  const [urgentIssuesCount, setUrgentIssuesCount] = useState(0);

  const availableTemplates = listAvailableTemplates();

  const [tenants, setTenants] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Formulário de Nova Empresa (com dados fiscais do Asaas)
  const [newTenant, setNewTenant] = useState({
    name: "",
    slug: "",
    plan: "basic",
    monthly_price: "89.00",
    custom_template: "default",
    accepts_delivery: true,
    accepts_takeaway: true,
    accepts_dine_in: true,
    email: "",
    phone: "",
    cpf_cnpj: "",
    admin_username: "admin",
    admin_password: "",
    primary_color: "#E11D48",
  });

  // Modal e Formulário de Edição de Empresa
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [showEditCredentials, setShowEditCredentials] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    slug: "",
    plan: "basic",
    monthly_price: "89.00",
    custom_template: "default",
    accepts_delivery: true,
    accepts_takeaway: true,
    accepts_dine_in: true,
    business_day_cutoff_time: "04:00",
    logo_url: "",
    email: "",
    phone: "",
    cpf_cnpj: "",
    subscription_status: "pending",
    admin_username: "admin",
    admin_password: "",
  });

  // Modal de Exclusão de Empresa
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingTenant, setDeletingTenant] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [selectedTenantDrawer, setSelectedTenantDrawer] = useState(null);
  const [drawerPrice, setDrawerPrice] = useState("149.00");
  const [drawerDueOption, setDrawerDueOption] = useState("7");
  const [tenantLegalAcceptance, setTenantLegalAcceptance] = useState(null);
  const [isLoadingLegalStatus, setIsLoadingLegalStatus] = useState(false);
  const [isResettingLegal, setIsResettingLegal] = useState(false);

  const loadTenantLegalStatus = async (tenantId) => {
    if (!tenantId || !isSupabaseConfigured() || !supabase) {
      setTenantLegalAcceptance(null);
      return;
    }
    setIsLoadingLegalStatus(true);
    try {
      const { data, error } = await supabase.rpc("superadmin_get_tenant_legal_acceptance", {
        p_tenant_id: tenantId,
        p_terms_version: TERMS_VERSION,
      });
      if (!error && data?.accepted) {
        setTenantLegalAcceptance(data.acceptance);
      } else {
        setTenantLegalAcceptance(null);
      }
    } catch {
      setTenantLegalAcceptance(null);
    } finally {
      setIsLoadingLegalStatus(false);
    }
  };

  const handleOpenTenantDrawer = (tenant) => {
    setSelectedTenantDrawer(tenant);
    const rawPrice = parseFloat(tenant.monthly_price);
    setDrawerPrice(!isNaN(rawPrice) && rawPrice > 0 ? String(rawPrice) : "149.00");
    setDrawerDueOption("7");
    setTenantLegalAcceptance(null);
    loadTenantLegalStatus(tenant.id);
  };

  const handleResetTenantLegalAcceptance = async (tenant) => {
    if (!tenant?.id || isResettingLegal) return;
    setIsResettingLegal(true);
    try {
      const { data, error } = await supabase.rpc("superadmin_reset_tenant_legal_acceptance", {
        p_tenant_id: tenant.id,
      });
      if (error) throw error;
      if (!data?.success) throw new Error("Falha ao resetar aceite contratual.");

      try {
        sessionStorage.removeItem(`pedemuleke_legal_accepted_${tenant.id}_${TERMS_VERSION}`);
      } catch {}

      setTenantLegalAcceptance(null);
      toast({
        title: "Aceite resetado",
        description: `No próximo login da loja "${tenant.name}", o modal de contrato será exibido novamente para o cliente aceitar.`,
      });
    } catch (err) {
      toast({
        title: "Erro ao resetar aceite",
        description: err?.message || "Verifique se a migration do SuperAdmin foi aplicada no banco.",
        variant: "destructive",
      });
    } finally {
      setIsResettingLegal(false);
    }
  };

  const handleOpenWhatsAppBilling = (tenant) => {
    if (!tenant) return;
    const phone = (tenant.phone || tenant.whatsapp || "31982607426").replace(/\D/g, "");
    const rawPrice = parseFloat(tenant.monthly_price);
    const price = (!isNaN(rawPrice) ? rawPrice : 149).toFixed(2).replace(".", ",");
    const link = tenant.payment_link || "";
    if (!link) {
      toast({
        title: "Link da Fatura Ausente",
        description: "Essa empresa ainda não possui um link de fatura gerado no Asaas.",
        variant: "destructive"
      });
      return;
    }
    const msg = encodeURIComponent(`Olá, pessoal da ${tenant.name}! Tudo bem?\n\nPassando para enviar a fatura da mensalidade da sua plataforma de cardápio digital (R$ ${price}).\n\nVocê pode pagar via PIX ou Cartão pelo link seguro oficial:\n${link}\n\nQualquer dúvida estou à disposição!`);
    window.open(`https://wa.me/55${phone}?text=${msg}`, "_blank");
  };

  const handleOpenWhatsAppChat = (tenant) => {
    if (!tenant) return;
    const phone = (tenant.phone || tenant.whatsapp || "31982607426").replace(/\D/g, "");
    const msg = encodeURIComponent(`Olá, pessoal da ${tenant.name}! Como estão os pedidos hoje?`);
    window.open(`https://wa.me/55${phone}?text=${msg}`, "_blank");
  };

  const handleCopyPaymentLink = (url, id) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast({
      title: "Link Copiado!",
      description: "Link da fatura do Asaas copiado para enviar no WhatsApp.",
    });
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleGenerateAsaasSubscription = async (tenant, customPrice, customDueDate, customDueDays) => {
    if (!tenant) return;
    const cleanCpf = String(tenant.cpf_cnpj || "").replace(/\D/g, "");
    if (cleanCpf.length < 11) {
      toast({
        title: "CPF/CNPJ Obrigatório",
        description: "Clique no botão Editar abaixo e preencha o CPF ou CNPJ da loja para emitir a assinatura no Asaas.",
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const price = customPrice !== undefined && customPrice !== null && !isNaN(parseFloat(customPrice))
        ? parseFloat(customPrice)
        : (!isNaN(parseFloat(tenant.monthly_price)) ? parseFloat(tenant.monthly_price) : 149.00);

      const res = await createAsaasCustomerAndSubscription({
        name: tenant.name,
        email: tenant.email || undefined,
        phone: tenant.phone || tenant.whatsapp || undefined,
        cpfCnpj: cleanCpf,
        plan: tenant.plan || "pro",
        monthlyPrice: price,
        dueDays: customDueDays !== undefined ? customDueDays : 0,
        nextDueDate: customDueDate || undefined,
      });

      if (!res.success || res.error) {
        throw new Error(res.error || "Erro ao conectar com o Asaas.");
      }

      await supabase
        .from("tenants")
        .update({
          monthly_price: price,
          asaas_customer_id: res.customerId,
          asaas_subscription_id: res.subscriptionId,
          payment_link: res.paymentLink,
          next_due_date: res.nextDueDate,
          subscription_status: "pending",
        })
        .eq("id", tenant.id);

      toast({
        title: "🎉 Assinatura Gerada com Sucesso!",
        description: `Fatura de R$ ${price.toFixed(2).replace(".", ",")}/mês emitida no Asaas com vencimento em ${new Date(res.nextDueDate).toLocaleDateString("pt-BR")}.`,
      });

      await loadTenants();
      setSelectedTenantDrawer(prev => prev && prev.id === tenant.id ? {
        ...prev,
        monthly_price: price,
        asaas_customer_id: res.customerId,
        asaas_subscription_id: res.subscriptionId,
        payment_link: res.paymentLink,
        next_due_date: res.nextDueDate,
        subscription_status: "pending",
      } : prev);
    } catch (err) {
      toast({
        title: "Erro ao gerar assinatura",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1. Checa autenticação de Super Admin via Supabase Session
  useEffect(() => {
    let isMounted = true;

    const handleUnauthorized = () => {
      toast({
        title: "Acesso Não Autorizado",
        description: "Esta área é restrita ao Super Admin da plataforma.",
        variant: "destructive",
      });
      navigate(createPageUrl("AdminLogin"), { replace: true });
    };

    const checkSuperAdminAuth = async () => {
      if (isSupabaseConfigured() && supabase) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session?.user) {
            handleUnauthorized();
            return;
          }

          const { data: profile } = await supabase
            .from("tenant_admins")
            .select("id, role, username")
            .eq("user_id", session.user.id)
            .maybeSingle();

          if (!profile || profile.role !== "super_admin") {
            handleUnauthorized();
            return;
          }
        } catch (_err) {
          handleUnauthorized();
          return;
        }
      } else {
        const adminAuth = localStorage.getItem("admin_auth");
        const rawUser = localStorage.getItem("admin_user");
        let user = null;
        try {
          user = rawUser ? JSON.parse(rawUser) : null;
        } catch (_e) {}

        if (adminAuth !== "authenticated" || !user || user.role !== "super_admin") {
          handleUnauthorized();
          return;
        }
      }

      if (isMounted) {
        loadTenants();
        loadUrgentCount();
      }
    };

    checkSuperAdminAuth();

    const handleIssueReported = () => {
      if (isMounted) loadUrgentCount();
    };
    window.addEventListener("system_issue_reported", handleIssueReported);

    // Listener reativo do Supabase para encerrar a sessão imediatamente em caso de logout
    const { data: authListener } = isSupabaseConfigured() && supabase
      ? supabase.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_OUT" || !session) {
            handleUnauthorized();
          }
        })
      : { data: { subscription: null } };

    return () => {
      isMounted = false;
      window.removeEventListener("system_issue_reported", handleIssueReported);
      authListener?.subscription?.unsubscribe();
    };
  }, [navigate]);

  const loadUrgentCount = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        const { count, error } = await supabase
          .from("system_issues")
          .select("*", { count: "exact", head: true })
          .eq("severity", "urgent")
          .neq("status", "resolved");
        if (!error && count !== null) {
          setUrgentIssuesCount(count);
        }
      } catch {}
    }
  };

  // 2. Carrega lista de tenants do Supabase
  const loadTenants = async () => {
    setIsLoading(true);
    loadUrgentCount();
    try {
      if (isSupabaseConfigured() && supabase) {
        const { data, error } = await supabase.rpc("get_master_tenants");
        if (error) throw error;
        const tenantList = Array.isArray(data) ? data : [];
        setTenants(tenantList);
        tenantList.forEach((t) => {
          if (t.slug && t.id) {
            localStorage.setItem(`tenant_id_by_slug_${t.slug}`, t.id);
            localStorage.setItem(`tenant_name_by_slug_${t.slug}`, t.name);
          }
        });
      } else {
        // Mock de demonstração caso offline
        setTenants([
          {
            id: "a0000000-0000-0000-0000-000000000001",
            slug: "vruum-burguer",
            name: "Vruum Burguer",
            plan: "basic",
            is_active: true,
            total_orders: 142,
            total_revenue: 5680.00,
            admin_username: "admin",
            logo_url: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&h=300&fit=crop"
          }
        ]);
      }
    } catch (err) {
      toast({
        title: "Erro ao carregar restaurantes",
        description: err.message || "Não foi possível carregar os dados.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Gerador automático de slug ao digitar o nome
  const handleNameChange = (e) => {
    const val = e.target.value;
    const autoSlug = val
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    setNewTenant((prev) => ({
      ...prev,
      name: val,
      slug: autoSlug,
    }));
  };

  // 3. Criar nova empresa em 1 clique com automação Asaas
  const handleCreateTenant = async (e) => {
    e.preventDefault();
    if (!newTenant.name || !newTenant.slug || !newTenant.admin_password) {
      toast({
        title: "Preencha os campos obrigatórios",
        description: "Nome, slug e senha do administrador são obrigatórios.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSupabaseConfigured() && supabase) {
        const parsedPrice = parseFloat(String(newTenant.monthly_price ?? "").replace(",", "."));
        const monthlyPrice = !isNaN(parsedPrice) ? parsedPrice : (
          newTenant.plan === "custom" ? 249.00 : 
          newTenant.plan === "table" ? 79.00 :
          newTenant.plan === "showcase" ? 49.00 : 89.00
        );

        const defaultSalonMode = 
          newTenant.plan === "showcase" ? "showcase" :
          newTenant.plan === "table" ? "table_only" : "full";

        const defaultDelivery = newTenant.plan !== "showcase" && newTenant.plan !== "table" && newTenant.accepts_delivery !== false;
        const defaultTakeaway = newTenant.plan !== "showcase" && newTenant.accepts_takeaway !== false;
        const defaultDineIn = newTenant.plan !== "showcase" && newTenant.accepts_dine_in !== false;

        // 1. Cria a loja no Supabase com novo código sequencial e credenciais de login
        const { data, error } = await supabase.rpc("create_new_tenant", {
          p_name: newTenant.name.trim(),
          p_slug: newTenant.slug.trim(),
          p_plan: newTenant.plan,
          p_admin_username: newTenant.admin_username.trim() || "admin",
          p_admin_password: newTenant.admin_password,
          p_primary_color: newTenant.primary_color,
          p_admin_email: newTenant.email.trim() || null,
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.message || "Erro ao criar empresa.");
        }

        const newTenantId = data.tenant_id;
        const newSlug = data.slug;
        const newName = newTenant.name.trim();

        // 2. Criação Automática do Cliente e Assinatura no Asaas (apenas se mensalidade > 0)
        let asaasSuccess = false;
        try {
          const asaasRes = monthlyPrice > 0
            ? await createAsaasCustomerAndSubscription({
                name: newName,
                email: newTenant.email.trim() || undefined,
                phone: newTenant.phone.trim() || undefined,
                cpfCnpj: newTenant.cpf_cnpj.trim() || undefined,
                plan:
                  newTenant.plan === "custom" ? "custom_vip" :
                  newTenant.plan === "table" ? "table_salon" :
                  newTenant.plan === "showcase" ? "showcase_digital" : "standard_delivery",
                monthlyPrice: monthlyPrice,
                dueDays: 7,
              })
            : { success: false, skipped: true };

          if (asaasRes.success && !asaasRes.skipped) {
            asaasSuccess = true;
            // 3. Atualiza os dados fiscais e o link oficial do Asaas no Supabase
            await supabase
              .from("tenants")
              .update({
                email: newTenant.email.trim() || null,
                phone: newTenant.phone.trim() || null,
                whatsapp: newTenant.phone.trim() || null,
                cpf_cnpj: newTenant.cpf_cnpj.trim() || null,
                asaas_customer_id: asaasRes.customerId,
                asaas_subscription_id: asaasRes.subscriptionId,
                payment_link: asaasRes.paymentLink,
                next_due_date: asaasRes.nextDueDate,
                monthly_price: monthlyPrice,
                subscription_status: "pending",
                custom_template: newTenant.custom_template && newTenant.custom_template !== "default" ? newTenant.custom_template : null,
                salon_mode: defaultSalonMode,
                accepts_delivery: defaultDelivery,
                accepts_takeaway: defaultTakeaway,
                accepts_dine_in: defaultDineIn,
              })
              .eq("id", newTenantId);
          } else {
            console.warn("[Asaas] Falha na emissão automática:", asaasRes.error);
            await supabase
              .from("tenants")
              .update({
                email: newTenant.email.trim() || null,
                phone: newTenant.phone.trim() || null,
                whatsapp: newTenant.phone.trim() || null,
                cpf_cnpj: newTenant.cpf_cnpj.trim() || null,
                monthly_price: monthlyPrice,
                custom_template: newTenant.custom_template && newTenant.custom_template !== "default" ? newTenant.custom_template : null,
                salon_mode: defaultSalonMode,
                accepts_delivery: defaultDelivery,
                accepts_takeaway: defaultTakeaway,
                accepts_dine_in: defaultDineIn,
              })
              .eq("id", newTenantId);
          }
        } catch (asErr) {
          console.error("[Asaas] Erro ao integrar:", asErr);
        }

        // Registra mapeamento rápido imediato e pre-inicializa cache do novo restaurante 100% zerado
        localStorage.setItem(`tenant_id_by_slug_${newSlug}`, newTenantId);
        localStorage.setItem(`tenant_name_by_slug_${newSlug}`, newName);

        const emptyCollections = [
          "categories", "products", "complement_groups", "complement_items",
          "product_complement_groups", "product_additionals", "banners", "banner_images",
          "coupons", "orders"
        ];
        emptyCollections.forEach((col) => {
          localStorage.setItem(`vrumburguer_db_${newTenantId}_${col}`, "[]");
          localStorage.setItem(`vrumburguer_db_${newTenantId}_cache_ts_${col}`, String(Date.now()));
        });

        clearAllTenantCaches();

        // Limpa caches locais de entidades
        ["categories", "products", "banners", "banner_images", "orders", "settings", "admin_users"].forEach((k) => {
          invalidateCache(k);
        });

        // Recarrega listagem completa de tenants no SuperAdmin
        await loadTenants();

        toast({
          title: "🎉 Restaurante Criado com Sucesso!",
          description: asaasSuccess
            ? `${newName} criado! Assinatura de R$ ${monthlyPrice.toFixed(2).replace(".", ",")}/mês gerada no Asaas com fatura pronta.`
            : `${newName} cadastrado no sistema.`,
        });

        setIsCreateModalOpen(false);
        setNewTenant({
          name: "",
          slug: "",
          plan: "basic",
          custom_template: "default",
          email: "",
          phone: "",
          cpf_cnpj: "",
          admin_username: "admin",
          admin_password: "",
          primary_color: "#E11D48",
        });
      }
    } catch (err) {
      toast({
        title: "Erro na criação",
        description: err.message || "Verifique se o slug já existe.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. Ativar ou Bloquear Loja
  const handleToggleStatus = async (tenant) => {
    const newStatus = !tenant.is_active;
    try {
      if (isSupabaseConfigured() && supabase) {
        const { error } = await supabase.rpc("toggle_tenant_status", {
          p_tenant_id: tenant.id,
          p_is_active: newStatus,
        });
        if (error) throw error;
      }

      setTenants((prev) =>
        prev.map((t) => (t.id === tenant.id ? { ...t, is_active: newStatus } : t))
      );

      toast({
        title: newStatus ? "Loja Reativada" : "Loja Bloqueada",
        description: `${tenant.name} agora está ${newStatus ? "ativa para pedidos" : "bloqueada por assinatura"}.`,
      });
    } catch (err) {
      toast({
        title: "Erro ao alterar status",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  // 5. Entrar no Painel do Restaurante (Modo Impersonation / Suporte)
  const handleAccessStoreDashboard = (tenant) => {
    localStorage.setItem("admin_auth", "authenticated");
    localStorage.setItem("current_tenant_id", tenant.id);
    localStorage.setItem("current_tenant_slug", tenant.slug);
    localStorage.setItem("current_tenant_name", tenant.name);
    localStorage.setItem(`tenant_id_by_slug_${tenant.slug}`, tenant.id);
    localStorage.setItem(`tenant_name_by_slug_${tenant.slug}`, tenant.name);

    clearAllTenantCaches();

    ["categories", "products", "banners", "banner_images", "orders", "settings", "admin_users"].forEach((k) => {
      invalidateCache(k);
    });

    toast({
      title: "Entrando como Operador",
      description: `Acessando o painel de ${tenant.name}...`,
    });

    const isVisual = tenant.plan === "showcase" || tenant.salon_mode === "showcase";
    const targetPage = isVisual ? "Products" : "Dashboard";
    navigate(`/${tenant.slug}/${targetPage}`);
  };

  // 6. Abrir Modal de Edição de Empresa
  const handleOpenEditModal = (tenant) => {
    const resolvedEmail =
      tenant.email ||
      (tenant.admin_email && !tenant.admin_email.endsWith(".delivery.internal")
        ? tenant.admin_email
        : "");

    setEditingTenant(tenant);
    setEditForm({
      name: tenant.name || "",
      slug: tenant.slug || "",
      plan: tenant.plan || "basic",
      monthly_price: tenant.monthly_price !== null && tenant.monthly_price !== undefined ? String(tenant.monthly_price) : "89.00",
      custom_template: tenant.custom_template || "default",
      accepts_delivery: tenant.accepts_delivery !== false,
      accepts_takeaway: tenant.accepts_takeaway !== false,
      accepts_dine_in: tenant.accepts_dine_in !== false,
      business_day_cutoff_time: tenant.business_day_cutoff_time || "04:00",
      logo_url: tenant.logo_url || "",
      email: resolvedEmail,
      phone: tenant.phone || tenant.whatsapp || "",
      cpf_cnpj: tenant.cpf_cnpj || "",
      subscription_status: tenant.subscription_status || "pending",
      admin_username: tenant.admin_username || "admin",
      admin_password: "",
    });
    setShowEditCredentials(false);
    setIsEditModalOpen(true);
  };

  // 7. Salvar Alterações da Empresa Editada
  const handleSaveEditTenant = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim() || !editForm.slug.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Nome e slug são obrigatórios.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSupabaseConfigured() && supabase) {
        const { data, error } = await supabase.rpc("update_tenant_info", {
          p_tenant_id: editingTenant.id,
          p_name: editForm.name.trim(),
          p_slug: editForm.slug.trim(),
          p_plan: editForm.plan,
          p_logo_url: editForm.logo_url.trim() || null,
          p_admin_username: showEditCredentials ? (editForm.admin_username.trim() || null) : null,
          p_admin_password: showEditCredentials && editForm.admin_password ? editForm.admin_password : null,
          p_custom_template: editForm.custom_template === "default" ? null : editForm.custom_template,
          p_admin_email: editForm.email.trim(),
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.message || "Erro ao atualizar empresa.");
        }

        // Atualização adicional direta para o custom_template, salon_mode e canais de atendimento (garantia de sincronismo)
        const computedSalonMode = 
          editForm.plan === "showcase" ? "showcase" : 
          editForm.plan === "table" ? "table_only" : "full";

        const computedDelivery = editForm.plan !== "showcase" && editForm.plan !== "table" && editForm.accepts_delivery !== false;
        const computedTakeaway = editForm.plan !== "showcase" && editForm.accepts_takeaway !== false;
        const computedDineIn = editForm.plan !== "showcase" && editForm.accepts_dine_in !== false;

        const parsedEditPrice = parseFloat(String(editForm.monthly_price ?? "").replace(",", "."));
        
        // Se a loja ainda não tem assinatura no Asaas e agora foi preenchido CPF/CNPJ válido, gera automaticamente!
        let asaasUpdates = {};
        const cleanCpfCnpj = String(editForm.cpf_cnpj || "").replace(/\D/g, "");
        if (
          !editingTenant.asaas_subscription_id &&
          cleanCpfCnpj.length >= 11 &&
          !isNaN(parsedEditPrice) &&
          parsedEditPrice > 0
        ) {
          try {
            const asaasRes = await createAsaasCustomerAndSubscription({
              name: editForm.name.trim(),
              email: editForm.email.trim() || undefined,
              phone: editForm.phone.trim() || undefined,
              cpfCnpj: cleanCpfCnpj,
              plan: editForm.plan || "pro",
              monthlyPrice: parsedEditPrice,
              dueDays: 3,
            });
            if (asaasRes.success) {
              asaasUpdates = {
                asaas_customer_id: asaasRes.customerId,
                asaas_subscription_id: asaasRes.subscriptionId,
                payment_link: asaasRes.paymentLink,
                next_due_date: asaasRes.nextDueDate,
                subscription_status: "pending",
              };
            }
          } catch (_e) {
            console.warn("Falha ao emitir assinatura Asaas na edição:", _e);
          }
        }

        const resolvedEditPrice = !isNaN(parsedEditPrice) ? parsedEditPrice : 89.00;
        const isFreeEditPlan = resolvedEditPrice === 0;

        await supabase
          .from("tenants")
          .update({
            custom_template: editForm.custom_template === "default" ? null : editForm.custom_template,
            salon_mode: computedSalonMode,
            accepts_delivery: computedDelivery,
            accepts_takeaway: computedTakeaway,
            accepts_dine_in: computedDineIn,
            business_day_cutoff_time: editForm.business_day_cutoff_time || "04:00",
            monthly_price: resolvedEditPrice,
            email: editForm.email.trim() || null,
            phone: editForm.phone.trim() || null,
            whatsapp: editForm.phone.trim() || null,
            cpf_cnpj: editForm.cpf_cnpj.trim() || null,
            subscription_status: isFreeEditPlan
              ? "ACTIVE"
              : (asaasUpdates.subscription_status || editForm.subscription_status || "pending"),
            ...(isFreeEditPlan ? { is_active: true, next_due_date: null, payment_link: null } : {}),
            ...asaasUpdates,
          })
          .eq("id", editingTenant.id);

        // Se o tenant editado for o ativo no momento, atualiza o localStorage
        if (localStorage.getItem("current_tenant_id") === editingTenant.id) {
          localStorage.setItem("current_tenant_name", editForm.name.trim());
          localStorage.setItem("current_tenant_slug", editForm.slug.trim());
        }

        toast({
          title: "Restaurante Atualizado!",
          description: `Os dados e layout de ${editForm.name} foram atualizados com sucesso.`,
        });

        setIsEditModalOpen(false);
        setEditingTenant(null);
        await loadTenants();
      }
    } catch (err) {
      toast({
        title: "Erro na atualização",
        description: err.message || "Não foi possível atualizar a empresa.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 8. Abrir Modal de Exclusão de Empresa
  const handleOpenDeleteModal = (tenant) => {
    setDeletingTenant(tenant);
    setIsDeleteModalOpen(true);
  };

  // 9. Confirmar Exclusão Definitiva da Empresa
  const handleConfirmDeleteTenant = async () => {
    if (!deletingTenant) return;
    setIsDeleting(true);
    try {
      if (isSupabaseConfigured() && supabase) {
        const { data, error } = await supabase.rpc("delete_tenant", {
          p_tenant_id: deletingTenant.id,
        });

        if (error) throw error;
        if (data && data.success === false) {
          throw new Error(data.message || "Erro ao excluir empresa.");
        }

        // Se o tenant excluído for o que estava na sessão, reseta para vrumm
        if (localStorage.getItem("current_tenant_id") === deletingTenant.id) {
          localStorage.removeItem("current_tenant_id");
          localStorage.removeItem("current_tenant_slug");
          localStorage.removeItem("current_tenant_name");
        }

        toast({
          title: "Restaurante Excluído",
          description: `${deletingTenant.name} e todos os seus dados foram excluídos com sucesso.`,
        });

        setIsDeleteModalOpen(false);
        setDeletingTenant(null);
        await loadTenants();
      }
    } catch (err) {
      toast({
        title: "Erro ao excluir",
        description: err.message || "Não foi possível excluir a empresa.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // 10. Logout do Super Admin
  const handleLogout = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (_e) {}
    }
    localStorage.removeItem("admin_auth");
    localStorage.removeItem("admin_user");
    localStorage.removeItem("current_tenant_id");
    localStorage.removeItem("current_tenant_slug");
    localStorage.removeItem("current_tenant_name");
    navigate(createPageUrl("AdminLogin"), { replace: true });
  };

  // Métricas calculadas
  const totalTenants = tenants.length;
  const activeTenants = tenants.filter((t) => t.is_active).length;
  const totalOrdersProcessed = tenants.reduce((acc, t) => acc + (parseInt(t.total_orders) || 0), 0);
  const estimatedMRR = tenants.reduce((acc, t) => {
    if (!t.is_active) return acc;
    const defaultPrice = 
      t.plan === "custom" ? 249.00 : 
      t.plan === "table" ? 79.00 :
      t.plan === "showcase" ? 49.00 : 89.00;
    const p = parseFloat(t.monthly_price);
    return acc + (!isNaN(p) ? p : defaultPrice);
  }, 0);
  const pendingInvoicesCount = tenants.filter((t) => t.subscription_status === "pending" || t.subscription_status === "overdue").length;

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(t.code || "").includes(searchTerm)
  );


  return (
    <div className="min-h-screen bg-[#F7F9F8] text-stone-900 p-4 md:p-8">
      {/* Header Superior */}
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-stone-200/80">
        <div>
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-[#047857] to-emerald-500 flex items-center justify-center shadow-md shadow-emerald-900/15">
              <Flame className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-stone-900">
                Painel Master — Super Admin
              </h1>
              <p className="text-sm text-stone-500">
                Torre de controle do seu SaaS de Delivery & Cardápio Digital
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={loadTenants}
            className="border-stone-200 bg-white hover:bg-stone-50 text-stone-700 shadow-2xs h-9 px-3.5 rounded-xl cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin text-[#047857]" : "text-stone-500"}`} />
            Atualizar
          </Button>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-[#047857] hover:bg-[#065f46] text-white font-bold shadow-sm shadow-emerald-900/15 h-9 px-4 rounded-xl cursor-pointer"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Nova Empresa
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleLogout}
            title="Sair do Super Admin"
            className="border-stone-200 bg-white text-stone-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 h-9 w-9 rounded-xl cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Navegação entre Módulos: Lojas vs Central de Pendências */}
      <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2 mt-6 mb-2 border-b border-stone-200/80 pb-3">
        <button
          onClick={() => setActiveTab("tenants")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            activeTab === "tenants"
              ? "bg-white text-stone-900 border border-stone-200 shadow-xs"
              : "text-stone-500 hover:text-stone-900 hover:bg-stone-200/60"
          }`}
        >
          <Store className="h-4 w-4 text-[#047857]" />
          Restaurantes & Clientes
          <Badge variant="outline" className="text-xs bg-stone-100 border-stone-200 text-stone-700 font-bold ml-1">
            {tenants.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab("issues")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer relative ${
            activeTab === "issues"
              ? "bg-white text-stone-900 border border-stone-200 shadow-xs"
              : "text-stone-500 hover:text-stone-900 hover:bg-stone-200/60"
          }`}
        >
          <ShieldAlert className={`h-4 w-4 ${urgentIssuesCount > 0 ? "text-rose-600" : "text-emerald-600"}`} />
          Central de Pendências & Sentry
          {urgentIssuesCount > 0 ? (
            <Badge className="bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-2 py-0.5 rounded-full ml-1">
              {urgentIssuesCount} {urgentIssuesCount === 1 ? "urgente" : "urgentes"}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[11px] bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold ml-1">
              ✓ Tudo OK
            </Badge>
          )}
        </button>
      </div>

      {activeTab === "tenants" ? (
        <>
          {/* Grid de Métricas do Negócio */}
          <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-7">
        <Card className="bg-white border-stone-200/90 shadow-xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-stone-500">Restaurantes Ativos</CardTitle>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-[#047857] flex items-center justify-center">
              <Building2 className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-stone-900">{activeTenants} <span className="text-sm text-stone-400 font-semibold">/ {totalTenants}</span></div>
            <p className="text-xs text-emerald-600 font-medium mt-1.5 flex items-center">
              <CheckCircle2 className="h-3.5 w-3.5 mr-1 inline" /> 100% de adimplência na rede
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border-stone-200/90 shadow-xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-stone-500">MRR (Recorrência Mensal)</CardTitle>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-[#047857] font-mono">
              R$ {estimatedMRR.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-stone-500 mt-1.5">
              Cobrança direta fixa sem taxa de pedidos
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border-stone-200/90 shadow-xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-stone-500">Total de Pedidos na Rede</CardTitle>
            <div className="h-9 w-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-stone-900">{totalOrdersProcessed}</div>
            <p className="text-xs text-stone-500 mt-1.5">
              Pedidos processados nos painéis KDS
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border-stone-200/90 shadow-xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-stone-500">Faturas Pendentes</CardTitle>
            <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${pendingInvoicesCount > 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"}`}>
              <CreditCard className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-black font-mono ${pendingInvoicesCount > 0 ? "text-amber-600" : "text-emerald-700"}`}>
              {pendingInvoicesCount}
            </div>
            <p className="text-xs text-stone-500 mt-1.5">
              {pendingInvoicesCount === 0 ? "Todas as lojas em dia" : "Aguardando pagamento no Asaas"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Lista de Empresas Cadastradas */}
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
              <Store className="h-5 w-5 text-[#047857]" />
              Restaurantes & Clientes
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Gerencie acessos, planos e entre no painel de qualquer cliente
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <Input
              placeholder="Buscar por nome, slug ou #código..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-white border-stone-200 text-stone-900 placeholder:text-stone-400 shadow-2xs rounded-xl focus-visible:ring-[#047857]"
            />
          </div>
        </div>

        {/* Tabela de Empresas */}
        <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50/90 text-stone-500 text-[11px] font-bold uppercase tracking-wider border-b border-stone-200">
                <tr>
                  <th className="py-3.5 px-6">Restaurante</th>
                  <th className="py-3.5 px-4">Cobrança & Vencimento</th>
                  <th className="py-3.5 px-4 text-center">Pedidos no Ciclo</th>
                  <th className="py-3.5 px-4 text-center">Pedidos Totais</th>
                  <th className="py-3.5 px-4">Link Público</th>
                  <th className="py-3.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-stone-500">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-[#047857]" />
                      Carregando empresas...
                    </td>
                  </tr>
                ) : filteredTenants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-stone-500">
                      Nenhum restaurante encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredTenants.map((t) => {
                    const isPaused = t.is_active === false;
                    const rawPrice = parseFloat(t.monthly_price);
                    const isFree = !isNaN(rawPrice) && rawPrice === 0;
                    const formattedPrice = (!isNaN(rawPrice) ? rawPrice : 149).toFixed(2).replace(".", ",");
                    const isOverdue = t.subscription_status === "overdue";
                    const isPaid = t.subscription_status === "active";

                    return (
                      <tr 
                        key={t.id} 
                        onClick={() => handleOpenTenantDrawer(t)}
                        className={cn(
                          "transition-colors cursor-pointer group",
                          isPaused 
                            ? "bg-rose-50/70 hover:bg-rose-100/80 border-l-4 border-l-rose-500" 
                            : "hover:bg-emerald-50/35"
                        )}
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3.5">
                            {t.logo_url ? (
                              <img
                                src={t.logo_url}
                                alt={t.name}
                                className={cn(
                                  "h-11 w-11 rounded-xl object-cover border shadow-2xs",
                                  isPaused ? "border-rose-300 opacity-80" : "border-stone-200"
                                )}
                              />
                            ) : (
                              <div className={cn(
                                "h-11 w-11 rounded-xl flex items-center justify-center font-black text-sm border",
                                isPaused 
                                  ? "bg-rose-100 text-rose-700 border-rose-300" 
                                  : "bg-stone-100 text-stone-600 border-stone-200"
                              )}>
                                {t.name.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold flex items-center gap-2">
                                <span className={cn(
                                  "font-mono text-xs font-black px-2 py-0.5 rounded-md border",
                                  isPaused 
                                    ? "bg-rose-100 text-rose-800 border-rose-300" 
                                    : "bg-emerald-50 text-[#047857] border-emerald-200/80"
                                )} title="Código de Login da Loja">
                                  #{t.code || 1}
                                </span>
                                <span className={cn(
                                  "transition-colors",
                                  isPaused 
                                    ? "text-rose-900 font-extrabold" 
                                    : "text-stone-900 group-hover:text-[#047857]"
                                )}>
                                  {t.name}
                                </span>
                                {isPaused && (
                                  <Badge variant="outline" className="text-[10px] bg-rose-100 border-rose-300 text-rose-800 font-bold px-1.5 py-0">
                                    ⛔ Pausada
                                  </Badge>
                                )}
                                {t.slug === "vruum-burguer" && (
                                  <Badge variant="outline" className="text-[10px] bg-amber-50 border-amber-200 text-amber-800 font-semibold">
                                    Piloto
                                  </Badge>
                                )}
                              </div>

                              <div className="text-xs text-stone-500 flex items-center gap-2 mt-0.5">
                                <span>Admin: <span className="text-stone-700 font-mono font-medium">{t.admin_username || "admin"}</span></span>
                                <span className="text-stone-300">•</span>
                                <span className="text-[11px] font-semibold text-[#047857] group-hover:underline">Ver detalhes ➔</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Cobrança & Vencimento */}
                        <td className="py-4 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center gap-1.5">
                              {isFree ? (
                                <Badge variant="outline" className="bg-stone-100 border-stone-300 text-stone-600 text-[10px] font-bold">
                                  Isento (R$ 0)
                                </Badge>
                              ) : isPaid ? (
                                <Badge variant="outline" className="bg-emerald-50 border-emerald-300 text-emerald-700 text-[10px] font-bold flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Em dia (R$ {formattedPrice})
                                </Badge>
                              ) : isOverdue ? (
                                <Badge variant="outline" className="bg-rose-100 border-rose-300 text-rose-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                                  Vencida (R$ {formattedPrice})
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-amber-50 border-amber-300 text-amber-800 text-[10px] font-bold flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                  Pendente (R$ {formattedPrice})
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-stone-600 font-medium flex items-center gap-1 mt-0.5">
                              <Calendar className="h-3.5 w-3.5 text-stone-400" />
                              <span>
                                {t.next_due_date 
                                  ? new Date(t.next_due_date + "T12:00:00").toLocaleDateString("pt-BR")
                                  : "Vencimento a definir"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Pedidos no Mês */}
                        <td className="py-4 px-4 text-center">
                          <span className="inline-flex flex-col items-center">
                            <span className="font-mono font-black text-stone-900 text-base">
                              {t.month_orders || 0}
                            </span>
                            <span className="text-[10px] text-stone-400 font-medium">ciclo atual</span>
                          </span>
                        </td>

                        {/* Pedidos Totais */}
                        <td className="py-4 px-4 text-center">
                          <span className="inline-flex flex-col items-center">
                            <span className="font-mono font-black text-emerald-700 text-base">
                              {t.total_orders || 0}
                            </span>
                            <span className="text-[10px] text-stone-400 font-medium">total geral</span>
                          </span>
                        </td>

                        {/* Link Público */}
                        <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={`/${t.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-xs font-medium text-[#047857] hover:text-[#065f46] inline-flex items-center gap-1 bg-emerald-50/70 hover:bg-emerald-100/70 px-2.5 py-1 rounded-lg border border-emerald-200/60 transition-colors"
                          >
                            /{t.slug}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>

                        {/* Ações */}
                        <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenTenantDrawer(t)}
                            className="bg-white border-stone-200 hover:bg-stone-100 text-stone-800 font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs cursor-pointer"
                          >
                            Detalhes
                            <ChevronRight className="h-3.5 w-3.5 ml-1 text-stone-500" />
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEditModal(t)}
                            title="Editar dados, plano e template"
                            className="border-sky-200 bg-sky-50/70 hover:bg-sky-100 hover:border-sky-300 text-sky-700 font-semibold text-xs h-8 px-3 rounded-lg cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5 mr-1" />
                            Editar
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleStatus(t)}
                            title={t.is_active ? "Pausar e tirar do ar" : "Reativar loja no ar"}
                            className={`text-xs h-8 px-3 rounded-lg font-semibold cursor-pointer ${
                              t.is_active
                                ? "border-stone-200 bg-white hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 text-stone-700"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            <Power className="h-3.5 w-3.5 mr-1" />
                            {t.is_active ? "Pausar" : "Reativar"}
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenDeleteModal(t)}
                            title="Excluir empresa"
                            className="text-xs border-rose-200 bg-rose-50/70 hover:bg-rose-100 hover:border-rose-300 text-rose-600 hover:text-rose-700 h-8 w-8 p-0 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* DRAWER LATERAL 360° DO CLIENTE */}
        {selectedTenantDrawer && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-all animate-in fade-in duration-200"
            onClick={() => setSelectedTenantDrawer(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white border-l border-stone-200 text-stone-900 h-full overflow-y-auto shadow-2xl p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-300"
            >
              <div className="space-y-5">
                {/* Header do Drawer */}
                <div className="flex items-start justify-between pb-4 border-b border-stone-200">
                  <div className="flex items-center gap-3.5">
                    {selectedTenantDrawer.logo_url ? (
                      <img
                        src={selectedTenantDrawer.logo_url}
                        alt={selectedTenantDrawer.name}
                        className="h-12 w-12 rounded-xl object-cover border border-stone-200 shadow-2xs"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center text-[#047857] font-black text-lg border border-emerald-200">
                        {selectedTenantDrawer.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xl font-black text-stone-900 tracking-tight">{selectedTenantDrawer.name}</h3>
                        {selectedTenantDrawer.is_active ? (
                          <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold text-xs flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            No ar
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-rose-50 border-rose-200 text-rose-700 font-semibold text-xs flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Pausada
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 font-mono mt-0.5">/{selectedTenantDrawer.slug}</p>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedTenantDrawer(null)}
                    className="text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-full h-8 w-8 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>

                {/* Bloco VIP / Front-End Ativo */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-purple-600" />
                      Front-End & Template:
                    </span>
                    {selectedTenantDrawer.custom_template ? (
                      <Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700 text-xs font-mono font-bold">
                        👑 {selectedTenantDrawer.custom_template}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-white border-stone-200 text-stone-600 text-xs font-medium">
                        Padrão da Plataforma
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    {selectedTenantDrawer.custom_template
                      ? "Esta empresa está renderizando um layout exclusivo sob medida."
                      : "Renderizando o cardápio oficial de alta conversão. Você pode associar um template exclusivo a qualquer momento."}
                  </p>
                </div>

                {/* Canais de Atendimento */}
                <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/90 flex items-center justify-between text-xs">
                  <span className="text-stone-600 font-semibold">Canais de Pedido:</span>
                  <div className="flex items-center gap-1.5">
                    {selectedTenantDrawer.accepts_delivery !== false && (
                      <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                        🛵 Delivery
                      </Badge>
                    )}
                    {selectedTenantDrawer.accepts_takeaway !== false && (
                      <Badge variant="outline" className="bg-amber-50 border-amber-200 text-amber-800 font-semibold text-[11px]">
                        🛍️ Retirada
                      </Badge>
                    )}
                    {selectedTenantDrawer.accepts_dine_in !== false && (
                      <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-800 font-semibold text-[11px]">
                        🍽️ Salão
                      </Badge>
                    )}
                    {selectedTenantDrawer.accepts_delivery === false && selectedTenantDrawer.accepts_takeaway === false && selectedTenantDrawer.accepts_dine_in === false && (
                      <Badge variant="outline" className="bg-rose-50 border-rose-200 text-rose-700 font-semibold text-[11px]">
                        Nenhum canal ativo
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Botões de WhatsApp 1-Clique */}
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#047857] flex items-center gap-1.5 uppercase tracking-wider">
                      <MessageSquare className="h-4 w-4" />
                      Ações no WhatsApp
                    </span>
                    <span className="text-xs font-mono font-medium text-emerald-800/80">
                      {selectedTenantDrawer.phone || selectedTenantDrawer.whatsapp || "(31) 98260-7426"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Button
                      onClick={() => handleOpenWhatsAppBilling(selectedTenantDrawer)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="h-4 w-4" />
                      Cobrar no WhatsApp
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => handleOpenWhatsAppChat(selectedTenantDrawer)}
                      className="border-emerald-300 bg-white hover:bg-emerald-50 text-[#047857] font-semibold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Chamar no WhatsApp
                    </Button>
                  </div>
                </div>

                {/* Bloco 1: Raio-X Financeiro (Asaas) */}
                <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#047857]" />
                      Situação Financeira (Asaas)
                    </h4>
                    {selectedTenantDrawer.subscription_status === "active" ? (
                      <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold">🟢 Em dia</Badge>
                    ) : selectedTenantDrawer.subscription_status === "overdue" ? (
                      <Badge variant="outline" className="bg-rose-50 border-rose-200 text-rose-700 font-semibold">🔴 Fatura Vencida</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-amber-50 border-amber-200 text-amber-800 font-semibold">🟡 Pagamento Pendente</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="p-3.5 bg-white rounded-xl border border-stone-200 shadow-2xs">
                      <span className="text-xs font-medium text-stone-500">Mensalidade</span>
                      <p className="text-lg font-black text-[#047857] mt-0.5 font-mono">
                        R$ {(!isNaN(parseFloat(selectedTenantDrawer.monthly_price)) ? parseFloat(selectedTenantDrawer.monthly_price) : 149).toFixed(2).replace(".", ",")}
                      </p>
                    </div>
                    <div className="p-3.5 bg-white rounded-xl border border-stone-200 shadow-2xs">
                      <span className="text-xs font-medium text-stone-500">Vencimento</span>
                      <p className="text-base font-bold text-stone-900 mt-1 font-mono">
                        {selectedTenantDrawer.next_due_date ? new Date(selectedTenantDrawer.next_due_date).toLocaleDateString("pt-BR") : "14/10/2026"}
                      </p>
                    </div>
                  </div>

                  {selectedTenantDrawer.payment_link && /^https?:\/\//i.test(String(selectedTenantDrawer.payment_link).trim()) ? (
                    <div className="pt-1 flex items-center gap-2">
                      <a
                        href={String(selectedTenantDrawer.payment_link).trim()}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-all"
                      >
                        Abrir Fatura Oficial Asaas
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyPaymentLink(selectedTenantDrawer.payment_link, selectedTenantDrawer.id)}
                        title="Copiar link da fatura"
                        className="border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs h-10 px-3 rounded-xl cursor-pointer"
                      >
                        {copiedId === selectedTenantDrawer.id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  ) : (
                    <div className="pt-1 space-y-2">
                      <div className="grid grid-cols-2 gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                        <div>
                          <Label className="text-[11px] text-stone-600 font-semibold">Valor Mensal (R$)</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={drawerPrice}
                            onChange={(e) => setDrawerPrice(e.target.value)}
                            className="h-8 text-xs bg-white rounded-lg mt-1"
                            placeholder="149.00"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-stone-600 font-semibold">Vencimento da 1ª Fatura</Label>
                          <select
                            value={drawerDueOption}
                            onChange={(e) => setDrawerDueOption(e.target.value)}
                            className="h-8 text-xs bg-white border border-stone-200 rounded-lg mt-1 w-full px-2 text-stone-800"
                          >
                            <option value="7">🎁 7 dias grátis de teste (Padrão)</option>
                            <option value="0">⚡ Vence Hoje (Cobrança imediata)</option>
                            <option value="1">Vence Amanhã</option>
                            <option value="3">Em 3 dias</option>
                            <option value="5">Em 5 dias</option>
                            <option value="10">Em 10 dias</option>
                            <option value="15">Em 15 dias</option>
                            <option value="30">Em 30 dias</option>
                          </select>
                        </div>
                      </div>

                      <Button
                        onClick={() => handleGenerateAsaasSubscription(selectedTenantDrawer, drawerPrice, null, Number(drawerDueOption))}
                        disabled={isSubmitting}
                        className="w-full bg-[#047857] hover:bg-[#065f46] text-white font-bold text-xs h-10 rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Zap className="h-4 w-4" />
                        {isSubmitting ? "Gerando Fatura no Asaas..." : "Gerar Assinatura & Fatura no Asaas"}
                      </Button>
                      {!selectedTenantDrawer.cpf_cnpj && (
                        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg p-2 mt-1.5 leading-relaxed">
                          ⚠️ CPF ou CNPJ ausente. Para gerar a cobrança, clique em <strong>Editar</strong> abaixo e preencha os dados fiscais.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Dados Fiscais & Cadastrais da Loja */}
                  <div className="pt-3 border-t border-stone-200 grid grid-cols-1 gap-2 text-xs text-stone-500">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-stone-400" /> E-mail (Acesso & Cobrança):</span>
                      <span className="font-mono text-stone-800 font-medium truncate">
                        {selectedTenantDrawer.email ||
                          (selectedTenantDrawer.admin_email && !selectedTenantDrawer.admin_email.endsWith(".delivery.internal")
                            ? selectedTenantDrawer.admin_email
                            : "Não informado")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5 text-stone-400" /> CPF / CNPJ:</span>
                      <span className="font-mono text-stone-800 font-medium">{selectedTenantDrawer.cpf_cnpj || "Não cadastrado"}</span>
                    </div>
                    {selectedTenantDrawer.asaas_customer_id && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-stone-500">ID Asaas:</span>
                        <span className="font-mono text-[#047857] font-semibold text-[11px]">{selectedTenantDrawer.asaas_customer_id}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bloco 2: Métricas de Pedidos e Vendas Reais */}
                <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-3">
                  <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-amber-600" />
                    Métricas Operacionais da Loja
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white rounded-xl border border-stone-200 shadow-2xs">
                      <span className="text-xs font-medium text-stone-500">Pedidos no Painel</span>
                      <p className="text-2xl font-black text-stone-900 mt-0.5">
                        {selectedTenantDrawer.total_orders || 0}
                      </p>
                    </div>
                    <div className="p-3.5 bg-white rounded-xl border border-stone-200 shadow-2xs">
                      <span className="text-xs font-medium text-stone-500">Faturamento da Loja</span>
                      <p className="text-xl sm:text-2xl font-black text-[#047857] mt-0.5 font-mono">
                        R$ {parseFloat(selectedTenantDrawer.total_revenue || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bloco de Contrato SaaS & Aceite LGPD */}
                <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#047857]" />
                      Contrato SaaS &amp; LGPD
                    </h4>
                    {isLoadingLegalStatus ? (
                      <Badge variant="outline" className="text-[10px] text-stone-500">
                        Consultando...
                      </Badge>
                    ) : tenantLegalAcceptance ? (
                      <Badge className="bg-emerald-50 text-[#047857] border border-emerald-200 hover:bg-emerald-50 text-[10px] font-bold">
                        Aceito (v{tenantLegalAcceptance.terms_version})
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50 text-[10px] font-bold">
                        Pendente 1º Login
                      </Badge>
                    )}
                  </div>

                  {tenantLegalAcceptance ? (
                    <div className="p-3 bg-white rounded-xl border border-stone-200 text-xs space-y-1">
                      <p className="text-stone-700">
                        <strong>Aceito por:</strong>{" "}
                        {tenantLegalAcceptance.accepted_by_name || tenantLegalAcceptance.accepted_by_username || "Administrador"}
                      </p>
                      <p className="text-stone-500">
                        <strong>Data:</strong>{" "}
                        {new Date(tenantLegalAcceptance.accepted_at).toLocaleString("pt-BR")} •{" "}
                        <strong>IP:</strong> {tenantLegalAcceptance.ip_address || "—"}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500">
                      O modal de contrato será exibido automaticamente no próximo login desta loja.
                    </p>
                  )}

                  {tenantLegalAcceptance && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isResettingLegal}
                      onClick={() => handleResetTenantLegalAcceptance(selectedTenantDrawer)}
                      className="w-full border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800 font-bold text-xs h-9 rounded-xl cursor-pointer"
                    >
                      <RotateCcw className={`h-3.5 w-3.5 mr-1.5 ${isResettingLegal ? "animate-spin" : ""}`} />
                      {isResettingLegal ? "Resetando aceite..." : "Resetar Aceite (Exigir do Cliente no Próximo Login)"}
                    </Button>
                  )}
                </div>

                {/* Bloco 3: Backup & Restauração por Empresa */}
                <TenantBackupSection key={selectedTenantDrawer.id} tenant={selectedTenantDrawer} />
              </div>

              {/* Rodapé com Ações da Loja */}
              <div className="pt-5 border-t border-stone-200 space-y-2.5 mt-6">
                <Button
                  onClick={() => handleAccessStoreDashboard(selectedTenantDrawer)}
                  className="w-full bg-[#047857] hover:bg-[#065f46] text-white font-bold text-xs h-11 rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  Entrar no Painel do Restaurante (Impersonate)
                  <ArrowUpRight className="h-4 w-4" />
                </Button>

                <Button
                  variant="outline"
                  onClick={() => {
                    const t = selectedTenantDrawer;
                    setSelectedTenantDrawer(null);
                    handleOpenEditModal(t);
                  }}
                  className="w-full border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                  Editar Dados & Trocar Template
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      handleToggleStatus(selectedTenantDrawer);
                      setSelectedTenantDrawer(prev => prev ? { ...prev, is_active: !prev.is_active } : null);
                    }}
                    className={`flex-1 text-xs h-10 rounded-xl font-bold cursor-pointer ${
                      selectedTenantDrawer.is_active
                        ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5 mr-1.5" />
                    {selectedTenantDrawer.is_active ? "Pausar Loja (Tirar do Ar)" : "Reativar Loja (Colocar no Ar)"}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => {
                      const t = selectedTenantDrawer;
                      setSelectedTenantDrawer(null);
                      handleOpenDeleteModal(t);
                    }}
                    className="border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 text-xs h-10 px-3.5 rounded-xl cursor-pointer"
                    title="Excluir Empresa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      </>
    ) : (
      <div className="max-w-7xl mx-auto my-6">
        <IssuesCenter tenants={tenants} />
      </div>
    )}

      {/* Modal de Criação de Nova Empresa */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-stone-200 text-stone-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold flex items-center gap-2 text-stone-900">
                  <Sparkles className="h-5 w-5 text-[#047857]" />
                  Cadastrar Nova Empresa
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Cria a loja limpa, credenciais de login e emite a fatura oficial no Asaas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-stone-500 hover:text-stone-900 p-1 rounded-lg hover:bg-stone-100 transition-colors"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="space-y-4 pt-2">
              <div>
                <Label className="text-stone-700 text-xs">Nome do Restaurante *</Label>
                <Input
                  required
                  placeholder="Ex: Texas Burger & Grill"
                  value={newTenant.name}
                  onChange={handleNameChange}
                  className="bg-white border-stone-300 text-stone-900 mt-1"
                />
              </div>

              <div>
                <Label className="text-stone-700 text-xs">Slug da URL (Endereço do Cardápio) *</Label>
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-slate-500 text-xs font-mono">seusaas.com/</span>
                  <Input
                    required
                    placeholder="texas-burger"
                    value={newTenant.slug}
                    onChange={(e) => setNewTenant({ ...newTenant, slug: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <Label className="text-stone-700 text-xs font-semibold">Plano de Assinatura (Módulos do Sistema)</Label>
                <select
                  value={newTenant.plan}
                  onChange={(e) => {
                    const nextPlan = e.target.value;
                    const defaultPrices = { showcase: "49.00", table: "79.00", basic: "89.00", custom: "249.00" };
                    setNewTenant((prev) => ({
                      ...prev,
                      plan: nextPlan,
                      monthly_price: defaultPrices[nextPlan] || prev.monthly_price || "89.00",
                    }));
                  }}
                  className="mt-1 w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-sm text-stone-900 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="showcase">👁️ Plano Visual (Cardápio Digital Informativo sem Pedidos)</option>
                  <option value="table">🍽️ Plano Autoatendimento (QR Code Mesas, KDS & Balcão)</option>
                  <option value="basic">✨ Plano Completo (Delivery, Balcão, Mesas & KDS)</option>
                  <option value="custom">👑 Plano Personalizado (VIP Front-End Exclusivo)</option>
                </select>
              </div>

              {/* Campo de Valor Livre da Mensalidade */}
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-stone-700 text-xs font-bold">Valor da Mensalidade (R$) *</Label>
                  <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Valor Livre Customizável
                  </span>
                </div>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-stone-500">R$</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="89.00"
                    value={newTenant.monthly_price}
                    onChange={(e) => setNewTenant({ ...newTenant, monthly_price: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 pl-10 font-mono font-bold text-base h-10 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  💡 Digite o valor exato negociado com o cliente. O Asaas gerará as cobranças mensais exatamente neste valor.
                </p>
              </div>

              {newTenant.plan === "custom" && (
                <div>
                  <Label className="text-stone-700 text-xs flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                    Template Inicial de Cardápio VIP
                  </Label>
                  <select
                    value={newTenant.custom_template || "default"}
                    onChange={(e) => setNewTenant({ ...newTenant, custom_template: e.target.value })}
                    className="w-full mt-1 px-3 py-2 bg-white border border-purple-200 rounded-lg text-stone-900 text-xs focus:outline-hidden focus:border-purple-400"
                  >
                    {availableTemplates.map((tmpl) => (
                      <option key={tmpl.id} value={tmpl.id}>
                        {tmpl.name} {tmpl.badge ? `(${tmpl.badge})` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-purple-700 mt-1">
                    💡 Dica: Se o front-end exclusivo ainda estiver em desenvolvimento, mantenha &quot;Padrão da Plataforma&quot;. O cliente já poderá vender normalmente!
                  </p>
                </div>
              )}

              {/* Canais de Atendimento Iniciais */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                <Label className="text-stone-700 text-xs font-bold uppercase tracking-wider block">
                  Canais de Atendimento do Cardápio
                </Label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-stone-200">
                    <input
                      type="checkbox"
                      checked={newTenant.accepts_delivery !== false}
                      onChange={(e) => setNewTenant({ ...newTenant, accepts_delivery: e.target.checked })}
                      className="accent-rose-500 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🛵 Delivery</p>
                      <p className="text-[10px] text-stone-500">Entrega no endereço</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-stone-200">
                    <input
                      type="checkbox"
                      checked={newTenant.accepts_takeaway !== false}
                      onChange={(e) => setNewTenant({ ...newTenant, accepts_takeaway: e.target.checked })}
                      className="accent-rose-500 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🛍️ Retirada</p>
                      <p className="text-[10px] text-stone-500">Busca no balcão</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-stone-200">
                    <input
                      type="checkbox"
                      checked={newTenant.accepts_dine_in !== false}
                      onChange={(e) => setNewTenant({ ...newTenant, accepts_dine_in: e.target.checked })}
                      className="accent-rose-500 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🍽️ Salão & Mesas</p>
                      <p className="text-[10px] text-stone-500">Consumo no local</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Bloco de Faturamento & Asaas */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5 uppercase tracking-wider">
                    <CreditCard className="h-3.5 w-3.5" />
                    Faturamento & Notificações (Asaas)
                  </span>
                  <Badge variant="outline" className="bg-white border-emerald-200 text-emerald-700 text-[10px]">
                    Automação Ativa
                  </Badge>
                </div>

                <div>
                  <Label className="text-stone-700 text-xs flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-slate-500" />
                    E-mail do Lojista (Faturas & Recibos) *
                  </Label>
                  <Input
                    type="email"
                    required
                    placeholder="financeiro@lojista.com"
                    value={newTenant.email}
                    onChange={(e) => setNewTenant({ ...newTenant, email: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 mt-1 text-sm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    O Asaas enviará as faturas, Pix e comprovantes para este e-mail.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-stone-700 text-xs flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-500" />
                      WhatsApp de Cobrança
                    </Label>
                    <Input
                      placeholder="(31) 98888-7777"
                      value={newTenant.phone}
                      onChange={(e) => setNewTenant({ ...newTenant, phone: e.target.value })}
                      className="bg-white border-stone-300 text-stone-900 mt-1 text-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-stone-700 text-xs flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-slate-500" />
                      CPF ou CNPJ (Opcional)
                    </Label>
                    <Input
                      placeholder="00.000.000/0001-00"
                      value={newTenant.cpf_cnpj}
                      onChange={(e) => setNewTenant({ ...newTenant, cpf_cnpj: e.target.value })}
                      className="bg-white border-stone-300 text-stone-900 mt-1 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Bloco de Login do Lojista */}
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-stone-200">
                <div>
                  <Label className="text-stone-700 text-xs">Usuário de Login Admin *</Label>
                  <Input
                    required
                    placeholder="admin"
                    value={newTenant.admin_username}
                    onChange={(e) => setNewTenant({ ...newTenant, admin_username: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 mt-1 font-mono"
                  />
                </div>

                <div>
                  <Label className="text-stone-700 text-xs">Senha de Acesso do Dono *</Label>
                  <Input
                    required
                    type="password"
                    placeholder="Defina uma senha"
                    value={newTenant.admin_password}
                    onChange={(e) => setNewTenant({ ...newTenant, admin_password: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 mt-1"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-200">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="text-stone-500 hover:text-stone-900"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#047857] hover:bg-[#065f46] text-white font-semibold cursor-pointer shadow-sm"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Gerando no Asaas...
                    </>
                  ) : (
                    "Criar Empresa & Gerar Asaas"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Edição de Empresa */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-stone-200 text-stone-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold flex items-center gap-2 text-stone-900">
                  <Pencil className="h-5 w-5 text-sky-600" />
                  Editar Restaurante
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Atualize os dados e acessos de <span className="font-bold text-stone-900">{editingTenant?.name}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-stone-500 hover:text-stone-900 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTenant} className="space-y-4 pt-2">
              <div>
                <Label className="text-stone-700 text-xs">Nome do Restaurante *</Label>
                <Input
                  required
                  placeholder="Ex: Texas Burger & Grill"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="bg-white border-stone-300 text-stone-900 mt-1"
                />
              </div>

              <div>
                <Label className="text-stone-700 text-xs">Slug da URL (Endereço do Cardápio) *</Label>
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-slate-500 text-xs font-mono">seusaas.com/</span>
                  <Input
                    required
                    placeholder="texas-grill"
                    value={editForm.slug}
                    onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 font-mono text-sm"
                  />
                  <span className="text-slate-500 text-xs font-mono">/menu</span>
                </div>
              </div>

              <div>
                <Label className="text-stone-700 text-xs">Plano de Assinatura</Label>
                <Select
                  value={editForm.plan}
                  onValueChange={(val) => setEditForm({ ...editForm, plan: val })}
                >
                  <SelectTrigger className="bg-white border-stone-300 text-stone-900 mt-1">
                    <SelectValue placeholder="Selecione o plano" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-stone-300 text-stone-900">
                    <SelectItem value="showcase">👁️ Visual (Cardápio Digital sem Pedidos)</SelectItem>
                    <SelectItem value="table">🍽️ Autoatendimento (QR Code Mesas & KDS)</SelectItem>
                    <SelectItem value="basic">✨ Plano Completo (Delivery, Balcão, Mesas & KDS)</SelectItem>
                    <SelectItem value="custom">👑 Personalizado (Front-End Exclusivo)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Valor da Mensalidade Editável */}
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-stone-700 text-xs font-bold">Valor da Mensalidade (R$) *</Label>
                  <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Cobrança Asaas
                  </span>
                </div>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-stone-500">R$</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="89.00"
                    value={editForm.monthly_price}
                    onChange={(e) => setEditForm({ ...editForm, monthly_price: e.target.value })}
                    className="bg-white border-stone-300 text-stone-900 pl-10 font-mono font-bold text-base h-10 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Reajuste o valor da mensalidade deste cliente conforme sua negociação.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-stone-700 text-xs flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                    Template do Cardápio
                  </Label>
                  {editForm.custom_template && editForm.custom_template !== "default" ? (
                    <Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700 text-[10px]">
                      Front-End VIP Ativo
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-stone-500 text-[10px]">
                      Padrão Oficial
                    </Badge>
                  )}
                </div>
                <select
                  value={editForm.custom_template || "default"}
                  onChange={(e) => setEditForm({ ...editForm, custom_template: e.target.value })}
                  className="w-full mt-1.5 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 text-xs focus:outline-hidden focus:border-rose-500"
                >
                  {availableTemplates.map((tmpl) => (
                    <option key={tmpl.id} value={tmpl.id}>
                      {tmpl.name} {tmpl.badge ? `(${tmpl.badge})` : ""}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {editForm.custom_template && editForm.custom_template !== "default"
                    ? "Este cliente carregará o front-end exclusivo cadastrado no código."
                    : "Se nenhum template customizado for escolhido, carrega o cardápio padrão sem interrupção de vendas."}
                </p>
              </div>

              <div>
                <Label className="text-stone-700 text-xs">Foto do Restaurante / Logo (URL da Imagem)</Label>
                <Input
                  placeholder="https://exemplo.com/minha-foto.png (ou deixe vazio para sem logo)"
                  value={editForm.logo_url}
                  onChange={(e) => setEditForm({ ...editForm, logo_url: e.target.value })}
                  className="bg-white border-stone-300 text-stone-900 mt-1 text-xs"
                />
                {editForm.logo_url && (
                  <div className="mt-2 flex items-center gap-2">
                    <img
                      src={editForm.logo_url}
                      alt="Prévia"
                      className="h-10 w-10 rounded-lg object-cover border border-stone-200 bg-stone-50"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                    <span className="text-[11px] text-stone-500">Prévia do logo da empresa</span>
                  </div>
                )}
              </div>

              {/* Canais de Atendimento */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                <Label className="text-stone-700 text-xs font-bold uppercase tracking-wider block">
                  Canais de Atendimento do Cardápio
                </Label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-emerald-300">
                    <input
                      type="checkbox"
                      checked={editForm.accepts_delivery !== false}
                      onChange={(e) => setEditForm({ ...editForm, accepts_delivery: e.target.checked })}
                      className="accent-emerald-600 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🛵 Delivery</p>
                      <p className="text-[10px] text-stone-500">Entrega no endereço</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-emerald-300">
                    <input
                      type="checkbox"
                      checked={editForm.accepts_takeaway !== false}
                      onChange={(e) => setEditForm({ ...editForm, accepts_takeaway: e.target.checked })}
                      className="accent-emerald-600 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🛍️ Retirada</p>
                      <p className="text-[10px] text-stone-500">Busca no balcão</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-white cursor-pointer hover:border-emerald-300">
                    <input
                      type="checkbox"
                      checked={editForm.accepts_dine_in !== false}
                      onChange={(e) => setEditForm({ ...editForm, accepts_dine_in: e.target.checked })}
                      className="accent-emerald-600 h-4 w-4 rounded"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-stone-900">🍽️ Salão & Mesas</p>
                      <p className="text-[10px] text-stone-500">Consumo no local</p>
                    </div>
                  </label>
                </div>

                <div className="mt-3 pt-3 border-t border-stone-200">
                  <Label className="text-stone-700 text-xs font-semibold block mb-1">
                    Virada do Dia Comercial (Corte da Madrugada)
                  </Label>
                  <select
                    value={editForm.business_day_cutoff_time || "04:00"}
                    onChange={(e) => setEditForm({ ...editForm, business_day_cutoff_time: e.target.value })}
                    className="w-full h-9 px-3 bg-white border border-stone-300 rounded-md text-stone-900 text-xs focus:outline-hidden focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="04:00">04:00 (Padrão Recomendado - Bares e Deliveries)</option>
                    <option value="05:00">05:00 (Madrugada Estendida)</option>
                    <option value="06:00">06:00 (Casas Noturnas e Baladas)</option>
                    <option value="00:00">00:00 (Meia-noite - Lojas Diurnas)</option>
                  </select>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Pedidos antes desse horário na madrugada pertencem ao dia anterior nos relatórios.
                  </p>
                </div>
              </div>

              {/* Contato & Cobrança */}
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
                <div>
                  <Label className="text-stone-700 text-xs font-bold uppercase tracking-wider block">
                    E-mail do Lojista, Contato & Cobrança
                  </Label>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    O e-mail abaixo fica vinculado ao login (recuperação de senha) e às faturas do Asaas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-stone-700 text-xs">E-mail (Acesso, Senha & Asaas)</Label>
                    <Input
                      type="email"
                      placeholder="dono@lojista.com"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="bg-white border-stone-300 text-stone-900 mt-1 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="text-stone-700 text-xs">WhatsApp de Cobrança</Label>
                    <Input
                      placeholder="(31) 98888-7777"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      className="bg-white border-stone-300 text-stone-900 mt-1 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-stone-700 text-xs">CPF ou CNPJ</Label>
                    <Input
                      placeholder="00.000.000/0001-00"
                      value={editForm.cpf_cnpj}
                      onChange={(e) => setEditForm({ ...editForm, cpf_cnpj: e.target.value })}
                      className="bg-white border-stone-300 text-stone-900 mt-1 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="text-stone-700 text-xs">Status da Assinatura</Label>
                    <select
                      value={editForm.subscription_status || "pending"}
                      onChange={(e) => setEditForm({ ...editForm, subscription_status: e.target.value })}
                      className="w-full mt-1 px-3 py-2 h-9 bg-white border border-stone-300 rounded-md text-stone-900 text-xs focus:outline-hidden focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="active">🟢 Em dia (Ativa)</option>
                      <option value="pending">🟡 Pagamento Pendente</option>
                      <option value="overdue">🔴 Fatura Vencida</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-stone-700">Acesso do Dono (Usuário e Senha)</p>
                    <p className="text-[11px] text-stone-500">
                      Só ative se quiser redefinir o login/senha principal da loja.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const next = !showEditCredentials;
                      setShowEditCredentials(next);
                      if (!next) {
                        setEditForm((prev) => ({
                          ...prev,
                          admin_username: editingTenant?.admin_username || "admin",
                          admin_password: "",
                        }));
                      }
                    }}
                    className="h-8 text-xs border-stone-300 text-stone-700 cursor-pointer shrink-0"
                  >
                    {showEditCredentials ? "Manter acesso atual" : "Redefinir acesso"}
                  </Button>
                </div>

                {showEditCredentials && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div>
                      <Label className="text-stone-700 text-xs">Usuário de Acesso do Dono</Label>
                      <Input
                        placeholder="admin"
                        autoComplete="off"
                        value={editForm.admin_username}
                        onChange={(e) => setEditForm({ ...editForm, admin_username: e.target.value })}
                        className="bg-white border-stone-300 text-stone-900 mt-1"
                      />
                    </div>

                    <div>
                      <Label className="text-stone-700 text-xs">Nova Senha (Opcional)</Label>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        placeholder="Deixe vazio p/ manter"
                        value={editForm.admin_password}
                        onChange={(e) => setEditForm({ ...editForm, admin_password: e.target.value })}
                        className="bg-white border-stone-300 text-stone-900 mt-1"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-200">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsEditModalOpen(false)}
                  className="text-stone-500 hover:text-stone-900"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar Alterações"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Exclusão de Empresa */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-rose-200 text-stone-900 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Excluir Restaurante
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Tem certeza que deseja excluir <span className="font-bold text-rose-600">{deletingTenant?.name}</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-xl text-xs text-rose-800 leading-relaxed">
              ⚠️ <strong>Ação permanente:</strong> Isso apagará definitivamente o cardápio, pedidos, produtos, categorias, clientes e credenciais deste restaurante.
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
              <Button
                type="button"
                variant="ghost"
                disabled={isDeleting}
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteTenant}
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  "Excluir Definitivamente"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
