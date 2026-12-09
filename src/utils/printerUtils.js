/**
 * Utilitários compartilhados para detecção e normalização de impressoras do Spooler.
 */

const NON_THERMAL_PATTERNS = [
  "pdf",
  "xps",
  "onenote",
  "fax",
  "anydesk",
  "teamviewer",
  "deskjet",
  "laserjet",
  "officejet",
  "envy",
  "ecotank",
  "inkjet",
  "pixma",
  "stylus",
  "workforce",
  "ricoh",
  "kyocera",
  "xerox",
  "brother hl",
  "brother dcp",
  "brother mfc",
];

/**
 * Indica se o nome da impressora parece ser uma impressora comum A4 ou virtual (PDF/XPS),
 * incompatível com comandos térmicos RAW (ESC/POS).
 */
export function isLikelyNonThermalPrinter(printerName) {
  const normalized = String(printerName || "").trim().toLowerCase();
  if (!normalized) return false;
  return NON_THERMAL_PATTERNS.some((pattern) => normalized.includes(pattern));
}

/**
 * Normaliza o retorno de GET /printers do Spooler Desktop para formato consistente.
 */
export function normalizePrinterListResponse(data) {
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data?.printers)
      ? data.printers
      : [];

  const printers = rawList
    .filter((p) => p && (p.name || p.Name))
    .map((p) => ({
      name: p.name || p.Name,
      isDefault: Boolean(p.isDefault ?? p.Default),
      port: p.port || p.PortName || "",
    }));

  return {
    printers,
    defaultPrinter: data?.defaultPrinter || printers.find((p) => p.isDefault)?.name || "",
    selectedPrinter: data?.selectedPrinter || "",
    paperWidth: data?.paperWidth || "80mm",
  };
}

const PRINTER_CACHE_PREFIX = "pedemuleke_cached_printers_";

/**
 * Salva localmente a última lista de impressoras detectada pelo Spooler para
 * manter a lista clicável mesmo quando o .exe estiver fechado temporariamente.
 */
export function cacheDetectedPrinters(tenantId, data) {
  if (typeof window === "undefined") return;
  const normalized = normalizePrinterListResponse(data);
  if (normalized.printers.length === 0) return;
  try {
    const key = `${PRINTER_CACHE_PREFIX}${tenantId || "default"}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        ...normalized,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch (_e) {}
}

/**
 * Recupera a última lista de impressoras salva no navegador para esta loja.
 */
export function getCachedDetectedPrinters(tenantId) {
  if (typeof window === "undefined") return null;
  try {
    const key = `${PRINTER_CACHE_PREFIX}${tenantId || "default"}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.printers) || parsed.printers.length === 0) return null;
    return parsed;
  } catch (_e) {
    return null;
  }
}
