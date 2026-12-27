import React, { useState } from "react";

const FAQS = [
  {
    q: "Como funcionam os 7 dias grátis?",
    a: "Você cria sua loja em minutos e testa o sistema completo gratuitamente por 7 dias. Só escolhe e ativa um plano se gostar do resultado na sua operação.",
  },
  {
    q: "O PedeMuleke cobra alguma comissão por pedido?",
    a: "Não. A comissão é 0% em todos os planos. Todo o valor dos pedidos vendidos no seu cardápio digital, salão ou balcão fica 100% com o seu estabelecimento.",
  },
  {
    q: "Como funciona o Cashback configurável?",
    a: "No painel administrativo, você define a porcentagem de cashback (ex.: 5%) que o cliente ganha ao comprar no seu Delivery ou PDV Balcão. Esse crédito fica vinculado ao cliente para ele voltar e gastar na sua própria loja.",
  },
  {
    q: "Funciona com minha impressora térmica atual?",
    a: "Sim. O PedeMuleke conta com impressão direta para impressoras térmicas (58mm e 80mm) via spooler Windows, podendo separar pedidos automaticamente entre cozinha, bar e caixa.",
  },
  {
    q: "Tem fidelidade ou multa para cancelar?",
    a: "Nenhuma fidelidade. Você pode mudar de plano conforme sua operação cresce ou cancelar a assinatura a qualquer momento sem multa.",
  },
  {
    q: "Sou obrigado a contratar emissão fiscal (NFC-e)?",
    a: "Não. O módulo fiscal é opcional (+ R$ 70,00/mês por CNPJ ativo) apenas para estabelecimentos que desejam emitir NFC-e diretamente pelo sistema.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState(0);

  return (
    <section className="fq-section" aria-label="Perguntas Frequentes">
      <div className="fq-wrap">
        <div className="fq-left">
          <span className="fq-eyebrow">Dúvidas Frequentes</span>
          <h2>
            Tudo claro antes de <span>começar.</span>
          </h2>
          <p>
            Respostas diretas sobre implantação, impressão, cashback, mensalidade e funcionamento no dia a dia.
          </p>
        </div>

        <ul className="fq-list">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <li key={item.q} className={`fq-item ${isOpen ? "open" : ""}`}>
                <button
                  type="button"
                  className="fq-btn"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                >
                  <span>{item.q}</span>
                  <span className="fq-icon" aria-hidden="true">+</span>
                </button>
                {isOpen && <div className="fq-answer">{item.a}</div>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
