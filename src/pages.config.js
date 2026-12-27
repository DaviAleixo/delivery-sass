import { lazyWithRetry } from './utils/lazyWithRetry';
import __Layout from './Layout.jsx';

export const PAGES = {
  "AdminLogin": lazyWithRetry(() => import('./pages/AdminLogin')),
  "SuperAdmin": lazyWithRetry(() => import('./pages/SuperAdmin')),
  "PDV": lazyWithRetry(() => import('./pages/PDV')),
  "PDVOrders": lazyWithRetry(() => import('./pages/PDVOrders')),
  "CashManagement": lazyWithRetry(() => import('./pages/CashManagement')),
  "Financial": lazyWithRetry(() => import('./pages/Financial')),
  "Tables": lazyWithRetry(() => import('./pages/Tables')),
  "Waiter": lazyWithRetry(() => import('./pages/Waiter')),
  "KDS": lazyWithRetry(() => import('./pages/KDS')),
  "DeliveryDrivers": lazyWithRetry(() => import('./pages/DeliveryDrivers')),
  "Banners": lazyWithRetry(() => import('./pages/Banners')),
  "Categories": lazyWithRetry(() => import('./pages/Categories')),
  "Clients": lazyWithRetry(() => import('./pages/Clients')),
  "Coupons": lazyWithRetry(() => import('./pages/Coupons')),
  "Dashboard": lazyWithRetry(() => import('./pages/Dashboard')),
  "Home": lazyWithRetry(() => import('./pages/Home')),
  "Menu": lazyWithRetry(() => import('./pages/Menu')),
  "MyOrders": lazyWithRetry(() => import('./pages/MyOrders')),
  "Orders": lazyWithRetry(() => import('./pages/Orders')),
  "PrintOrder": lazyWithRetry(() => import('./pages/PrintOrder')),
  "PrintShiftClosing": lazyWithRetry(() => import('./pages/PrintShiftClosing')),
  "Products": lazyWithRetry(() => import('./pages/Products')),
  "Stock": lazyWithRetry(() => import('./pages/Stock')),
  "Complements": lazyWithRetry(() => import('./pages/Complements')),
  "Reports": lazyWithRetry(() => import('./pages/Reports')),
  "Settings": lazyWithRetry(() => import('./pages/Settings')),
};

export const pagesConfig = {
  mainPage: "Menu",
  Pages: PAGES,
  Layout: __Layout,
};
