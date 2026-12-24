import React, { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appConfirm } from "@/components/ui/ConfirmDialogHost";
import { 
  User as UserIcon, 
  LogOut, 
  MapPin, 
  Trash2, 
  Edit2, 
  Ticket, 
  ShoppingBag, 
  PhoneCall, 
  Pencil, 
  Check, 
  X, 
  Loader2, 
  Copy,
  Plus,
  ChevronRight,
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
  Coins,
  Sparkles,
  Smartphone,
  Calendar,
  Repeat
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { User, getStoredCustomerToken } from "@/entities/User";
import { UserAddress } from "@/entities/UserAddress";
import { Coupon } from "@/entities/Coupon";
import { CouponUsage } from "@/entities/CouponUsage";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { sendWhatsAppOtp, verifyWhatsAppOtp } from "@/services/whatsappOtpService";
import { useTenant } from "@/lib/TenantContext";
import { getActiveTenantId } from "@/entities/storage";
import { fetchCustomerAddresses } from "./OrderModal";
import { getCouponDisplayInfo } from "@/utils/couponDisplay";

function AddressForm({ address, onSave, onCancel, dark = false }) {
  const [formData, setFormData] = useState(
    address || { name: "", cep: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "" }
  );
  const [isFetchingCep, setIsFetchingCep] = useState(false);

  const handleInputChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleCepChange = async (e) => {
    const cep = e.target.value.replace(/\D/g, '');
    setFormData(prev => ({ ...prev, cep }));

    if (cep.length === 8) {
      setIsFetchingCep(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const data = await response.json();
        if (!data.erro) {
          setFormData(prev => ({
            ...prev,
            street: data.logradouro || prev.street,
            neighborhood: data.bairro || prev.neighborhood,
            city: data.localidade || prev.city,
            state: data.uf || prev.state,
          }));
        }
      } catch (error) {
        console.error("Erro ao buscar CEP:", error);
      } finally {
        setIsFetchingCep(false);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 p-4.5 rounded-2xl border transition-all ${
      dark 
        ? "bg-stone-900/90 border-stone-800 text-stone-100" 
        : "bg-[#F7F9F8] border-[#E5EAE7] text-[#171717] shadow-xs"
    }`}>
      <h4 className={`font-black text-base ${dark ? "text-white" : "text-[#171717]"}`}>
        {address ? 'Editar Endereço' : 'Novo Endereço'}
      </h4>
      
      <div className="space-y-3">
        <div>
          <Label htmlFor="name" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
            Identificação do endereço
          </Label>
          <Input 
            id="name" 
            value={formData.name} 
            onChange={handleInputChange} 
            placeholder="Ex: Casa, Trabalho"
            required 
            className={`mt-1 rounded-xl text-sm ${
              dark 
                ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
            }`}
          />
        </div>
        
        <div>
          <Label htmlFor="cep" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
            CEP
          </Label>
          <Input 
            id="cep" 
            value={formData.cep} 
            onChange={handleCepChange} 
            placeholder="00000-000"
            required 
            className={`mt-1 rounded-xl text-sm ${
              dark 
                ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
            }`}
          />
        </div>
        
        <div>
          <Label htmlFor="street" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
            Rua / Logradouro
          </Label>
          <Input 
            id="street" 
            value={formData.street} 
            onChange={handleInputChange} 
            required 
            disabled={isFetchingCep} 
            className={`mt-1 rounded-xl text-sm ${
              dark 
                ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
            }`}
          />
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="number" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
              Número
            </Label>
            <Input 
              id="number" 
              value={formData.number} 
              onChange={handleInputChange} 
              placeholder="123"
              required 
              className={`mt-1 rounded-xl text-sm ${
                dark 
                  ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                  : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
              }`}
            />
          </div>
          <div>
            <Label htmlFor="complement" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
              Complemento
            </Label>
            <Input 
              id="complement" 
              value={formData.complement} 
              onChange={handleInputChange} 
              placeholder="Apto 45"
              className={`mt-1 rounded-xl text-sm ${
                dark 
                  ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                  : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
              }`}
            />
          </div>
        </div>
        
        <div>
          <Label htmlFor="neighborhood" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
            Bairro
          </Label>
          <Input 
            id="neighborhood" 
            value={formData.neighborhood} 
            onChange={handleInputChange} 
            required 
            disabled={isFetchingCep} 
            className={`mt-1 rounded-xl text-sm ${
              dark 
                ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
            }`}
          />
        </div>
        
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <Label htmlFor="city" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
              Cidade
            </Label>
            <Input 
              id="city" 
              value={formData.city} 
              onChange={handleInputChange} 
              required 
              disabled={isFetchingCep} 
              className={`mt-1 rounded-xl text-sm ${
                dark 
                  ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                  : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
              }`}
            />
          </div>
          <div>
            <Label htmlFor="state" className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-stone-400" : "text-stone-600"}`}>
              UF
            </Label>
            <Input 
              id="state" 
              value={formData.state} 
              onChange={handleInputChange} 
              maxLength="2"
              placeholder="MG"
              required 
              disabled={isFetchingCep} 
              className={`mt-1 rounded-xl uppercase text-sm ${
                dark 
                  ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-500" 
                  : "bg-white border-stone-200 text-[#171717] placeholder:text-stone-400 focus-visible:ring-[#047857]"
              }`}
            />
          </div>
        </div>
      </div>
      
      <div className="flex gap-2 justify-end pt-2">
        <Button 
          type="button" 
          variant="outline" 
          onClick={onCancel} 
          className={`rounded-xl text-xs font-bold ${
            dark 
              ? "bg-stone-950 border-stone-800 text-stone-300 hover:bg-stone-800" 
              : "bg-white border-stone-200 text-stone-700 hover:bg-stone-100"
          }`}
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          className={`rounded-xl text-xs font-bold ${
            dark 
              ? "bg-red-600 hover:bg-red-500 text-white" 
              : "bg-[#047857] hover:bg-[#065f46] text-white shadow-sm"
          }`}
        >
          Salvar endereço
        </Button>
      </div>
    </form>
  );
}

export default function UserProfileSheet({ dark = false, trigger, open, onOpenChange, tenantId: propTenantId, isDemo = false }) {
  const { tenant } = useTenant();
  const activeTenantId = propTenantId || tenant?.id || getActiveTenantId();
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponUsages, setCouponUsages] = useState([]);
  const [cashbackData, setCashbackData] = useState(null);
  const [isEditingAddress, setIsEditingAddress] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  
  const [phoneInput, setPhoneInput] = useState("");
  const [isConfirmingPhone, setIsConfirmingPhone] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [authStep, setAuthStep] = useState("phone"); // 'phone' | 'code' | 'name'
  const [otpCode, setOtpCode] = useState("");
  const [verifiedUser, setVerifiedUser] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSubmittingPhone, setIsSubmittingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState("");

  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  // Escada suave de reenvio de SMS (anti-spam equilibrado)
  const getCooldownByAttempt = (attemptCount) => {
    if (attemptCount <= 1) return 45;
    if (attemptCount === 2) return 60;
    if (attemptCount === 3) return 60;
    return 90;
  };

  const formatCooldown = (seconds) => {
    if (seconds >= 3600) {
      const h = Math.floor(seconds / 3600);
      const m = Math.floor((seconds % 3600) / 60);
      return `${h}h ${String(m).padStart(2, "0")}m`;
    }
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const getStoredOtpState = (phoneDigits) => {
    try {
      const raw = localStorage.getItem(`pedemuleke_otp_rate_${phoneDigits}`);
      if (!raw) return { attempts: 0, cooldownUntil: 0 };
      return JSON.parse(raw);
    } catch {
      return { attempts: 0, cooldownUntil: 0 };
    }
  };

  const saveOtpState = (phoneDigits, attempts, cooldownSeconds) => {
    try {
      const cooldownUntil = Date.now() + cooldownSeconds * 1000;
      localStorage.setItem(
        `pedemuleke_otp_rate_${phoneDigits}`,
        JSON.stringify({ attempts, cooldownUntil })
      );
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadUserData();
  }, [open]);

  useEffect(() => {
    let timer;
    if (resendCooldown > 0) {
      timer = setInterval(() => setResendCooldown(prev => (prev > 0 ? prev - 1 : 0)), 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const formatPhone = (value) => {
    const raw = value.replace(/\D/g, "").slice(0, 11);
    if (raw.length <= 2) return raw.length > 0 ? `(${raw}` : "";
    if (raw.length <= 7) return `(${raw.slice(0, 2)}) ${raw.slice(2)}`;
    return `(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`;
  };

  const loadUserData = async () => {
    try {
      let userData = await User.me();
      
      if (!userData) {
        setUser(null);
        setAddresses([]);
        setAvailableCoupons([]);
        return;
      }

      if (!userData.full_name || userData.full_name === "Cliente") {
        const cleanPhone = (userData.phone || "").replace(/\D/g, "");
        let recoveredName = "";

        try {
          const guestInfo = JSON.parse(localStorage.getItem("vrumburguer_guest_info") || "{}");
          if (guestInfo.customer_name && guestInfo.customer_name !== "Cliente") {
            recoveredName = guestInfo.customer_name.trim();
          }
        } catch {}

        if (!recoveredName && cleanPhone) {
          try {
            if (isSupabaseConfigured() && supabase) {
              const { data: orderData } = await supabase
                .from("orders")
                .select("customer_name")
                .ilike("customer_phone", `%${cleanPhone.slice(-8)}%`)
                .neq("customer_name", "Cliente")
                .order("created_date", { ascending: false })
                .limit(1);
              if (orderData && orderData[0]?.customer_name) {
                recoveredName = orderData[0].customer_name.trim();
              }
            }
          } catch {}
        }

        if (recoveredName) {
          userData = { ...userData, full_name: recoveredName };
          try {
            await User.update(userData.id, { full_name: recoveredName });
            if (typeof window !== "undefined") {
              localStorage.setItem("vrumburguer_current_user", JSON.stringify(userData));
            }
          } catch {}
        }
      }

      setUser(userData);
      
      const cleanPhone = (userData.phone || "").replace(/\D/g, "");
      let userAddresses = [];
      let allCoupons = [];
      let usages = [];

      try {
        const [userAddrs, couponsRes, usagesRes] = await Promise.all([
          fetchCustomerAddresses(userData.phone, userData.email),
          Coupon.filter({ active: true }).catch(() => []),
          CouponUsage.list().catch(() => [])
        ]);
        userAddresses = Array.isArray(userAddrs) ? userAddrs : [];
        allCoupons = Array.isArray(couponsRes) ? couponsRes : [];
        usages = Array.isArray(usagesRes) ? usagesRes : [];
      } catch (addrErr) {
        console.warn("Erro ao buscar endereços do usuário:", addrErr);
      }
      
      setAddresses(userAddresses);
      setCouponUsages(usages || []);

      const now = new Date();
      const validCoupons = (allCoupons || []).filter(coupon => {
        const isExpired = coupon.end_date && new Date(coupon.end_date) < now;
        const hasStarted = coupon.start_date ? new Date(coupon.start_date) <= now : true;
        return hasStarted && !isExpired;
      });
      setAvailableCoupons(validCoupons);

      // Carrega saldo de cashback do cliente nesta loja apenas se o programa estiver ativo
      if (cleanPhone && tenant?.cashback_enabled === true) {
        try {
          const tenantIdForCashback = activeTenantId;
          if (isSupabaseConfigured() && supabase && tenantIdForCashback) {
            const { data: cbData, error: cbErr } = await supabase.rpc("get_customer_cashback_balance", {
              p_tenant_id: tenantIdForCashback,
              p_phone: cleanPhone
            });
            if (!cbErr && cbData) {
              setCashbackData(cbData);
            }
          }
        } catch (cbErr) {
          console.warn("Erro ao buscar cashback no perfil:", cbErr);
        }
      } else {
        setCashbackData(null);
      }

    } catch (_error) {
      setUser(null);
      setAddresses([]);
      setCashbackData(null);
    }
  };

  const handlePhoneInputChange = async (value) => {
    const formatted = formatPhone(value);
    setPhoneInput(formatted);
    setPhoneError("");

    const clean = formatted.replace(/\D/g, "");
    if (clean.length === 11) {
      try {
        let foundName = "";
        try {
          const guestInfo = JSON.parse(localStorage.getItem("vrumburguer_guest_info") || "{}");
          if (guestInfo.customer_phone?.replace(/\D/g, '') === clean && guestInfo.customer_name) {
            foundName = guestInfo.customer_name;
          }
        } catch {}

        if (foundName) {
          setNameInput(foundName);
        }
      } catch {}
    }
  };

  const handlePhoneSubmit = (e) => {
    e?.preventDefault();
    const clean = phoneInput.replace(/\D/g, "");
    if (clean.length < 10) {
      setPhoneError("Digite um número de celular válido com DDD.");
      return;
    }

    const stored = getStoredOtpState(clean);
    if (stored.cooldownUntil > Date.now()) {
      const remainingSecs = Math.ceil((stored.cooldownUntil - Date.now()) / 1000);
      setResendCooldown(remainingSecs);
      setPhoneError(`Aguarde ${formatCooldown(remainingSecs)} antes de solicitar um novo código.`);
      return;
    }

    setPhoneError("");
    setIsConfirmingPhone(true);
  };

  const handleSendOtp = async () => {
    const clean = phoneInput.replace(/\D/g, "");
    if (clean.length < 10) {
      setPhoneError("Digite um número de celular válido com DDD.");
      return;
    }

    const stored = getStoredOtpState(clean);
    if (stored.cooldownUntil > Date.now()) {
      const remainingSecs = Math.ceil((stored.cooldownUntil - Date.now()) / 1000);
      setResendCooldown(remainingSecs);
      setPhoneError(`Aguarde ${formatCooldown(remainingSecs)} antes de solicitar um novo código.`);
      setIsConfirmingPhone(false);
      return;
    }

    setPhoneError("");
    setIsSubmittingPhone(true);
    try {
      const res = await sendWhatsAppOtp({ phone: clean, fullName: "" });
      if (res.success) {
        const nextAttempt = (stored.attempts || 0) + 1;
        const cooldownSecs = getCooldownByAttempt(nextAttempt);
        saveOtpState(clean, nextAttempt, cooldownSecs);
        setResendCooldown(cooldownSecs);

        setIsConfirmingPhone(false);
        setAuthStep("code");
        toast.success("Código de confirmação enviado via SMS.");
      } else {
        if (res.rate_limited && res.wait_seconds) {
          const waitSecs = Number(res.wait_seconds);
          saveOtpState(clean, (stored.attempts || 1) + 1, waitSecs);
          setResendCooldown(waitSecs);
        }
        setIsConfirmingPhone(false);
        setPhoneError(res.error || "Erro ao enviar código por SMS.");
      }
    } catch (_err) {
      setIsConfirmingPhone(false);
      setPhoneError("Erro ao se conectar ao serviço de envio de SMS.");
    } finally {
      setIsSubmittingPhone(false);
    }
  };

  const handleVerifyOtp = async (codeToVerify) => {
    const rawCode = typeof codeToVerify === "string" ? codeToVerify : otpCode;
    const cleanCode = rawCode.replace(/\D/g, "").slice(0, 6);
    if (cleanCode.length < 4) {
      setPhoneError("Digite o código de 6 dígitos recebido.");
      return;
    }
    setPhoneError("");
    setIsSubmittingPhone(true);
    try {
      const clean = phoneInput.replace(/\D/g, "");
      const res = await verifyWhatsAppOtp({
        phone: clean,
        code: cleanCode,
        fullName: ""
      });
      if (res.success && res.user) {
        // Reseta o cooldown e o histórico anti-spam após validação com sucesso
        try {
          localStorage.removeItem(`pedemuleke_otp_rate_${clean}`);
        } catch {}
        setResendCooldown(0);

        // Se o cliente já possui nome no cadastro:
        if (res.user.full_name && res.user.full_name !== "Cliente") {
          setUser(res.user);
          const firstName = res.user.full_name.split(" ")[0];
          toast.success(`Olá, ${firstName}!`);
          setAuthStep("phone");
          setOtpCode("");
          try {
            window.dispatchEvent(new CustomEvent("customer_auth_changed", { detail: res.user }));
            window.dispatchEvent(new CustomEvent("customer_address_changed"));
          } catch {}
          loadUserData();
        } else {
          // Cliente novo (primeiro acesso): etapa para coletar o nome
          setVerifiedUser(res.user);
          setAuthStep("name");
        }
      } else {
        setPhoneError(res.error || "Código incorreto ou expirado.");
      }
    } catch (_err) {
      setPhoneError("Erro ao validar código.");
    } finally {
      setIsSubmittingPhone(false);
    }
  };

  const handleSaveNewCustomerName = async (e) => {
    e?.preventDefault();
    const cleanName = nameInput.trim();
    if (cleanName.length < 2) {
      setPhoneError("Por favor, informe seu nome completo.");
      return;
    }

    setIsSubmittingPhone(true);
    setPhoneError("");
    try {
      const updatedUser = {
        ...verifiedUser,
        full_name: cleanName,
      };

      if (isSupabaseConfigured() && supabase && verifiedUser?.id) {
        await supabase
          .from("customers")
          .update({ full_name: cleanName, updated_date: new Date().toISOString() })
          .eq("id", verifiedUser.id);
      }

      await User.login(updatedUser);

      setUser(updatedUser);
      const firstName = cleanName.split(" ")[0];
      toast.success(`Cadastro concluído. Bem-vindo(a), ${firstName}!`);
      setAuthStep("phone");
      setOtpCode("");
      setNameInput("");
      setVerifiedUser(null);
      try {
        window.dispatchEvent(new CustomEvent("customer_auth_changed", { detail: updatedUser }));
        window.dispatchEvent(new CustomEvent("customer_address_changed"));
      } catch {}
      loadUserData();
    } catch (_err) {
      setPhoneError("Erro ao salvar seu nome. Tente novamente.");
    } finally {
      setIsSubmittingPhone(false);
    }
  };

  const handleLogout = async () => {
    await User.logout();
    setUser(null);
    setAddresses([]);
    setAvailableCoupons([]);
    setPhoneInput("");
    setNameInput("");
    try {
      localStorage.removeItem("vrumburguer_last_address");
      window.dispatchEvent(new CustomEvent("customer_auth_changed", { detail: null }));
      window.dispatchEvent(new CustomEvent("customer_address_changed", { detail: null }));
    } catch {}
    window.location.reload();
  };

  const handleSaveName = async (e) => {
    e?.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) {
      toast.error("O nome não pode ficar vazio.");
      return;
    }

    setIsSavingName(true);
    try {
      const phoneToUse = user?.phone || localStorage.getItem("vrumburguer_customer_phone") || "";

      if (phoneToUse && isSupabaseConfigured() && supabase) {
        await supabase.rpc("update_customer_name_by_phone", {
          p_phone: phoneToUse,
          p_new_name: cleanName
        });
      } else if (user?.id) {
        await User.update(user.id, { full_name: cleanName });
      }

      const updatedUser = { ...user, full_name: cleanName };
      setUser(updatedUser);

      if (typeof window !== "undefined") {
        localStorage.setItem("vrumburguer_current_user", JSON.stringify(updatedUser));
        try {
          const guestInfo = JSON.parse(localStorage.getItem("vrumburguer_guest_info") || "{}");
          localStorage.setItem("vrumburguer_guest_info", JSON.stringify({ ...guestInfo, customer_name: cleanName }));
        } catch {}
      }

      toast.success("Nome atualizado com sucesso!");
      setIsEditingName(false);
    } catch (_err) {
      console.error("Erro ao salvar nome:", _err);
      toast.error("Erro ao atualizar nome.");
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSaveAddress = async (addressData) => {
    const phoneToUse = user?.phone || localStorage.getItem("vrumburguer_customer_phone") || "";
    const currentTenantId = activeTenantId;
    const customerToken = user?.customer_token || getStoredCustomerToken() || null;
    let saved = null;
    if (isSupabaseConfigured() && supabase && phoneToUse && currentTenantId) {
      const { data: rpcRes } = await supabase.rpc("save_customer_address", {
        p_tenant_id: currentTenantId,
        p_phone: phoneToUse,
        p_data: {
          ...addressData,
          id: isEditingAddress?.id || null,
          user_email: user?.email || null,
        },
        p_customer_token: customerToken,
      });
      saved = rpcRes?.address || null;
    } else if (isEditingAddress && isEditingAddress.id) {
      saved = await UserAddress.update(isEditingAddress.id, { ...addressData, user_phone: phoneToUse });
    } else {
      saved = await UserAddress.create({ 
        ...addressData, 
        user_email: user?.email,
        user_phone: phoneToUse
      });
    }
    try {
      localStorage.setItem("vrumburguer_last_address", JSON.stringify({ ...addressData, ...(saved || {}) }));
      window.dispatchEvent(new CustomEvent("customer_address_changed", { detail: { ...addressData, ...(saved || {}) } }));
    } catch {}
    setShowAddressForm(false);
    setIsEditingAddress(null);
    loadUserData();
  };

  const handleDeleteAddress = async (addressId) => {
    const ok = await appConfirm({
      title: "Excluir endereço?",
      description: "Tem certeza que deseja excluir este endereço?",
      confirmText: "Excluir",
      variant: "danger",
    });
    if (ok) {
      const phoneToUse = user?.phone || localStorage.getItem("vrumburguer_customer_phone") || "";
      const currentTenantId = activeTenantId;
      const customerToken = user?.customer_token || getStoredCustomerToken() || null;
      if (isSupabaseConfigured() && supabase && phoneToUse && currentTenantId) {
        await supabase.rpc("delete_customer_address", {
          p_tenant_id: currentTenantId,
          p_phone: phoneToUse,
          p_address_id: addressId,
          p_customer_token: customerToken,
        });
      }
      try {
        await UserAddress.delete(addressId);
      } catch {}
      try {
        localStorage.removeItem("vrumburguer_last_address");
        window.dispatchEvent(new CustomEvent("customer_address_changed", { detail: null }));
      } catch {}
      setAddresses(prev => prev.filter(a => a.id !== addressId));
      loadUserData();
    }
  };

  return (
    <Sheet 
      {...(open !== undefined ? { open } : {})}
      onOpenChange={(isOpen) => {
        if (onOpenChange) onOpenChange(isOpen);
        if (isOpen) loadUserData();
      }}
    >
      <SheetTrigger asChild>
        {trigger || (
          <button 
            type="button"
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              dark 
                ? "text-stone-300 hover:text-white hover:bg-stone-800/80" 
                : "text-gray-700 hover:text-gray-950 hover:bg-gray-100"
            }`}
            title="Meu Perfil"
          >
            <UserIcon className="w-5 h-5" />
          </button>
        )}
      </SheetTrigger>
      <SheetContent className={`w-full max-w-full sm:max-w-md overflow-y-auto p-4 sm:p-6 scrollbar-hide ${
        dark 
          ? "bg-[#14100e] text-stone-100 border-l border-stone-800" 
          : "bg-white text-[#171717] border-l border-[#E5EAE7]"
      }`}>
        <SheetHeader className={`pb-4 border-b pr-10 text-left ${dark ? "border-stone-800" : "border-[#E5EAE7]"}`}>
          <div>
            <SheetTitle 
              className={`text-xl sm:text-2xl font-black ${dark ? "text-white" : "text-[#171717]"}`}
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              {user ? "Meu Perfil" : "Acessar Conta"}
            </SheetTitle>
            {user && (
              <p className={`text-xs mt-0.5 ${dark ? "text-stone-400" : "text-stone-500"}`}>
                Gerencie seus dados, endereços e benefícios
              </p>
            )}
          </div>
        </SheetHeader>

        <div className="py-6">
          {user ? (
            <div className="space-y-6">
              {/* Card do Usuário Logado */}
              <div className={`p-4 rounded-3xl border transition-all shadow-sm ${
                dark 
                  ? "bg-stone-900/90 border-stone-800" 
                  : "bg-white border-stone-200/90"
              }`}>
                <div className="flex items-center gap-3.5">
                  {/* Avatar Circular */}
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-xl shrink-0 shadow-sm ${
                    dark 
                      ? "bg-emerald-950 border border-emerald-500/40 text-emerald-300" 
                      : "bg-[#0b3827] text-white"
                  }`}>
                    {user.full_name?.charAt(0)?.toUpperCase() || "C"}
                  </div>

                  <div className="min-w-0 flex-1">
                    {isEditingName ? (
                      <form onSubmit={handleSaveName} className="space-y-1.5 py-0.5">
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="Seu nome"
                            autoFocus
                            className="h-8 text-sm rounded-xl px-2.5 bg-white border-stone-200 text-[#171717]"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            disabled={isSavingName}
                            className="h-8 px-2.5 rounded-xl bg-[#047857] hover:bg-[#065f46] text-white cursor-pointer"
                          >
                            {isSavingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditingName(false)}
                            className="h-8 px-2 rounded-xl text-stone-400 hover:text-stone-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className={`font-black text-base truncate ${dark ? "text-white" : "text-stone-900"}`}>
                            {user.full_name || "Cliente"}
                          </span>
                          <button 
                            type="button" 
                            onClick={() => { setNewName(user.full_name || ""); setIsEditingName(true); }}
                            className="text-stone-400 hover:text-stone-700 p-0.5 cursor-pointer shrink-0"
                            title="Editar nome"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mt-1">
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                            dark 
                              ? "bg-emerald-950/70 border border-emerald-500/30 text-emerald-400" 
                              : "bg-[#EBF3EF] border border-[#D1E9DF] text-[#047857]"
                          }`}>
                            <PhoneCall className="w-3 h-3 shrink-0" />
                            <span className="font-mono tracking-tight">{user.phone || "Sem WhatsApp"}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card de Cashback da Loja (somente se ativo na loja) */}
              {tenant?.cashback_enabled === true && Number(cashbackData?.rate ?? tenant?.cashback_rate ?? 0) > 0 && (
                <>
              <div className={`rounded-3xl p-4 sm:p-5 text-white relative overflow-hidden shadow-sm transition-all ${
                dark 
                  ? "bg-gradient-to-br from-[#0c2f21] via-[#082218] to-[#0a2c1e] border border-emerald-900/50" 
                  : "bg-gradient-to-br from-[#123e2c] via-[#0d3424] to-[#0a2c1e] border border-emerald-900/30"
              }`}>
                {/* Marca d'água decorativa % grande */}
                <span className="absolute -right-3 -top-6 text-9xl font-black text-white/[0.04] pointer-events-none select-none">
                  %
                </span>

                <div className="flex items-center justify-between relative z-10">
                  <p className="text-[11px] font-bold tracking-wider text-emerald-300 uppercase flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    CASHBACK DA LOJA
                  </p>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Ativo
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 mt-3 relative z-10">
                  <div className="flex-1 min-w-0 pr-1">
                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                      {Number(cashbackData?.rate ?? tenant?.cashback_rate ?? 5)}% de volta
                    </h2>
                    <p className="text-xs text-emerald-100/80 leading-relaxed mt-1 font-normal">
                      Acumule saldo em cada pedido para usar nas próximas compras.
                    </p>
                  </div>

                  <div className="bg-[#072418]/90 border border-emerald-500/20 rounded-2xl py-2 px-3 text-center min-w-[105px] shrink-0 shadow-inner">
                    <span className="text-[10px] font-medium text-emerald-300/90 block">
                      Saldo acumulado
                    </span>
                    <span className="text-lg sm:text-xl font-black text-white block mt-0.5 whitespace-nowrap">
                      R$ {Number(cashbackData?.balance || 0).toFixed(2).replace('.', ',')}
                    </span>
                    {Number(cashbackData?.balance || 0) > 0 && (
                      <span className="text-[10px] text-emerald-300 font-bold block mt-0.5 whitespace-nowrap">
                        {cashbackData?.expires_at
                          ? (cashbackData?.days_left !== undefined && cashbackData?.days_left !== null
                              ? (cashbackData.days_left <= 0
                                  ? "Expira hoje"
                                  : `Vence em ${cashbackData.days_left} ${cashbackData.days_left === 1 ? 'dia' : 'dias'}`)
                              : `Até ${new Date(cashbackData.expires_at).toLocaleDateString('pt-BR')}`)
                          : "Saldo vitalício"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-[#092b1d]/90 border border-emerald-500/20 rounded-2xl p-2.5 px-3 flex items-center justify-between mt-3.5 relative z-10">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-[#051c13] flex items-center justify-center shrink-0 text-amber-400">
                      <Coins className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[11px] sm:text-xs text-emerald-100 font-medium truncate">
                      O valor cai automaticamente na sua conta
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-300 shrink-0 ml-1" />
                </div>
              </div>

              <Separator className={dark ? "bg-stone-800" : "bg-stone-100"} />
                </>
              )}

              {/* Seção de Endereços */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2">
                    <h3 className={`font-black text-xs uppercase tracking-wider ${dark ? "text-stone-300" : "text-stone-600"}`}>
                      Meus Endereços
                    </h3>
                    {addresses.length > 0 && (
                      <span className={`text-[11px] font-bold px-2 py-0.2 rounded-full ${
                        dark ? "bg-stone-800 text-stone-300" : "bg-[#D1E9DF]/60 text-[#047857]"
                      }`}>
                        {addresses.length}
                      </span>
                    )}
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => { setIsEditingAddress(null); setShowAddressForm(true); }}
                    className={`rounded-xl text-xs font-bold gap-1 cursor-pointer transition-all ${
                      dark 
                        ? "bg-stone-900 border-stone-800 text-stone-200 hover:bg-stone-800" 
                        : "bg-[#047857] hover:bg-[#065f46] text-white border-transparent shadow-xs"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </Button>
                </div>

                {showAddressForm && (
                  <div className="mb-3">
                    <AddressForm 
                      address={isEditingAddress}
                      dark={dark}
                      onSave={handleSaveAddress}
                      onCancel={() => { setShowAddressForm(false); setIsEditingAddress(null); }}
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  {addresses.length === 0 && !showAddressForm && (
                    <div className={`p-6 border border-dashed rounded-2xl text-center ${
                      dark ? "border-stone-800 bg-stone-900/40 text-stone-400" : "border-stone-200 bg-[#F7F9F8] text-stone-500"
                    }`}>
                      <MapPin className="w-6 h-6 mx-auto mb-1.5 opacity-40 text-stone-400" />
                      <p className="text-xs font-bold">Nenhum endereço cadastrado</p>
                      <p className="text-[11px] text-stone-400 mt-0.5">Toque em Adicionar para salvar seu endereço.</p>
                    </div>
                  )}

                  {addresses.map(addr => (
                    <div 
                      key={addr.id} 
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                        dark 
                          ? "bg-stone-900/80 border-stone-800" 
                          : "bg-white border-stone-200/90 hover:border-[#D1E9DF] shadow-2xs hover:shadow-xs"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          dark ? "bg-stone-800 text-emerald-400" : "bg-[#D1E9DF]/60 text-[#047857]"
                        }`}>
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`font-bold text-sm truncate ${dark ? "text-white" : "text-[#171717]"}`}>
                            {addr.name}
                          </p>
                          <p className={`text-xs mt-0.5 leading-snug line-clamp-1 ${dark ? "text-stone-400" : "text-stone-500"}`}>
                            {`${addr.street}, ${addr.number}${addr.complement ? ` (${addr.complement})` : ''} - ${addr.neighborhood}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className={`w-8 h-8 rounded-lg cursor-pointer transition-colors ${
                            dark 
                              ? "text-stone-400 hover:text-white hover:bg-stone-800" 
                              : "text-stone-400 hover:text-[#047857] hover:bg-[#D1E9DF]/40"
                          }`}
                          onClick={() => { setIsEditingAddress(addr); setShowAddressForm(true); }}
                          title="Editar endereço"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className={`w-8 h-8 rounded-lg cursor-pointer transition-colors ${
                            dark 
                              ? "text-stone-400 hover:text-rose-400 hover:bg-rose-950/30" 
                              : "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                          }`}
                          onClick={() => handleDeleteAddress(addr.id)}
                          title="Excluir endereço"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Separator className={dark ? "bg-stone-800" : "bg-stone-100"} />

              {/* Card Branco de Histórico de Pedidos (Conforme Foto 1) */}
              <Link to={createPageUrl("MyOrders")} className="block">
                <div className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 shadow-2xs ${
                  dark 
                    ? "bg-stone-900/90 border-stone-800 hover:bg-stone-850" 
                    : "bg-white border-stone-200/90 hover:bg-stone-50/80"
                }`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      dark ? "bg-stone-800 text-stone-200" : "bg-stone-100 text-stone-800"
                    }`}>
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <p className={`font-bold text-sm leading-tight ${dark ? "text-white" : "text-stone-900"}`}>
                        Ver Histórico de Pedidos
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Acompanhe todos os seus pedidos
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                </div>
              </Link>

              <Separator className={dark ? "bg-stone-800" : "bg-stone-100"} />

              {/* Cupons Disponíveis */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <h3 className={`font-black text-xs uppercase tracking-wider ${dark ? "text-stone-300" : "text-stone-600"}`}>
                    Cupons Disponíveis
                  </h3>
                  {availableCoupons.length > 0 && (
                    <span className={`text-[11px] font-bold px-2 py-0.2 rounded-full ${
                      dark ? "bg-stone-800 text-stone-300" : "bg-[#D1E9DF]/60 text-[#047857]"
                    }`}>
                      {availableCoupons.length}
                    </span>
                  )}
                </div>

                {availableCoupons.length > 0 ? (
                  <div className="space-y-3">
                    {availableCoupons.map(coupon => {
                      const cleanPhone = (user?.phone || "").replace(/\D/g, "");
                      const userUsageCount = couponUsages.filter(u => {
                        if (u.coupon_id !== coupon.id) return false;
                        const uEmail = String(u.user_email || "");
                        const matchesPhone = cleanPhone && cleanPhone.length >= 8 && uEmail.includes(cleanPhone.slice(-8));
                        const matchesEmail = user?.email && uEmail.toLowerCase().includes(user.email.toLowerCase());
                        return matchesPhone || matchesEmail;
                      }).length;
                      const isUsedUp = coupon.usage_limit && userUsageCount >= coupon.usage_limit;
                      const isExpired = coupon.end_date && new Date(coupon.end_date) < new Date();
                      const canUse = !isUsedUp && !isExpired;
                      const info = getCouponDisplayInfo(coupon, userUsageCount);
                      
                      return (
                        <div 
                          key={coupon.id} 
                          className={`p-3.5 border rounded-2xl transition-all space-y-3 ${
                            dark
                              ? (canUse ? 'border-red-500/40 bg-stone-900/90' : 'border-stone-800 bg-stone-950/80 opacity-75')
                              : (canUse 
                                  ? 'border-emerald-200 hover:border-[#047857] bg-white shadow-2xs hover:shadow-xs' 
                                  : 'border-stone-200 bg-stone-50/90 opacity-80')
                          }`}
                        >
                          {/* Cabeçalho: Ícone + Nome + Ação / Status */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                dark
                                  ? (canUse ? "bg-stone-800 text-red-400" : "bg-stone-900 text-stone-500")
                                  : (canUse ? "bg-emerald-50 text-[#047857] border border-emerald-100" : "bg-stone-200/70 text-stone-500")
                              }`}>
                                <Ticket className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className={`font-black text-sm leading-tight truncate ${
                                  dark ? (canUse ? 'text-white' : 'text-stone-400') : (canUse ? 'text-stone-900' : 'text-stone-500')
                                }`}>
                                  {coupon.name}
                                </p>
                                {coupon.description && (
                                  <p className={`text-[11px] mt-0.5 line-clamp-2 leading-snug ${dark ? "text-stone-400" : "text-stone-500"}`}>
                                    {coupon.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            {canUse ? (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => {
                                  navigator.clipboard.writeText(coupon.code);
                                  toast.success('Cupom ' + coupon.code + ' copiado!');
                                }}
                                className={`flex items-center gap-1.5 shrink-0 rounded-xl text-xs font-black h-8 px-3 cursor-pointer transition-all ${
                                  dark 
                                    ? "bg-stone-950 border-stone-800 text-stone-200 hover:text-white hover:bg-stone-800" 
                                    : "bg-[#047857] hover:bg-[#065f46] text-white border-transparent shadow-xs"
                                }`}
                              >
                                <Copy className="w-3 h-3"/>
                                <span>{coupon.code}</span>
                              </Button>
                            ) : (
                              <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg border ${
                                isExpired
                                  ? (dark ? "bg-rose-950/60 border-rose-800 text-rose-300" : "bg-rose-50 border-rose-200 text-rose-700")
                                  : (dark ? "bg-stone-800 border-stone-700 text-stone-300" : "bg-stone-200/70 border-stone-300 text-stone-600")
                              }`}>
                                {isExpired ? "Expirado" : "Já utilizado"}
                              </span>
                            )}
                          </div>

                          {/* Linha de Benefício e Escopo (largura total, sem apertar) */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`inline-flex items-center font-black text-xs px-2.5 py-0.5 rounded-lg ${
                              dark 
                                ? (canUse ? "bg-red-950/80 border border-red-500/40 text-red-400" : "bg-stone-800 text-stone-400")
                                : (canUse ? "bg-emerald-50 border border-emerald-200 text-[#047857]" : "bg-stone-200/80 text-stone-600")
                            }`}>
                              {info.discountLabel}
                            </span>
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${
                              dark ? "bg-stone-800/80 border-stone-700 text-stone-300" : "bg-stone-100/80 border-stone-200 text-stone-600"
                            }`}>
                              {info.discountTypeLabel}
                            </span>
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${
                              dark ? "bg-stone-800/80 border-stone-700 text-stone-300" : "bg-stone-100/80 border-stone-200 text-stone-600"
                            }`}>
                              {info.scopeLabel}
                            </span>
                          </div>

                          {/* Rodapé estruturado de Regras */}
                          <div className={`pt-2.5 border-t border-dashed space-y-1.5 text-[11px] ${
                            dark ? "border-stone-800 text-stone-400" : "border-stone-200 text-stone-600"
                          }`}>
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 shrink-0 opacity-70" />
                              <span>{info.validityLabel}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className={`flex items-center gap-1.5 font-semibold ${
                                isUsedUp
                                  ? (dark ? "text-stone-400" : "text-stone-500")
                                  : (dark ? "text-emerald-400" : "text-[#047857]")
                              }`}>
                                <Repeat className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                <span>{info.usageLabel}</span>
                              </div>
                              {info.minOrderLabel && (
                                <span className={`font-medium ${dark ? "text-stone-400" : "text-stone-500"}`}>
                                  {info.minOrderLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className={`text-xs text-center py-4 ${dark ? "text-stone-500" : "text-stone-400"}`}>
                    Nenhum cupom disponível no momento.
                  </p>
                )}
              </div>
              
              <Separator className={dark ? "bg-stone-800" : "bg-stone-100"} />

              <Button 
                onClick={handleLogout} 
                variant="outline" 
                className={`w-full font-bold rounded-2xl h-11 text-xs cursor-pointer transition-all flex items-center justify-center gap-2 ${
                  dark 
                    ? "bg-stone-900/80 hover:bg-rose-950/40 hover:text-rose-400 border border-stone-800 text-stone-400" 
                    : "bg-white hover:bg-rose-50 border border-stone-200 hover:border-rose-200 text-stone-600 hover:text-rose-600 shadow-2xs"
                }`}
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da Conta</span>
              </Button>
            </div>
          ) : isDemo ? (
            <div className="space-y-4 text-center py-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto border ${
                dark
                  ? "bg-stone-800 border-stone-700 text-emerald-400"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}>
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`font-bold text-lg tracking-tight ${dark ? "text-white" : "text-stone-900"}`}>
                  Modo Demonstração
                </h3>
                <p className={`text-xs mt-1.5 leading-relaxed max-w-[290px] mx-auto ${dark ? "text-stone-400" : "text-stone-500"}`}>
                  O acesso de cliente via SMS fica desativado nesta loja modelo. Crie sua loja grátis para testar o login, cashback e histórico de pedidos com seus clientes.
                </p>
              </div>
              <a
                href="/login?signup=1"
                className="w-full h-11 rounded-xl bg-[#00d16a] hover:bg-[#00e274] text-[#001222] font-bold text-sm inline-flex items-center justify-center transition-colors"
              >
                Criar minha loja grátis
              </a>
            </div>
          ) : (
            /* Formulário de Autenticação Executivo via SMS OTP */
            <div className="space-y-4">
              <div className="text-center pb-2">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 border ${
                  dark 
                    ? "bg-stone-800 border-stone-700 text-stone-200" 
                    : "bg-stone-50 border-stone-200 text-stone-700"
                }`}>
                  {authStep === "phone" && <PhoneCall className="w-5 h-5" strokeWidth={1.75} />}
                  {authStep === "code" && <ShieldCheck className="w-5 h-5 text-[#047857]" strokeWidth={1.75} />}
                  {authStep === "name" && <UserIcon className="w-5 h-5 text-[#047857]" strokeWidth={1.75} />}
                </div>

                <h3 
                  className={`font-bold text-lg tracking-tight ${dark ? "text-white" : "text-stone-900"}`}
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                >
                  {authStep === "phone" && "Acessar Conta"}
                  {authStep === "code" && "Confirmar Código"}
                  {authStep === "name" && "Como podemos te chamar?"}
                </h3>

                <p className={`text-xs mt-1 leading-relaxed max-w-[290px] mx-auto ${dark ? "text-stone-400" : "text-stone-500"}`}>
                  {authStep === "phone" && "Informe seu número de celular para receber um código de acesso por SMS."}
                  {authStep === "code" && `Enviamos um código de 6 dígitos via SMS para ${phoneInput}.`}
                  {authStep === "name" && "Informe seu nome para identificação nos seus pedidos e entregas."}
                </p>
              </div>

              {phoneError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {phoneError}
                </div>
              )}

              {/* ETAPA 1: CELULAR APENAS */}
              {authStep === "phone" && (
                isConfirmingPhone ? (
                  <div className={`p-4.5 rounded-2xl border text-center animate-in fade-in zoom-in-95 ${
                    dark 
                      ? "bg-stone-900 border-stone-800 text-stone-100" 
                      : "bg-stone-50/80 border-stone-200 text-stone-900"
                  }`}>
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-2.5 border ${
                      dark 
                        ? "bg-stone-800 border-stone-700 text-stone-200" 
                        : "bg-white border-stone-200 text-stone-700"
                    }`}>
                      <Smartphone className="w-5 h-5 text-[#047857]" strokeWidth={2} />
                    </div>

                    <h4 className={`font-bold text-sm tracking-tight ${dark ? "text-white" : "text-stone-900"}`}>
                      Confirme seu número
                    </h4>

                    <p className={`text-xs mt-1 leading-relaxed max-w-[240px] mx-auto ${dark ? "text-stone-400" : "text-stone-500"}`}>
                      Enviaremos o código SMS de verificação para:
                    </p>

                    <div className={`my-3 px-3 py-2 rounded-xl font-mono font-bold text-base tracking-wide border shadow-2xs ${
                      dark 
                        ? "bg-stone-950 border-stone-800 text-emerald-400" 
                        : "bg-white border-stone-200 text-stone-900"
                    }`}>
                      {phoneInput}
                    </div>

                    <p className={`text-[11px] mb-3.5 ${dark ? "text-stone-400" : "text-stone-500"}`}>
                      O número acima está correto?
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsConfirmingPhone(false)}
                        className={`h-10 rounded-xl text-xs font-semibold cursor-pointer border ${
                          dark
                            ? "bg-stone-800 border-stone-700 text-stone-200 hover:bg-stone-700"
                            : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        Editar
                      </Button>

                      <Button
                        type="button"
                        onClick={() => handleSendOtp()}
                        disabled={isSubmittingPhone}
                        className={`h-10 rounded-xl text-xs font-semibold cursor-pointer shadow-xs flex items-center justify-center gap-1.5 ${
                          dark
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                            : "bg-[#047857] hover:bg-[#065f46] text-white"
                        }`}
                      >
                        {isSubmittingPhone ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Enviando...</span>
                          </>
                        ) : (
                          <span>Sim, enviar SMS</span>
                        )}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handlePhoneSubmit} className="space-y-3.5">
                    <div>
                      <Label 
                        htmlFor="profile-phone" 
                        className={`text-xs font-semibold uppercase tracking-wider ${
                          dark ? "text-stone-300" : "text-stone-600"
                        }`}
                      >
                        Número de Celular
                      </Label>
                      <Input
                        id="profile-phone"
                        type="tel"
                        placeholder="(00) 00000-0000"
                        value={phoneInput}
                        onChange={(e) => {
                          handlePhoneInputChange(e.target.value);
                          if (phoneError) setPhoneError("");
                        }}
                        className={`mt-1.5 rounded-xl h-12 text-base font-medium tracking-wide ${
                          dark 
                            ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-600 focus-visible:ring-emerald-500" 
                            : "bg-stone-50/60 border-stone-200 text-stone-900 placeholder:text-stone-400 focus-visible:ring-[#047857]"
                        }`}
                        required
                        autoFocus
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmittingPhone || resendCooldown > 0}
                      className={`w-full font-semibold h-11 rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        dark 
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white" 
                          : "bg-[#047857] hover:bg-[#065f46] text-white"
                      }`}
                    >
                      {isSubmittingPhone ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Enviando SMS...</span>
                        </>
                      ) : resendCooldown > 0 ? (
                        <span>Aguarde {formatCooldown(resendCooldown)}</span>
                      ) : (
                        <span>Continuar</span>
                      )}
                    </Button>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-400 font-medium pt-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-stone-400" />
                      <span>Ambiente seguro. Acesso por código transacional.</span>
                    </div>
                  </form>
                )
              )}

              {/* ETAPA 2: CÓDIGO DE 6 DÍGITOS */}
              {authStep === "code" && (
                <form onSubmit={(e) => { e.preventDefault(); handleVerifyOtp(); }} className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <Label 
                        htmlFor="profile-otp" 
                        className={`text-xs font-semibold uppercase tracking-wider ${
                          dark ? "text-stone-300" : "text-stone-600"
                        }`}
                      >
                        Código de 6 dígitos
                      </Label>
                      <button
                        type="button"
                        onClick={() => { setAuthStep("phone"); setPhoneError(""); }}
                        className={`text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          dark ? "text-emerald-400 hover:text-emerald-300" : "text-[#047857] hover:text-[#065f46]"
                        }`}
                      >
                        <ArrowLeft className="w-3 h-3" />
                        Alterar número
                      </button>
                    </div>

                    <Input
                      id="profile-otp"
                      type="text"
                      maxLength={6}
                      placeholder="000000"
                      value={otpCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setOtpCode(val);
                        if (phoneError) setPhoneError("");
                        if (val.length === 6) {
                          handleVerifyOtp(val);
                        }
                      }}
                      required
                      autoFocus
                      className={`rounded-xl h-13 text-center text-2xl font-bold tracking-[0.35em] font-mono ${
                        dark 
                          ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-700 focus-visible:ring-emerald-500" 
                          : "bg-stone-50/60 border-stone-200 text-stone-900 placeholder:text-stone-300 focus-visible:ring-[#047857]"
                      }`}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmittingPhone || otpCode.length < 4}
                    className={`w-full font-semibold h-11 rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      dark 
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white" 
                        : "bg-[#047857] hover:bg-[#065f46] text-white"
                    }`}
                  >
                    {isSubmittingPhone ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Validando...</span>
                      </>
                    ) : (
                      <span>Confirmar e Entrar</span>
                    )}
                  </Button>

                  <div className="flex items-center justify-center pt-1">
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || isSubmittingPhone}
                      onClick={handleSendOtp}
                      className={`text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                        dark ? "text-stone-400 hover:text-stone-200" : "text-stone-500 hover:text-stone-800"
                      }`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSubmittingPhone ? "animate-spin" : ""}`} />
                      {resendCooldown > 0
                        ? `Reenviar código em ${formatCooldown(resendCooldown)}`
                        : "Reenviar código por SMS"}
                    </button>
                  </div>
                </form>
              )}

              {/* ETAPA 3: NOME COMPLETO (APENAS CLIENTES NOVOS) */}
              {authStep === "name" && (
                <form onSubmit={handleSaveNewCustomerName} className="space-y-3.5">
                  <div>
                    <Label 
                      htmlFor="new-customer-name" 
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        dark ? "text-stone-300" : "text-stone-600"
                      }`}
                    >
                      Seu Nome Completo
                    </Label>
                    <Input
                      id="new-customer-name"
                      type="text"
                      placeholder="Ex: Carlos Oliveira"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (phoneError) setPhoneError("");
                      }}
                      required
                      autoFocus
                      className={`mt-1.5 rounded-xl h-12 text-base font-medium ${
                        dark 
                          ? "bg-stone-950 border-stone-800 text-white placeholder:text-stone-600 focus-visible:ring-emerald-500" 
                          : "bg-stone-50/60 border-stone-200 text-stone-900 placeholder:text-stone-400 focus-visible:ring-[#047857]"
                      }`}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmittingPhone || nameInput.trim().length < 2}
                    className={`w-full font-semibold h-11 rounded-xl shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      dark 
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white" 
                        : "bg-[#047857] hover:bg-[#065f46] text-white"
                    }`}
                  >
                    {isSubmittingPhone ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Salvando...</span>
                      </>
                    ) : (
                      <span>Concluir Cadastro</span>
                    )}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}