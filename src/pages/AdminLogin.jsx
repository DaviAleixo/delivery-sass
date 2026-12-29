import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Eye, EyeOff, ArrowRight, ArrowLeft, Mail, CheckCircle2, Store } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { TERMS_VERSION, PRIVACY_VERSION } from "@/components/legal/LegalPageShell";
import { formatPhone } from "@/components/admin/settings/settingsConstants";
import { fetchBrazilianCities } from "@/services/cityNeighborhoods";
import { saveOfflineCatalog, getOfflineCatalog } from "@/lib/offlineDb";

async function hashOfflineCredential(store, user, pass) {
  const raw = `${String(store).trim().toLowerCase()}|${String(user).trim().toLowerCase()}|${String(pass)}`;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return btoa(unescape(encodeURIComponent(raw)));
}

function normalizeStoreSlug(raw = "") {
  return String(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

async function extractFunctionPayload(fnData, fnErr) {
  if (fnData && typeof fnData === "object") return fnData;
  if (fnErr?.context && typeof fnErr.context.json === "function") {
    try {
      return await fnErr.context.json();
    } catch (_e) {}
  }
  return null;
}

function maskEmail(email = "") {
  const [local, domain] = String(email).split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

export default function AdminLoginPage() {
  const { refreshSession } = useAuth();
  const [storeSlug, setStoreSlug] = useState(() => {
    if (typeof window === "undefined") return "";
    if (localStorage.getItem("pedemuleke_login_remember") === "false") return "";
    try {
      const saved = JSON.parse(localStorage.getItem("pedemuleke_remembered_account") || "null");
      return saved?.storeSlug || "";
    } catch {
      return "";
    }
  });
  const [username, setUsername] = useState(() => {
    if (typeof window === "undefined") return "";
    if (localStorage.getItem("pedemuleke_login_remember") === "false") return "";
    try {
      const saved = JSON.parse(localStorage.getItem("pedemuleke_remembered_account") || "null");
      return saved?.username || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("pedemuleke_login_remember") !== "false";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isRecoveryIntent()) return;
    if (new URLSearchParams(window.location.search).get("signup") === "1") return;
    if (localStorage.getItem("pedemuleke_login_remember") === "false") return;

    const authFlag = localStorage.getItem("admin_auth");
    const rawUser = localStorage.getItem("admin_user");
    if (authFlag !== "authenticated" || !rawUser) return;

    let parsed = null;
    try {
      parsed = JSON.parse(rawUser);
    } catch {
      return;
    }
    if (!parsed || (!parsed.id && !parsed.role)) return;

    const redirectAuthenticatedUser = () => {
      if (parsed?.role === "super_admin") {
        navigate(createPageUrl("SuperAdmin"), { replace: true });
        return;
      }
      const perms = Array.isArray(parsed?.permissions) ? parsed.permissions : [];
      const isWaiter = parsed?.role === "garcom" || parsed?.role === "garcom_chefe" || (perms.includes("Waiter") && perms.length <= 3 && !perms.includes("*"));
      const isKdsOnly = perms.length === 1 && perms[0] === "KDS";
      const page = isWaiter ? "garcom" : isKdsOnly ? "KDS" : "Dashboard";
      if (parsed?.tenant_slug) {
        navigate(`/${parsed.tenant_slug}/${page}`, { replace: true });
      } else if (parsed?.id) {
        navigate(isWaiter ? "/garcom" : createPageUrl(page), { replace: true });
      }
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      redirectAuthenticatedUser();
      return;
    }

    if (isSupabaseConfigured() && supabase) {
      let cancelled = false;
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (cancelled) return;
          if (data?.session?.user) {
            redirectAuthenticatedUser();
          } else {
            localStorage.removeItem("admin_auth");
            localStorage.removeItem("admin_user");
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    redirectAuthenticatedUser();
  }, []);

  const isRecoveryIntent = () => {
    if (typeof window === "undefined") return false;
    const search = window.location.search || "";
    const hash = window.location.hash || "";
    return (
      search.includes("mode=recovery") ||
      search.includes("type=recovery") ||
      hash.includes("mode=recovery") ||
      hash.includes("type=recovery") ||
      sessionStorage.getItem("auth_recovery_mode") === "true"
    );
  };

  // Modos: "login" | "forgot" | "recovery" | "signup" | "signup_done"
  const [authMode, setAuthMode] = useState(() => {
  if (isRecoveryIntent()) return "recovery";
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("signup") === "1") {
    return "signup";
  }
  return "login";
});
  const [forgotEmail, setForgotEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Estados de Auto-Cadastro ("Crie sua conta")
  const [signupStep, setSignupStep] = useState(1);
  const [signupStoreName, setSignupStoreName] = useState("");
  const [signupStoreSlug, setSignupStoreSlug] = useState("");
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [signupWhatsapp, setSignupWhatsapp] = useState("");
  const [signupCity, setSignupCity] = useState("");
  const [signupOwnerName, setSignupOwnerName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupAcceptTerms, setSignupAcceptTerms] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState("");
  const [createdStoreSlug, setCreatedStoreSlug] = useState("");
  const [brazilCities, setBrazilCities] = useState([]);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [recoveryInfo, setRecoveryInfo] = useState({
    storeCode: "",
    storeName: "",
    username: "",
    loading: false,
  });
  const { isPasswordRecovery, clearPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Pré-preenche o slug da loja a partir da URL, state ou storage
  useEffect(() => {
    const segments = window.location.pathname.split("/").filter(Boolean);
    const RESERVED = ["login", "adminlogin", "superadmin", "menu", "myorders", "home", "printorder", "dashboard", "orders", "settings"];
    let detectedSlug = location.state?.slug || null;

    if (!detectedSlug && segments.length > 0 && !RESERVED.includes(segments[0].toLowerCase())) {
      detectedSlug = segments[0].toLowerCase();
    } else if (!detectedSlug) {
      detectedSlug = localStorage.getItem("current_tenant_slug");
    }

    if (detectedSlug && detectedSlug !== "undefined" && detectedSlug !== "null") {
      setStoreSlug(detectedSlug);
    }
  }, [location.state]);

  // Carrega lista oficial de cidades do Brasil (IBGE) ao abrir o auto-cadastro
  useEffect(() => {
    if (authMode !== "signup" || brazilCities.length > 0) return;
    let cancelled = false;
    fetchBrazilianCities().then((list) => {
      if (!cancelled && Array.isArray(list) && list.length > 0) {
        setBrazilCities(list);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authMode, brazilCities.length]);

  const filteredCities = React.useMemo(() => {
    const q = String(signupCity || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (!q || q.length < 2 || brazilCities.length === 0) return [];
    const starts = [];
    const contains = [];
    for (const c of brazilCities) {
      if (c.norm.startsWith(q)) starts.push(c);
      else if (c.norm.includes(q)) contains.push(c);
      if (starts.length >= 10) break;
    }
    return [...starts, ...contains].slice(0, 10);
  }, [signupCity, brazilCities]);

  // Detecta confirmação de e-mail bem-sucedida ao retornar do link do Resend
  useEffect(() => {
    if (typeof window === "undefined") return;
    const search = window.location.search || "";
    const hash = window.location.hash || "";
    if (search.includes("confirmed=1") || hash.includes("type=signup")) {
      setSuccessMessage("E-mail confirmado com sucesso! Agora você já pode entrar no sistema.");
      setAuthMode("login");
    }
  }, []);

  // Detecta retorno de recuperação de senha pela URL ou AuthContext
  useEffect(() => {
    if (isPasswordRecovery || isRecoveryIntent()) {
      try {
        sessionStorage.setItem("auth_recovery_mode", "true");
      } catch (_e) {}
      setAuthMode("recovery");
    }

    if (!isSupabaseConfigured() || !supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        try {
          sessionStorage.setItem("auth_recovery_mode", "true");
        } catch (_e) {}
        setError("");
        setSuccessMessage("");
        setAuthMode("recovery");
      }
    });

    return () => subscription?.unsubscribe();
  }, [isPasswordRecovery]);

  // Carrega Código da Loja e Usuário (somente leitura) ao entrar na tela de redefinição de senha
  useEffect(() => {
    if (authMode !== "recovery" || !isSupabaseConfigured() || !supabase) return;

    let cancelled = false;
    const loadRecoveryInfo = async () => {
      setRecoveryInfo((prev) => ({ ...prev, loading: true }));
      try {
        const { data, error: infoError } = await supabase.rpc("get_my_admin_recovery_info");
        if (!cancelled && !infoError && data?.found) {
          setRecoveryInfo({
            storeCode: data.store_code || "",
            storeName: data.store_name || "",
            username: data.username || "",
            loading: false,
          });
          return;
        }
      } catch (_e) {}

      if (!cancelled) {
        setRecoveryInfo((prev) => ({ ...prev, loading: false }));
      }
    };

    loadRecoveryInfo();
    return () => {
      cancelled = true;
    };
  }, [authMode]);

  const handleSendResetEmail = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setIsLoading(true);

    try {
      if (!isSupabaseConfigured() || !supabase) {
        setError("Serviço de autenticação não configurado.");
        return;
      }

      const cleanStore = storeSlug.trim().toLowerCase();
      const cleanEmail = forgotEmail.trim().toLowerCase();

      if (!cleanStore) {
        setError("Informe o Código da Loja.");
        return;
      }

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError("Informe um e-mail válido cadastrado para o lojista.");
        return;
      }

      if (cleanEmail.endsWith(".delivery.internal")) {
        setError("Informe o e-mail real cadastrado pelo lojista.");
        return;
      }

      const redirectUrl = `${window.location.origin}/login?mode=recovery`;
      const { data: fnData, error: fnErr } = await supabase.functions.invoke("admin-login", {
        body: {
          action: "request_reset",
          storeIdentifier: cleanStore,
          email: cleanEmail,
          redirectTo: redirectUrl,
        },
      });

      if (fnErr || fnData?.success === false) {
        setError(fnData?.error || "Não foi possível processar a solicitação. Verifique o Código da Loja e o e-mail.");
        return;
      }

      setSuccessMessage(
        fnData?.message ||
          `Se ${maskEmail(cleanEmail)} estiver vinculado à loja informada, enviaremos o link de redefinição em instantes.`
      );
    } catch (_err) {
      setError("Erro ao solicitar recuperação de senha. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendConfirmation = async (emailOverride) => {
    const targetEmail = (emailOverride || pendingConfirmEmail || signupEmail || "").trim().toLowerCase();
    if (!targetEmail) return;
    setError("");
    setSuccessMessage("");
    setIsLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/login?confirmed=1`;
      const { data: fnData, error: fnErr } = await supabase.functions.invoke("admin-login", {
        body: {
          action: "resend_confirmation",
          email: targetEmail,
          redirectTo: redirectUrl,
        },
      });
      const payload = await extractFunctionPayload(fnData, fnErr);
      if (fnErr || payload?.success === false) {
        setError(payload?.error || "Não foi possível reenviar o e-mail de confirmação.");
        return;
      }
      setSuccessMessage(payload?.message || "E-mail de confirmação reenviado! Verifique sua caixa de entrada e spam.");
    } catch (_err) {
      setError("Erro ao reenviar confirmação. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignupNextStep = async (e) => {
    e.preventDefault();
    setError("");
    if (signupStoreName.trim().length < 2) {
      setError("Informe o nome do seu estabelecimento.");
      return;
    }
    const cleanSlug = normalizeStoreSlug(signupStoreSlug || signupStoreName);
    if (cleanSlug.length < 3) {
      setError("O código/link da loja deve ter pelo menos 3 letras ou números.");
      return;
    }

    if (isSupabaseConfigured() && supabase) {
      setIsLoading(true);
      try {
        const { data: existing } = await supabase
          .from("tenants_public")
          .select("id")
          .eq("slug", cleanSlug)
          .maybeSingle();

        if (existing) {
          setError(`O código/link "${cleanSlug}" já está em uso. Escolha outro para sua loja.`);
          return;
        }
      } catch (_err) {
        // Se falhar a checagem prévia, a Edge Function valida novamente no envio
      } finally {
        setIsLoading(false);
      }
    }

    setSignupStoreSlug(cleanSlug);
    setSignupStep(2);
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    const cleanOwner = signupOwnerName.trim();
    const cleanEmail = signupEmail.trim().toLowerCase();
    const cleanPassword = signupPassword.trim();
    const cleanConfirm = signupConfirmPassword.trim();
    const cleanSlug = normalizeStoreSlug(signupStoreSlug || signupStoreName);

    if (cleanOwner.length < 2) {
      setError("Informe o nome do responsável.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (cleanPassword.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      setError("As senhas não conferem.");
      return;
    }
    if (!signupAcceptTerms) {
      setError("Você precisa aceitar os Termos de Uso e a Política de Privacidade.");
      return;
    }

    setIsLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/login?confirmed=1`;
      const { data: fnData, error: fnErr } = await supabase.functions.invoke("admin-login", {
        body: {
          action: "signup",
          storeName: signupStoreName.trim(),
          storeSlug: cleanSlug,
          whatsapp: signupWhatsapp.trim(),
          city: signupCity.trim(),
          ownerName: cleanOwner,
          email: cleanEmail,
          password: cleanPassword,
          acceptTerms: true,
          termsVersion: TERMS_VERSION,
          privacyVersion: PRIVACY_VERSION,
          redirectTo: redirectUrl,
        },
      });

      const payload = await extractFunctionPayload(fnData, fnErr);
      if (fnErr || payload?.success === false) {
        setError(payload?.error || "Não foi possível criar a conta. Verifique os dados e tente novamente.");
        return;
      }

      setStoreSlug(payload?.storeSlug || cleanSlug);
      setCreatedStoreSlug(payload?.storeSlug || cleanSlug);
      setUsername(cleanEmail);
      setPendingConfirmEmail(cleanEmail);

      if (payload?.requiresEmailConfirmation === false) {
        setSuccessMessage("Loja criada com 7 dias grátis! Faça login abaixo para acessar seu painel.");
        setAuthMode("login");
      } else {
        setAuthMode("signup_done");
      }
    } catch (_err) {
      setError("Erro ao criar conta. Tente novamente em instantes.");
    } finally {
      setIsLoading(false);
    }
  };

  const exitRecoveryToLogin = async (preserveFields = false) => {
    try {
      await supabase.auth.signOut();
    } catch (_e) {}
    localStorage.removeItem("admin_auth");
    localStorage.removeItem("admin_user");
    try {
      sessionStorage.removeItem("auth_recovery_mode");
    } catch (_e) {}
    clearPasswordRecovery();

    if (preserveFields) {
      if (recoveryInfo.storeCode) setStoreSlug(recoveryInfo.storeCode);
      if (recoveryInfo.username) setUsername(recoveryInfo.username);
    }

    setNewPassword("");
    setConfirmNewPassword("");
    setPassword("");
    setAuthMode("login");
    navigate("/login", {
      replace: true,
      state: preserveFields && recoveryInfo.storeCode ? { slug: recoveryInfo.storeCode } : null,
    });
  };

  const handleUpdateRecoveredPassword = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    if (newPassword.trim().length < 6) {
      setError("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("As senhas digitadas não coincidem.");
      return;
    }

    setIsLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword.trim(),
      });

      if (updateError) {
        setError(updateError.message || "Não foi possível atualizar a senha. Solicite um novo link.");
        return;
      }

      await exitRecoveryToLogin(true);
      setSuccessMessage("Senha redefinida com sucesso! Faça login com sua nova senha.");
    } catch (_err) {
      setError("Erro ao salvar nova senha. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setIsLoading(true);

    try {
      const cleanStore = storeSlug.trim().toLowerCase();
      const cleanUser = username.trim();
      const cleanPassword = password.trim();

      if (!cleanStore) {
        setError("Informe o identificador da loja.");
        setIsLoading(false);
        return;
      }

      if (!cleanUser || !cleanPassword) {
        setError("Preencha usuário e senha.");
        setIsLoading(false);
        return;
      }

      if (isSupabaseConfigured() && supabase) {
        try {
          let prof = null;

          // 1. Tentar autenticação nativa e direta no Supabase Auth primeiro (sem CORS/preflight issues)
          const isSuperAdminLogin = cleanStore === "superadmin" || cleanStore === "master" || cleanStore === "admin";
          const candidateEmails = cleanUser.includes("@")
            ? [cleanUser.toLowerCase()]
            : isSuperAdminLogin
            ? [
                "davialeixo_nogueira@outlook.com",
                `${cleanUser.toLowerCase()}@superadmin.delivery.internal`,
                "davialeixonogueira@gmail.com",
              ]
            : [`${cleanUser.toLowerCase()}@${cleanStore}.delivery.internal`];

          let authResult = null;
          let directAuthErr = null;
          for (const emailToTry of candidateEmails) {
            const res = await supabase.auth.signInWithPassword({
              email: emailToTry,
              password: cleanPassword,
            });
            if (!res.error && res.data?.user) {
              authResult = res.data;
              directAuthErr = null;
              break;
            } else {
              directAuthErr = res.error;
            }
          }

          if (!directAuthErr && authResult?.user) {
            const { data: memberProfile } = await supabase
              .from("tenant_admins")
              .select("id, user_id, tenant_id, role, username, is_active")
              .eq("user_id", authResult.user.id)
              .eq("is_active", true)
              .maybeSingle();

            if (memberProfile) {
              prof = {
                id: memberProfile.id,
                user_id: memberProfile.user_id,
                username: memberProfile.username,
                role: memberProfile.role,
                tenant_id: memberProfile.tenant_id,
              };

              if (memberProfile.tenant_id) {
                const { data: tenantData } = await supabase
                  .from("tenants")
                  .select("id, slug, name, plan, salon_mode")
                  .eq("id", memberProfile.tenant_id)
                  .maybeSingle();
                if (tenantData) {
                  prof.tenant_slug = tenantData.slug;
                  prof.tenant_name = tenantData.name;
                  prof.tenant_plan = tenantData.plan;
                  prof.tenant_salon_mode = tenantData.salon_mode;
                }
              }
            }
          }

          // 2. Se a autenticação direta não resolveu e não for superadmin, tenta Edge Function (se implantada)
          let unconfirmedMessage = "";
          if (!prof && cleanStore !== "superadmin" && cleanStore !== "master") {
            try {
              const { data: fnData, error: fnError } = await supabase.functions.invoke("admin-login", {
                body: {
                  action: "login",
                  storeIdentifier: cleanStore,
                  username: cleanUser,
                  password: cleanPassword,
                },
              });

              const fnPayload = await extractFunctionPayload(fnData, fnError);
              if (!fnError && fnPayload?.success && fnPayload?.session && fnPayload?.profile) {
                const { error: sessionErr } = await supabase.auth.setSession({
                  access_token: fnPayload.session.access_token,
                  refresh_token: fnPayload.session.refresh_token,
                });

                if (!sessionErr) {
                  prof = fnPayload.profile;
                }
              } else if (fnPayload?.needsEmailConfirmation) {
                unconfirmedMessage = fnPayload.error || "Confirme seu e-mail antes de entrar.";
                if (fnPayload.email || cleanUser.includes("@")) {
                  setPendingConfirmEmail(fnPayload.email || cleanUser);
                }
              }
            } catch (_fnEx) {
              // Edge function indisponível
            }
          }

          if (!prof) {
            setError(unconfirmedMessage || "Identificador da loja, usuário ou senha incorretos.");
            setIsLoading(false);
            return;
          }

          const persistRememberedAccount = () => {
            try {
              localStorage.setItem("pedemuleke_login_remember", rememberMe ? "true" : "false");
              if (rememberMe) {
                localStorage.setItem(
                  "pedemuleke_remembered_account",
                  JSON.stringify({ storeSlug: cleanStore, username: cleanUser })
                );
              } else {
                localStorage.removeItem("pedemuleke_remembered_account");
              }
            } catch {}
          };

          if (cleanStore === "superadmin" || cleanStore === "master" || prof.role === "super_admin") {
            const sessionUser = {
              id: prof.id,
              user_id: prof.user_id,
              username: prof.username,
              role: "super_admin",
              tenant_id: null,
              permissions: ["*"],
            };

            persistRememberedAccount();
            try {
              const credHash = await hashOfflineCredential(cleanStore, cleanUser, cleanPassword);
              const offlineRecord = {
                hash: credHash,
                sessionUser,
                targetUrl: createPageUrl("SuperAdmin"),
              };
              localStorage.setItem("pedemuleke_offline_auth_cache", JSON.stringify(offlineRecord));
              saveOfflineCatalog("global", "offline_auth_cache", [offlineRecord]).catch(() => {});
            } catch {}
            localStorage.setItem("admin_auth", "authenticated");
            localStorage.setItem("admin_user", JSON.stringify(sessionUser));
            navigate(createPageUrl("SuperAdmin"), { replace: true });
            return;
          }

          const sessionUser = {
            id: prof.id,
            user_id: prof.user_id,
            username: prof.username,
            role: prof.role || "admin",
            tenant_id: prof.tenant_id,
            tenant_slug: prof.tenant_slug,
            tenant_name: prof.tenant_name || "Restaurante",
            permissions: Array.isArray(prof.permissions) ? prof.permissions : [],
          };

          const isVisual = prof.tenant_plan === "showcase" || prof.tenant_salon_mode === "showcase";
          const perms = Array.isArray(prof.permissions) ? prof.permissions : [];
          const isWaiter = prof.role === "garcom" || prof.role === "garcom_chefe" || (perms.includes("Waiter") && perms.length <= 3 && !perms.includes("*"));
          const isKdsOnly = perms.length === 1 && perms[0] === "KDS";
          const targetPage = isWaiter ? "garcom" : isKdsOnly ? "KDS" : isVisual ? "Products" : "Dashboard";
          const targetUrl = prof.tenant_slug
            ? `/${prof.tenant_slug}/${targetPage}`
            : (isWaiter ? "/garcom" : createPageUrl(targetPage));

          persistRememberedAccount();
          try {
            const credHash = await hashOfflineCredential(cleanStore, cleanUser, cleanPassword);
            const offlineRecord = {
              hash: credHash,
              sessionUser,
              tenant_id: prof.tenant_id || null,
              tenant_slug: prof.tenant_slug || null,
              tenant_name: prof.tenant_name || null,
              targetUrl,
            };
            localStorage.setItem("pedemuleke_offline_auth_cache", JSON.stringify(offlineRecord));
            saveOfflineCatalog("global", "offline_auth_cache", [offlineRecord]).catch(() => {});
          } catch {}
          localStorage.setItem("admin_auth", "authenticated");
          localStorage.setItem("admin_user", JSON.stringify(sessionUser));

          if (prof.tenant_id) {
            localStorage.setItem("current_tenant_id", prof.tenant_id);
            if (prof.tenant_slug) localStorage.setItem("current_tenant_slug", prof.tenant_slug);
            if (prof.tenant_name) localStorage.setItem("current_tenant_name", prof.tenant_name);
          }

          navigate(targetUrl, { replace: true });
          return;
        } catch (_authEx) {
          // Fallback para login offline caso esteja sem internet e já tenha logado anteriormente neste dispositivo
          const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
          if (isOffline) {
            try {
              const credHash = await hashOfflineCredential(cleanStore, cleanUser, cleanPassword);
              let cached = null;
              try {
                cached = JSON.parse(localStorage.getItem("pedemuleke_offline_auth_cache") || "null");
              } catch {}
              if (!cached) {
                const sqlCached = await getOfflineCatalog("global", "offline_auth_cache");
                if (Array.isArray(sqlCached) && sqlCached[0]) cached = sqlCached[0];
              }
              if (cached && cached.hash === credHash && cached.sessionUser) {
                localStorage.setItem("admin_auth", "authenticated");
                localStorage.setItem("admin_user", JSON.stringify(cached.sessionUser));
                if (cached.tenant_id) localStorage.setItem("current_tenant_id", cached.tenant_id);
                if (cached.tenant_slug) localStorage.setItem("current_tenant_slug", cached.tenant_slug);
                if (cached.tenant_name) localStorage.setItem("current_tenant_name", cached.tenant_name);
                await refreshSession();
                navigate(cached.targetUrl || createPageUrl("Dashboard"), { replace: true });
                return;
              }
              setError("Sem internet: faça o primeiro login conectado uma vez neste computador ou confira sua senha.");
              setIsLoading(false);
              return;
            } catch {}
          }
          setError("Erro de comunicação com o servidor de autenticação.");
          setIsLoading(false);
          return;
        }
      } else {
        setError("Serviço de autenticação não configurado.");
      }
    } catch (_error) {
      setError("Erro ao processar login. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen overflow-hidden bg-[#f8faf9] flex flex-col items-center justify-center p-5 sm:p-6 md:p-10"
      style={{ fontFamily: "'Adyen', Helvetica, Arial, sans-serif" }}
    >
      {/* Background mobile */}
      <div
        aria-hidden="true"
        className="md:hidden fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none select-none"
        style={{ backgroundImage: "url('/imgs/backgroundloginmobile.png')" }}
      />
      {/* Background desktop */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed inset-0 bg-cover bg-center bg-no-repeat pointer-events-none select-none"
        style={{ backgroundImage: "url('/imgs/backgroundlogin.png')" }}
      />

      <div className="relative z-10 w-full max-w-[390px] md:max-w-5xl flex flex-col md:grid md:grid-cols-12 md:items-center md:gap-10 lg:gap-16">
        {/* Coluna esquerda institucional (somente desktop) */}
        <div className="hidden md:flex md:col-span-6 flex-col items-start pr-4 lg:pr-8 md:border-r md:border-stone-200/70 py-4">
          <img
            src="/imgs/logo-painel.png"
            alt="PedeMuleke"
            className="h-24 lg:h-28 w-auto object-contain select-none drop-shadow-sm"
          />
          <svg
            viewBox="0 0 220 14"
            fill="none"
            className="w-44 lg:w-52 h-3.5 mt-1 mb-7 text-[#16a34a]"
            aria-hidden="true"
          >
            <path
              d="M4 10C62 3 142 2 216 9"
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
          <h2 className="text-[32px] lg:text-[38px] font-black italic leading-[1.14] tracking-tight text-stone-900">
            Gestão completa
            <br />
            para o <span className="text-[#16a34a]">seu negócio</span>
          </h2>
          <p className="text-base lg:text-lg text-stone-500 mt-4 leading-relaxed max-w-md font-normal">
            Controle, organização e crescimento
            <br />
            para o seu estabelecimento.
          </p>
        </div>

        {/* Coluna direita (Card de Login) + Logo mobile */}
        <div className="w-full md:col-span-6 flex flex-col items-center md:items-end">
          {/* Logo PedeMuleke no topo (somente mobile) */}
          <div className="md:hidden mb-6 flex justify-center">
            <img
              src="/imgs/logo-painel.png"
              alt="PedeMuleke"
              className="h-20 w-auto object-contain select-none drop-shadow-sm"
            />
          </div>

          <Card className="w-full md:max-w-[430px] border border-stone-200/70 bg-white/95 backdrop-blur-md rounded-[28px] shadow-[0_20px_50px_-12px_rgba(16,24,40,0.14)] text-stone-900">
            <CardHeader className="text-center md:text-left pt-7 pb-5 px-6 sm:px-8">
              <div className="md:flex md:items-center md:gap-3.5">
                <span className="hidden md:block w-1.5 h-11 rounded-full bg-[#16a34a] shrink-0" />
                <div>
                  <CardTitle className="text-[26px] md:text-[26px] font-black text-stone-900 tracking-tight leading-tight">
                    {authMode === "forgot"
                      ? "Recuperar Senha"
                      : authMode === "recovery"
                      ? "Nova Senha"
                      : authMode === "signup"
                      ? "Criar sua Conta"
                      : authMode === "signup_done"
                      ? "Confirme seu E-mail"
                      : "Acesso ao Sistema"}
                  </CardTitle>
                  <p className="text-xs text-stone-500 mt-1 font-medium">
                    {authMode === "forgot"
                      ? "Receba o link de redefinição no e-mail cadastrado"
                      : authMode === "recovery"
                      ? "Defina uma nova senha para acessar seu painel"
                      : authMode === "signup"
                      ? `Passo ${signupStep} de 2 • 7 dias grátis (depois R$ 199,90/mês)`
                      : authMode === "signup_done"
                      ? "Falta só confirmar seu e-mail para liberar sua loja"
                      : "Portal de Gestão e Painel Administrativo"}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="px-6 sm:px-8 pb-7">
              {error && (
                <Alert variant="destructive" className="bg-red-50 border-red-200 text-red-700 py-2.5 mb-4">
                  <AlertDescription className="text-xs font-medium space-y-2">
                    <p>{error}</p>
                    {authMode === "login" && pendingConfirmEmail && (
                      <button
                        type="button"
                        onClick={() => handleResendConfirmation(pendingConfirmEmail)}
                        disabled={isLoading}
                        className="font-bold text-red-800 underline hover:text-red-900 cursor-pointer block"
                      >
                        Reenviar e-mail de confirmação para {maskEmail(pendingConfirmEmail)}
                      </button>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {successMessage && (
                <Alert className="bg-emerald-50 border-emerald-200 text-emerald-800 py-2.5 mb-4">
                  <AlertDescription className="text-xs font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                  </AlertDescription>
                </Alert>
              )}

              {authMode === "recovery" ? (
                <form onSubmit={handleUpdateRecoveredPassword} className="space-y-4">
                  {/* Código da Loja (somente leitura) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="recoveryStoreCode" className="text-xs font-bold text-stone-800 block">
                        Código da Loja
                      </Label>
                      {recoveryInfo.storeName && (
                        <span className="text-[11px] font-medium text-stone-500 truncate max-w-[180px]">
                          {recoveryInfo.storeName}
                        </span>
                      )}
                    </div>
                    <Input
                      id="recoveryStoreCode"
                      type="text"
                      value={recoveryInfo.loading ? "Carregando..." : (recoveryInfo.storeCode || storeSlug || "-")}
                      readOnly
                      disabled
                      className="bg-stone-100 border-stone-200 text-stone-700 font-semibold rounded-xl h-11 text-sm cursor-not-allowed opacity-100"
                    />
                  </div>

                  {/* Nome de Usuário (somente leitura) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="recoveryUsername" className="text-xs font-bold text-stone-800 block">
                      Nome de Usuário
                    </Label>
                    <Input
                      id="recoveryUsername"
                      type="text"
                      value={recoveryInfo.loading ? "Carregando..." : (recoveryInfo.username || "-")}
                      readOnly
                      disabled
                      className="bg-stone-100 border-stone-200 text-stone-700 font-semibold rounded-xl h-11 text-sm cursor-not-allowed opacity-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="newPassword" className="text-xs font-bold text-stone-800 block">
                      Nova Senha
                    </Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Mínimo de 6 caracteres"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="bg-white border-emerald-400/80 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-700 p-0.5 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmNewPassword" className="text-xs font-bold text-stone-800 block">
                      Confirmar Nova Senha
                    </Label>
                    <Input
                      id="confirmNewPassword"
                      type={showNewPassword ? "text" : "password"}
                      placeholder="Repita a nova senha"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-12 text-sm rounded-xl shadow-[0_10px_24px_-6px_rgba(22,163,74,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    disabled={isLoading}
                  >
                    {isLoading ? "Salvando..." : "Confirmar Nova Senha"}
                  </Button>

                  <button
                    type="button"
                    onClick={async () => {
                      setError("");
                      setSuccessMessage("");
                      await exitRecoveryToLogin(false);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 py-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para o login</span>
                  </button>
                </form>
              ) : authMode === "forgot" ? (
                <form onSubmit={handleSendResetEmail} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgotStoreSlug" className="text-xs font-bold text-stone-800 block">
                      Código da Loja
                    </Label>
                    <Input
                      id="forgotStoreSlug"
                      type="text"
                      placeholder="Ex: 1, 2, 3..."
                      value={storeSlug}
                      onChange={(e) => setStoreSlug(e.target.value.toLowerCase().trim())}
                      className="bg-white border-emerald-400/80 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="forgotEmail" className="text-xs font-bold text-stone-800 block">
                      E-mail do Lojista Cadastrado
                    </Label>
                    <Input
                      id="forgotEmail"
                      name="recoveryEmail"
                      type="email"
                      autoComplete="email"
                      placeholder="lojista@email.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-12 text-sm rounded-xl shadow-[0_10px_24px_-6px_rgba(22,163,74,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    disabled={isLoading}
                  >
                    <Mail className="w-4 h-4" />
                    <span>{isLoading ? "Enviando..." : "Enviar Link de Recuperação"}</span>
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setSuccessMessage("");
                      setAuthMode("login");
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 py-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar para o login</span>
                  </button>
                </form>
              ) : authMode === "signup_done" ? (
                <div className="space-y-4 text-center py-2">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-[#16a34a]">
                    <Mail className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-bold text-stone-900">
                      Sua loja foi criada com 7 dias grátis!
                    </p>
                    <p className="text-[11px] font-semibold text-[#15803d]">
                      Após o período de teste: R$ 199,90/mês (sem fidelidade)
                    </p>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Enviamos um link de confirmação para{" "}
                      <strong className="text-stone-900">{pendingConfirmEmail}</strong>.
                      Clique no link do e-mail para ativar seu acesso.
                    </p>
                  </div>
                  {createdStoreSlug && (
                    <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 text-xs text-stone-600">
                      Código da sua loja:{" "}
                      <strong className="font-mono text-stone-900">{createdStoreSlug}</strong>
                    </div>
                  )}
                  <div className="space-y-2 pt-1">
                    <Button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSuccessMessage("");
                        setAuthMode("login");
                      }}
                      className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-11 text-sm rounded-xl cursor-pointer"
                    >
                      Ir para o Login
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleResendConfirmation(pendingConfirmEmail)}
                      disabled={isLoading}
                      className="w-full text-xs font-semibold text-[#16a34a] hover:underline py-1.5 cursor-pointer"
                    >
                      {isLoading ? "Reenviando..." : "Não recebeu? Reenviar e-mail de confirmação"}
                    </button>
                  </div>
                </div>
              ) : authMode === "signup" ? (
                signupStep === 1 ? (
                  <form onSubmit={handleSignupNextStep} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="signupStoreName" className="text-xs font-bold text-stone-800 block">
                        Nome do Estabelecimento *
                      </Label>
                      <Input
                        id="signupStoreName"
                        type="text"
                        placeholder="Ex: Burger do João"
                        value={signupStoreName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSignupStoreName(val);
                          if (!slugEditedManually) {
                            setSignupStoreSlug(normalizeStoreSlug(val));
                          }
                        }}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signupStoreSlug" className="text-xs font-bold text-stone-800 block">
                        Código / Link da Loja *
                      </Label>
                      <Input
                        id="signupStoreSlug"
                        type="text"
                        placeholder="ex: burger-do-joao"
                        value={signupStoreSlug}
                        onChange={(e) => {
                          setSlugEditedManually(true);
                          setSignupStoreSlug(normalizeStoreSlug(e.target.value));
                        }}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm font-mono"
                        required
                      />
                      <p className="text-[11px] text-stone-500">
                        Link do cardápio:{" "}
                        <span className="font-semibold text-stone-700">
                          /{signupStoreSlug || "sua-loja"}
                        </span>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="signupWhatsapp" className="text-xs font-bold text-stone-800 block">
                          WhatsApp
                        </Label>
                        <Input
                          id="signupWhatsapp"
                          type="tel"
                          placeholder="(31) 99999-9999"
                          value={signupWhatsapp}
                          onChange={(e) => setSignupWhatsapp(formatPhone(e.target.value))}
                          maxLength={15}
                          className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5 relative">
                        <Label htmlFor="signupCity" className="text-xs font-bold text-stone-800 block">
                          Cidade
                        </Label>
                        <Input
                          id="signupCity"
                          type="text"
                          placeholder="Digite sua cidade..."
                          value={signupCity}
                          autoComplete="off"
                          onFocus={() => setShowCityDropdown(true)}
                          onBlur={() => setTimeout(() => setShowCityDropdown(false), 150)}
                          onChange={(e) => {
                            setSignupCity(e.target.value);
                            setShowCityDropdown(true);
                          }}
                          className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        />
                        {showCityDropdown && filteredCities.length > 0 && (
                          <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-stone-200 rounded-xl shadow-lg max-h-48 overflow-y-auto py-1">
                            {filteredCities.map((city) => (
                              <button
                                key={`${city.name}-${city.uf}`}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setSignupCity(city.label);
                                  setShowCityDropdown(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-stone-800 hover:bg-emerald-50 hover:text-emerald-900 flex items-center justify-between cursor-pointer"
                              >
                                <span className="font-medium truncate">{city.name}</span>
                                {city.uf && (
                                  <span className="text-[10px] font-bold text-stone-400 ml-2 shrink-0">
                                    {city.uf}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 text-[11px] text-emerald-900 leading-relaxed">
                      <strong>7 dias grátis</strong> para testar o sistema completo. Após o teste, mensalidade de <strong>R$ 199,90/mês</strong> (cancele quando quiser).
                    </div>

                    <Button
                      type="submit"
                      className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-12 text-sm rounded-xl shadow-[0_10px_24px_-6px_rgba(22,163,74,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    >
                      <span>Continuar</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSuccessMessage("");
                        setAuthMode("login");
                      }}
                      className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-800 py-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Já tenho conta (Fazer login)</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSignupSubmit} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="signupOwnerName" className="text-xs font-bold text-stone-800 block">
                        Seu Nome Completo *
                      </Label>
                      <Input
                        id="signupOwnerName"
                        type="text"
                        placeholder="Nome do responsável"
                        value={signupOwnerName}
                        onChange={(e) => setSignupOwnerName(e.target.value)}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signupEmail" className="text-xs font-bold text-stone-800 block">
                        E-mail de Acesso *
                      </Label>
                      <Input
                        id="signupEmail"
                        type="email"
                        placeholder="seu@email.com"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signupPassword" className="text-xs font-bold text-stone-800 block">
                        Senha (mín. 6 caracteres) *
                      </Label>
                      <div className="relative">
                        <Input
                          id="signupPassword"
                          type={showSignupPassword ? "text" : "password"}
                          placeholder="••••••••"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm pr-10"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword(!showSignupPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-700 p-0.5 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signupConfirmPassword" className="text-xs font-bold text-stone-800 block">
                        Confirmar Senha *
                      </Label>
                      <Input
                        id="signupConfirmPassword"
                        type={showSignupPassword ? "text" : "password"}
                        placeholder="••••••••"
                        value={signupConfirmPassword}
                        onChange={(e) => setSignupConfirmPassword(e.target.value)}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                        required
                      />
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-stone-600 cursor-pointer select-none pt-1">
                      <input
                        type="checkbox"
                        checked={signupAcceptTerms}
                        onChange={(e) => setSignupAcceptTerms(e.target.checked)}
                        className="mt-0.5 rounded border-stone-300 text-[#16a34a] focus:ring-[#16a34a] cursor-pointer"
                      />
                      <span className="leading-relaxed">
                        Li e aceito os{" "}
                        <a href="/termos" target="_blank" rel="noopener noreferrer" className="font-bold text-[#16a34a] hover:underline">
                          Termos de Uso
                        </a>{" "}
                        e a{" "}
                        <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-bold text-[#16a34a] hover:underline">
                          Política de Privacidade
                        </a>
                        .
                      </span>
                    </label>

                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 text-[11px] text-emerald-900 leading-relaxed">
                      <strong>7 dias grátis</strong> para testar o sistema completo. Após o teste, mensalidade de <strong>R$ 199,90/mês</strong> (cancele quando quiser).
                    </div>

                    <Button
                      type="submit"
                      className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-12 text-sm rounded-xl shadow-[0_10px_24px_-6px_rgba(22,163,74,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <span>Criando sua loja...</span>
                      ) : (
                        <>
                          <Store className="w-4 h-4" />
                          <span>Criar Loja Grátis (7 dias)</span>
                        </>
                      )}
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setSignupStep(1);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-800 py-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Voltar para dados da loja</span>
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  {/* Campo do Código da Loja */}
                  <div className="space-y-1.5">
                    <Label htmlFor="storeSlug" className="text-xs font-bold text-stone-800 block">
                      Código da Loja
                    </Label>
                    <Input
                      id="storeSlug"
                      type="text"
                      placeholder="Ex: 1, 2, 3..."
                      value={storeSlug}
                      onChange={(e) => setStoreSlug(e.target.value.toLowerCase().trim())}
                      className="bg-white border-emerald-400/80 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                      required
                    />
                  </div>

                  {/* Campo de Usuário */}
                  <div className="space-y-1.5">
                    <Label htmlFor="username" className="text-xs font-bold text-stone-800 block">
                      Nome de Usuário
                    </Label>
                    <Input
                      id="username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      placeholder="Seu usuário"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm"
                      required
                    />
                  </div>

                  {/* Campo de Senha */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password" className="text-xs font-bold text-stone-800">
                        Senha de Acesso
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setSuccessMessage("");
                          setForgotEmail("");
                          setAuthMode("forgot");
                        }}
                        className="text-[11px] font-semibold text-[#16a34a] hover:text-[#15803d] hover:underline cursor-pointer"
                      >
                        Esqueci minha senha?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="bg-white border-stone-300 text-stone-900 placeholder:text-stone-400 focus-visible:ring-emerald-500/40 focus-visible:border-emerald-500 rounded-xl h-11 text-sm pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-700 p-0.5 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Lembrar de mim */}
                  <label className="flex items-center gap-2.5 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setRememberMe(checked);
                        try {
                          localStorage.setItem("pedemuleke_login_remember", checked ? "true" : "false");
                          if (!checked) localStorage.removeItem("pedemuleke_remembered_account");
                        } catch {}
                      }}
                      className="h-4 w-4 rounded border-stone-300 text-[#16a34a] focus:ring-[#16a34a] accent-[#16a34a] cursor-pointer"
                    />
                    <span className="text-xs font-medium text-stone-600">
                      Lembrar minha loja e usuário neste dispositivo
                    </span>
                  </label>

                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-[#22c55e] via-[#16a34a] to-[#0f8a34] hover:from-[#16a34a] hover:to-[#0c742b] text-white font-bold h-12 text-sm rounded-xl shadow-[0_10px_24px_-6px_rgba(22,163,74,0.5)] transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <span>Acessando...</span>
                    ) : (
                      <>
                        <span>Entrar no Sistema</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>

                  <div className="text-center pt-2 space-y-2.5">
                    <div className="pb-2 border-b border-stone-100">
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setSuccessMessage("");
                          setSignupStep(1);
                          setAuthMode("signup");
                        }}
                        className="w-full py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-xs font-bold text-[#15803d] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>Criar conta • 7 dias grátis (depois R$ 199,90/mês)</span>
                      </button>
                    </div>
                    <p className="text-[11px] leading-relaxed text-stone-500">
                      O código da loja pode ser consultado na aba{" "}
                      <span className="block font-bold text-stone-700">
                        Configurações &gt; Usuários do painel.
                      </span>
                    </p>
                    <div className="pt-2 border-t border-stone-100 flex items-center justify-center gap-2 text-[11px] text-stone-400">
                      <a
                        href="/termos"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#16a34a] transition-colors"
                      >
                        Termos de Uso
                      </a>
                      <span>•</span>
                      <a
                        href="/privacidade"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#16a34a] transition-colors"
                      >
                        Política de Privacidade
                      </a>
                    </div>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}