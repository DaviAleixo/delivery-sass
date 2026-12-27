import React from "react";

const DEFAULT_WHATSAPP_MESSAGE =
  "Olá! Vim pela página do PedeMuleke e gostaria de tirar uma dúvida sobre o sistema.";

export function getSupportWhatsAppUrl(message = DEFAULT_WHATSAPP_MESSAGE) {
  const rawPhone = String(import.meta.env.VITE_SUPPORT_WHATSAPP || "").replace(/\D/g, "");
  const phone = rawPhone.startsWith("55") || !rawPhone ? rawPhone : `55${rawPhone}`;
  const encodedText = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`;
}

export default function WhatsAppFloat() {
  return (
    <a
      href={getSupportWhatsAppUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com especialista no WhatsApp"
      className="group fixed bottom-5 right-5 z-50 flex h-14 min-w-14 items-center justify-center rounded-full bg-[#00d16a] px-3.5 text-[#001222] shadow-[0_10px_30px_rgba(0,209,106,0.35)] ring-1 ring-white/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#00e274] hover:shadow-[0_14px_34px_rgba(0,209,106,0.5)] active:scale-95 md:bottom-6 md:right-6 md:hover:px-5"
    >
      <img
        src="/imgs/wpp.svg"
        alt="WhatsApp"
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 object-contain brightness-0"
      />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold tracking-tight opacity-0 transition-all duration-300 md:inline-block md:group-hover:ml-2.5 md:group-hover:max-w-[200px] md:group-hover:opacity-100">
        Falar com especialista
      </span>
    </a>
  );
}
