import { InputNumber } from "primereact/inputnumber";
import { NoData } from "../../../../components/ui";
import { formatMoney, formatNumber } from "../../../statistics/format";
import { formatCardNumber } from "../../format";
import { formatCalendarDay, personName, reportTitle } from "../format";

const pluralSales = (count) =>
  `${formatNumber(count)} ${count === 1 ? "venta" : "ventas"}`;

/** Units counted for a line: the one being typed or the saved one. */
const countedOf = (line, counts) =>
  counts && line.inventoryId in counts
    ? counts[line.inventoryId]
    : line.counted;

function SummaryRow({ label, total, currency, indent }) {
  return (
    <tr>
      <td className={indent ? "pl-5" : undefined}>{label}</td>
      <td className="text-right">{pluralSales(total.salesCount)}</td>
      <td className="text-right white-space-nowrap">
        {formatMoney(total.amount, currency)}
      </td>
    </tr>
  );
}

/** The day's sales by payment method (closing of sale inventories). */
function SalesSummary({ summary, currency }) {
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>Ventas del día</span>
        <span>{formatMoney(summary.revenue, currency)}</span>
      </header>
      <table className="ui-report__table">
        <tbody>
          <SummaryRow
            label="Ingresos totales"
            total={{ amount: summary.revenue, salesCount: summary.salesCount }}
            currency={currency}
          />
          <SummaryRow
            label="Efectivo"
            total={summary.cash}
            currency={currency}
          />
          <SummaryRow
            label="Transferencia"
            total={summary.transfer}
            currency={currency}
          />
          {summary.transferCards.map((card) => (
            <SummaryRow
              key={card.cardId ?? "none"}
              indent
              label={
                card.cardId
                  ? [
                      card.bank,
                      card.holder,
                      formatCardNumber(card.number),
                      card.isFiscalAccount ? "(fiscal)" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Sin tarjeta (ventas anteriores a las tarjetas)"
              }
              total={card}
              currency={currency}
            />
          ))}
          {summary.other.salesCount > 0 && (
            <SummaryRow
              label="Otros métodos"
              total={summary.other}
              currency={currency}
            />
          )}
          {summary.refundedAmount > 0 && (
            <tr>
              <td>Devoluciones</td>
              <td />
              <td className="text-right white-space-nowrap">
                {formatMoney(-summary.refundedAmount, currency)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="text-sm text-color-secondary m-0 px-3 py-2">
        Efectivo sin el cambio devuelto. Una venta pagada con dos métodos cuenta
        en los dos.
      </p>
    </section>
  );
}

/**
 * Opening or closing report: header, the day's sales (closing of sale
 * inventories) and one row per inventory. With `onCountChange` the
 * «Contado» column is editable; otherwise it shows the saved count, or is
 * left blank to count by hand on paper.
 */
export function DayReportSheet({ report, counts, onCountChange }) {
  const isSale = report.inventoryKind === "SALE";
  const isClosing = report.moment === "CLOSING";
  const showSales = isSale && isClosing;
  const currency = report.currency;
  const lines = report.lines ?? [];

  const totalSold = lines.reduce((sum, line) => sum + line.soldQuantity, 0);
  const totalAmount = lines.reduce((sum, line) => sum + line.amount, 0);

  return (
    <div className="ui-report">
      <h2 className="ui-report__title">
        {reportTitle(report)} · {report.office?.name} ·{" "}
        {formatCalendarDay(report.date ?? report.reportDate)}
      </h2>
      {report.createdBy && (
        <p className="text-sm text-color-secondary mt-0 mb-3">
          Guardado por {personName(report.createdBy)}
          {report.createdAt &&
            ` el ${new Date(report.createdAt).toLocaleString("es-ES")}`}
        </p>
      )}

      {showSales && report.summary && (
        <SalesSummary summary={report.summary} currency={currency} />
      )}

      {lines.length === 0 ? (
        <NoData
          message={
            isSale
              ? "Esta tienda no tiene inventarios de venta"
              : "Esta tienda no tiene almacenes"
          }
        />
      ) : (
        <section className="ui-report__group">
          <table className="ui-report__table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Categoría</th>
                <th>Ubicación</th>
                <th>Producto</th>
                <th>UM</th>
                {isSale && <th className="text-right">Precio</th>}
                {showSales && <th className="text-right">Inicial</th>}
                {showSales && <th className="text-right">Vendido</th>}
                <th className="text-right">Existencias</th>
                {showSales && <th className="text-right">Importe</th>}
                <th className="text-right">Contado</th>
                <th className="text-right">Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const counted = countedOf(line, counts);
                const difference =
                  counted === null || counted === undefined
                    ? null
                    : counted - line.expectedStock;
                return (
                  <tr key={line.inventoryId}>
                    <td className="white-space-nowrap">{line.code ?? "—"}</td>
                    <td>{line.category ?? "—"}</td>
                    <td>{line.location ?? "—"}</td>
                    <td className="font-medium">{line.product}</td>
                    <td>{line.unit ?? "—"}</td>
                    {isSale && (
                      <td className="text-right white-space-nowrap">
                        {line.unitPrice === null
                          ? "—"
                          : formatMoney(line.unitPrice, currency)}
                      </td>
                    )}
                    {showSales && (
                      <td className="text-right">
                        {formatNumber(line.openingStock)}
                      </td>
                    )}
                    {showSales && (
                      <td className="text-right">
                        {formatNumber(line.soldQuantity)}
                      </td>
                    )}
                    <td className="text-right">
                      {formatNumber(line.expectedStock)}
                    </td>
                    {showSales && (
                      <td className="text-right white-space-nowrap">
                        {formatMoney(line.amount, currency)}
                      </td>
                    )}
                    <td className="text-right">
                      {onCountChange ? (
                        <InputNumber
                          value={counted ?? null}
                          onValueChange={(e) =>
                            onCountChange(line.inventoryId, e.value ?? null)
                          }
                          min={0}
                          useGrouping={false}
                          inputClassName="w-5rem text-right p-1"
                          aria-label={`Contado de ${line.product}`}
                        />
                      ) : counted === null || counted === undefined ? (
                        ""
                      ) : (
                        formatNumber(counted)
                      )}
                    </td>
                    <td
                      className={`text-right ${
                        difference ? "text-red-600 font-semibold" : ""
                      }`}
                    >
                      {difference === null
                        ? ""
                        : `${difference > 0 ? "+" : ""}${formatNumber(difference)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {showSales && (
              <tfoot>
                <tr className="font-semibold">
                  <td colSpan={7}>Total</td>
                  <td className="text-right">{formatNumber(totalSold)}</td>
                  <td />
                  <td className="text-right white-space-nowrap">
                    {formatMoney(totalAmount, currency)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </section>
      )}

      {report.notes && (
        <p className="text-sm">
          <strong>Notas:</strong> {report.notes}
        </p>
      )}

      <div className="ui-report__signatures">
        <span>Contado por</span>
        <span>Revisado por</span>
      </div>
    </div>
  );
}
