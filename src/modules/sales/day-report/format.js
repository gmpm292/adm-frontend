/** Texts of the opening and closing reports */

export const MOMENT_OPTIONS = [
  { label: "Apertura", value: "OPENING" },
  { label: "Cierre", value: "CLOSING" },
];

export const KIND_OPTIONS = [
  { label: "Inventarios de venta", value: "SALE" },
  { label: "Almacenes", value: "WAREHOUSE" },
];

export const MOMENT_LABEL = { OPENING: "Apertura", CLOSING: "Cierre" };

export const KIND_LABEL = {
  SALE: "Inventarios de venta",
  WAREHOUSE: "Almacenes",
};

/** "Cierre · Inventarios de venta" */
export const reportTitle = (report) =>
  `${MOMENT_LABEL[report.moment]} · ${KIND_LABEL[report.inventoryKind]}`;

/** Day of the user's calendar as the API takes it: "2026-12-07" */
export const toCalendarDay = (date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

/** "2026-12-07" → "07/12/2026" */
export const formatCalendarDay = (day) =>
  day ? day.split("-").reverse().join("/") : "—";

/** The user's offset from UTC, so the report day starts when theirs does */
export const utcOffsetMinutes = () => -new Date().getTimezoneOffset();

export const personName = (user) =>
  user ? [user.name, user.lastName].filter(Boolean).join(" ") : null;
