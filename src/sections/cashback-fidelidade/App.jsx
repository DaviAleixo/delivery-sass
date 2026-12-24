import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Coins, QrCode, TicketPercent, ArrowRight } from "lucide-react";

const PERCENTAGES = [3, 5, 8, 10];
const TICKETS = [45, 65, 90, 120];

export default function CashbackFidelidade() {
  const [percent, setPercent] = useState(5);
  const [ticket, setTicket] = useState(65);

  const clientCashback = ((ticket * percent) / 100).toFixed(2).replace(".", ",");
  const appFee = ((ticket * 25) / 100).toFixed(2).replace(".", ",");
  const merchantSaves = ((ticket * (25 - percent)) / 100).toFixed(2).replace(".", ",");

  return (
    <section className="cb-section" aria-label="Cashback, Cupons e Autoatendimento">
      <div className="cb-wrap">
        <div className="cb-copy">
          <span className="cb-eyebrow">
            <i />
            Fidelidade &amp; Diferenciais
          </span>
          <h2>
            Seu cliente compra, ganha <span>cashback</span> e volta direto para você.
          </h2>
          <p className="cb-lead">
            Em vez de pagar até 25% de comissão para aplicativos de entrega, você configura sua própria regra de cashback e transforma cada pedido em recompra no seu cardápio e no balcão.
          </p>

          <div className="cb-pillars">
            <div className="cb-pillar">
              <span className="cb-pillar-icon">
                <Coins size={16} />
              </span>
              <div>
                <strong>Cashback configurável por você</strong>
                <p>Defina a porcentagem de volta no Delivery e no PDV Balcão para fidelizar clientes recorrentes.</p>
              </div>
            </div>
            <div className="cb-pillar">
              <span className="cb-pillar-icon">
                <TicketPercent size={16} />
              </span>
              <div>
                <strong>Cupons de desconto inteligentes</strong>
                <p>Crie cupons por valor mínimo, primeira compra ou campanha de fim de semana em segundos.</p>
              </div>
            </div>
            <div className="cb-pillar">
              <span className="cb-pillar-icon">
                <QrCode size={16} />
              </span>
              <div>
                <strong>Autoatendimento por QR Code na mesa</strong>
                <p>O cliente escaneia na mesa, faz o pedido pelo celular e envia direto para a cozinha sem esperar garçom.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="cb-sim-col">
          <div className="cb-card">
            <div className="cb-card-top">
              <span>Simulador de Cashback do Lojista</span>
              <span className="cb-status">0% comissão no PedeMuleke</span>
            </div>

            <div className="cb-control-group">
              <div className="cb-control-label">
                <span>Cashback que você quer devolver ao cliente</span>
                <b>{percent}%</b>
              </div>
              <div className="cb-options">
                {PERCENTAGES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`cb-opt ${percent === p ? "active" : ""}`}
                    onClick={() => setPercent(p)}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>

            <div className="cb-control-group">
              <div className="cb-control-label">
                <span>Valor médio do pedido</span>
                <b>R$ {ticket},00</b>
              </div>
              <div className="cb-options">
                {TICKETS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`cb-opt ${ticket === t ? "active" : ""}`}
                    onClick={() => setTicket(t)}
                  >
                    R$ {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="cb-result-grid">
              <div className="cb-result highlight">
                <small>Cliente ganha de volta</small>
                <strong>R$ {clientCashback}</strong>
                <span>Crédito preso na sua loja para o próximo pedido</span>
              </div>
              <div className="cb-result">
                <small>Você economiza vs Apps (~25%)</small>
                <strong>+ R$ {merchantSaves}</strong>
                <span>Por pedido (em vez de pagar R$ {appFee} de comissão)</span>
              </div>
            </div>

            <Link to="/login?signup=1" className="cb-cta">
              <span>Configurar meu cashback nos 7 dias grátis</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
