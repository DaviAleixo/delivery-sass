import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { soundAlert } from "@/utils/soundAlert";

const AuthContext = createContext({
  user: null,
  role: null,
  tenantId: null,
  isAdminAuthenticated: false,
  isLoadingAuth: true,
  isPasswordRecovery: false,
  clearPasswordRecovery: () => {},
  logout: async () => {},
  refreshSession: async () => {},
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const userRef = useRef(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.location.hash.includes("type=recovery") ||
      window.location.search.includes("type=recovery") ||
      window.location.search.includes("mode=recovery") ||
      sessionStorage.getItem("auth_recovery_mode") === "true"
    );
  });

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    try {
      sessionStorage.removeItem("auth_recovery_mode");
    } catch (_e) {}
  }, []);

  // Carrega os dados de autorização do usuário na tabela tenant_admins
  const fetchUserProfile = useCallback(async (authUser) => {
    if (!authUser || !supabase) return null;

    try {
      const { data: member, error } = await supabase
        .from("tenant_admins")
        .select("id, user_id, tenant_id, role, username, is_active")
        .eq("user_id", authUser.id)
        .maybeSingle();

      if (error || !member) {
        return null;
      }

      let tenantSlug = null;
      let tenantCode = null;
      let tenantName = "Restaurante";

      if (member.tenant_id) {
        const { data: tenant } = await supabase
          .from("tenants")
          .select("id, code, slug, name")
          .eq("id", member.tenant_id)
          .maybeSingle();

        if (tenant) {
          tenantSlug = tenant.slug;
          tenantCode = tenant.code;
          tenantName = tenant.name;
        }
      }

      let resolvedPermissions = ["*"];
      if (member.role !== "super_admin" && member.role !== "admin") {
        const { data: adminProfile } = await supabase
          .from("admin_users")
          .select("permissions")
          .eq("id", authUser.id)
          .maybeSingle();
        if (Array.isArray(adminProfile?.permissions) && adminProfile.permissions.length > 0) {
          resolvedPermissions = adminProfile.permissions;
        }
      }

      const sessionUser = {
        id: member.id,
        user_id: authUser.id,
        email: authUser.email,
        username: member.username,
        role: member.role,
        tenant_id: member.tenant_id,
        tenant_slug: tenantSlug,
        tenant_code: tenantCode,
        tenant_name: tenantName,
        permissions: resolvedPermissions,
      };

      // Sincroniza retrocompatibilidade com localStorage para código síncrono legado
      localStorage.setItem("admin_auth", "authenticated");
      localStorage.setItem("admin_user", JSON.stringify(sessionUser));
      if (member.tenant_id) {
        localStorage.setItem("current_tenant_id", member.tenant_id);
        if (tenantSlug) localStorage.setItem("current_tenant_slug", tenantSlug);
        if (tenantCode) localStorage.setItem("current_tenant_code", String(tenantCode));
        if (tenantName) localStorage.setItem("current_tenant_name", tenantName);
      }

      return sessionUser;
    } catch (_err) {
      return null;
    }
  }, []);

  // Limpa estados e storages locais
  const clearSession = useCallback(() => {
    soundAlert.stopContinuousAlert();
    soundAlert.setPendingCount(0);
    setUser(null);
    setIsAdminAuthenticated(false);
    localStorage.removeItem("admin_auth");
    localStorage.removeItem("admin_user");
  }, []);


  // Inicialização e escuta reativa com Supabase onAuthStateChange
  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured() || !supabase) {
      // Fallback offline / mock se Supabase não estiver configurado
      const stored = localStorage.getItem("admin_auth");
      const rawUser = localStorage.getItem("admin_user");
      if (stored === "authenticated" && rawUser) {
        try {
          setUser(JSON.parse(rawUser));
          setIsAdminAuthenticated(true);
        } catch (_e) {
          clearSession();
        }
      }
      setIsLoadingAuth(false);
      return;
    }

    const restoreOfflineSession = () => {
      try {
        const stored = localStorage.getItem("admin_auth");
        const rawUser = localStorage.getItem("admin_user");
        if (stored === "authenticated" && rawUser) {
          const parsed = JSON.parse(rawUser);
          if (parsed && parsed.id) {
            setUser(parsed);
            setIsAdminAuthenticated(true);
            return true;
          }
        }
      } catch (_e) {}
      return false;
    };

    const initAuth = async () => {
      try {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          if (mounted && restoreOfflineSession()) {
            return;
          }
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          const profile = await fetchUserProfile(session.user);
          if (mounted) {
            if (profile) {
              setUser(profile);
              setIsAdminAuthenticated(true);
            } else if ((typeof navigator !== "undefined" && navigator.onLine === false) || restoreOfflineSession()) {
              // Em modo offline ou falha transitória de rede, mantém a sessão local em cache
            } else {
              clearSession();
            }
          }
        } else if (mounted) {
          if (typeof navigator !== "undefined" && navigator.onLine === false && restoreOfflineSession()) {
            return;
          }
          clearSession();
        }
      } catch (_e) {
        if (mounted && !restoreOfflineSession()) {
          clearSession();
        }
      } finally {
        if (mounted) setIsLoadingAuth(false);
      }
    };

    initAuth();

    // ⚡ Escuta reativa de mudanças de sessão em tempo real
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      if (event === "PASSWORD_RECOVERY") {
        try {
          sessionStorage.setItem("auth_recovery_mode", "true");
        } catch (_e) {}
        setIsPasswordRecovery(true);
        setIsLoadingAuth(false);
      } else if (event === "SIGNED_OUT" || !session) {
        const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        if (isOfflineNow && restoreOfflineSession()) {
          setIsLoadingAuth(false);
          return;
        }
        try {
          sessionStorage.removeItem("auth_recovery_mode");
        } catch (_e) {}
        setIsPasswordRecovery(false);
        clearSession();
        setIsLoadingAuth(false);
      } else if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        // Atualiza a sessão silenciosamente em background sem desmontar o app, fechar modais ou reiniciar telas
        fetchUserProfile(session.user).then((profile) => {
          if (mounted && profile) {
            setUser(profile);
            setIsAdminAuthenticated(true);
          }
        });
      } else if (event === "SIGNED_IN") {
        // Apenas aciona loading na inicialização fria se não houver usuário ativo
        const isInitialLogin = !userRef.current;
        if (isInitialLogin) {
          setIsLoadingAuth(true);
        }
        fetchUserProfile(session.user).then((profile) => {
          if (mounted) {
            if (profile) {
              setUser(profile);
              setIsAdminAuthenticated(true);
            } else if (isInitialLogin) {
              clearSession();
            }
            if (isInitialLogin) {
              setIsLoadingAuth(false);
            }
          }
        });
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [clearSession, fetchUserProfile]);

  const logout = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (_e) {}
    }
    clearSession();
  };

  const refreshSession = async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const rawUser = localStorage.getItem("admin_user");
      const adminAuth = localStorage.getItem("admin_auth");
      if (adminAuth === "authenticated" && rawUser) {
        try {
          const parsed = JSON.parse(rawUser);
          if (parsed && parsed.id) {
            setUser(parsed);
            setIsAdminAuthenticated(true);
            return;
          }
        } catch {}
      }
    }
    if (isSupabaseConfigured() && supabase) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const profile = await fetchUserProfile(session.user);
        if (profile) {
          setUser(profile);
          setIsAdminAuthenticated(true);
        }
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        tenantId: user?.tenant_id || null,
        isAdminAuthenticated,
        isLoadingAuth,
        isPasswordRecovery,
        clearPasswordRecovery,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
