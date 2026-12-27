/** Textos, formatos y exportación del módulo de impuestos */
import {
  cup,
  formatCalendarDay,
  formatNumber,
  fromCalendarDay,
  toCalendarDay,
} from "../declaration/format";

export { cup, formatCalendarDay, formatNumber, fromCalendarDay, toCalendarDay };

export const BASE_LABEL = {
  SALES: "Ventas declaradas",
  SALARIES: "Salarios",
  PROFIT: "Utilidad",
  PERSONAL_INCOME: "Salario de cada trabajador (retención)",
};

export const BASE_HINT = {
  SALES: "La suma de lo declarado cada día en el módulo Declaración.",
  SALARIES: "Los salarios configurados de los trabajadores de la tienda.",
  PROFIT:
    "Ventas declaradas menos el coste de lo declarado, los salarios, los tributos deducibles y los gastos fijos deducibles.",
  PERSONAL_INCOME:
    "Lo paga cada trabajador según su salario mensual, por tramos. La empresa lo retiene y lo entrega al fisco.",
};

export const PERIODICITY_LABEL = {
  MONTHLY: "Mensual",
  QUARTERLY: "Trimestral",
  ANNUAL: "Anual",
};

export const EXPENSE_KIND_LABEL = {
  MONTHLY: "Mensual",
  ONE_TIME: "Puntual",
};

export const PERIOD_KIND_LABEL = {
  MONTH: "Mes",
  QUARTER: "Trimestre",
  YEAR: "Año",
  CUSTOM: "Personalizado",
};

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export const percent = (value) =>
  value === null || value === undefined ? "—" : `${formatNumber(value)} %`;

/** "Mensual desde 01/01/2026" o "Puntual el 10/12/2026" */
export const dateRangeLabel = (from, to) => {
  if (from && to) return `Del ${formatCalendarDay(from)} al ${formatCalendarDay(to)}`;
  if (from) return `Desde el ${formatCalendarDay(from)}`;
  if (to) return `Hasta el ${formatCalendarDay(to)}`;
  return "Siempre";
};

/** "Diciembre 2026", "4.º trimestre 2026", "Año 2026" o las fechas */
export function periodLabel({ fromDate, toDate, periodKind }) {
  const [year, month] = fromDate.split("-").map(Number);
  switch (periodKind) {
    case "MONTH": {
      const name = MONTHS[month - 1];
      return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
    }
    case "QUARTER":
      return `${Math.floor((month - 1) / 3) + 1}.º trimestre ${year}`;
    case "YEAR":
      return `Año ${year}`;
    default:
      return `Del ${formatCalendarDay(fromDate)} al ${formatCalendarDay(toDate)}`;
  }
}

/** Tipo vigente hoy de un impuesto (el último que ya empezó). */
export function currentRate(type, today = toCalendarDay(new Date())) {
  const started = (type.rates ?? []).filter((r) => r.validFrom <= today);
  return started[started.length - 1] ?? null;
}

/** "3 %" con tramos: "0 % hasta 3.260 · 3 % hasta 9.510 · 5 %" */
export const bracketsLabel = (brackets) =>
  (brackets ?? [])
    .map((b) =>
      b.upTo === null || b.upTo === undefined
        ? `${percent(b.rate)} el resto`
        : `${percent(b.rate)} hasta ${formatNumber(b.upTo)}`,
    )
    .join(" · ");

export const versionLabel = (base, version) =>
  !version
    ? "Sin tipo vigente"
    : base === "PERSONAL_INCOME" && version.brackets?.length
      ? bracketsLabel(version.brackets)
      : percent(version.rate);

/** Tipo de una línea del cálculo: "10 %", "35 % · 30 % desde 01/01" o "Escala" */
export function lineRateLabel(line) {
  if (line.base === "PERSONAL_INCOME") return "Por tramos";
  const segments = line.rates ?? [];
  if (segments.length === 1) return percent(segments[0].rate);
  return segments
    .map((s) =>
      s.rate === null
        ? `sin tipo del ${formatCalendarDay(s.fromDate)} al ${formatCalendarDay(s.toDate)}`
        : `${percent(s.rate)} del ${formatCalendarDay(s.fromDate)} al ${formatCalendarDay(s.toDate)}`,
    )
    .join(" · ");
}

export const monthLabel = (month) => {
  const [year, index] = month.split("-").map(Number);
  return `${MONTHS[index - 1]} ${year}`;
};

/** Hojas de Excel de un cálculo (o de una liquidación guardada). */
export function calculationSheets(calc) {
  const scope = calc.office?.name ?? `${calc.business.name} (todas las tiendas)`;
  const company = calc.taxes.filter((t) => !t.withheld);
  const withheld = calc.taxes.filter((t) => t.withheld);
  const summary = [
    ["Concepto", "Base (CUP)", "Tipo", "Importe (CUP)"],
    ["Alcance", scope],
    ["Periodo", periodLabel(calc)],
    ["Ventas declaradas", calc.summary.declaredSales],
    ["Días declarados", calc.summary.declaredDays],
    null,
    ["Impuestos de la empresa"],
    ...company.flatMap((t) => [
      [t.name, t.baseAmount, lineRateLabel(t), t.amount],
      ...t.parts.map((p) => [`   ${p.name}`, null, percent(p.rate), p.amount]),
      ...(t.exemptBase ? [[`   Base exenta`, t.exemptBase, null, null]] : []),
    ]),
    [
      calc.profit.name ?? "Impuesto sobre utilidades",
      Math.max(calc.profit.taxable - calc.profit.exemptTaxable, 0),
      percent(calc.profit.rate),
      calc.profit.tax,
    ],
    ...(calc.profit.paymentsOnAccount
      ? [["   Pagos a cuenta de los trimestres", null, null, calc.profit.paymentsOnAccount ? -calc.profit.paymentsOnAccount : 0]]
      : []),
    ["Total a pagar por la empresa", null, null, calc.totalCompany],
    null,
    ["Retenciones a los trabajadores"],
    ...withheld.map((t) => [t.name, t.baseAmount, lineRateLabel(t), t.amount]),
    ["Total retenido a entregar", null, null, calc.totalWithheld],
    null,
    ["Total", null, null, calc.total],
    null,
    ["Avisos"],
    ...calc.warnings.map((w) => [w]),
  ];

  const profit = [
    ["Concepto", "Importe (CUP)"],
    ["Ventas declaradas", calc.profit.income],
    ["Coste de lo declarado", calc.profit.cost ? -calc.profit.cost : 0],
    ["Salarios", calc.profit.salaries ? -calc.profit.salaries : 0],
    ["Tributos deducibles", calc.profit.taxes ? -calc.profit.taxes : 0],
    ["Gastos fijos deducibles", calc.profit.expenses ? -calc.profit.expenses : 0],
    ["Utilidad", calc.profit.taxable],
    ...(calc.profit.exemptTaxable
      ? [["De ella, de tiendas exentas", calc.profit.exemptTaxable]]
      : []),
    [`Impuesto (${percent(calc.profit.rate)})`, calc.profit.tax],
    ["Pagos a cuenta", calc.profit.paymentsOnAccount ? -calc.profit.paymentsOnAccount : 0],
    ["A pagar", calc.profit.toPay],
  ];

  const withholdings = [
    ["Tienda", "Trabajador", "Mes", "Salario (CUP)", "Retención (CUP)"],
    ...calc.withholdings.flatMap((w) =>
      w.months.map((m) => [w.office.name, w.worker, monthLabel(m.month), m.salary, m.amount]),
    ),
  ];

  const offices = [
    [
      "Tienda",
      "Ventas declaradas",
      "Días declarados",
      "Días sin declarar",
      "Coste",
      "Salarios",
      "Gastos fijos",
      ...company.map((t) => t.name),
      "Retenido",
      "Utilidad",
      "Exenta de utilidades",
    ],
    ...calc.offices.map((o) => [
      o.office.name,
      o.declaredSales,
      o.declaredDays,
      o.missingDays.length,
      o.cost,
      o.salaries,
      o.expenses,
      ...company.map((t) => o.taxes.find((x) => x.taxTypeId === t.taxTypeId)?.amount ?? 0),
      o.withheld,
      o.profit.taxable,
      o.profit.exempt ? "Sí" : "No",
    ]),
  ];

  return [
    { name: "Resumen", rows: summary },
    { name: "Utilidades", rows: profit },
    { name: "Retenciones", rows: withholdings },
    { name: "Por tienda", rows: offices },
  ];
}

export const calculationFileName = (calc) =>
  `impuestos-${(calc.office?.name ?? calc.business.name)
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü]+/gi, "-")}-${calc.fromDate}-${calc.toDate}.xlsx`;
