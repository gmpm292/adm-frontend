import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { Dropdown } from "primereact/dropdown";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { SelectButton } from "primereact/selectbutton";
import {
  FormField,
  LoadingScreen,
  PageHeader,
} from "../../../../components/ui";
import { getErrorMessage } from "../../../../utils/errors";
import { useAuthContext } from "../../../auth/components/AuthContext";
import { GET_OFFICE_OPTIONS } from "../../../company/shared/queries";
import { CREATE_DAY_REPORT, GET_DAY_REPORT_PREVIEW } from "../graphql/queries";
import {
  KIND_OPTIONS,
  MOMENT_OPTIONS,
  reportTitle,
  toCalendarDay,
  utcOffsetMinutes,
} from "../format";
import { DayReportSheet } from "../components/DayReportSheet";
import { SavedDayReports } from "../components/SavedDayReports";

/** Mornings open the day; the rest of the day closes it. */
const defaultMoment = () =>
  new Date().getHours() < 12 ? "OPENING" : "CLOSING";

/**
 * Opening and closing of a store: stock of its sale inventories or of its
 * warehouses at the start or end of a day and, when closing sale
 * inventories, the day's sales by payment method. It is printed to count by
 * hand, or the count is typed in and the report saved.
 */
export function DayReportPage() {
  const { user } = useAuthContext();
  const ownOffice = user?.office ?? null;
  const [officeId, setOfficeId] = useState(ownOffice?.id ?? null);
  const [day, setDay] = useState(() => new Date());
  const [moment, setMoment] = useState(defaultMoment);
  const [inventoryKind, setInventoryKind] = useState("SALE");
  const [currency, setCurrency] = useState(null);
  const [counts, setCounts] = useState({});
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(null);
  const [openSavedId, setOpenSavedId] = useState(null);

  // Users without an office of their own (PRINCIPAL, SUPER) choose the store.
  const { data: officeData, loading: loadingOffices } = useQuery(
    GET_OFFICE_OPTIONS,
    { skip: !!ownOffice },
  );
  const offices = useMemo(() => officeData?.offices?.data ?? [], [officeData]);
  // Another store may sell in other currencies: back to its most used one.
  useEffect(() => setCurrency(null), [officeId]);
  useEffect(() => {
    if (!ownOffice && !officeId && offices.length) setOfficeId(offices[0].id);
  }, [ownOffice, officeId, offices]);

  const input = {
    ...(!ownOffice && { officeId }),
    date: toCalendarDay(day),
    moment,
    inventoryKind,
    ...(currency && { currency }),
    utcOffsetMinutes: utcOffsetMinutes(),
  };
  const { data, loading, error, refetch } = useQuery(GET_DAY_REPORT_PREVIEW, {
    variables: { input },
    skip: !ownOffice && !officeId,
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });
  const report = data?.dayReportPreview;

  // A different report starts a new count.
  const reportKey = `${officeId}|${input.date}|${moment}|${inventoryKind}`;
  useEffect(() => {
    setCounts({});
    setNotes("");
    setSaved(null);
  }, [reportKey]);

  const [createReport, { loading: saving, error: saveError }] = useMutation(
    CREATE_DAY_REPORT,
    { refetchQueries: ["DayReports", "DayReportPreview"] },
  );

  const isSaved = !!report?.savedReportId;
  const countedLines = Object.entries(counts).filter(
    ([, counted]) => counted !== null && counted !== undefined,
  );

  const handleSave = async () => {
    try {
      const { data: result } = await createReport({
        variables: {
          input: {
            ...input,
            currency: report.currency ?? undefined,
            counts: countedLines.map(([inventoryId, counted]) => ({
              inventoryId: Number(inventoryId),
              counted,
            })),
            notes: notes.trim() || null,
          },
        },
      });
      setSaved(result.createDayReport.id);
    } catch {
      // Shown from `saveError`
    }
  };

  const sheet = report && (
    <DayReportSheet report={{ ...report, notes }} counts={counts} />
  );

  return (
    <>
      <PageHeader
        title="Apertura y cierre"
        subtitle="Existencias de la tienda al empezar o al terminar el día y, al cerrar los inventarios de venta, lo vendido y cobrado. Imprímelo para contar a mano o escribe lo contado y guárdalo."
      />

      <Card className="mb-3">
        <div className="formgrid grid align-items-end">
          {!ownOffice && (
            <div className="col-12 md:col-3">
              <FormField label="Tienda" htmlFor="day-report-office">
                <Dropdown
                  inputId="day-report-office"
                  value={officeId}
                  options={offices.map((office) => ({
                    label: [office.name, office.business?.name]
                      .filter(Boolean)
                      .join(" · "),
                    value: office.id,
                  }))}
                  onChange={(e) => setOfficeId(e.value)}
                  loading={loadingOffices}
                  placeholder="Elige la tienda"
                  filter={offices.length > 8}
                />
              </FormField>
            </div>
          )}
          <div className="col-12 md:col-3">
            <FormField label="Día" htmlFor="day-report-day">
              <Calendar
                inputId="day-report-day"
                value={day}
                onChange={(e) => e.value && setDay(e.value)}
                dateFormat="dd/mm/yy"
                maxDate={new Date()}
                showIcon
              />
            </FormField>
          </div>
          <div className="col-12 md:col-3">
            <FormField label="Momento">
              <SelectButton
                value={moment}
                options={MOMENT_OPTIONS}
                onChange={(e) => e.value && setMoment(e.value)}
                allowEmpty={false}
              />
            </FormField>
          </div>
          <div className="col-12 md:col-3">
            <FormField label="Inventarios">
              <SelectButton
                value={inventoryKind}
                options={KIND_OPTIONS}
                onChange={(e) => e.value && setInventoryKind(e.value)}
                allowEmpty={false}
              />
            </FormField>
          </div>
          {inventoryKind === "SALE" && report?.currencies?.length > 1 && (
            <div className="col-12 md:col-3">
              <FormField label="Moneda" htmlFor="day-report-currency">
                <Dropdown
                  inputId="day-report-currency"
                  value={report.currency}
                  options={report.currencies}
                  onChange={(e) => setCurrency(e.value)}
                />
              </FormField>
            </div>
          )}
        </div>
      </Card>

      <Card className="mb-3">
        {error ? (
          <Message
            severity="error"
            text={getErrorMessage(error)}
            className="w-full"
          />
        ) : !report ? (
          loading ? (
            <LoadingScreen message="Calculando el reporte..." />
          ) : (
            <Message
              severity="info"
              text="Elige la tienda"
              className="w-full"
            />
          )
        ) : (
          <>
            {isSaved && (
              <div className="flex flex-wrap align-items-center gap-2 mb-3">
                <Message
                  severity={saved ? "success" : "info"}
                  text={
                    saved
                      ? `${reportTitle(report)} guardado.`
                      : `${reportTitle(report)} de este día ya está guardado. Lo de abajo son las cifras de ahora; para repetirlo, un administrador tiene que eliminar el guardado.`
                  }
                  className="flex-1"
                />
                <Button
                  label="Ver el guardado"
                  icon="pi pi-eye"
                  outlined
                  onClick={() => setOpenSavedId(report.savedReportId)}
                />
              </div>
            )}

            <DayReportSheet
              report={report}
              counts={counts}
              onCountChange={
                isSaved
                  ? undefined
                  : (inventoryId, counted) =>
                      setCounts((current) => ({
                        ...current,
                        [inventoryId]: counted,
                      }))
              }
            />

            {!isSaved && (
              <FormField label="Notas" htmlFor="day-report-notes">
                <InputTextarea
                  id="day-report-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  autoResize
                  placeholder="Faltantes, roturas, quién contó..."
                />
              </FormField>
            )}

            {saveError && (
              <Message
                severity="error"
                text={getErrorMessage(saveError)}
                className="w-full mb-3"
              />
            )}

            <div className="flex flex-wrap justify-content-end align-items-center gap-2 mt-3">
              {!isSaved && report.lines.length > 0 && (
                <span className="text-sm text-color-secondary">
                  Contados {countedLines.length} de {report.lines.length}
                </span>
              )}
              <Button
                label="Actualizar cifras"
                icon="pi pi-refresh"
                severity="secondary"
                outlined
                loading={loading}
                onClick={() => refetch()}
              />
              <Button
                label="Imprimir o guardar PDF"
                icon="pi pi-print"
                severity="secondary"
                onClick={() => window.print()}
              />
              {!isSaved && (
                <Button
                  label={`Guardar ${moment === "OPENING" ? "apertura" : "cierre"}`}
                  icon="pi pi-save"
                  loading={saving}
                  disabled={report.lines.length === 0}
                  onClick={handleSave}
                />
              )}
            </div>
          </>
        )}
      </Card>

      <SavedDayReports
        openId={openSavedId}
        onOpen={setOpenSavedId}
        onClose={() => setOpenSavedId(null)}
      />

      {/* Copia que solo se ve al imprimir; la del guardado tiene la suya */}
      {sheet &&
        !openSavedId &&
        createPortal(
          <div className="ui-print-only">{sheet}</div>,
          document.body,
        )}
    </>
  );
}

export default DayReportPage;
