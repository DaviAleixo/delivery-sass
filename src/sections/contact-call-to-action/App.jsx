import React from "react";
import { Link } from "react-router-dom";
import { getSupportWhatsAppUrl } from "@/sections/whatsapp-float/WhatsAppFloat.jsx";

export default function ContactCallToAction() {
  return (
    <section className="contact-cta" aria-labelledby="contact-title">
      <div className="contact-content">
        <h2 id="contact-title">Se você quer lucrar mais sem comissão, não existe alternativa</h2>
        <div className="contact-actions">
          <Link className="contact-button" to="/login?signup=1">
            <span className="label-window">
              <span className="label original">
                <span>Criar minha loja grátis</span>
              </span>
              <span className="label replacement" aria-hidden="true">
                <span>Criar minha loja grátis</span>
              </span>
            </span>
          </Link>
          <a
            className="contact-button contact-button-wpp"
            href={getSupportWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
          >
            <img src="/imgs/wpp.svg" alt="" aria-hidden="true" width={18} height={18} className="wpp-icon" />
            <span>Falar no WhatsApp</span>
          </a>
        </div>
      </div>
    </section>
  );
}
