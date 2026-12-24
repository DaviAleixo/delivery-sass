import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Check, ArrowRight, Sparkles } from "lucide-react";

const PLANS = [
  {
    name: "Plano Delivery",
    tag: "DELIVERY & RETIRADA",
    price: "99,90",
    desc: "Ideal para quem vende por Delivery e Retirada no Balcão sem comissão por pedido.",
    featured: false,
    features: [
      "Cardápio Digital próprio com link exclusivo",
      "Pedidos ilimitados e usuários ilimitados",
      "Gestor de Pedidos em tempo real + Impressão",
      "PIX Online automático (Mercado Pago)",
      "Pizza Meio a Meio, adicionais e cupons",
      "Cashback configurável no Delivery",
    ],
  },
  {
    name: "Plano Salão & PDV",
    tag: "MAIS ESCOLHIDO",
    price: "199,90",
    desc: "Ideal para bares, hamburguerias, pizzarias e restaurantes com balcão e mesas.",
    featured: true,
    features: [
      "Tudo do Plano Delivery +",
      "PDV Balcão ágil para vendas presenciais",
      "Salão & Mesas com QR Code e Autoatendimento",
      "Comandas individuais e divisão de conta",
      "Impressão separada por setor (Cozinha, Bar, Caixa)",
      "Cashback integrado também no PDV Balcão",
    ],
  },
  {
    name: "Plano Completo",
    tag: "CONTROLE TOTAL",
    price: "249,90",
    desc: "Cozinha em tela KDS, fechamento cego de caixa, estoque com XML e financeiro.",
    featured: false,
    features: [
      "Tudo do Plano Salão & PDV +",
      "KDS — Monitor de Cozinha e Bar em tempo real",
      "Gestão de Caixa e Fechamento Cego antifraude",
      "Controle de Estoque e Importação de XML NF-e",
      "Relatórios de CMV e Lucro Líquido real",
      "Controle Financeiro completo (contas e fluxo)",
    ],
  },
];

export default function Pricing() {
  return (
    <section className="pr-section" aria-label="Planos e Preços">
      <div className="pr-wrap">
        <motion.div
          className="pr-head"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="pr-eyebrow">Planos &amp; Preços</span>
          <h2>
            Mensalidade fixa, <span>zero comissão</span> por pedido.
          </h2>
          <p>
            Comece com 7 dias grátis com tudo liberado para testar no seu restaurante. Sem fidelidade e sem surpresa no fim do mês.
          </p>
        </motion.div>

        <div className="pr-grid">
          {PLANS.map((plan, idx) => (
            <motion.article
              key={plan.name}
              className={`pr-card ${plan.featured ? "featured" : ""}`}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -6 }}
            >
              {plan.featured && <div className="pr-featured-glow" aria-hidden="true" />}

              <div className="pr-card-top">
                <div className="pr-tag-row">
                  <span className="pr-tag">{plan.tag}</span>
                  {plan.featured && (
                    <span className="pr-badge-live">
                      <Sparkles size={12} />
                      <span>Recomendado</span>
                    </span>
                  )}
                </div>
                <h3>{plan.name}</h3>
                <p className="pr-desc">{plan.desc}</p>
                <div className="pr-price">
                  <small>R$</small>
                  <strong>{plan.price}</strong>
                  <small>/mês</small>
                </div>
                <ul className="pr-features">
                  {plan.features.map((f) => (
                    <li key={f}>
                      <Check size={16} className="pr-check" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                className="pr-btn-wrap"
              >
                <Link to="/login?signup=1" className="pr-btn">
                  {plan.featured && <span className="pr-btn-shimmer" aria-hidden="true" />}
                  <span className="pr-btn-label">Testar 7 dias grátis</span>
                  <span className="pr-btn-arrow" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </Link>
              </motion.div>
            </motion.article>
          ))}
        </div>

        <motion.div
          className="pr-note"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45, delay: 0.15 }}
        >
          <span>
            <strong>Módulo Fiscal (NFC-e) opcional:</strong> + R$ 70,00/mês por CNPJ ativo apenas se desejar emitir cupom fiscal pelo sistema.
          </span>
          <span>Sem taxa de adesão • Cancele quando quiser</span>
        </motion.div>
      </div>
    </section>
  );
}
