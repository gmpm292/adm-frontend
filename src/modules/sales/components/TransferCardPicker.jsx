import { classNames } from "primereact/utils";
import { formatMoney, lastDigits } from "../format";

/**
 * Tarjetas de la tienda como botones grandes (banco, titular y últimos
 * cuatro dígitos), para que la cajera vea a cuál va la transferencia en vez
 * de elegirla en una lista.
 */
export function TransferCardPicker({ cards, value, onChange, label, invalid }) {
  if (cards.length === 0) {
    return (
      <small className="text-color-secondary">
        No hay tarjetas para transferencias en esta tienda
      </small>
    );
  }
  return (
    <div
      className={classNames("card-picker", { "card-picker--invalid": invalid })}
      role="radiogroup"
      aria-label={label}
    >
      {cards.map((card) => {
        const selected = card.id === value;
        return (
          <button
            key={card.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={classNames("card-picker__item", {
              "card-picker__item--selected": selected,
            })}
            onClick={() => onChange(card.id)}
          >
            <span className="card-picker__digits">
              {selected && <i className="pi pi-check-circle" aria-hidden />}
              {lastDigits(card.number)}
            </span>
            <span className="card-picker__holder">{card.holder}</span>
            <span className="card-picker__bank">
              {card.bank}
              {card.isFiscalAccount ? " · fiscal" : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const METHOD_STYLE = {
  CASH: { icon: "pi pi-money-bill", label: "Efectivo" },
  TRANSFER: { icon: "pi pi-arrow-right-arrow-left", label: "Transferencia" },
  CARD: { icon: "pi pi-credit-card", label: "Tarjeta" },
  OTHER: { icon: "pi pi-ellipsis-h", label: "Otro" },
};

/**
 * Resumen de cómo se cobra, en una línea por pago y con colores distintos
 * por forma de pago, para revisarlo antes de confirmar.
 * `cardOf(payment)` da la tarjeta de una transferencia.
 */
export function PaymentSummary({ payments, cardOf }) {
  const shown = payments.filter((payment) => payment.amount > 0);
  if (shown.length === 0) return null;
  return (
    <ul className="payment-summary" aria-label="Resumen del cobro">
      {shown.map((payment, index) => {
        const style = METHOD_STYLE[payment.paymentMethod] ?? METHOD_STYLE.OTHER;
        const card =
          payment.paymentMethod === "TRANSFER" ? cardOf(payment) : null;
        return (
          <li
            key={payment.key ?? index}
            className={`payment-summary__item payment-summary__item--${payment.paymentMethod.toLowerCase()}`}
          >
            <i className={style.icon} aria-hidden />
            <span className="payment-summary__method">{style.label}</span>
            <span className="payment-summary__amount">
              {formatMoney(payment.amount, payment.currency)}
            </span>
            {payment.paymentMethod === "TRANSFER" && (
              <span className="payment-summary__card">
                →{" "}
                {card
                  ? `${lastDigits(card.number)} (${card.holder})`
                  : "sin tarjeta"}
                {payment.reference ? ` · Nº ${payment.reference}` : ""}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
