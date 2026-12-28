import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { SelectButton } from "primereact/selectbutton";
import {
  FormField,
  LoadingScreen,
  PageHeader,
  StatCard,
} from "../../../components/ui";
import { useHasRole } from "../../../hooks/useHasRole";
import { getErrorMessage } from "../../../utils/errors";
import { downloadXlsx } from "../../../utils/xlsx";
import { OfficeSelect } from "../../declaration/components/OfficeSelect";
import { useOfficeChoice } from "../../declaration/hooks/useOfficeChoice";
import { SavedSettlements } from "../components/SavedSettlements";
import { TaxSheet } from "../components/TaxSheet";
import { GET_TAX_CALCULATION, SAVE_TAX_SETTLEMENT } from "../graphql/queries";
import {
  calculationFileName,
  calculationSheets,
  cup,
  periodLabel,
  toCalendarDay,
} from "../format";

const SCOPE_OPTIONS = [
  { value: "OFFICE", label: "Una tienda" },
  { value: "BUSINESS", label: "Todo el negocio" },
];

const KIND_OPTIONS = [
  { value: "MONTH", label: "Mes" },
  { value: "QUARTER", label: "Trimestre" },
  { value: "YEAR", label: "Año" },
  { value: "CUSTOM", label: "Fechas" },
];

const QUARTER_OPTIONS = [1, 2, 3, 4].map((quarter) => ({
  value: quarter,
  label: `${quarter}.º trimestre`,
}));

/** Primer y último día del periodo elegido, como "AAAA-MM-DD". */
function periodDates(period) {
  const day = (year, month, date) => toCalendarDay(new Date(year, month, date));
  switch (period.kind) {
    case "MONTH": {
      const y = period.month.getFullYear();
      const m = period.month.getMonth();
      return [day(y, m, 1), day(y, m + 1, 0)];
    }
    case "QUARTER": {
      const y = period.year.getFullYear();
      const m = (period.quarter - 1) * 3;
      return [day(y, m, 1), day(y, m + 3, 0)];
    }
    case "YEAR": {
      const y = period.year.getFullYear();
      return [day(y, 0, 1), day(y, 11, 31)];
    }
    default: {
      const [from, to] = period.range ?? [];
      return from && to ? [toCalendarDay(from), toCalendarDay(to)] : [null, null];
    }
  }
}

/** Por defecto, el mes anterior: el que toca declarar. */
const initialPeriod = () => {
  const today = new Date();
  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  return {
    kind: "MONTH",
    month: lastMonth,
    quarter: Math.floor(lastMonth.getMonth() / 3) + 1,
    year: lastMonth,
    range: null,
  };
};

/**
 * Ventas › Impuestos: los impuestos de un periodo, de una tienda o de todo
 * el negocio, con lo guardado en Declaración y la configuración de
 * impuestos. Se puede exportar, imprimir y guardar como liquidación.
 */
export function TaxCalculationPage() {
  const hasRole = useHasRole();
  const isSuper = hasRole("SUPER");
  const choice = useOfficeChoice();
  const [scope, setScope] = useState("OFFICE");
  const [businessId, setBusinessId] = useState(null);
  const [period, setPeriod] = useState(initialPeriod);
  const [notes, setNotes] = useState("");
  const [openId, setOpenId] = useState(null);
  const [savedOk, setSavedOk] = useState(false);

  const businesses = useMemo(() => {
    const byId = new Map();
    for (const office of choice.offices) {
      if (office.business) byId.set(office.business.id, office.business);
    }
    return [...byId.values()];
  }, [choice.offices]);
  const selectedBusinessId = businessId ?? businesses[0]?.id ?? null;

  const [fromDate, toDate] = periodDates(period);
  const scopeInput =
    scope === "OFFICE"
      ? { scope, ...choice.officeArg }
      : { scope, ...(isSuper && selectedBusinessId ? { businessId: selectedBusinessId } : {}) };
  const ready =
    !!fromDate &&
    !!toDate &&
    (scope === "OFFICE" ? choice.ready : !isSuper || !!selectedBusinessId);

  const { data, loading, error, refetch } = useQuery(GET_TAX_CALCULATION, {
    variables: { input: { ...scopeInput, fromDate, toDate } },
    skip: !ready,
    fetchPolicy: "network-only",
  });
  const calc = data?.taxCalculation;
  const [save, { loading: saving, error: saveError }] = useMutation(SAVE_TAX_SETTLEMENT);

  const updatePeriod = (changes) => {
    setSavedOk(false);
    setPeriod((current) => ({ ...current, ...changes }));
  };

  const handleSave = async () => {
    try {
      const result = await save({
        variables: { input: { ...scopeInput, fromDate, toDate, notes: notes || null } },
        refetchQueries: ["TaxSettlements"],
      });
      setNotes("");
      setSavedOk(true);
      await refetch();
      setOpenId(result.data.saveTaxSettlement.id);
    } catch {
      // Se muestra con `saveError`
    }
  };

  return (
    <>
      <PageHeader
        title="Impuestos"
        subtitle="Lo que hay que pagar en un periodo, con lo guardado en Declaración y la configuración de impuestos."
      >
        <Link to="/taxes/settings">
          <Button label="Configuración" icon="pi pi-cog" severity="secondary" outlined />
        </Link>
      </PageHeader>
      <ConfirmDialog />

      <Card className="mb-3">
        <div className="formgrid grid">
          <div className="col-12 md:col-6">
            <FormField label="Calcular para" htmlFor="tax-scope">
              <SelectButton
                id="tax-scope"
                value={scope}
                options={choice.ownOffice ? SCOPE_OPTIONS.slice(0, 1) : SCOPE_OPTIONS}
                onChange={(e) => e.value && setScope(e.value)}
                allowEmpty={false}
              />
            </FormField>
          </div>
          <div className="col-12 md:col-4">
            {scope === "OFFICE" ? (
              <OfficeSelect choice={choice} id="tax-calc-office" />
            ) : (
              isSuper && (
                <FormField label="Negocio" htmlFor="tax-business">
                  <Dropdown
                    inputId="tax-business"
                    value={selectedBusinessId}
                    options={businesses.map((b) => ({ value: b.id, label: b.name }))}
                    onChange={(e) => setBusinessId(e.value)}
                    placeholder="Elige el negocio"
                    className="w-full"
                  />
                </FormField>
              )
            )}
          </div>
          <div className="col-12 md:col-2" />
          <div className="col-12 md:col-6">
            <FormField label="Periodo" htmlFor="tax-period-kind">
              <SelectButton
                id="tax-period-kind"
                value={period.kind}
                options={KIND_OPTIONS}
                onChange={(e) => e.value && updatePeriod({ kind: e.value })}
                allowEmpty={false}
              />
            </FormField>
          </div>
          <div className="col-12 md:col-4">
            {period.kind === "MONTH" && (
              <FormField label="Mes" htmlFor="tax-month">
                <Calendar
                  inputId="tax-month"
                  value={period.month}
                  onChange={(e) => e.value && updatePeriod({ month: e.value })}
                  view="month"
                  dateFormat="mm/yy"
                  showIcon
                />
              </FormField>
            )}
            {period.kind === "QUARTER" && (
              <div className="flex gap-2">
                <FormField label="Trimestre" htmlFor="tax-quarter">
                  <Dropdown
                    inputId="tax-quarter"
                    value={period.quarter}
                    options={QUARTER_OPTIONS}
                    onChange={(e) => updatePeriod({ quarter: e.value })}
                  />
                </FormField>
                <FormField label="Año" htmlFor="tax-quarter-year">
                  <Calendar
                    inputId="tax-quarter-year"
                    value={period.year}
                    onChange={(e) => e.value && updatePeriod({ year: e.value })}
                    view="year"
                    dateFormat="yy"
                    showIcon
                  />
                </FormField>
              </div>
            )}
            {period.kind === "YEAR" && (
              <FormField label="Año" htmlFor="tax-year">
                <Calendar
                  inputId="tax-year"
                  value={period.year}
                  onChange={(e) => e.value && updatePeriod({ year: e.value })}
                  view="year"
                  dateFormat="yy"
                  showIcon
                />
              </FormField>
            )}
            {period.kind === "CUSTOM" && (
              <FormField label="Del … al …" htmlFor="tax-range">
                <Calendar
                  inputId="tax-range"
                  value={period.range}
                  onChange={(e) => updatePeriod({ range: e.value })}
                  selectionMode="range"
                  dateFormat="dd/mm/yy"
                  readOnlyInput
                  showIcon
                />
              </FormField>
            )}
          </div>
        </div>
      </Card>

      {!ready ? (
        <Message
          severity="info"
          className="w-full mb-3"
          text={fromDate ? "Elige la tienda o el negocio" : "Elige el primer y el último día"}
        />
      ) : error ? (
        <Message severity="error" text={getErrorMessage(error)} className="w-full mb-3" />
      ) : loading || !calc ? (
        <LoadingScreen message="Calculando los impuestos..." />
      ) : (
        <>
          <div className="grid mb-1">
            <div className="col-12 md:col-6 lg:col-3">
              <StatCard
                label="Ventas declaradas"
                value={cup(calc.summary.declaredSales)}
                icon="pi pi-file-check"
                hint={`${calc.summary.declaredDays} día(s) · ${periodLabel(calc)}`}
              />
            </div>
            <div className="col-12 md:col-6 lg:col-3">
              <StatCard
                label="A pagar por la empresa"
                value={cup(calc.totalCompany)}
                icon="pi pi-building"
                hint="Impuestos, contribuciones y utilidades"
              />
            </div>
            <div className="col-12 md:col-6 lg:col-3">
              <StatCard
                label="Retenido a trabajadores"
                value={cup(calc.totalWithheld)}
                icon="pi pi-users"
                hint="A entregar al fisco"
              />
            </div>
            <div className="col-12 md:col-6 lg:col-3">
              <StatCard
                label={calc.profit.taxable < 0 ? "Pérdida" : "Utilidad"}
                value={cup(calc.profit.taxable)}
                icon="pi pi-chart-line"
                hint={
                  calc.profit.taxTypeId
                    ? `Impuesto ${cup(calc.profit.tax)}`
                    : "Sin impuesto sobre utilidades activo"
                }
              />
            </div>
          </div>

          <Card className="mb-3">
            <TaxSheet calc={calc} />

            {calc.savedSettlementId ? (
              <Message
                severity={savedOk ? "success" : "info"}
                className="w-full mt-3"
                text={
                  savedOk
                    ? "Liquidación guardada."
                    : "Ya hay una liquidación guardada de este periodo: lo de arriba es el cálculo con las cifras de ahora."
                }
              />
            ) : (
              <FormField label="Nota de la liquidación" htmlFor="tax-notes">
                <InputTextarea
                  id="tax-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  autoResize
                  className="w-full"
                />
              </FormField>
            )}
            {saveError && (
              <Message severity="error" text={getErrorMessage(saveError)} className="w-full mt-3" />
            )}

            <div className="flex flex-wrap justify-content-end gap-2 mt-3">
              <Button
                label="Actualizar cifras"
                icon="pi pi-refresh"
                severity="secondary"
                outlined
                loading={loading}
                onClick={() => refetch()}
              />
              <Button
                label="Exportar a Excel"
                icon="pi pi-file-excel"
                severity="secondary"
                onClick={() => downloadXlsx(calculationFileName(calc), calculationSheets(calc))}
              />
              <Button
                label="Imprimir o guardar PDF"
                icon="pi pi-print"
                severity="secondary"
                onClick={() => window.print()}
              />
              {calc.savedSettlementId ? (
                <Button
                  label="Ver la liquidación guardada"
                  icon="pi pi-eye"
                  onClick={() => setOpenId(calc.savedSettlementId)}
                />
              ) : (
                <Button
                  label="Guardar liquidación"
                  icon="pi pi-save"
                  loading={saving}
                  onClick={handleSave}
                />
              )}
            </div>
          </Card>

          <SavedSettlements
            input={scopeInput}
            year={Number(calc.fromDate.slice(0, 4))}
            openId={openId}
            onOpen={setOpenId}
            onClose={() => setOpenId(null)}
          />
        </>
      )}

      {/* Copia que solo se ve al imprimir; la guardada tiene la suya */}
      {calc &&
        !openId &&
        createPortal(
          <div className="ui-print-only">
            <TaxSheet calc={calc} />
          </div>,
          document.body,
        )}
    </>
  );
}

export default TaxCalculationPage;
