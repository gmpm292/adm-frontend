import { Message } from "primereact/message";
import {
  cup,
  lineRateLabel,
  monthLabel,
  percent,
  periodLabel,
} from "../format";

/** Lo que se resta, sin «-0,00» cuando es cero. */
const minus = (value) => (value ? -value : 0);

function Row({ label, amount, indent, strong, hint }) {
  return (
    <tr className={strong ? "font-semibold" : undefined}>
      <td className={indent ? "pl-5" : undefined}>
        {label}
        {hint && (
          <span className="block text-sm text-color-secondary">{hint}</span>
        )}
      </td>
      <td className="text-right white-space-nowrap">
        {amount === null || amount === undefined ? "" : cup(amount)}
      </td>
    </tr>
  );
}

/** Impuestos de la empresa o retenciones: tributo, base, tipo e importe. */
function TaxTable({ title, total, lines, extra }) {
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>{title}</span>
        <span>{cup(total)}</span>
      </header>
      <table className="ui-report__table">
        <thead>
          <tr>
            <th>Tributo</th>
            <th className="text-right">Base</th>
            <th className="text-right">Tipo</th>
            <th className="text-right">Importe</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <TaxLineRows key={line.taxTypeId} line={line} />
          ))}
          {extra}
        </tbody>
      </table>
    </section>
  );
}

function TaxLineRows({ line }) {
  return (
    <>
      <tr>
        <td>{line.name}</td>
        <td className="text-right white-space-nowrap">{cup(line.baseAmount)}</td>
        <td className="text-right">{lineRateLabel(line)}</td>
        <td className="text-right white-space-nowrap">{cup(line.amount)}</td>
      </tr>
      {line.parts.map((part) => (
        <tr key={part.name} className="text-color-secondary">
          <td className="pl-5">{part.name}</td>
          <td />
          <td className="text-right">{percent(part.rate)}</td>
          <td className="text-right white-space-nowrap">{cup(part.amount)}</td>
        </tr>
      ))}
      {line.exemptBase > 0 && (
        <tr className="text-color-secondary">
          <td className="pl-5">Base exenta (no paga)</td>
          <td className="text-right white-space-nowrap">{cup(line.exemptBase)}</td>
          <td />
          <td />
        </tr>
      )}
    </>
  );
}

function ProfitSection({ profit }) {
  if (!profit.taxTypeId) return null;
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>{profit.name}</span>
        <span>{cup(profit.toPay)}</span>
      </header>
      <table className="ui-report__table">
        <tbody>
          <Row label="Ventas declaradas" amount={profit.income} />
          <Row label="Coste de lo declarado" amount={minus(profit.cost)} indent />
          <Row label="Salarios" amount={minus(profit.salaries)} indent />
          <Row label="Tributos deducibles" amount={minus(profit.taxes)} indent />
          <Row label="Gastos fijos deducibles" amount={minus(profit.expenses)} indent />
          <Row
            label={profit.taxable < 0 ? "Pérdida" : "Utilidad"}
            amount={profit.taxable}
            strong
          />
          {profit.exemptTaxable !== 0 && (
            <Row
              label="De ella, de tiendas exentas (no se grava)"
              amount={profit.exemptTaxable}
              indent
            />
          )}
          <Row label={`Impuesto (${percent(profit.rate)})`} amount={profit.tax} />
          {profit.paymentsOnAccount !== 0 && (
            <Row
              label="Pagos a cuenta de los trimestres guardados"
              amount={minus(profit.paymentsOnAccount)}
              indent
            />
          )}
          <Row
            label={profit.toPay < 0 ? "A favor" : "A pagar"}
            amount={profit.toPay}
            strong
          />
        </tbody>
      </table>
    </section>
  );
}

function WithholdingsSection({ withholdings, showOffice }) {
  if (!withholdings.length) return null;
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>Retención por trabajador</span>
        <span>
          {cup(withholdings.reduce((sum, line) => sum + line.amount, 0))}
        </span>
      </header>
      <table className="ui-report__table">
        <thead>
          <tr>
            <th>Trabajador</th>
            <th>Mes</th>
            <th className="text-right">Salario</th>
            <th className="text-right">Retención</th>
          </tr>
        </thead>
        <tbody>
          {withholdings.flatMap((line) =>
            line.months.map((month, index) => (
              <tr key={`${line.office.id}-${line.workerId}-${month.month}`}>
                <td>
                  {index === 0
                    ? `${line.worker}${showOffice ? ` · ${line.office.name}` : ""}`
                    : ""}
                </td>
                <td>{monthLabel(month.month)}</td>
                <td className="text-right white-space-nowrap">{cup(month.salary)}</td>
                <td className="text-right white-space-nowrap">{cup(month.amount)}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </section>
  );
}

function OfficesSection({ calc }) {
  if (calc.scope !== "BUSINESS") return null;
  return (
    <section className="ui-report__group">
      <header className="ui-report__group-header">
        <span>Por tienda</span>
        <span />
      </header>
      <table className="ui-report__table">
        <thead>
          <tr>
            <th>Tienda</th>
            <th className="text-right">Ventas declaradas</th>
            <th className="text-right">Salarios</th>
            <th className="text-right">Impuestos</th>
            <th className="text-right">Retenido</th>
            <th className="text-right">Utilidad</th>
          </tr>
        </thead>
        <tbody>
          {calc.offices.map((office) => (
            <tr key={office.office.id}>
              <td>
                {office.office.name}
                {office.profit.exempt && (
                  <span className="block text-sm text-color-secondary">
                    Exenta de utilidades
                  </span>
                )}
              </td>
              <td className="text-right white-space-nowrap">
                {cup(office.declaredSales)}
              </td>
              <td className="text-right white-space-nowrap">{cup(office.salaries)}</td>
              <td className="text-right white-space-nowrap">
                {cup(
                  office.taxes.reduce((sum, tax) => sum + tax.amount, 0) -
                    office.withheld,
                )}
              </td>
              <td className="text-right white-space-nowrap">{cup(office.withheld)}</td>
              <td className="text-right white-space-nowrap">
                {cup(office.profit.taxable)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * El cálculo de los impuestos de un periodo, para ver en pantalla, imprimir
 * o guardar como PDF. Sirve igual para una liquidación guardada.
 */
export function TaxSheet({ calc, savedInfo }) {
  const company = calc.taxes.filter((line) => !line.withheld);
  const withheld = calc.taxes.filter((line) => line.withheld);
  const companyTaxes = company.reduce((sum, line) => sum + line.amount, 0);

  return (
    <div className="ui-report">
      <h2 className="ui-report__title">
        Impuestos · {calc.office?.name ?? `${calc.business.name} (todas las tiendas)`}{" "}
        · {periodLabel(calc)}
      </h2>
      {savedInfo && (
        <p className="text-sm text-color-secondary mt-0 mb-3">{savedInfo}</p>
      )}

      {calc.warnings.map((warning) => (
        <Message
          key={warning}
          severity="warn"
          text={warning}
          className="w-full mb-2 justify-content-start"
        />
      ))}

      <section className="ui-report__group">
        <header className="ui-report__group-header">
          <span>Total</span>
          <span>{cup(calc.total)}</span>
        </header>
        <table className="ui-report__table">
          <tbody>
            <Row
              label="Ventas declaradas"
              amount={calc.summary.declaredSales}
              hint={`${calc.summary.declaredDays} día(s) declarados`}
            />
            <Row label="A pagar por la empresa" amount={calc.totalCompany} strong />
            <Row label="Impuestos y contribuciones" amount={companyTaxes} indent />
            {calc.profit.taxTypeId && (
              <Row label={calc.profit.name} amount={calc.profit.toPay} indent />
            )}
            <Row
              label="Retenido a los trabajadores, a entregar al fisco"
              amount={calc.totalWithheld}
              strong
            />
          </tbody>
        </table>
      </section>

      <TaxTable
        title="Impuestos y contribuciones de la empresa"
        total={companyTaxes}
        lines={company}
      />
      <ProfitSection profit={calc.profit} />
      {withheld.length > 0 && (
        <TaxTable
          title="Retenciones a los trabajadores"
          total={calc.totalWithheld}
          lines={withheld}
        />
      )}
      <WithholdingsSection
        withholdings={calc.withholdings}
        showOffice={calc.scope === "BUSINESS"}
      />
      <OfficesSection calc={calc} />

      <div className="ui-report__signatures">
        <span>Elaborado por</span>
        <span>Revisado por</span>
      </div>
    </div>
  );
}
