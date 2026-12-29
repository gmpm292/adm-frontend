import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { ProgressSpinner } from "primereact/progressspinner";
import { FormField } from "../../../../components/ui";
import { useHasRole } from "../../../../hooks/useHasRole";
import { getErrorMessage } from "../../../../utils/errors";
import { PAYMENT_METHOD_LABELS, formatMoney, saleLabel } from "../../format";
import { formatCalendarDay } from "../../day-report/format";
import {
  PaymentSummary,
  TransferCardPicker,
} from "../../components/TransferCardPicker";
import {
  CORRECT_SALE_PAYMENTS,
  GET_SALE_BY_ID,
  GET_SALE_CORRECTION_STATUS,
} from "../graphql/queries";
import { GET_SALE_TRANSFER_CARDS } from "../../integrated-sale/graphql/queries";
import { REFRESH_DAY_REPORT_SUMMARY } from "../../day-report/graphql/queries";
import { REDO_DECLARATIONS } from "../../../declaration/graphql/queries";

const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(
  ([value, label]) => ({ value, label }),
);

/** Céntimos cobrados en cada moneda. */
const centsByCurrency = (payments) => {
  const sums = new Map();
  for (const payment of payments) {
    const code = payment.currency.toUpperCase();
    sums.set(code, (sums.get(code) ?? 0) + Math.round((payment.amount ?? 0) * 100));
  }
  return sums;
};

const sumsText = (sums) =>
  [...sums].map(([code, cents]) => formatMoney(cents / 100, code)).join(" + ");

/** Los pagos guardados, como filas editables. */
const toRows = (payments) =>
  payments.map((payment, index) => ({
    key: index + 1,
    amount: Number(payment.amount),
    currency: payment.currency.toUpperCase(),
    paymentMethod: payment.paymentMethod,
    transferCardId: payment.paymentDetails?.transferCard?.id ?? null,
    reference: payment.paymentDetails?.reference ?? "",
  }));

/** Después de corregir: rehacer la declaración y actualizar el cierre. */
function AfterCorrection({ status, onDone }) {
  const hasRole = useHasRole();
  const canRedo = hasRole("SUPER", "PRINCIPAL");
  const [redone, setRedone] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [redo, { loading: redoing }] = useMutation(REDO_DECLARATIONS);
  const [refresh, { loading: refreshing }] = useMutation(
    REFRESH_DAY_REPORT_SUMMARY,
  );
  const day = formatCalendarDay(status.date);

  const run = async (action, done) => {
    setActionError(null);
    try {
      await action();
      done(true);
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleRedo = () =>
    confirmDialog({
      header: "Rehacer declaraciones",
      message: `Se rehacen las declaraciones guardadas de la tienda desde el ${day}, también las de los días siguientes, porque cada día compensa lo del anterior.`,
      icon: "pi pi-refresh",
      acceptLabel: "Rehacer",
      rejectLabel: "Cancelar",
      accept: () =>
        run(
          () =>
            redo({
              variables: {
                input: { officeId: status.officeId, fromDate: status.date },
              },
            }),
          setRedone,
        ),
    });

  const pending = !!status.declarationId || !!status.closingReportId;

  return (
    <div className="flex flex-column gap-3">
      <Message severity="success" text="Cobro corregido." className="w-full" />
      {pending && (
        <p className="m-0">
          Ese día ({day}) ya tenía guardado lo siguiente. Rehazlo para que
          refleje la corrección:
        </p>
      )}
      {status.closingReportId && (
        <div className="flex align-items-center justify-content-between gap-3">
          <span>
            <i className="pi pi-calendar mr-2" aria-hidden />
            Cierre de inventarios de venta: el cobrado por forma de pago y por
            tarjeta
          </span>
          {refreshed ? (
            <span className="text-green-700 white-space-nowrap">
              <i className="pi pi-check mr-1" aria-hidden />
              Actualizado
            </span>
          ) : (
            <Button
              label="Actualizar el cierre"
              icon="pi pi-refresh"
              size="small"
              loading={refreshing}
              onClick={() =>
                run(
                  () =>
                    refresh({ variables: { id: status.closingReportId } }),
                  setRefreshed,
                )
              }
            />
          )}
        </div>
      )}
      {status.declarationId && (
        <div className="flex align-items-center justify-content-between gap-3">
          <span>
            <i className="pi pi-file-check mr-2" aria-hidden />
            Declaración del día
          </span>
          {redone ? (
            <span className="text-green-700 white-space-nowrap">
              <i className="pi pi-check mr-1" aria-hidden />
              Rehecha
            </span>
          ) : canRedo ? (
            <Button
              label={`Rehacer desde el ${day}`}
              icon="pi pi-refresh"
              size="small"
              loading={redoing}
              onClick={handleRedo}
            />
          ) : (
            <small className="text-color-secondary text-right">
              Pide a un Principal que la rehaga desde el {day} en Ventas ›
              Declaración
            </small>
          )}
        </div>
      )}
      {actionError && (
        <Message severity="error" text={actionError} className="w-full" />
      )}
      <div className="flex justify-content-end">
        <Button label="Listo" onClick={onDone} />
      </div>
    </div>
  );
}

/**
 * Corregir cómo se cobró una venta ya cobrada: la forma de pago, la tarjeta
 * de cada transferencia y su número. Lo cobrado en cada moneda no cambia,
 * aunque se puede repartir en varios pagos (por ejemplo, parte en efectivo y
 * parte por transferencia). No se puede en un día bloqueado en Declaración.
 */
export function CorrectPaymentsDialog({ saleId, onHide, onCorrected }) {
  const { data: saleData, loading: loadingSale } = useQuery(GET_SALE_BY_ID, {
    variables: { id: saleId },
    fetchPolicy: "network-only",
  });
  const { data: statusData, loading: loadingStatus } = useQuery(
    GET_SALE_CORRECTION_STATUS,
    { variables: { saleId }, fetchPolicy: "network-only" },
  );
  const sale = saleData?.sale;
  const { data: cardData } = useQuery(GET_SALE_TRANSFER_CARDS, {
    variables: { officeId: sale?.office?.id },
    skip: !sale,
    fetchPolicy: "network-only",
  });
  const [correct, { loading: saving }] = useMutation(CORRECT_SALE_PAYMENTS);

  const [rows, setRows] = useState(null);
  const [reason, setReason] = useState("");
  const [saveError, setSaveError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (sale && rows === null) setRows(toRows(sale.payments ?? []));
  }, [sale, rows]);

  // Las tarjetas de la tienda y, aunque ya no estén activas, las que la
  // venta ya tenía.
  const cards = useMemo(() => {
    const list = [...(cardData?.saleCatalog?.transferCards ?? [])];
    for (const payment of sale?.payments ?? []) {
      const card = payment.paymentDetails?.transferCard;
      if (card && !list.some((item) => item.id === card.id)) {
        list.push({ ...card, holder: `${card.holder} (ya no activa)` });
      }
    }
    return list;
  }, [cardData, sale]);

  const status = statusData?.saleCorrectionStatus;
  const charged = centsByCurrency(toRows(sale?.payments ?? []));
  const current = centsByCurrency(rows ?? []);
  const currencies = [...charged.keys()];
  const sameAmounts =
    charged.size === current.size &&
    [...charged].every(([code, cents]) => current.get(code) === cents);
  const missingCard = (rows ?? []).some(
    (row) => row.paymentMethod === "TRANSFER" && !row.transferCardId,
  );
  const emptyRow = (rows ?? []).some((row) => !(row.amount > 0));
  const canSave =
    rows?.length > 0 &&
    sameAmounts &&
    !missingCard &&
    !emptyRow &&
    reason.trim().length >= 3;

  const update = (key, values) =>
    setRows((list) =>
      list.map((row) => (row.key === key ? { ...row, ...values } : row)),
    );

  const addRow = () =>
    setRows((list) => [
      ...list,
      {
        key: Math.max(0, ...list.map((row) => row.key)) + 1,
        amount: 0,
        currency: currencies[0],
        paymentMethod: "TRANSFER",
        transferCardId: cards.length === 1 ? cards[0].id : null,
        reference: "",
      },
    ]);

  const handleSave = async () => {
    setSaveError(null);
    try {
      const { data } = await correct({
        variables: {
          input: {
            saleId,
            reason: reason.trim(),
            payments: rows.map((row) => ({
              amount: row.amount,
              currency: row.currency,
              paymentMethod: row.paymentMethod,
              ...(row.paymentMethod === "TRANSFER" && {
                transferCardId: row.transferCardId,
                ...(row.reference?.trim() && {
                  reference: row.reference.trim(),
                }),
              }),
            })),
          },
        },
      });
      setResult(data.correctSalePayments.status);
      onCorrected?.();
    } catch (err) {
      setSaveError(getErrorMessage(err));
    }
  };

  const loading = loadingSale || loadingStatus || !rows;
  const day = status ? formatCalendarDay(status.date) : "";

  return (
    <Dialog
      header={sale ? `Corregir cobro · ${saleLabel(sale)}` : "Corregir cobro"}
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      closable={!saving}
      modal
    >
      {loading && !result ? (
        <div className="flex justify-content-center p-5">
          <ProgressSpinner strokeWidth="4" />
        </div>
      ) : result ? (
        <AfterCorrection status={result} onDone={onHide} />
      ) : !status?.correctable ? (
        <div className="flex flex-column gap-3">
          <Message
            severity="warn"
            text={status?.reason ?? "No se puede corregir esta venta"}
            className="w-full"
          />
          <div className="flex justify-content-end">
            <Button label="Cerrar" severity="secondary" onClick={onHide} />
          </div>
        </div>
      ) : (
        <div className="flex flex-column gap-4">
          <p className="m-0 text-color-secondary">
            Cambia la forma de pago, la tarjeta o el nº de la transferencia. Lo
            cobrado no cambia: {sumsText(charged)}. Si el cliente pagó una
            parte de cada forma, usa «Dividir en otro pago».
          </p>
          {(status.declarationId || status.closingReportId) && (
            <Message
              severity="info"
              className="w-full"
              text={`El ${day} ya tiene guardado ${[
                status.closingReportId && "el cierre",
                status.declarationId && "la declaración",
              ]
                .filter(Boolean)
                .join(" y ")}: después de corregir podrás rehacerlo desde aquí.`}
            />
          )}

          <div className="flex flex-column gap-3">
            {rows.map((row, index) => (
              <div key={row.key} className="flex flex-column gap-2">
                <div className="flex align-items-center gap-2">
                  <InputNumber
                    value={row.amount}
                    // Con cada tecla (el aviso de la suma no espera a salir
                    // del campo) y al salir, por si se pegó el importe
                    onChange={(e) => update(row.key, { amount: e.value ?? 0 })}
                    onValueChange={(e) =>
                      update(row.key, { amount: e.value ?? 0 })
                    }
                    mode="decimal"
                    minFractionDigits={2}
                    maxFractionDigits={2}
                    min={0}
                    className="flex-1"
                    inputClassName="w-full"
                    aria-label={`Importe del pago ${index + 1}`}
                  />
                  {currencies.length > 1 ? (
                    <Dropdown
                      value={row.currency}
                      options={currencies}
                      onChange={(e) => update(row.key, { currency: e.value })}
                      className="w-7rem"
                      aria-label={`Moneda del pago ${index + 1}`}
                    />
                  ) : (
                    <span className="w-4rem text-color-secondary">
                      {row.currency}
                    </span>
                  )}
                  <Dropdown
                    value={row.paymentMethod}
                    options={METHOD_OPTIONS}
                    onChange={(e) =>
                      update(row.key, {
                        paymentMethod: e.value,
                        transferCardId:
                          e.value === "TRANSFER" && cards.length === 1
                            ? cards[0].id
                            : row.transferCardId,
                      })
                    }
                    className="w-11rem"
                    aria-label={`Forma del pago ${index + 1}`}
                  />
                  {rows.length > 1 && (
                    <Button
                      type="button"
                      icon="pi pi-times"
                      text
                      rounded
                      severity="danger"
                      aria-label={`Quitar el pago ${index + 1}`}
                      onClick={() =>
                        setRows((list) =>
                          list.filter((item) => item.key !== row.key),
                        )
                      }
                    />
                  )}
                </div>
                {row.paymentMethod === "TRANSFER" && (
                  <div className="flex flex-column gap-2">
                    <TransferCardPicker
                      cards={cards}
                      value={row.transferCardId}
                      onChange={(transferCardId) =>
                        update(row.key, { transferCardId })
                      }
                      invalid={!row.transferCardId}
                      label={`Tarjeta del pago ${index + 1}`}
                    />
                    <InputText
                      value={row.reference ?? ""}
                      onChange={(e) =>
                        update(row.key, { reference: e.target.value })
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
                label="Dividir en otro pago"
                icon="pi pi-plus"
                text
                size="small"
                onClick={addRow}
              />
            </div>
          </div>

          <PaymentSummary
            payments={rows}
            cardOf={(row) => cards.find((card) => card.id === row.transferCardId)}
          />
          {!sameAmounts && (
            <Message
              severity="warn"
              className="w-full"
              text={`Los pagos suman ${sumsText(current) || "0"}; tienen que sumar ${sumsText(charged)}.`}
            />
          )}

          <FormField label="Motivo" htmlFor="correction-reason" required>
            <InputTextarea
              id="correction-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              maxLength={500}
              autoResize
              placeholder="Por ejemplo: la transferencia fue a la tarjeta de Juan, no a la fiscal"
              className="w-full"
            />
          </FormField>

          {saveError && (
            <Message severity="error" text={saveError} className="w-full" />
          )}

          <div className="flex justify-content-end gap-2">
            <Button
              label="Cancelar"
              severity="secondary"
              onClick={onHide}
              disabled={saving}
            />
            <Button
              label="Guardar corrección"
              icon="pi pi-check"
              loading={saving}
              disabled={!canSave}
              onClick={handleSave}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
}
