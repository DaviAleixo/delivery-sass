import React from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Printer,
  FileSpreadsheet,
  X,
  FileText,
  Building2,
} from "lucide-react";
import {
  triggerA4Print,
  exportReportToCSV,
  exportAccountingCmvToCSV,
  exportStockInventoryToCSV,
} from "@/utils/reportExportBuilder";

export default function ReportDocumentPreviewModal({
  isOpen,
  onClose,
  reportData,
}) {
  if (!reportData) return null;

  const {
    storeName,
    cnpj,
    address,
    periodLabel,
    generatedAtFormatted,
    reportType,
    summary,
    paymentMethodsList = [],
    channelsList = [],
    productsList = [],
    ordersDetailedList = [],
    cancellationsList = [],
    peakHoursList = [],
    dayOfWeekList = [],
    kardexList = [],
    ingredientsConsumptionList = [],
    lossesList = [],
    purchasesNfeList = [],
    dreData = null,
    cmvRows = [],
    inventoryRows = [],
  } = reportData;

  const formatMoney = (val) =>
    `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;

  const getReportTitle = () => {
    const titles = {
      financial: "BALANÇO FINANCEIRO & CONTÁBIL DE FATURAMENTO",
      orders: "EXTRATO OPERACIONAL DE PEDIDOS CONSOLIDADOS",
      products: "CURVA ABC DE VENDAS & RANKING DE PRODUTOS",
      cancellations: "AUDITORIA DE CANCELAMENTOS, ESTORNOS & DESCONTOS",
      peak_hours: "MAPA DE HORÁRIOS DE PICO & DIAS DA SEMANA",
      kardex: "KARDEX — EXTRATO DE MOVIMENTAÇÕES DE ESTOQUE",
      ingredients_consumption: "CONSUMO DE INSUMOS & COMPRAS NO PERÍODO",
      losses: "RELATÓRIO DE QUEBRAS, PERDAS & DIVERGÊNCIAS DE BALANÇO",
      purchases_nfe: "HISTÓRICO DE COMPRAS & NOTAS FISCAIS (NF-e)",
      dre: "DRE GERENCIAL — DEMONSTRATIVO DE RESULTADO DO EXERCÍCIO",
      accounting_cmv: "RELATÓRIO CONTÁBIL DE CMV POR PRODUTO",
      stock_inventory: "POSIÇÃO VALORIZADA DE ESTOQUE / INVENTÁRIO (BLOCO H)",
    };
    return titles[reportType] || "RELATÓRIO GERENCIAL CONSOLIDADO";
  };

  const handleCsvExport = () => {
    if (reportType === "accounting_cmv") {
      exportAccountingCmvToCSV(cmvRows, { storeName });
      return;
    }
    if (reportType === "stock_inventory") {
      exportStockInventoryToCSV(inventoryRows, { storeName });
      return;
    }
    exportReportToCSV(reportData);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-[95vw] h-[92vh] flex flex-col p-0 overflow-hidden bg-stone-100 rounded-2xl border border-stone-300 shadow-2xl">
        {/* Barra de Ações Superior do Modal (Estilo Toolbar Executiva) */}
        <div className="bg-stone-900 text-white px-5 py-3 flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-stone-800 flex items-center justify-center text-emerald-400">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white tracking-wide">
                Pré-visualização do Relatório Oficial (A4)
              </p>
              <p className="text-[10px] text-stone-400">
                Revise os números tabulados antes de imprimir ou salvar como PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handleCsvExport}
              variant="outline"
              className="h-8 px-3 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 rounded-lg gap-1.5 cursor-pointer shadow-2xs"
              title="Baixar planilha compatível com Microsoft Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Exportar Excel (.CSV)</span>
            </Button>

            <Button
              type="button"
              onClick={() => triggerA4Print("report-printable-area")}
              className="h-8 px-3.5 text-xs font-bold bg-[#047857] hover:bg-[#036348] text-white rounded-lg gap-1.5 cursor-pointer shadow-xs"
              title="Gera PDF vetorial com 1 clique"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Salvar PDF</span>
            </Button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 transition-colors ml-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Área de Visualização da Folha A4 com Rolagem */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center bg-stone-200/60">
          {/* Folha A4 Virtual */}
          <div
            id="report-printable-area"
            className="w-full max-w-[210mm] min-h-[297mm] bg-white p-8 sm:p-10 rounded-sm shadow-xl border border-stone-300 text-stone-900 flex flex-col justify-between"
            style={{ boxSizing: "border-box" }}
          >
            <div>
              {/* 1. CABEÇALHO TIMBRADO OFICIAL DO RELATÓRIO */}
              <div className="border-b-2 border-stone-900 pb-4 mb-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-stone-800" />
                      <h1 className="text-xl font-black text-stone-900 tracking-tight uppercase">
                        {storeName}
                      </h1>
                    </div>
                    {cnpj && (
                      <p className="text-xs font-mono font-medium text-stone-600 mt-0.5">
                        CNPJ: {cnpj}
                      </p>
                    )}
                    {address && (
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {address}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right text-xs">
                    <span className="inline-block px-2.5 py-1 rounded bg-stone-100 text-stone-800 font-bold uppercase text-[10px] tracking-wider border border-stone-300 mb-1">
                      Documento Contábil / Gerencial
                    </span>
                    <p className="text-stone-600 font-medium">
                      <span className="font-bold">Emissão:</span> {generatedAtFormatted}
                    </p>
                    <p className="text-stone-600 font-medium">
                      <span className="font-bold">Período:</span> {periodLabel}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-dashed border-stone-300 text-center">
                  <h2 className="text-sm sm:text-base font-black text-stone-900 tracking-wide uppercase">
                    {getReportTitle()}
                  </h2>
                </div>
              </div>

              {/* 2. RESUMO DE KPIS CONSOLIDADOS */}
              <div className="mb-6 avoid-break">
                <h3 className="text-xs font-bold uppercase text-stone-700 tracking-wider mb-2 border-l-2 border-stone-900 pl-2">
                  1. Indicadores Principais de Performance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                    <p className="text-[10px] font-semibold text-stone-500 uppercase">Faturamento Bruto</p>
                    <p className="text-base font-bold font-mono text-stone-900 mt-0.5">
                      {formatMoney(summary.totalGrossRevenue)}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                    <p className="text-[10px] font-semibold text-stone-500 uppercase">Descontos / Cupons</p>
                    <p className="text-base font-bold font-mono text-amber-800 mt-0.5">
                      -{formatMoney(summary.totalDiscounts)}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                    <p className="text-[10px] font-semibold text-stone-500 uppercase">Faturamento Líquido</p>
                    <p className="text-base font-bold font-mono text-emerald-800 mt-0.5">
                      {formatMoney(summary.netRevenue)}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                    <p className="text-[10px] font-semibold text-stone-500 uppercase">Pedidos Entregues</p>
                    <p className="text-base font-bold font-mono text-stone-900 mt-0.5">
                      {summary.totalOrdersCount} un.
                    </p>
                  </div>
                </div>
              </div>

              {/* 3. CONTEÚDO CONFORME MODELO */}

              {/* Modelo A: Balanço Financeiro & Fiscal */}
              {(reportType === "financial" || reportType === "all") && (
                <div className="space-y-6 mb-6">
                  {/* Demonstrativo Contábil de Receita */}
                  <div className="avoid-break bg-stone-50 border border-stone-200 rounded-lg p-3 text-xs">
                    <h4 className="text-[11px] font-bold uppercase text-stone-700 tracking-wider mb-2">
                      Demonstrativo Consolidado de Receita
                    </h4>
                    <div className="space-y-1 font-mono text-xs">
                      <div className="flex justify-between">
                        <span className="font-sans text-stone-600">(+) Faturamento Bruto (Cardápio + Taxas):</span>
                        <span className="font-bold text-stone-900">{formatMoney(summary.totalGrossRevenue)}</span>
                      </div>
                      <div className="flex justify-between text-amber-900">
                        <span className="font-sans">(-) Descontos Concedidos (Cupons & Promoções):</span>
                        <span className="font-semibold">-{formatMoney(summary.totalDiscounts)}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-stone-300 font-bold text-emerald-900 text-sm">
                        <span className="font-sans">(=) Faturamento Líquido Efetivo:</span>
                        <span>{formatMoney(summary.netRevenue)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Tabela de Métodos de Pagamento */}
                  <div className="avoid-break">
                    <h3 className="text-xs font-bold uppercase text-stone-700 tracking-wider mb-2 border-l-2 border-stone-900 pl-2">
                      2. Faturamento Discriminado por Meio de Pagamento (Destino do Líquido)
                    </h3>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-300">
                          <th className="text-left py-2 px-2.5">Método de Pagamento</th>
                          <th className="text-center py-2 px-2.5">Transações</th>
                          <th className="text-right py-2 px-2.5">Ticket Médio</th>
                          <th className="text-right py-2 px-2.5">Faturamento Total</th>
                          <th className="text-right py-2 px-2.5">% do Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentMethodsList.map((m) => (
                          <tr key={m.id} className="border-b border-stone-200">
                            <td className="py-1.5 px-2.5 font-bold text-stone-900">{m.label}</td>
                            <td className="py-1.5 px-2.5 text-center font-mono">{m.count} un.</td>
                            <td className="py-1.5 px-2.5 text-right font-mono">{formatMoney(m.averageTicket)}</td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold">{formatMoney(m.revenue)}</td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold text-emerald-800">{m.percentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-stone-900 font-bold bg-stone-50">
                          <td className="py-2 px-2.5 uppercase">Total Consolidado</td>
                          <td className="py-2 px-2.5 text-center font-mono">{summary.totalOrdersCount} un.</td>
                          <td className="py-2 px-2.5 text-right font-mono">{formatMoney(summary.averageTicket)}</td>
                          <td className="py-2 px-2.5 text-right font-mono text-emerald-900">{formatMoney(summary.netRevenue)}</td>
                          <td className="py-2 px-2.5 text-right font-mono">100%</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Tabela de Canais de Venda */}
                  {channelsList.length > 0 && (
                    <div className="avoid-break">
                      <h3 className="text-xs font-bold uppercase text-stone-700 tracking-wider mb-2 border-l-2 border-stone-900 pl-2">
                        3. Origem de Faturamento por Canal
                      </h3>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-stone-300">
                            <th className="text-left py-2 px-2.5">Canal</th>
                            <th className="text-center py-2 px-2.5">Pedidos</th>
                            <th className="text-right py-2 px-2.5">Faturamento</th>
                            <th className="text-right py-2 px-2.5">Participação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {channelsList.map((c) => (
                            <tr key={c.id} className="border-b border-stone-200">
                              <td className="py-1.5 px-2.5 font-semibold text-stone-900">{c.label}</td>
                              <td className="py-1.5 px-2.5 text-center font-mono">{c.count} un.</td>
                              <td className="py-1.5 px-2.5 text-right font-mono font-bold">{formatMoney(c.revenue)}</td>
                              <td className="py-1.5 px-2.5 text-right font-mono font-bold text-stone-800">{c.percentage}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Modelo B: Curva ABC de Produtos */}
              {(reportType === "products") && (
                <div className="mb-6 avoid-break">
                  <h3 className="text-xs font-bold uppercase text-stone-700 tracking-wider mb-2 border-l-2 border-stone-900 pl-2">
                    2. Ranking de Produtos & Faturamento por Item
                  </h3>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2.5">#</th>
                        <th className="text-left py-2 px-2.5">Produto</th>
                        <th className="text-left py-2 px-2.5">Categoria</th>
                        <th className="text-center py-2 px-2.5">Qtd. Vendida</th>
                        <th className="text-right py-2 px-2.5">Preço Médio</th>
                        <th className="text-right py-2 px-2.5">Faturamento Total</th>
                        <th className="text-right py-2 px-2.5">% Participação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productsList.slice(0, 35).map((p, pIdx) => (
                        <tr key={p.id || pIdx} className="border-b border-stone-200">
                          <td className="py-1 px-2.5 font-mono text-stone-400">{pIdx + 1}</td>
                          <td className="py-1 px-2.5 font-bold text-stone-900">{p.name}</td>
                          <td className="py-1 px-2.5 text-stone-600">{p.category}</td>
                          <td className="py-1 px-2.5 text-center font-mono font-semibold">{p.quantity} un.</td>
                          <td className="py-1 px-2.5 text-right font-mono">{formatMoney(p.averageUnitPrice)}</td>
                          <td className="py-1 px-2.5 text-right font-mono font-bold">{formatMoney(p.revenue)}</td>
                          <td className="py-1 px-2.5 text-right font-mono font-bold text-emerald-800">{p.percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-stone-900 font-bold bg-stone-50">
                        <td colSpan={3} className="py-2 px-2.5 uppercase">Totais dos Produtos Listados</td>
                        <td className="py-2 px-2.5 text-center font-mono">
                          {productsList.reduce((s, p) => s + p.quantity, 0)} un.
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono">—</td>
                        <td className="py-2 px-2.5 text-right font-mono text-emerald-900">{formatMoney(summary.netRevenue)}</td>
                        <td className="py-2 px-2.5 text-right font-mono">100%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {/* Modelo C: Extrato Operacional de Pedidos */}
              {(reportType === "orders") && (
                <div className="mb-6">
                  <h3 className="text-xs font-bold uppercase text-stone-700 tracking-wider mb-2 border-l-2 border-stone-900 pl-2">
                    2. Relação Pedido a Pedido no Período
                  </h3>
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Pedido #</th>
                        <th className="text-left py-2 px-2">Data/Hora</th>
                        <th className="text-left py-2 px-2">Cliente</th>
                        <th className="text-left py-2 px-2">Canal</th>
                        <th className="text-left py-2 px-2">Itens</th>
                        <th className="text-left py-2 px-2">Pagamento</th>
                        <th className="text-right py-2 px-2">Subtotal</th>
                        <th className="text-right py-2 px-2">Taxa</th>
                        <th className="text-right py-2 px-2">Total Líquido</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ordersDetailedList.slice(0, 100).map((o) => (
                        <tr key={o.id} className="border-b border-stone-200">
                          <td className="py-1.5 px-2 font-mono font-bold text-stone-900">{o.orderNumber}</td>
                          <td className="py-1.5 px-2 font-mono text-stone-600 whitespace-nowrap">{o.dateTimeFormatted}</td>
                          <td className="py-1.5 px-2 font-medium text-stone-800 truncate max-w-[110px]">{o.customerName}</td>
                          <td className="py-1.5 px-2 text-stone-700 whitespace-nowrap">{o.channel}</td>
                          <td className="py-1.5 px-2 text-stone-700 max-w-[200px] truncate" title={o.itemsSummary || "—"}>
                            {o.itemsSummary || "—"}
                          </td>
                          <td className="py-1.5 px-2 font-semibold text-stone-700 capitalize whitespace-nowrap">{o.paymentMethod}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{formatMoney(o.subtotal)}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-stone-500">{formatMoney(o.fee)}</td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-stone-900">{formatMoney(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-stone-900 font-bold bg-stone-50">
                        <td colSpan={6} className="py-2 px-2 uppercase">Total Consolidado ({ordersDetailedList.length} pedidos)</td>
                        <td className="py-2 px-2 text-right font-mono">
                          {formatMoney(ordersDetailedList.reduce((s, o) => s + o.subtotal, 0))}
                        </td>
                        <td className="py-2 px-2 text-right font-mono">
                          {formatMoney(ordersDetailedList.reduce((s, o) => s + o.fee, 0))}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-900">
                          {formatMoney(summary.netRevenue)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                  {ordersDetailedList.length > 100 && (
                    <p className="text-[10px] text-stone-500 italic mt-1 text-center">
                      Exibindo os primeiros 100 pedidos na visualização impressa. A exportação em planilha (.CSV) contém 100% dos registros.
                    </p>
                  )}
                </div>
              )}

              {/* MODELO: AUDITORIA DE CANCELAMENTOS & DESCONTOS */}
              {reportType === "cancellations" && (
                <div className="space-y-4">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                    2. Ocorrências de Cancelamento e Descontos ({cancellationsList.length})
                  </h2>
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Pedido #</th>
                        <th className="text-left py-2 px-2">Data/Hora</th>
                        <th className="text-left py-2 px-2">Tipo</th>
                        <th className="text-left py-2 px-2">Cliente</th>
                        <th className="text-left py-2 px-2">Responsável</th>
                        <th className="text-left py-2 px-2">Motivo / Cupom</th>
                        <th className="text-right py-2 px-2">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cancellationsList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-4 text-center text-stone-400 italic">
                            Nenhum cancelamento ou desconto registrado no período.
                          </td>
                        </tr>
                      ) : (
                        cancellationsList.slice(0, 120).map((c) => (
                          <tr key={c.id} className="border-b border-stone-200">
                            <td className="py-1.5 px-2 font-mono font-bold text-stone-900">{c.orderNumber}</td>
                            <td className="py-1.5 px-2 font-mono text-stone-600 whitespace-nowrap">{c.dateTimeFormatted}</td>
                            <td className="py-1.5 px-2 font-semibold text-stone-800">{c.auditType}</td>
                            <td className="py-1.5 px-2 text-stone-700 truncate max-w-[120px]">{c.customerName}</td>
                            <td className="py-1.5 px-2 text-stone-600">{c.operator}</td>
                            <td className="py-1.5 px-2 text-stone-600 truncate max-w-[180px]">{c.reason}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-bold text-rose-700">{formatMoney(c.amount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODELO: HORÁRIOS DE PICO & DIAS DA SEMANA */}
              {reportType === "peak_hours" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1 mb-2">
                      2. Faturamento por Dia da Semana
                    </h2>
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-stone-300">
                          <th className="text-left py-2 px-2">Dia da Semana</th>
                          <th className="text-right py-2 px-2">Pedidos</th>
                          <th className="text-right py-2 px-2">Faturamento</th>
                          <th className="text-right py-2 px-2">Ticket Médio</th>
                          <th className="text-right py-2 px-2">% Part.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dayOfWeekList.map((d) => (
                          <tr key={d.dayIndex} className="border-b border-stone-200">
                            <td className="py-1.5 px-2 font-semibold text-stone-800">{d.label}</td>
                            <td className="py-1.5 px-2 text-right font-mono">{d.count}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-bold">{formatMoney(d.revenue)}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-stone-600">{formatMoney(d.averageTicket)}</td>
                            <td className="py-1.5 px-2 text-right font-mono">{d.percentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1 mb-2">
                      3. Distribuição por Faixa Horária
                    </h2>
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-stone-300">
                          <th className="text-left py-2 px-2">Horário</th>
                          <th className="text-right py-2 px-2">Pedidos</th>
                          <th className="text-right py-2 px-2">Faturamento</th>
                          <th className="text-right py-2 px-2">Ticket Médio</th>
                          <th className="text-right py-2 px-2">% Part.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {peakHoursList.length === 0 ? (
                          <tr><td colSpan={5} className="py-4 text-center text-stone-400 italic">Sem vendas no período.</td></tr>
                        ) : (
                          peakHoursList.map((h) => (
                            <tr key={h.hour} className="border-b border-stone-200">
                              <td className="py-1.5 px-2 font-mono font-semibold text-stone-800">{h.label}</td>
                              <td className="py-1.5 px-2 text-right font-mono">{h.count}</td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">{formatMoney(h.revenue)}</td>
                              <td className="py-1.5 px-2 text-right font-mono text-stone-600">{formatMoney(h.averageTicket)}</td>
                              <td className="py-1.5 px-2 text-right font-mono">{h.percentage}%</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* MODELO: KARDEX / QUEBRAS / COMPRAS NF-e */}
              {(reportType === "kardex" || reportType === "losses" || reportType === "purchases_nfe") && (() => {
                const rows =
                  reportType === "kardex"
                    ? kardexList
                    : reportType === "losses"
                      ? lossesList
                      : purchasesNfeList;
                const totalVal = rows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
                return (
                  <div className="space-y-4">
                    <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                      2. Registros de Movimentação ({rows.length})
                    </h2>
                    <table className="w-full text-[10px]">
                      <thead>
                        <tr className="border-b border-stone-300">
                          <th className="text-left py-2 px-2">Data/Hora</th>
                          <th className="text-left py-2 px-2">Item / Insumo</th>
                          <th className="text-left py-2 px-2">Tipo</th>
                          <th className="text-right py-2 px-2">Qtd.</th>
                          <th className="text-right py-2 px-2">Custo Unit.</th>
                          <th className="text-right py-2 px-2">Total</th>
                          <th className="text-left py-2 px-2">Observação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-4 text-center text-stone-400 italic">
                              Nenhuma movimentação encontrada neste período.
                            </td>
                          </tr>
                        ) : (
                          rows.slice(0, 150).map((m) => (
                            <tr key={m.id} className="border-b border-stone-200">
                              <td className="py-1.5 px-2 font-mono text-stone-600 whitespace-nowrap">{m.dateTimeFormatted}</td>
                              <td className="py-1.5 px-2 font-semibold text-stone-900">{m.product_name}</td>
                              <td className="py-1.5 px-2 text-stone-700">{m.movement_label}</td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">
                                {Number(m.quantity || 0) > 0 ? `+${m.quantity}` : m.quantity} {m.unit}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono text-stone-600">
                                R$ {Number(m.unit_cost || 0).toFixed(4).replace(".", ",")}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">{formatMoney(m.total_cost)}</td>
                              <td className="py-1.5 px-2 text-stone-600 truncate max-w-[180px]">{m.notes || "—"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-stone-900 font-bold bg-stone-50">
                          <td colSpan={5} className="py-2 px-2 uppercase">Valor Total Movimentado</td>
                          <td className="py-2 px-2 text-right font-mono">{formatMoney(totalVal)}</td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                );
              })()}

              {/* MODELO: CONSUMO DE INSUMOS & COMPRAS */}
              {reportType === "ingredients_consumption" && (
                <div className="space-y-4">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                    2. Resumo por Insumo / Produto ({ingredientsConsumptionList.length})
                  </h2>
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Item / Insumo</th>
                        <th className="text-left py-2 px-2">Categoria</th>
                        <th className="text-right py-2 px-2">Entradas (+)</th>
                        <th className="text-right py-2 px-2">Consumido (-)</th>
                        <th className="text-right py-2 px-2">Ajustes</th>
                        <th className="text-right py-2 px-2">Custo Consumido</th>
                        <th className="text-right py-2 px-2">Saldo Atual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ingredientsConsumptionList.length === 0 ? (
                        <tr><td colSpan={7} className="py-4 text-center text-stone-400 italic">Sem movimentações no período.</td></tr>
                      ) : (
                        ingredientsConsumptionList.map((it) => (
                          <tr key={it.productId} className="border-b border-stone-200">
                            <td className="py-1.5 px-2 font-semibold text-stone-900">{it.name}</td>
                            <td className="py-1.5 px-2 text-stone-600">{it.isIngredient ? "Insumo" : "Produto"}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-emerald-700">+{Number(it.entriesQty).toFixed(2)} {it.unit}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-rose-700">-{Number(it.salesQty).toFixed(2)} {it.unit}</td>
                            <td className="py-1.5 px-2 text-right font-mono">{Number(it.lossQty).toFixed(2)} {it.unit}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-bold">{formatMoney(it.consumedCost)}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-semibold">{Number(it.currentStock).toFixed(2)} {it.unit}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODELO: DRE GERENCIAL MENSAL */}
              {reportType === "dre" && dreData && (
                <div className="space-y-4">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                    2. Demonstrativo de Resultado do Exercício (DRE)
                  </h2>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Descrição da Conta</th>
                        <th className="text-right py-2 px-2">Valor (R$)</th>
                        <th className="text-right py-2 px-2">AV (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-stone-200">
                        <td className="py-2 px-2 font-semibold text-stone-800">(+) Receita Bruta de Vendas ({dreData.ordersCount} pedidos)</td>
                        <td className="py-2 px-2 text-right font-mono">{formatMoney(dreData.grossRevenue)}</td>
                        <td className="py-2 px-2 text-right font-mono">—</td>
                      </tr>
                      <tr className="border-b border-stone-200 text-amber-800">
                        <td className="py-2 px-2">(-) Descontos, Cupons & Cashback</td>
                        <td className="py-2 px-2 text-right font-mono">-{formatMoney(dreData.discounts)}</td>
                        <td className="py-2 px-2 text-right font-mono">—</td>
                      </tr>
                      <tr className="border-b-2 border-stone-300 bg-stone-50 font-bold">
                        <td className="py-2 px-2">(=) Receita Líquida Operacional</td>
                        <td className="py-2 px-2 text-right font-mono">{formatMoney(dreData.netSalesRevenue)}</td>
                        <td className="py-2 px-2 text-right font-mono">100,0%</td>
                      </tr>
                      <tr className="border-b border-stone-200 text-rose-800">
                        <td className="py-2 px-2">(-) CMV (Custo da Mercadoria Vendida)</td>
                        <td className="py-2 px-2 text-right font-mono">-{formatMoney(dreData.totalCmv)}</td>
                        <td className="py-2 px-2 text-right font-mono">
                          {dreData.netSalesRevenue > 0 ? `${((dreData.totalCmv / dreData.netSalesRevenue) * 100).toFixed(1)}%` : "0,0%"}
                        </td>
                      </tr>
                      <tr className="border-b-2 border-stone-300 bg-stone-50 font-bold">
                        <td className="py-2 px-2">(=) Lucro Bruto</td>
                        <td className="py-2 px-2 text-right font-mono">{formatMoney(dreData.grossProfit)}</td>
                        <td className="py-2 px-2 text-right font-mono">{dreData.grossMarginPct}%</td>
                      </tr>
                      {dreData.otherIncomes > 0 && (
                        <tr className="border-b border-stone-200 text-emerald-800">
                          <td className="py-2 px-2">(+) Outras Entradas / Receitas (Financeiro)</td>
                          <td className="py-2 px-2 text-right font-mono">+{formatMoney(dreData.otherIncomes)}</td>
                          <td className="py-2 px-2 text-right font-mono">—</td>
                        </tr>
                      )}
                      <tr className="border-b border-stone-200 font-semibold text-rose-800">
                        <td className="py-2 px-2">(-) Despesas Operacionais (Financeiro)</td>
                        <td className="py-2 px-2 text-right font-mono">-{formatMoney(dreData.totalExpenses)}</td>
                        <td className="py-2 px-2 text-right font-mono">
                          {dreData.netSalesRevenue > 0 ? `${((dreData.totalExpenses / dreData.netSalesRevenue) * 100).toFixed(1)}%` : "0,0%"}
                        </td>
                      </tr>
                      {dreData.expensesByCategory.map((cat) => (
                        <tr key={cat.category} className="border-b border-stone-100 text-[11px] text-stone-600">
                          <td className="py-1.5 pl-6 pr-2">• {cat.category}</td>
                          <td className="py-1.5 px-2 text-right font-mono">-{formatMoney(cat.amount)}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{cat.percentage}%</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-stone-900 bg-emerald-50 font-black text-sm">
                        <td className="py-3 px-2 text-emerald-950">(=) LUCRO LÍQUIDO DO PERÍODO</td>
                        <td className={`py-3 px-2 text-right font-mono ${dreData.netProfit >= 0 ? "text-emerald-900" : "text-rose-700"}`}>
                          {formatMoney(dreData.netProfit)}
                        </td>
                        <td className="py-3 px-2 text-right font-mono text-emerald-900">{dreData.netMarginPct}%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODELO: CONTABILIDADE CMV POR PRODUTO */}
              {reportType === "accounting_cmv" && (
                <div className="space-y-4">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                    2. CMV & Margem por Produto ({cmvRows.length} itens)
                  </h2>
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Produto</th>
                        <th className="text-left py-2 px-2">NCM</th>
                        <th className="text-right py-2 px-2">Qtd.</th>
                        <th className="text-right py-2 px-2">Receita</th>
                        <th className="text-right py-2 px-2">CMV Total</th>
                        <th className="text-right py-2 px-2">Lucro Bruto</th>
                        <th className="text-right py-2 px-2">Margem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cmvRows.map((r, idx) => (
                        <tr key={r.product_id || idx} className="border-b border-stone-200">
                          <td className="py-1.5 px-2 font-semibold text-stone-900">{r.product_name}</td>
                          <td className="py-1.5 px-2 font-mono text-stone-500">{r.ncm || "—"}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{Number(r.qty_sold || 0)} {r.unit || "UN"}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{formatMoney(r.gross_revenue)}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-rose-700">{formatMoney(r.total_cmv)}</td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold text-emerald-800">{formatMoney(r.gross_profit)}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{Number(r.margin_pct || 0).toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODELO: INVENTÁRIO VALORIZADO / BLOCO H */}
              {reportType === "stock_inventory" && (
                <div className="space-y-4">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-stone-700 border-b border-stone-200 pb-1">
                    2. Posição Valorizada de Estoque — Bloco H ({inventoryRows.length} itens)
                  </h2>
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr className="border-b border-stone-300">
                        <th className="text-left py-2 px-2">Item / Produto</th>
                        <th className="text-left py-2 px-2">NCM</th>
                        <th className="text-right py-2 px-2">Saldo</th>
                        <th className="text-right py-2 px-2">Custo Unit.</th>
                        <th className="text-right py-2 px-2">Valor Custo</th>
                        <th className="text-right py-2 px-2">Potencial Venda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventoryRows.map((r, idx) => (
                        <tr key={r.product_id || idx} className="border-b border-stone-200">
                          <td className="py-1.5 px-2 font-semibold text-stone-900">{r.product_name}</td>
                          <td className="py-1.5 px-2 font-mono text-stone-500">{r.ncm || "—"}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{Number(r.stock_qty || 0)} {r.unit || "UN"}</td>
                          <td className="py-1.5 px-2 text-right font-mono">R$ {Number(r.cost_price || 0).toFixed(4).replace(".", ",")}</td>
                          <td className="py-1.5 px-2 text-right font-mono font-bold">{formatMoney(r.total_cost_value)}</td>
                          <td className="py-1.5 px-2 text-right font-mono text-emerald-800">{formatMoney(r.total_retail_value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 4. RODAPÉ DE AUTENTICIDADE E ASSINATURA */}
            <div className="pt-6 border-t border-stone-300 mt-auto avoid-break">
              <div className="flex flex-col sm:flex-row items-end justify-between gap-6 text-[10px] text-stone-500">
                <div>
                  <p className="font-bold text-stone-700">Sistema de Gestão PedeMuleke ERP</p>
                  <p>Documento gerado automaticamente para conferência contábil e administrativa.</p>
                  <p className="font-mono mt-0.5">Autenticidade: SEC-{Date.now().toString(36).toUpperCase()}</p>
                </div>

                <div className="text-center sm:text-right min-w-[200px]">
                  <div className="border-b border-stone-400 mb-1 w-48 sm:ml-auto"></div>
                  <p className="font-bold text-stone-800">Assinatura do Gestor / Responsável</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
