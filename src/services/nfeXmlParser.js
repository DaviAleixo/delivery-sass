/**
 * Parser puro de XML NF-e (modelo 55 / 4.00) usando DOMParser nativo do navegador.
 * Nao possui dependencias de React/UI.
 */

function getTagText(parent, tagName) {
  if (!parent) return "";
  const byLocal = parent.getElementsByTagName(tagName);
  if (byLocal && byLocal.length > 0) {
    return (byLocal[0].textContent || "").trim();
  }
  const byNs = parent.getElementsByTagNameNS("*", tagName);
  if (byNs && byNs.length > 0) {
    return (byNs[0].textContent || "").trim();
  }
  return "";
}

function getAllElements(parent, tagName) {
  if (!parent) return [];
  const direct = Array.from(parent.getElementsByTagName(tagName) || []);
  if (direct.length > 0) return direct;
  return Array.from(parent.getElementsByTagNameNS("*", tagName) || []);
}

function toNumber(val, fallback = 0) {
  const normalized = String(val ?? "")
    .trim()
    .replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Tenta sugerir um fator de conversao com base na unidade e descricao da NF-e.
 * Ex.: uCom = "CX" e xProd = "... CX C/ 12 UN" -> retorna 12.
 */
export function suggestConversionFactor(unit, productName) {
  const upperUnit = String(unit || "").trim().toUpperCase();
  const upperName = String(productName || "").trim().toUpperCase();

  if (["UN", "UNID", "PC", "PCA", "KG", "G", "L", "ML"].includes(upperUnit)) {
    return 1;
  }

  const patterns = [
    /(?:C\/|COM|CX|FD|PCT|PACK|EMB)\s*(\d{1,4})\s*(?:UN|UNID|LATAS|GARRAFAS|PC)?/i,
    /(\d{1,4})\s*(?:UN|UNID|X\d*)\b/i,
  ];

  for (const regex of patterns) {
    const match = upperName.match(regex);
    if (match && match[1]) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > 1 && n <= 1000) {
        return n;
      }
    }
  }

  return 1;
}

function extractIcmsInfo(detEl) {
  const icmsEl = getAllElements(detEl, "ICMS")[0];
  if (!icmsEl) return { origin: "", csosn: "" };

  const origin = getTagText(icmsEl, "orig");
  const csosn = getTagText(icmsEl, "CSOSN") || getTagText(icmsEl, "CST");
  return { origin, csosn };
}

function extractPisCofinsInfo(detEl) {
  const pisEl = getAllElements(detEl, "PIS")[0];
  const cofinsEl = getAllElements(detEl, "COFINS")[0];

  return {
    cstPis: pisEl ? getTagText(pisEl, "CST") : "",
    aliqPis: pisEl ? toNumber(getTagText(pisEl, "pPIS"), 0) : 0,
    cstCofins: cofinsEl ? getTagText(cofinsEl, "CST") : "",
    aliqCofins: cofinsEl ? toNumber(getTagText(cofinsEl, "pCOFINS"), 0) : 0,
  };
}

/**
 * Faz o parse de um XML NF-e 4.00 completo e retorna dados estruturados:
 * - accessKey, invoiceNumber, serie, issueDate, operationNature
 * - supplier: { document, name, fantasyName }
 * - items: [{ lineNumber, supplierProductCode, ean, name, ncm, cest, cfop, csosn, origin, unit, quantity, unitCost, totalCost, suggestedConversionFactor }]
 * - totals: { productsTotal, invoiceTotal }
 * - installments: [{ number, dueDate, amount }]
 */
export function parseNfeXml(xmlText, { DOMParserClass } = {}) {
  if (!xmlText || typeof xmlText !== "string") {
    throw new Error("Conteudo XML vazio ou invalido.");
  }

  const Parser = DOMParserClass || (typeof DOMParser !== "undefined" ? DOMParser : null);
  if (!Parser) {
    throw new Error("DOMParser nao disponivel neste ambiente.");
  }

  const doc = new Parser().parseFromString(xmlText.trim(), "text/xml");
  const parserError = doc.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error("Arquivo XML malformado ou invalido.");
  }

  const infNFe = getAllElements(doc, "infNFe")[0];
  if (!infNFe) {
    throw new Error("XML nao reconhecido como NF-e valida (tag <infNFe> ausente).");
  }

  const rawId = infNFe.getAttribute("Id") || "";
  const accessKey = rawId.replace(/^NFe/i, "").trim();

  const ide = getAllElements(infNFe, "ide")[0];
  const emit = getAllElements(infNFe, "emit")[0];
  const icmsTot = getAllElements(infNFe, "ICMSTot")[0];

  const invoiceNumber = getTagText(ide, "nNF");
  const serie = getTagText(ide, "serie");
  const issueDate = getTagText(ide, "dhEmi") || getTagText(ide, "dEmi");
  const operationNature = getTagText(ide, "natOp");

  const supplierDocument = (getTagText(emit, "CNPJ") || getTagText(emit, "CPF")).replace(/\D/g, "");
  const supplierName = getTagText(emit, "xNome");
  const supplierFantasyName = getTagText(emit, "xFant") || supplierName;

  const detElements = getAllElements(infNFe, "det");
  const items = detElements
    .map((detEl, index) => {
      const prodEl = getAllElements(detEl, "prod")[0];
      if (!prodEl) return null;

      const supplierProductCode = getTagText(prodEl, "cProd");
      const rawEan = getTagText(prodEl, "cEAN");
      const ean = rawEan && rawEan.toUpperCase() !== "SEM GTIN" ? rawEan : "";
      const name = getTagText(prodEl, "xProd");
      const ncm = getTagText(prodEl, "NCM");
      const cest = getTagText(prodEl, "CEST");
      const cfop = getTagText(prodEl, "CFOP");
      const unit = getTagText(prodEl, "uCom") || "UN";
      const quantity = toNumber(getTagText(prodEl, "qCom"), 0);
      const unitCost = toNumber(getTagText(prodEl, "vUnCom"), 0);
      const totalCost = toNumber(getTagText(prodEl, "vProd"), quantity * unitCost);
      const { origin, csosn } = extractIcmsInfo(detEl);
      const { cstPis, aliqPis, cstCofins, aliqCofins } = extractPisCofinsInfo(detEl);

      return {
        lineNumber: Number(detEl.getAttribute("nItem") || index + 1),
        supplierProductCode: supplierProductCode || `ITEM-${index + 1}`,
        ean,
        name,
        ncm,
        cest,
        cfop,
        csosn,
        origin,
        cstPis,
        aliqPis,
        cstCofins,
        aliqCofins,
        unit,
        quantity,
        unitCost,
        totalCost,
        suggestedConversionFactor: suggestConversionFactor(unit, name),
      };
    })
    .filter(Boolean);

  if (items.length === 0) {
    throw new Error("Nenhum item (<det>/<prod>) encontrado nesta NF-e.");
  }

  const productsTotal = toNumber(getTagText(icmsTot, "vProd"), items.reduce((sum, i) => sum + i.totalCost, 0));
  const invoiceTotal = toNumber(getTagText(icmsTot, "vNF"), productsTotal);

  const dupElements = getAllElements(infNFe, "dup");
  const installments = dupElements
    .map((dupEl, index) => {
      const number = getTagText(dupEl, "nDup") || String(index + 1).padStart(3, "0");
      const dueDate = getTagText(dupEl, "dVenc");
      const amount = toNumber(getTagText(dupEl, "vDup"), 0);
      if (amount <= 0) return null;
      return {
        number,
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null,
        amount,
      };
    })
    .filter(Boolean);

  return {
    accessKey,
    invoiceNumber,
    serie,
    issueDate,
    operationNature,
    supplier: {
      document: supplierDocument,
      name: supplierName,
      fantasyName: supplierFantasyName,
    },
    items,
    totals: {
      productsTotal,
      invoiceTotal,
    },
    installments,
  };
}
