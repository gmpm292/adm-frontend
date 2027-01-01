/** Textos y formatos de la declaración y la reposición */
import { formatMoney, formatNumber } from "../statistics/format";
import { formatCardNumber } from "../sales/format";
import { formatCalendarDay } from "../sales/day-report/format";

export { formatMoney, formatNumber, formatCalendarDay };
export { toCalendarDay, personName } from "../sales/day-report/format";

/** Todo se declara en CUP */
/** "2026-12-01" → fecha local, para el calendario */
export const fromCalendarDay = (day) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

/** "2026-12-01" más `days` días, como "2026-12-02" */
export const addCalendarDays = (day, days) => {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + days));
  return next.toISOString().slice(0, 10);
};

export const CUP = "CUP";
export const cup = (amount) => formatMoney(amount, CUP);

export const KIND_LABEL = {
  FISCAL: "Tarjeta fiscal",
  CASH: "Efectivo",
};

export const REASON_LABEL = {
  FISCAL: "Venta a tarjeta fiscal",
  SUBSTITUTE: "Sustituto",
  NON_REPLENISHABLE: "No se puede reponer",
  FILL: "Efectivo",
  MANUAL: "Añadida a mano",
};

/** Gravedad con que se muestra cada aviso */
export const ALERT_SEVERITY = {
  FISCAL_OVER_TARGET: "error",
  NO_SUBSTITUTE: "error",
  MISSING_RATE: "error",
  OVER_TARGET: "warn",
  TARGET_NOT_REACHED: "warn",
};

export const PAYMENT_LABEL = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CARD: "Tarjeta",
  OTHER: "Otro",
};

/** "F-0012" o, si la venta no tiene número, "Venta #12" */
export const saleName = (sale) =>
  sale.invoiceNumber || `Venta #${sale.saleId ?? sale.id}`;

export const timeOf = (value) =>
  value
    ? new Date(value).toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const cardLabel = (card) =>
  [card.bank, card.holder, formatCardNumber(card.number)]
    .filter(Boolean)
    .join(" · ");

/** Cuántos CUP vale cada moneda: "USD 400" */
export const ratesLabel = (rates) =>
  (rates ?? [])
    .filter((rate) => rate.currency !== CUP)
    .map((rate) => `1 ${rate.currency} = ${formatNumber(rate.rate)} CUP`)
    .join(" · ");

/** Hojas de Excel de una declaración (calculada o guardada). */
export function declarationSheets(declaration) {
  const day = formatCalendarDay(declaration.date ?? declaration.declarationDate);
  const summary = [
    ["Concepto", "Importe (CUP)"],
    ["Tienda", declaration.office?.name ?? ""],
    ["Día", day],
    ["Porcentaje a declarar", `${declaration.percentage} %`],
    ["Ventas del día", declaration.totalSales],
    ["Objetivo del día", declaration.dayTarget],
    [
      "Participa en la compensación",
      declaration.participatesInCompensation === false ? "No" : "Sí",
    ],
    ["Compensación de días anteriores", -declaration.carry],
    ["Objetivo", declaration.target],
    ["Declarado", declaration.declaredAmount],
    ["Por transferencia fiscal", declaration.fiscalAmount],
    ["En efectivo", declaration.cashAmount],
    ["Tasas", ratesLabel(declaration.rates) || "Solo CUP"],
    null,
    ["Avisos"],
    ...(declaration.alerts ?? []).map((alert) => [alert.message]),
  ];

  const sales = [
    [
      "Venta",
      "Hora",
      "Tipo",
      "Producto",
      "Código",
      "Cantidad",
      "Precio (CUP)",
      "Importe (CUP)",
      "Motivo",
      "De la venta",
      "Transferencia fiscal (CUP)",
      "Efectivo (CUP)",
      "Tarjeta fiscal",
    ],
  ];
  for (const sale of declaration.sales ?? []) {
    sale.lines.forEach((line, index) => {
      sales.push([
        saleName(sale),
        timeOf(sale.soldAt),
        KIND_LABEL[sale.kind],
        line.product,
        line.code ?? "",
        line.quantity,
        line.unitPrice,
        line.amount,
        REASON_LABEL[line.reason],
        line.saleId !== sale.saleId ? `Venta #${line.saleId}` : "",
        index === 0 ? sale.fiscalAmount : null,
        index === 0 ? sale.cashAmount : null,
        index === 0 ? sale.fiscalCards.map(cardLabel).join(", ") : "",
      ]);
    });
  }

  const inventories = [
    ["Producto", "Código", "Vendido", "Declarado", "Sin declarar", "Se puede reponer"],
    ...(declaration.inventories ?? []).map((line) => [
      line.product,
      line.code ?? "",
      line.soldQuantity,
      line.declaredQuantity,
      line.soldQuantity - line.declaredQuantity,
      line.replenishable ? "Sí" : "No",
    ]),
  ];

  return [
    { name: "Resumen", rows: summary },
    { name: "Ventas declaradas", rows: sales },
    { name: "Por producto", rows: inventories },
  ];
}

export const declarationFileName = (declaration) =>
  `declaracion-${(declaration.office?.name ?? "tienda")
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü]+/gi, "-")}-${declaration.date ?? declaration.declarationDate}.xlsx`;
