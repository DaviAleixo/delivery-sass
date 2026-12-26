import React, { Suspense } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, Navigate, useParams, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { TenantProvider, useTenant } from '@/lib/TenantContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import DynamicHead from '@/components/DynamicHead';
import ErrorBoundary from '@/components/ErrorBoundary';
import { PrintQueueProvider } from '@/hooks/useFifoPrintQueue';
import StagingBanner from '@/components/common/StagingBanner';
import { ConfirmDialogHost } from '@/components/ui/ConfirmDialogHost';
import { lazyWithRetry } from '@/utils/lazyWithRetry';

const PDVPage = lazyWithRetry(() => import('./pages/PDV'));
const AdminLoginPage = lazyWithRetry(() => import('./pages/AdminLogin'));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/PrivacyPolicy'));
const TermsOfUsePage = lazyWithRetry(() => import('./pages/TermsOfUse'));
const LandingPage = lazyWithRetry(() => import('./pages/LandingPage'));

const RouteLoader = () => (
  <div className="min-h-[50vh] w-full flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-emerald-100 border-t-[#16a34a] rounded-full animate-spin" />
  </div>
);

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => {
  const { slug } = useParams();
  const content = Layout ? (
    <Layout currentPageName={currentPageName} key={slug || 'root'}>{children}</Layout>
  ) : (
    <React.Fragment key={slug || 'root'}>{children}</React.Fragment>
  );
  return <ErrorBoundary>{content}</ErrorBoundary>;
};

// Redireciona a raiz da loja (/:slug) para o cardápio da loja (/:slug/menu)
const StoreRootRedirect = () => {
  const { slug } = useParams();
  const { isLoadingTenant, tenantNotFound, tenant } = useTenant();
  const cleanSlug = (slug || "").toLowerCase();
  if (cleanSlug === "login" || cleanSlug === "adminlogin" || cleanSlug === "admin") {
    return <Navigate to="/login" replace />;
  }
  if (isLoadingTenant) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-emerald-600 rounded-full animate-spin"></div>
      </div>
    );
  }
  if (tenantNotFound || !tenant) {
    return <PageNotFound />;
  }
  const targetSlug = slug || (typeof window !== "undefined" ? localStorage.getItem("current_tenant_slug") : null) || "vrumm";
  return <Navigate to={`/${targetSlug}/menu`} replace />;
};

// Renderiza o cardápio da loja garantindo que slugs reservados ou inexistentes nunca abram cardápio falso
const StoreMenuRoute = () => {
  const { slug } = useParams();
  const { isLoadingTenant, tenantNotFound, tenant } = useTenant();
  const cleanSlug = (slug || "").toLowerCase();
  if (cleanSlug === "login" || cleanSlug === "adminlogin" || cleanSlug === "admin") {
    return <Navigate to="/login" replace />;
  }
  if (isLoadingTenant) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-emerald-600 rounded-full animate-spin"></div>
      </div>
    );
  }
  if (tenantNotFound || !tenant) {
    return <PageNotFound />;
  }
  return (
    <LayoutWrapper currentPageName="Menu">
      {Pages["Menu"] ? React.createElement(Pages["Menu"]) : <MainPage />}
    </LayoutWrapper>
  );
};

// Redireciona rotas legadas de login para /login preservando query/hash (ex: token de recuperação) e slug opcional
const LoginRedirect = () => {
  const { slug } = useParams();
  const location = useLocation();
  return (
    <Navigate
      to={`/login${location.search || ""}${location.hash || ""}`}
      replace
      state={slug ? { slug: slug.toLowerCase() } : location.state}
    />
  );
};

// Redireciona rotas soltas para a rota da loja ativa com prefixo /:slug
const SlugRedirect = ({ targetPage = "menu" }) => {
  let currentSlug = null;
  const rawUser = typeof window !== "undefined" ? localStorage.getItem("admin_user") : null;
  if (rawUser) {
    try {
      const parsed = JSON.parse(rawUser);
      if (parsed?.tenant_slug && parsed?.role !== "super_admin") {
        currentSlug = parsed.tenant_slug;
      }
    } catch {}
  }
  if (!currentSlug) {
    currentSlug = (typeof window !== "undefined" ? localStorage.getItem("current_tenant_slug") : null) || "vrumm";
  }
  const target = targetPage ? `/${currentSlug}/${targetPage}` : `/${currentSlug}/menu`;
  return <Navigate to={target} replace />;
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    // auth_required or other errors: allow public access, don't redirect
  }

  // Render the main app
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
      {/* 1. Rota raiz "/" (única página institucional ativa) */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/solucoes" element={<Navigate to="/" replace />} />
      <Route path="/planos" element={<Navigate to="/" replace />} />
      <Route path="/sobre" element={<Navigate to="/" replace />} />

      {/* 2. Painel Master Super Admin e Login Master Geral (únicas páginas globais sem slug) */}
      {Pages["SuperAdmin"] && (
        <Route
          path="/SuperAdmin"
          element={
            <LayoutWrapper currentPageName="SuperAdmin">
              {React.createElement(Pages["SuperAdmin"])}
            </LayoutWrapper>
          }
        />
      )}
      {Pages["SuperAdmin"] && (
        <Route
          path="/superadmin"
          element={
            <LayoutWrapper currentPageName="SuperAdmin">
              {React.createElement(Pages["SuperAdmin"])}
            </LayoutWrapper>
          }
        />
      )}
      <Route
        path="/login"
        element={
          <LayoutWrapper currentPageName="AdminLogin">
            <AdminLoginPage />
          </LayoutWrapper>
        }
      />
      <Route path="/Login" element={<LoginRedirect />} />
      <Route path="/AdminLogin" element={<LoginRedirect />} />
      <Route path="/adminlogin" element={<LoginRedirect />} />

      {/* Páginas legais públicas (LGPD, Privacidade e Termos de Uso) */}
      <Route path="/privacidade" element={<ErrorBoundary><PrivacyPolicyPage /></ErrorBoundary>} />
      <Route path="/politica-de-privacidade" element={<Navigate to="/privacidade" replace />} />
      <Route path="/termos" element={<ErrorBoundary><TermsOfUsePage /></ErrorBoundary>} />
      <Route path="/termos-de-uso" element={<Navigate to="/termos" replace />} />

      {/* 3. Redirecionamentos de rotas soltas (ex: /Menu, /Dashboard) para a rota com slug da loja ativa */}
      <Route path="/Menu" element={<SlugRedirect targetPage="menu" />} />
      <Route path="/menu" element={<SlugRedirect targetPage="menu" />} />
      <Route path="/Home" element={<SlugRedirect targetPage="menu" />} />
      <Route path="/home" element={<SlugRedirect targetPage="menu" />} />
      <Route path="/PDV" element={<SlugRedirect targetPage="PDV" />} />
      <Route path="/pdv" element={<SlugRedirect targetPage="PDV" />} />
      <Route path="/MyOrders" element={<SlugRedirect targetPage="MyOrders" />} />
      <Route path="/myorders" element={<SlugRedirect targetPage="MyOrders" />} />
      <Route path="/meus-pedidos" element={<SlugRedirect targetPage="MyOrders" />} />

      {Object.keys(Pages).map((pageKey) => {
        if (pageKey === "SuperAdmin" || pageKey === "AdminLogin" || pageKey === "Menu" || pageKey === "Home") {
          return null;
        }
        return (
          <React.Fragment key={`redirect-${pageKey}`}>
            <Route path={`/${pageKey}`} element={<SlugRedirect targetPage={pageKey} />} />
            {pageKey !== pageKey.toLowerCase() && (
              <Route path={`/${pageKey.toLowerCase()}`} element={<SlugRedirect targetPage={pageKey} />} />
            )}
          </React.Fragment>
        );
      })}

      {/* 4. Rotas Multi-Tenant com Slug obrigatório (:slug, :slug/menu, :slug/dashboard, etc.) */}
      <Route path="/:slug" element={<StoreRootRedirect />} />
      <Route path="/:slug/menu" element={<StoreMenuRoute />} />
      <Route path="/:slug/Menu" element={<StoreMenuRoute />} />
      <Route path="/:slug/myorders" element={
        <LayoutWrapper currentPageName="MyOrders">
          {Pages["MyOrders"] ? React.createElement(Pages["MyOrders"]) : <MainPage />}
        </LayoutWrapper>
      } />
      <Route path="/:slug/meus-pedidos" element={
        <LayoutWrapper currentPageName="MyOrders">
          {Pages["MyOrders"] ? React.createElement(Pages["MyOrders"]) : <MainPage />}
        </LayoutWrapper>
      } />
      <Route path="/:slug/admin" element={<LoginRedirect />} />
      <Route path="/:slug/login" element={<LoginRedirect />} />
      <Route path="/:slug/AdminLogin" element={<LoginRedirect />} />
      <Route path="/:slug/adminlogin" element={<LoginRedirect />} />
      <Route path="/:slug/PDV" element={
        <LayoutWrapper currentPageName="PDV">
          <PDVPage />
        </LayoutWrapper>
      } />
      <Route path="/:slug/pdv" element={
        <LayoutWrapper currentPageName="PDV">
          <PDVPage />
        </LayoutWrapper>
      } />
      <Route path="/:slug/garcom" element={
        <LayoutWrapper currentPageName="Waiter">
          {Pages["Waiter"] ? React.createElement(Pages["Waiter"]) : <MainPage />}
        </LayoutWrapper>
      } />
      <Route path="/garcom" element={<SlugRedirect targetPage="garcom" />} />

      {/* Mapeamento de todas as páginas do painel com prefixo do slug da loja (:slug/:path) */}
      {Object.entries(Pages)
        .filter(([path]) => path !== "AdminLogin" && path !== "SuperAdmin")
        .flatMap(([path, Page]) => [
        <Route
          key={`slug-${path}`}
          path={`/:slug/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />,
        ...(path !== path.toLowerCase() ? [
          <Route
            key={`slug-${path}-lower`}
            path={`/:slug/${path.toLowerCase()}`}
            element={
              <LayoutWrapper currentPageName={path}>
                <Page />
              </LayoutWrapper>
            }
          />
        ] : [])
      ])}

      <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <TenantProvider>
            <PrintQueueProvider>
              <DynamicHead />
              <NavigationTracker />
              <AuthenticatedApp />
            </PrintQueueProvider>
          </TenantProvider>
        </Router>
        <Toaster />
        <ConfirmDialogHost />
        <StagingBanner />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;