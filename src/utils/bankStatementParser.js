/**
 * bankStatementParser.js
 * Parser puro no navegador para extratos bancários brasileiros (.OFX e .CSV).
 */

function parseOfxDate(raw) {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.length < 8) return "";
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function parseBrOrUsNumber(raw) {
  const s = String(raw || "").trim().replace(/[^\d.,-]/g, "");
  if (!s) return 0;
  // Formato brasileiro: 1.234,56 ou -150,00
  if (s.includes(",") && (!s.includes(".") || s.lastIndexOf(",") > s.lastIndexOf("."))) {
    return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  }
  return Number(s.replace(/,/g, "")) || 0;
}

function extractTag(block, tag) {
  const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
  const m = block.match(regex);
  return m ? m[1].trim() : "";
}

/**
 * Extrai metadados da conta (<BANKID>, <ACCTID>) de um arquivo .OFX para auto-identificação do banco.
 */
export function extractOfxBankMetadata(text) {
  const raw = String(text || "");
  const bankId = extractTag(raw, "BANKID").replace(/^0+/, "");
  const accountId = extractTag(raw, "ACCTID");
  return { bankId, accountId };
}

/**
 * Faz o parse de um arquivo .OFX (padrão Itaú, Nubank, Inter, Bradesco, BB, Santander).
 */
export function parseOfxStatement(text) {
  const transactions = [];
  const blocks = String(text || "").split(/<STMTTRN>/i).slice(1);

  for (let i = 0; i < blocks.length; i++) {
    const chunk = blocks[i].split(/<\/STMTTRN>/i)[0] || blocks[i];
    const dtPosted = parseOfxDate(extractTag(chunk, "DTPOSTED"));
    const trnAmt = parseBrOrUsNumber(extractTag(chunk, "TRNAMT"));
    const memo = extractTag(chunk, "MEMO") || extractTag(chunk, "NAME") || "Movimentação bancária";
    const fitId = extractTag(chunk, "FITID") || `ofx_${i}`;

    if (!dtPosted || trnAmt === 0) continue;
    transactions.push({
      id: fitId,
      date: dtPosted,
      amount: Math.abs(trnAmt),
      type: trnAmt < 0 ? "expense" : "income",
      description: memo,
    });
  }

  return transactions;
}

/**
 * Faz o parse de um arquivo .CSV bancário simples (Data;Descrição;Valor ou Data,Descrição,Valor).
 */
export function parseCsvStatement(text) {
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  const transactions = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length < 3) continue;

    // Tenta detectar coluna de data (dd/mm/yyyy ou yyyy-mm-dd) e valor numérico
    let dateStr = "";
    let amountVal = 0;
    let desc = "";

    for (const col of cols) {
      if (!dateStr && /^\d{2}\/\d{2}\/\d{4}$/.test(col)) {
        const [d, m, y] = col.split("/");
        dateStr = `${y}-${m}-${d}`;
      } else if (!dateStr && /^\d{4}-\d{2}-\d{2}$/.test(col)) {
        dateStr = col;
      } else if (amountVal === 0 && /^-?[\d.,]+$/.test(col.replace(/^R\$\s*/i, ""))) {
        const parsed = parseBrOrUsNumber(col);
        if (parsed !== 0) amountVal = parsed;
      } else if (col.length > desc.length) {
        desc = col;
      }
    }

    if (!dateStr || amountVal === 0) continue;
    transactions.push({
      id: `csv_${i}`,
      date: dateStr,
      amount: Math.abs(amountVal),
      type: amountVal < 0 ? "expense" : "income",
      description: desc || "Lançamento CSV",
    });
  }

  return transactions;
}

export function parseBankStatementFile(fileName, content) {
  const lower = String(fileName || "").toLowerCase();
  if (lower.endsWith(".ofx") || /<OFX>/i.test(content)) {
    return parseOfxStatement(content);
  }
  return parseCsvStatement(content);
}
