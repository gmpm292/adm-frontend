import { Button } from "primereact/button";
import { Message } from "primereact/message";
import { NoData } from "../../../components/ui";
import {
  ALERT_SEVERITY,
  KIND_LABEL,
  REASON_LABEL,
  cardLabel,
  cup,
  formatCalendarDay,
  formatNumber,
  personName,
  ratesLabel,
  saleName,
  timeOf,
} from "../format";

function SummaryTable({ declaration }) {
  const rows = [
    ["Ventas del día", declaration.totalSales],
    [
      `Objetivo del día (${formatNumber(declaration.percentage)} %)`,
      declaration.dayTarget,
    ],
    ...(declaration.carry
      ? [
          [
            declaration.carry > 0
              ? "Declarado de más en días anteriores del mes"
              : "Declarado de menos en días anteriores del mes",
            -declaration.carry,
          ],
          ["Objetivo con la compensación", declaration.target],
        ]
      : []),
  ];
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>Declarado</span>
        <span>{cup(declaration.declaredAmount)}</span>
      </header>
      <table className="ui-report__table">
        <tbody>
          {rows.map(([label, amount]) => (
            <tr key={label}>
              <td>{label}</td>
              <td className="text-right white-space-nowrap">{cup(amount)}</td>
            </tr>
          ))}
          <tr>
            <td className="pl-5">Por transferencia a tarjetas fiscales</td>
            <td className="text-right white-space-nowrap">
              {cup(declaration.fiscalAmount)}
            </td>
          </tr>
          <tr>
            <td className="pl-5">En efectivo</td>
            <td className="text-right white-space-nowrap">
              {cup(declaration.cashAmount)}
            </td>
          </tr>
          <tr>
            <td>Diferencia con el objetivo</td>
            <td className="text-right white-space-nowrap">
              {cup(declaration.declaredAmount - declaration.target)}
            </td>
          </tr>
        </tbody>
      </table>
      {ratesLabel(declaration.rates) && (
        <p className="text-sm text-color-secondary m-0 px-3 py-2">
          Convertido a CUP con las tasas del día:{" "}
          {ratesLabel(declaration.rates)}
        </p>
      )}
    </section>
  );
}

/** Una venta declarada con sus líneas y cómo se pagó. */
function DeclaredSaleGroup({ sale, action }) {
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header align-items-center">
        <span>
          {saleName(sale)} · {timeOf(sale.soldAt)} · {KIND_LABEL[sale.kind]}
          {sale.partial && " · parte de la venta"}
        </span>
        <span className="flex align-items-center gap-2">
          {cup(sale.amount)}
          {action}
        </span>
      </header>
      <table className="ui-report__table">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Código</th>
            <th className="text-right">Cantidad</th>
            <th className="text-right">Precio</th>
            <th className="text-right">Importe</th>
            <th>Motivo</th>
          </tr>
        </thead>
        <tbody>
          {sale.lines.map((line) => (
            <tr key={`${line.detailId}-${line.reason}`}>
              <td>{line.product}</td>
              <td>{line.code ?? "—"}</td>
              <td className="text-right">{formatNumber(line.quantity)}</td>
              <td className="text-right white-space-nowrap">
                {cup(line.unitPrice)}
              </td>
              <td className="text-right white-space-nowrap">
                {cup(line.amount)}
              </td>
              <td>
                {REASON_LABEL[line.reason]}
                {line.saleId !== sale.saleId &&
                  ` (de la venta #${line.saleId})`}
              </td>
            </tr>
          ))}
          {sale.replacedLines.map((line) => (
            <tr key={`replaced-${line.detailId}`} className="text-color-secondary">
              <td>
                <s>{line.product}</s>
              </td>
              <td>{line.code ?? "—"}</td>
              <td className="text-right">{formatNumber(line.quantity)}</td>
              <td />
              <td className="text-right white-space-nowrap">
                <s>{cup(line.amount)}</s>
              </td>
              <td>No participa: sustituido</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm m-0 px-3 py-2">
        {sale.fiscalAmount > 0 && (
          <>
            Transferencia {cup(sale.fiscalAmount)} a{" "}
            {sale.fiscalCards.map(cardLabel).join(", ")}
            {sale.cashAmount > 0 && " · "}
          </>
        )}
        {sale.cashAmount > 0 && <>Efectivo {cup(sale.cashAmount)}</>}
        {sale.currency !== "CUP" &&
          ` · cobrada en ${sale.currency} (${cup(sale.saleAmount)})`}
      </p>
    </section>
  );
}

function InventoryTable({ inventories }) {
  if (!inventories?.length) return null;
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>Por producto</span>
        <span />
      </header>
      <table className="ui-report__table">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Código</th>
            <th className="text-right">Vendido</th>
            <th className="text-right">Declarado</th>
            <th className="text-right">Sin declarar</th>
            <th>Reposición</th>
          </tr>
        </thead>
        <tbody>
          {inventories.map((line) => (
            <tr key={line.inventoryId}>
              <td>{line.product}</td>
              <td>{line.code ?? "—"}</td>
              <td className="text-right">{formatNumber(line.soldQuantity)}</td>
              <td className="text-right">
                {formatNumber(line.declaredQuantity)}
              </td>
              <td className="text-right">
                {formatNumber(line.soldQuantity - line.declaredQuantity)}
              </td>
              <td>{line.replenishable ? "Se repone" : "No se puede reponer"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * Declaración de un día: resumen, avisos, ventas declaradas y unidades por
 * producto. `saleAction(sale)` pone un botón en cada venta (ajuste a mano).
 */
export function DeclarationSheet({ declaration, saleAction }) {
  return (
    <div className="ui-report">
      <h2 className="ui-report__title">
        Declaración · {declaration.office?.name} ·{" "}
        {formatCalendarDay(declaration.date ?? declaration.declarationDate)}
      </h2>
      {declaration.createdAt && (
        <p className="text-sm text-color-secondary mt-0 mb-3">
          {declaration.isAutomatic
            ? "Guardada automáticamente"
            : `Guardada por ${personName(declaration.createdBy) ?? "—"}`}{" "}
          el {new Date(declaration.createdAt).toLocaleString("es-ES")}
          {declaration.notes && !declaration.isAutomatic
            ? ` · ${declaration.notes}`
            : ""}
        </p>
      )}

      {declaration.alerts?.map((alert, index) => (
        <Message
          key={`${alert.code}-${index}`}
          severity={ALERT_SEVERITY[alert.code] ?? "warn"}
          text={alert.message}
          className="w-full mb-2 justify-content-start"
        />
      ))}

      {declaration.participatesInCompensation === false && (
        <Message
          severity="info"
          text="Este día no participa en la compensación: no recibe saldo de días anteriores ni transfiere su diferencia a los días siguientes."
          className="w-full mb-3 justify-content-start"
        />
      )}

      <SummaryTable declaration={declaration} />

      {declaration.sales.length === 0 ? (
        <NoData message="No hay ventas que declarar este día" />
      ) : (
        declaration.sales.map((sale) => (
          <DeclaredSaleGroup
            key={sale.saleId}
            sale={sale}
            action={saleAction?.(sale)}
          />
        ))
      )}

      <InventoryTable inventories={declaration.inventories} />

      <div className="ui-report__signatures">
        <span>Elaborado por</span>
        <span>Revisado por</span>
      </div>
    </div>
  );
}

/** Botón pequeño para las acciones de cada venta. */
export function SaleActionButton(props) {
  return <Button size="small" text {...props} />;
}
