import { useRef, useState } from "react";
import { useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { PAYMENT_METHOD_LABELS, formatMoney } from "../../../statistics/format";
import { amountToComplete, settle } from "../saleCart";
import { SALE_BACKDATE_STATUS } from "../graphql/queries";
import {
  PaymentSummary,
  TransferCardPicker,
} from "../../components/TransferCardPicker";

const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(
  ([value, label]) => ({ value, label }),
);

/** Día YYYY-MM-DD del calendario local, sin pasar por UTC (evita correrlo) */
const toCalendarDay = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const yesterday = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(23, 59, 59, 999);
  return date;
};

/**
 * Importe de un pago.
 * - Al pinchar en él (o entrar con el tabulador) se vacía para escribir lo que
 *   entrega el cliente. Si se sale sin escribir nada, vuelve el importe que
 *   había.
 * - El importe cambia con cada tecla, así el cambio se calcula mientras se
 *   escribe, sin salir del campo.
 */
function PaymentAmountInput({ value, onChange, autoFocus, ...props }) {
  // Importe de antes de vaciarlo; null si no se ha vaciado en esta edición
  const previous = useRef(null);
  // El foco automático al abrir no vacía: solo pinchar o el tabulador
  const skipFocus = useRef(!!autoFocus);

  const clear = () => {
    if (previous.current !== null) return;
    previous.current = value ?? 0;
    onChange(null);
  };

  return (
    <div
      className="flex-1"
      // Antes que el foco: también si ya lo tenía por el foco automático
      onPointerDownCapture={clear}
    >
      <InputNumber
        {...props}
        value={value}
        autoFocus={autoFocus}
        onFocus={() => {
          if (skipFocus.current) {
            skipFocus.current = false;
            return;
          }
          clear();
        }}
        onChange={(e) => onChange(e.value)}
        onBlur={() => {
          if (value === null && previous.current !== null) {
            onChange(previous.current);
          }
          previous.current = null;
        }}
        className="w-full"
      />
    </div>
  );
}

/**
 * Cobro de la venta: uno o varios pagos, en cualquiera de las monedas en que
 * puede cobrarse completa. Muestra al momento lo que falta o el cambio.
 * A transfer payment needs one of `transferCards`: the card the customer
 * sends the money to.
 *
 * Con `canChooseDate` (SUPER, PRINCIPAL y ADMIN) se puede cobrar con fecha
 * anterior: el backend comprueba que el día la admite y qué documentos
 * guardados de ese día habrá que rehacer.
 */
export function PaymentDialog({
  totals,
  currency,
  transferCards = [],
  officeId,
  canChooseDate = false,
  loading,
  error,
  onHide,
  onConfirm,
}) {
  const totalOf = (code) => totals.find((t) => t.currency === code)?.total ?? 0;

  // Lo habitual es un solo pago por el importe exacto
  const [payments, setPayments] = useState(() => [
    { key: 1, amount: totalOf(currency), currency, paymentMethod: "CASH" },
  ]);
  // Día anterior elegido para la venta; null: se cobra con la fecha actual
  const [saleDay, setSaleDay] = useState(null);
  const customDate = saleDay ? toCalendarDay(saleDay) : null;

  const { data: backdateData, loading: checkingBackdate } = useQuery(
    SALE_BACKDATE_STATUS,
    {
      variables: { officeId, date: customDate },
      skip: !canChooseDate || !customDate || !officeId,
      fetchPolicy: "network-only",
    },
  );
  const backdate = customDate ? backdateData?.saleBackdateStatus : null;
  // Con fecha elegida no se cobra hasta saber que el día la admite
  const backdateBlocked =
    !!customDate && (checkingBackdate || !backdate?.allowed);
  const savedDocs = [
    backdate?.declarationId ? "la declaración" : null,
    backdate?.closingReportId ? "el cierre del día" : null,
  ].filter(Boolean);

  const currencyOptions = totals.map((t) => ({
    label: t.currency,
    value: t.currency,
  }));
  const otherTotals = totals.filter((t) => t.currency !== currency);
  const { total, pending, change } = settle(totals, currency, payments);
  const received = payments.filter((payment) => payment.amount > 0);
  const missingCard = received.some(
    (payment) =>
      payment.paymentMethod === "TRANSFER" && !payment.transferCardId,
  );
  const cardOf = (payment) =>
    transferCards.find((card) => card.id === payment.transferCardId);

  // With a single card there is nothing to choose.
  const setMethod = (key, paymentMethod) =>
    update(key, {
      paymentMethod,
      transferCardId:
        paymentMethod === "TRANSFER" && transferCards.length === 1
          ? transferCards[0].id
          : null,
    });

  const update = (key, values) =>
    setPayments((current) =>
      current.map((payment) =>
        payment.key === key ? { ...payment, ...values } : payment,
      ),
    );

  const addPayment = () =>
    setPayments((current) => {
      const next = [
        ...current,
        {
          key: Math.max(...current.map((p) => p.key)) + 1,
          amount: 0,
          currency,
          paymentMethod: "CASH",
        },
      ];
      // El pago nuevo nace con lo que falta
      next[next.length - 1].amount = amountToComplete(
        totals,
        next,
        next.length - 1,
      );
      return next;
    });

  const complete = (index) =>
    setPayments((current) =>
      current.map((payment, i) =>
        i === index
          ? { ...payment, amount: amountToComplete(totals, current, index) }
          : payment,
      ),
    );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (
      pending > 0 ||
      received.length === 0 ||
      missingCard ||
      backdateBlocked
    )
      return;
    onConfirm(
      received.map(
        ({
          amount,
          currency: code,
          paymentMethod,
          transferCardId,
          reference,
        }) => ({
          amount,
          currency: code,
          paymentMethod,
          ...(paymentMethod === "TRANSFER" && {
            transferCardId,
            ...(reference?.trim() && { reference: reference.trim() }),
          }),
        }),
      ),
      change,
      backdate?.allowed ? { date: customDate, status: backdate } : null,
    );
  };

  return (
    <Dialog
      header="Cobrar venta"
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      closable={!loading}
      modal
    >
      <form onSubmit={handleSubmit} className="flex flex-column gap-4">
        <div>
          <div className="pos-total">
            <span className="pos-total__label">Total a cobrar</span>
            <span className="pos-total__amount">
              {formatMoney(total, currency)}
            </span>
          </div>
          {otherTotals.length > 0 && (
            <div className="pos-total__alt">
              o{" "}
              {otherTotals
                .map((t) => formatMoney(t.total, t.currency))
                .join(" · ")}
            </div>
          )}
        </div>

        {canChooseDate && (
          <div className="flex flex-column gap-2">
            <label htmlFor="sale-custom-date" className="font-medium">
              Fecha de la venta (opcional)
            </label>
            <div className="flex align-items-center gap-2">
              <Calendar
                inputId="sale-custom-date"
                value={saleDay}
                onChange={(e) => setSaleDay(e.value ?? null)}
                maxDate={yesterday()}
                dateFormat="dd/mm/yy"
                placeholder="Hoy"
                showIcon
                disabled={loading}
                className="w-full"
              />
              {saleDay && (
                <Button
                  type="button"
                  icon="pi pi-times"
                  text
                  rounded
                  severity="secondary"
                  aria-label="Cobrar con la fecha de hoy"
                  tooltip="Cobrar con la fecha de hoy"
                  tooltipOptions={{ position: "top" }}
                  onClick={() => setSaleDay(null)}
                />
              )}
            </div>
            {customDate && (
              <small className="text-color-secondary">
                La venta quedará registrada el {customDate.split("-").reverse().join("/")} a
                las 12:00 (horario del negocio).
              </small>
            )}
            {checkingBackdate && (
              <small className="text-color-secondary">
                Comprobando si ese día admite ventas...
              </small>
            )}
            {backdate && !backdate.allowed && (
              <Message
                severity="error"
                text={backdate.reason}
                className="w-full"
              />
            )}
            {backdate?.allowed && savedDocs.length > 0 && (
              <Message
                severity="warn"
                text={`Ese día ya tiene guardados ${savedDocs.join(" y ")}, que no se actualizan solos. Después de cobrar, vuelve a generarlos para que incluyan esta venta.`}
                className="w-full"
              />
            )}
          </div>
        )}

        <div className="flex flex-column gap-2">
          {payments.map((payment, index) => (
            <div key={payment.key} className="flex flex-column gap-2">
              <div className="flex align-items-center gap-2">
                <PaymentAmountInput
                  value={payment.amount}
                  onChange={(amount) => update(payment.key, { amount })}
                  mode="decimal"
                  minFractionDigits={2}
                  maxFractionDigits={2}
                  min={0}
                  inputClassName="w-full"
                  aria-label={`Importe del pago ${index + 1}`}
                  autoFocus={index === 0}
                />
                {currencyOptions.length > 1 && (
                  <Dropdown
                    value={payment.currency}
                    options={currencyOptions}
                    onChange={(e) => update(payment.key, { currency: e.value })}
                    className="w-7rem"
                    aria-label={`Moneda del pago ${index + 1}`}
                  />
                )}
                <Dropdown
                  value={payment.paymentMethod}
                  options={METHOD_OPTIONS}
                  onChange={(e) => setMethod(payment.key, e.value)}
                  className="w-11rem"
                  aria-label={`Forma del pago ${index + 1}`}
                />
                <Button
                  type="button"
                  icon="pi pi-equals"
                  text
                  rounded
                  severity="secondary"
                  aria-label="Poner lo que falta"
                  tooltip="Poner lo que falta"
                  tooltipOptions={{ position: "top" }}
                  onClick={() => complete(index)}
                />
                {payments.length > 1 && (
                  <Button
                    type="button"
                    icon="pi pi-times"
                    text
                    rounded
                    severity="danger"
                    aria-label={`Quitar el pago ${index + 1}`}
                    onClick={() =>
                      setPayments((current) =>
                        current.filter((p) => p.key !== payment.key),
                      )
                    }
                  />
                )}
              </div>
              {payment.paymentMethod === "TRANSFER" && (
                <div className="flex flex-column gap-2">
                  <TransferCardPicker
                    cards={transferCards}
                    value={payment.transferCardId}
                    onChange={(transferCardId) =>
                      update(payment.key, { transferCardId })
                    }
                    invalid={payment.amount > 0 && !payment.transferCardId}
                    label={`Tarjeta del pago ${index + 1}`}
                  />
                  <InputText
                    value={payment.reference ?? ""}
                    onChange={(e) =>
                      update(payment.key, { reference: e.target.value })
                    }
                    maxLength={100}
                    placeholder="Nº de la transferencia (opcional)"
                    aria-label={`Nº de la transferencia del pago ${index + 1}`}
                    className="w-full"
                  />
                </div>
              )}
            </div>
          ))}
          <div>
            <Button
              type="button"
              label="Añadir otro pago"
              icon="pi pi-plus"
              text
              size="small"
              onClick={addPayment}
            />
          </div>
        </div>

        <div
          className={
            pending > 0
              ? "pos-balance pos-balance--pending"
              : "pos-balance pos-balance--ok"
          }
          role="status"
        >
          <span>
            {pending > 0
              ? "Falta por cobrar"
              : change > 0
                ? "Cambio a devolver"
                : "Importe exacto"}
          </span>
          <span className="pos-balance__amount">
            {formatMoney(pending > 0 ? pending : change, currency)}
          </span>
        </div>

        <PaymentSummary payments={payments} cardOf={cardOf} />

        {missingCard && (
          <Message
            severity="warn"
            text={
              transferCards.length
                ? "Elige la tarjeta de cada pago por transferencia"
                : "Esta tienda no tiene tarjetas para transferencias: pide a un administrador que las añada"
            }
            className="w-full"
          />
        )}
        {error && <Message severity="error" text={error} className="w-full" />}

        <div className="flex justify-content-end gap-2">
          <Button
            type="button"
            label="Cancelar"
            severity="secondary"
            onClick={onHide}
            disabled={loading}
          />
          <Button
            type="submit"
            label="Confirmar cobro"
            icon="pi pi-check"
            loading={loading}
            disabled={
              pending > 0 ||
              received.length === 0 ||
              missingCard ||
              backdateBlocked
            }
          />
        </div>
      </form>
    </Dialog>
  );
}
