import { LEGAL_CONTACT_EMAIL, TERMS_VERSION, PRIVACY_VERSION } from "@/components/legal/LegalPageShell";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Abre uma janela A4 formatada para impressão/salvamento em PDF do
 * Comprovante de Aceite do Contrato SaaS & Anexo LGPD/DPA.
 */
export function openLegalContractPdf({ tenantName, tenantSlug, cpfCnpj, acceptance }) {
  const acceptedDate = acceptance?.accepted_at
    ? new Date(acceptance.accepted_at).toLocaleString("pt-BR", {
        dateStyle: "long",
        timeStyle: "medium",
      })
    : "Ainda não registrado";

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Contrato PedeMuleke - ${escapeHtml(tenantName || "Estabelecimento")}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1c1917;
      font-size: 11.5px;
      line-height: 1.55;
      margin: 0;
      padding: 24px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #16a34a;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 900; letter-spacing: -0.5px; }
    .brand span { color: #16a34a; }
    .subtitle { font-size: 11px; color: #57534e; margin-top: 2px; }
    .badge {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .box {
      background: #f8faf9;
      border: 1px solid #d6e4dc;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 18px;
    }
    .box h3 {
      margin: 0 0 10px 0;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #047857;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 16px;
    }
    .field-label { font-size: 10px; color: #78716c; text-transform: uppercase; font-weight: 700; }
    .field-val { font-size: 11.5px; font-weight: 600; color: #1c1917; word-break: break-word; }
    h2 {
      font-size: 13px;
      margin: 16px 0 6px 0;
      color: #0c0a09;
      border-bottom: 1px solid #e7e5e4;
      padding-bottom: 4px;
    }
    p, li { margin: 5px 0; color: #44403c; }
    ul { padding-left: 18px; margin: 6px 0; }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e7e5e4;
      font-size: 10px;
      color: #78716c;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Pede<span>Muleke</span></div>
      <div class="subtitle">Contrato de Adesão SaaS, Termos de Uso &amp; Anexo LGPD (DPA)</div>
    </div>
    <div class="badge">Versão ${escapeHtml(acceptance?.terms_version || TERMS_VERSION)}</div>
  </div>

  <div class="box">
    <h3>Certificado Eletrônico de Aceite (Art. 107 CC • MP 2.200-2/2001 • Lei 14.063/2020)</h3>
    <div class="grid">
      <div>
        <div class="field-label">Estabelecimento Contratante</div>
        <div class="field-val">${escapeHtml(tenantName || "—")} (${escapeHtml(tenantSlug || "—")})</div>
      </div>
      <div>
        <div class="field-label">CPF / CNPJ Cadastrado</div>
        <div class="field-val">${escapeHtml(cpfCnpj || "Não informado")}</div>
      </div>
      <div>
        <div class="field-label">Aceito por (Representante)</div>
        <div class="field-val">${escapeHtml(acceptance?.accepted_by_name || acceptance?.accepted_by_username || "Administrador")} (${escapeHtml(acceptance?.accepted_by_role || "admin")})</div>
      </div>
      <div>
        <div class="field-label">Data e Hora do Aceite</div>
        <div class="field-val">${escapeHtml(acceptedDate)}</div>
      </div>
      <div>
        <div class="field-label">Endereço IP Registrado</div>
        <div class="field-val">${escapeHtml(acceptance?.ip_address || "—")}</div>
      </div>
      <div>
        <div class="field-label">Versão Privacidade / DPA</div>
        <div class="field-val">${escapeHtml(acceptance?.privacy_version || PRIVACY_VERSION)}</div>
      </div>
      <div style="grid-column: span 2;">
        <div class="field-label">Dispositivo / Navegador (User-Agent)</div>
        <div class="field-val" style="font-weight:400; font-size:10px;">${escapeHtml(acceptance?.user_agent || "—")}</div>
      </div>
    </div>
  </div>

  <h2>1. Objeto e Licenciamento SaaS</h2>
  <p>O PedeMuleke concede ao Estabelecimento licença temporária, não exclusiva e intransferível de uso da plataforma para gestão de pedidos (delivery, retirada, PDV balcão, mesas/comandas, KDS, spooler térmico e relatórios). Quem efetua o aceite declara possuir poderes para representar o estabelecimento.</p>

  <h2>2. Responsabilidades Operacionais, Inadimplência e Cancelamento</h2>
  <ul>
    <li>O Estabelecimento é integralmente responsável por preços, fotos, estoque, preparo, entregas, alvarás e emissão de documentos fiscais (NFC-e / NF-e).</li>
    <li>Após 5 (cinco) dias corridos de atraso no pagamento da assinatura, o acesso ao painel pode ser suspenso até a regularização, com retenção dos dados por até 30 (trinta) dias corridos.</li>
    <li>O cancelamento pode ser solicitado antes do próximo ciclo sem multa de fidelidade.</li>
    <li>O PedeMuleke não responde por falhas de internet, energia ou hardware local (computadores, impressoras e balanças). Eventual responsabilidade civil limita-se ao valor pago nos últimos 3 (três) meses.</li>
  </ul>

  <h2>3. Anexo LGPD / DPA (Controlador e Operador — Lei nº 13.709/2018)</h2>
  <ul>
    <li><strong>Papéis:</strong> O Estabelecimento é o <strong>Controlador</strong> dos dados de seus consumidores finais; o PedeMuleke atua estritamente como <strong>Operador</strong>, sendo vedado o uso da base de clientes em favor de terceiros ou de outras lojas.</li>
    <li><strong>Segurança e Incidentes:</strong> Uso de HTTPS/TLS, isolamento lógico por loja (RLS) e notificação ao Estabelecimento em até 48 horas caso haja incidente de segurança confirmado com risco relevante.</li>
    <li><strong>Direitos dos Titulares e Término:</strong> Suporte técnico para atendimento ao art. 18 da LGPD e exclusão/anonimização após o prazo de retenção ao encerrar o contrato.</li>
  </ul>

  <div class="footer">
    <span>Versão integral online: pedemuleke.com/termos e pedemuleke.com/privacidade</span>
    <span>Contato LGPD: ${escapeHtml(LEGAL_CONTACT_EMAIL)}</span>
  </div>

  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 250); };
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
