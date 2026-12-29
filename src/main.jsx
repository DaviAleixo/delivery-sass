import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// PWA exclusivo do Painel Administrativo (não ativa no cardápio público do cliente)
if (typeof window !== 'undefined') {
  const pathLower = window.location.pathname.toLowerCase();
  const isPublicCustomerRoute =
    pathLower === '/menu' ||
    pathLower.endsWith('/menu') ||
    pathLower.includes('/myorders') ||
    pathLower.includes('/meus-pedidos');

  if (isPublicCustomerRoute) {
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) manifestLink.remove();
  } else if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    });
  }
}
