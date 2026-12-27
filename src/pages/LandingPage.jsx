import React from "react";
import Hero from "@/sections/hero/App.jsx";
import "@/sections/hero/style.css";
import BusinessConfidence from "@/sections/business-confidence/App.jsx";
import "@/sections/business-confidence/style.css";
import PaymentsAndFinancial from "@/sections/payments-and-financial/App.jsx";
import "@/sections/payments-and-financial/style.css";
import IndustriesServed from "@/sections/industries-served/App.jsx";
import "@/sections/industries-served/style.css";
import CustomerStories from "@/sections/customer-stories/App.jsx";
import "@/sections/customer-stories/style.css";
import Pricing from "@/sections/pricing/App.jsx";
import "@/sections/pricing/style.css";
import Faq from "@/sections/faq/App.jsx";
import "@/sections/faq/style.css";
import ContactCallToAction from "@/sections/contact-call-to-action/App.jsx";
import "@/sections/contact-call-to-action/style.css";
import Footer from "@/sections/footer/App.jsx";
import "@/sections/footer/style.css";
import WhatsAppFloat from "@/sections/whatsapp-float/WhatsAppFloat.jsx";

export default function LandingPage() {
  return (
    <div id="top" className="min-h-screen w-full overflow-x-clip bg-[#001222]">
      <div className="hero-root">
        <Hero />
      </div>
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
    </div>
  );
}
