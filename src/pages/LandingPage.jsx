import React, { Suspense, lazy } from "react";
import Hero from "@/sections/hero/App.jsx";
import "@/sections/hero/style.css";
import "@/sections/business-confidence/style.css";
import "@/sections/payments-and-financial/style.css";
import "@/sections/industries-served/style.css";
import "@/sections/customer-stories/style.css";
import "@/sections/pricing/style.css";
import "@/sections/faq/style.css";
import "@/sections/contact-call-to-action/style.css";
import "@/sections/footer/style.css";

const BusinessConfidence = lazy(() => import("@/sections/business-confidence/App.jsx"));
const PaymentsAndFinancial = lazy(() => import("@/sections/payments-and-financial/App.jsx"));
const IndustriesServed = lazy(() => import("@/sections/industries-served/App.jsx"));
const CustomerStories = lazy(() => import("@/sections/customer-stories/App.jsx"));
const Pricing = lazy(() => import("@/sections/pricing/App.jsx"));
const Faq = lazy(() => import("@/sections/faq/App.jsx"));
const ContactCallToAction = lazy(() => import("@/sections/contact-call-to-action/App.jsx"));
const Footer = lazy(() => import("@/sections/footer/App.jsx"));
const WhatsAppFloat = lazy(() => import("@/sections/whatsapp-float/WhatsAppFloat.jsx"));

export default function LandingPage() {
  return (
    <div id="top" className="min-h-screen w-full overflow-x-clip bg-[#001222]">
      <div className="hero-root">
        <Hero />
      </div>
      <Suspense fallback={null}>
        <div id="beneficios" className="business-confidence-root">
          <BusinessConfidence />
        </div>
        <div id="controle" className="payments-and-financial-root">
          <PaymentsAndFinancial />
        </div>
        <div id="segmentos" className="industries-served-root">
          <IndustriesServed />
        </div>
        <div id="diferenciais" className="customer-stories-root">
          <CustomerStories />
        </div>
        <div id="planos" className="pricing-root">
          <Pricing />
        </div>
        <div id="faq" className="faq-root">
          <Faq />
        </div>
        <div id="comecar" className="contact-call-to-action-root">
          <ContactCallToAction />
        </div>
        <div className="footer-root">
          <Footer />
        </div>
        <WhatsAppFloat />
      </Suspense>
    </div>
  );
}
