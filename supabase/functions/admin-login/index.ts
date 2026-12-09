// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const RESERVED_SLUGS = new Set([
  "login", "adminlogin", "superadmin", "master", "menu", "myorders", "home",
  "printorder", "dashboard", "orders", "settings", "pdv", "kds", "tables",
  "clients", "products", "categories", "complements", "coupons", "banners",
  "reports", "financial", "cash", "deliverydrivers", "privacy", "privacidade",
  "terms", "termos", "admin", "api", "app", "signup", "cadastro"
]);

function normalizeSlug(raw = "") {
  return String(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonRes({ success: false, error: "Método não permitido." }, 405);
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonRes({ success: false, error: "Serviço de autenticação não configurado." }, 500);
  }

  try {
    const body = await req.json();
    const action = String(body?.action || "login");
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const supabasePublic = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (action === "login") {
      const cleanStore = String(body?.storeIdentifier || "").trim().toLowerCase();
      const cleanUser = String(body?.username || "").trim();
      const cleanPassword = String(body?.password || "").trim();

      if (!cleanStore || !cleanUser || !cleanPassword) {
        return jsonRes({ success: false, error: "Informe loja, usuário e senha." }, 400);
      }

      let emailToTry = cleanUser;
      if (!cleanUser.includes("@")) {
        const { data: resolvedEmail } = await supabaseAdmin.rpc("resolve_admin_login_email", {
          p_username: cleanUser,
          p_tenant_slug: cleanStore,
        });
        emailToTry = resolvedEmail || `${cleanUser.toLowerCase()}@${cleanStore}.delivery.internal`;
      }

      const { data: authResult, error: authError } = await supabasePublic.auth.signInWithPassword({
        email: emailToTry,
        password: cleanPassword,
      });

      // Nunca revelar se o e-mail existe ou não — exceto quando falta confirmar o próprio e-mail
      if (authError || !authResult?.session || !authResult?.user) {
        const msgLower = String(authError?.message || "").toLowerCase();
        if (msgLower.includes("email not confirmed")) {
          return jsonRes({
            success: false,
            needsEmailConfirmation: true,
            email: emailToTry.includes("@") && !emailToTry.endsWith(".delivery.internal") ? emailToTry : undefined,
            error: "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada ou spam.",
          }, 403);
        }
        return jsonRes({ success: false, error: "Identificador da loja, usuário ou senha incorretos." }, 401);
      }

      const { data: profile } = await supabaseAdmin
        .from("tenant_admins")
        .select("id, user_id, tenant_id, role, username, is_active")
        .eq("user_id", authResult.user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (!profile) {
        return jsonRes({ success: false, error: "Usuário autenticado, mas nenhum perfil administrativo ativo foi encontrado." }, 403);
      }

      if ((cleanStore === "superadmin" || cleanStore === "master") && profile.role !== "super_admin") {
        return jsonRes({ success: false, error: "Acesso negado. Este usuário não possui privilégios de SuperAdmin." }, 403);
      }

      let tenant = null;
      if (profile.tenant_id) {
        const { data: tenantData } = await supabaseAdmin
          .from("tenants")
          .select("id, slug, name, plan, salon_mode")
          .eq("id", profile.tenant_id)
          .maybeSingle();
        tenant = tenantData || null;
      }

      let resolvedPermissions: string[] = ["*"];
      if (profile.role !== "super_admin" && profile.role !== "admin") {
        const { data: adminUser } = await supabaseAdmin
          .from("admin_users")
          .select("permissions")
          .eq("id", authResult.user.id)
          .maybeSingle();
        resolvedPermissions = Array.isArray(adminUser?.permissions) ? adminUser.permissions : [];
      }

      return jsonRes({
        success: true,
        session: {
          access_token: authResult.session.access_token,
          refresh_token: authResult.session.refresh_token,
        },
        profile: {
          id: profile.id,
          user_id: authResult.user.id,
          username: profile.username,
          role: profile.role || "admin",
          tenant_id: profile.tenant_id,
          tenant_slug: tenant?.slug || null,
          tenant_name: tenant?.name || "Restaurante",
          tenant_plan: tenant?.plan || "basic",
          tenant_salon_mode: tenant?.salon_mode || "full",
          permissions: resolvedPermissions,
        },
      });
    }

    if (action === "request_reset") {
      const cleanStore = String(body?.storeIdentifier || "").trim().toLowerCase();
      const cleanEmail = String(body?.email || "").trim().toLowerCase();
      const redirectTo = String(body?.redirectTo || "").trim();

      if (!cleanStore || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith(".delivery.internal")) {
        return jsonRes({ success: false, error: "Informe um Código da Loja e um e-mail real válido." }, 400);
      }

      const { data: isAuthorized } = await supabaseAdmin.rpc("verify_admin_reset_email", {
        p_tenant_slug: cleanStore,
        p_email: cleanEmail,
      });

      if (isAuthorized) {
        await supabasePublic.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: redirectTo || undefined,
        });
      }

      // Sempre retorna resposta neutra para impedir enumeração de e-mails de admins/SuperAdmin
      return jsonRes({
        success: true,
        message: "Se este e-mail estiver vinculado à loja informada, enviaremos o link de redefinição em instantes.",
      });
    }

    if (action === "resend_confirmation") {
      const cleanEmail = String(body?.email || "").trim().toLowerCase();
      const redirectTo = String(body?.redirectTo || "").trim();

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith(".delivery.internal")) {
        return jsonRes({ success: false, error: "Informe um e-mail válido." }, 400);
      }

      const { error: resendErr } = await supabasePublic.auth.resend({
        type: "signup",
        email: cleanEmail,
        options: { emailRedirectTo: redirectTo || undefined },
      });

      if (resendErr) {
        return jsonRes({ success: false, error: "Não foi possível reenviar agora. Aguarde alguns instantes e tente novamente." }, 400);
      }

      return jsonRes({
        success: true,
        message: "E-mail de confirmação reenviado! Verifique sua caixa de entrada e spam.",
      });
    }

    if (action === "signup") {
      const storeName = String(body?.storeName || "").trim();
      const cleanSlug = normalizeSlug(body?.storeSlug || storeName);
      const whatsapp = String(body?.whatsapp || "").replace(/\D/g, "");
      const city = String(body?.city || "").trim();
      const ownerName = String(body?.ownerName || "").trim();
      const cleanEmail = String(body?.email || "").trim().toLowerCase();
      const cleanPassword = String(body?.password || "").trim();
      const acceptTerms = body?.acceptTerms === true;
      const termsVersion = String(body?.termsVersion || "2026-12-01-v1").trim();
      const privacyVersion = String(body?.privacyVersion || "2026-12-01-v1").trim();
      const redirectTo = String(body?.redirectTo || "").trim();

      if (storeName.length < 2) {
        return jsonRes({ success: false, error: "Informe o nome do estabelecimento." }, 400);
      }
      if (cleanSlug.length < 3 || RESERVED_SLUGS.has(cleanSlug)) {
        return jsonRes({ success: false, error: "Escolha um código/link de loja válido com pelo menos 3 letras." }, 400);
      }
      if (!ownerName || ownerName.length < 2) {
        return jsonRes({ success: false, error: "Informe o nome do responsável." }, 400);
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith(".delivery.internal")) {
        return jsonRes({ success: false, error: "Informe um e-mail válido." }, 400);
      }
      if (cleanPassword.length < 6) {
        return jsonRes({ success: false, error: "A senha deve ter no mínimo 6 caracteres." }, 400);
      }
      if (!acceptTerms) {
        return jsonRes({ success: false, error: "É necessário aceitar os Termos de Uso e a Política de Privacidade." }, 400);
      }

      // 1. Verifica se o slug já existe
      const { data: existingTenant } = await supabaseAdmin
        .from("tenants")
        .select("id")
        .eq("slug", cleanSlug)
        .maybeSingle();

      if (existingTenant) {
        return jsonRes({ success: false, error: "Este código/link de loja já está em uso. Tente outro." }, 409);
      }

      // 2. Gera username limpo a partir do e-mail
      const ownerUsername =
        cleanEmail.split("@")[0].replace(/[^a-z0-9._-]/gi, "").toLowerCase().slice(0, 32) || "admin";

      // 3. Cria usuário no Supabase Auth (envia e-mail de confirmação via Resend SMTP configurado)
      const { data: signUpData, error: signUpErr } = await supabasePublic.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          emailRedirectTo: redirectTo || undefined,
          data: {
            username: ownerUsername,
            full_name: ownerName,
            signup_type: "tenant_owner",
            tenant_slug: cleanSlug,
          },
        },
      });

      const alreadyRegistered =
        signUpErr?.message?.toLowerCase().includes("already registered") ||
        (Array.isArray(signUpData?.user?.identities) && signUpData.user.identities.length === 0);

      if (alreadyRegistered) {
        return jsonRes({
          success: false,
          error: "Este e-mail já está cadastrado. Faça login ou use 'Esqueci minha senha'.",
        }, 409);
      }

      if (signUpErr || !signUpData?.user?.id) {
        return jsonRes({
          success: false,
          error: signUpErr?.message || "Não foi possível criar sua conta agora.",
        }, 400);
      }

      const authUserId = signUpData.user.id;
      const newTenantId = crypto.randomUUID();
      const brtTrialDate = new Date(Date.now() - 3 * 60 * 60 * 1000);
      brtTrialDate.setUTCDate(brtTrialDate.getUTCDate() + 7);
      const trialEndDate = brtTrialDate.toISOString().slice(0, 10);

      try {
        // 4. Cria a loja em trial de 7 dias (iniciando fechada para o lojista configurar antes de abrir)
        const { error: tenantErr } = await supabaseAdmin.from("tenants").insert({
          id: newTenantId,
          slug: cleanSlug,
          name: storeName,
          plan: "basic",
          salon_mode: "full",
          accepts_delivery: true,
          accepts_takeaway: true,
          is_active: true,
          manual_store_open: false,
          email: cleanEmail,
          phone: whatsapp || null,
          whatsapp: whatsapp || null,
          address_city: city || null,
          subscription_status: "pending",
          next_due_date: trialEndDate,
          monthly_price: 199.90,
          theme_config: {
            primary_color: "#047857",
            secondary_color: "#111827",
            layout_style: "standard",
          },
          delivery_fee: 0,
          min_order_value: 0,
        });
        if (tenantErr) throw tenantErr;

        // 5. Vincula dono em tenant_admins
        const { error: taErr } = await supabaseAdmin.from("tenant_admins").insert({
          tenant_id: newTenantId,
          user_id: authUserId,
          username: ownerUsername,
          role: "admin",
          is_active: true,
        });
        if (taErr) throw taErr;

        // 6. Sincroniza em admin_users (sem senha em texto plano)
        const { error: auErr } = await supabaseAdmin.from("admin_users").insert({
          id: authUserId,
          tenant_id: newTenantId,
          username: ownerUsername,
          password: "__supabase_auth__",
          role: "admin",
          permissions: ["*"],
          active: true,
        });
        if (auErr) throw auErr;

        // 7. Registra aceite dos Termos de Uso e Política de Privacidade
        const clientIp =
          req.headers.get("cf-connecting-ip") ||
          req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          null;
        const clientUa = req.headers.get("user-agent") || null;

        await supabaseAdmin.from("tenant_legal_acceptances").insert({
          tenant_id: newTenantId,
          user_id: authUserId,
          accepted_by_name: ownerName,
          accepted_by_username: ownerUsername,
          accepted_by_role: "admin",
          terms_version: termsVersion,
          privacy_version: privacyVersion,
          ip_address: clientIp,
          user_agent: clientUa,
        });

        return jsonRes({
          success: true,
          requiresEmailConfirmation: !signUpData.session,
          storeSlug: cleanSlug,
          email: cleanEmail,
          trialEndsAt: trialEndDate,
          message: signUpData.session
            ? "Conta criada com sucesso! Você já pode acessar seu painel."
            : "Conta criada! Enviamos um link de confirmação para o seu e-mail.",
        });
      } catch (provisionErr) {
        console.error("Erro ao provisionar loja no auto-cadastro:", provisionErr);
        try {
          await supabaseAdmin.from("tenants").delete().eq("id", newTenantId);
        } catch (_e) {}
        try {
          await supabaseAdmin.auth.admin.deleteUser(authUserId);
        } catch (_e) {}
        return jsonRes({
          success: false,
          error: "Erro ao configurar sua loja. Tente novamente em instantes.",
        }, 500);
      }
    }

    return jsonRes({ success: false, error: "Ação desconhecida." }, 400);
  } catch (_err) {
    return jsonRes({ success: false, error: "Erro ao processar autenticação." }, 500);
  }
});

