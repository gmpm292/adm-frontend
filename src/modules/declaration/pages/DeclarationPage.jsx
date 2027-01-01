import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { InputTextarea } from "primereact/inputtextarea";
import { InputSwitch } from "primereact/inputswitch";
import { Message } from "primereact/message";
import {
  FormField,
  LoadingScreen,
  PageHeader,
  StatCard,
} from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { downloadXlsx } from "../../../utils/xlsx";
import { OfficeSelect } from "../components/OfficeSelect";
import { useOfficeChoice } from "../hooks/useOfficeChoice";
import {
  DeclarationSheet,
  SaleActionButton,
} from "../components/DeclarationSheet";
import { SavedDeclarations } from "../components/SavedDeclarations";
import {
  CREATE_DECLARATION,
  GET_DECLARATION_LOCK,
  GET_DECLARATION_PREVIEW,
} from "../graphql/queries";
import {
  PAYMENT_LABEL,
  cup,
  declarationFileName,
  declarationSheets,
  formatCalendarDay,
  formatNumber,
  saleName,
  timeOf,
  toCalendarDay,
} from "../format";

const without = (list, id) => list.filter((item) => item !== id);

/**
 * Ventas › Declaración: qué ventas del día se declaran para llegar al
 * porcentaje configurado de la tienda. Se puede ajustar a mano, exportar,
 * imprimir y guardar; si no se guarda, el sistema la guarda por la noche.
 */
export function DeclarationPage() {
  const choice = useOfficeChoice();
  const [day, setDay] = useState(() => new Date());
  const [included, setIncluded] = useState([]);
  const [excluded, setExcluded] = useState([]);
  const [participationOverride, setParticipationOverride] = useState(null);
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [openSavedId, setOpenSavedId] = useState(null);

  const date = toCalendarDay(day);
  const input = {
    ...choice.officeArg,
    date,
    participatesInCompensation: participationOverride ?? undefined,
    includedSaleIds: included,
    excludedSaleIds: excluded,
  };
  const { data, previousData, loading, error, refetch } = useQuery(
    GET_DECLARATION_PREVIEW,
    {
      variables: { input },
      skip: !choice.ready,
      fetchPolicy: "network-only",
      notifyOnNetworkStatusChange: true,
    },
  );
  // Mientras se recalcula tras un ajuste se sigue viendo la anterior.
  const declaration = (data ?? (loading ? previousData : null))
    ?.declarationPreview;

  useEffect(() => {
    setIncluded([]);
    setExcluded([]);
    setParticipationOverride(null);
    setNotes("");
    setSaved(false);
  }, [choice.officeId, date]);

  const { data: lockData } = useQuery(GET_DECLARATION_LOCK, {
    variables: choice.officeArg,
    skip: !choice.ready,
    fetchPolicy: "cache-and-network",
  });
  const lock = lockData?.declarationSettings;

  const [createDeclaration, { loading: saving, error: saveError }] =
    useMutation(CREATE_DECLARATION, {
      refetchQueries: ["Declarations", "DeclarationPreview"],
    });

  const isSaved = !!declaration?.savedDeclarationId;
  const isLocked = !!declaration?.locked;
  // Lo bloqueado ni se ajusta ni se guarda.
  const editable = !isSaved && !isLocked;
  const adjusted =
    included.length + excluded.length > 0 || participationOverride === false;

  const handleSave = async () => {
    try {
      await createDeclaration({
        variables: { input: { ...input, notes: notes.trim() || null } },
      });
      setSaved(true);
    } catch {
      // Se muestra con `saveError`
    }
  };

  const saleAction = (sale) => {
    if (!editable) return null;
    if (included.includes(sale.saleId)) {
      return (
        <SaleActionButton
          label="Quitar"
          icon="pi pi-times"
          severity="danger"
          onClick={() => setIncluded(without(included, sale.saleId))}
        />
      );
    }
    // Solo las añadidas para llegar al objetivo se pueden quitar.
    if (
      sale.kind === "CASH" &&
      sale.lines.every((line) => line.reason === "FILL")
    ) {
      return (
        <SaleActionButton
          label="No usar"
          icon="pi pi-ban"
          severity="danger"
          tooltip="Buscar otras ventas para llegar al objetivo"
          onClick={() => setExcluded([...excluded, sale.saleId])}
        />
      );
    }
    return null;
  };

  const notConfigured =
    error && /no tiene configurada|desactivada|empieza el/.test(getErrorMessage(error));

  return (
    <>
      <PageHeader
        title="Declaración"
        subtitle="Las ventas del día que se declaran, en CUP: las de tarjetas fiscales y las de efectivo necesarias para llegar al porcentaje de la tienda."
      />

      <Card className="mb-3">
        <div className="formgrid grid align-items-end">
          {!choice.ownOffice && (
            <div className="col-12 md:col-4">
              <OfficeSelect choice={choice} />
            </div>
          )}
          <div className="col-12 md:col-3">
            <FormField label="Día" htmlFor="declaration-day">
              <Calendar
                inputId="declaration-day"
                value={day}
                onChange={(e) => e.value && setDay(e.value)}
                dateFormat="dd/mm/yy"
                maxDate={new Date()}
                showIcon
              />
            </FormField>
          </div>
        </div>
      </Card>

      {error ? (
        <Message
          severity={notConfigured ? "warn" : "error"}
          className="w-full mb-3"
          content={
            <span>
              {getErrorMessage(error)}
              {notConfigured && (
                <>
                  {". "}
                  <Link to="/declaration/settings">
                    Ir a la configuración de la declaración
                  </Link>
                </>
              )}
            </span>
          }
        />
      ) : !declaration ? (
        <Card className="mb-3">
          {loading ? (
            <LoadingScreen message="Calculando la declaración..." />
          ) : (
            <Message severity="info" text="Elige la tienda" className="w-full" />
          )}
        </Card>
      ) : (
        <>
          <div className="grid mb-1">
            <div className="col-12 sm:col-6 lg:col-3">
              <StatCard
                label="Ventas del día"
                icon="pi pi-shopping-cart"
                value={cup(declaration.totalSales)}
              />
            </div>
            <div className="col-12 sm:col-6 lg:col-3">
              <StatCard
                label={`Objetivo (${formatNumber(declaration.percentage)} %)`}
                icon="pi pi-flag"
                value={cup(declaration.target)}
                hint={
                  declaration.participatesInCompensation === false
                    ? "Sin compensación entre días"
                    : declaration.carry
                      ? `${cup(declaration.dayTarget)} ${declaration.carry > 0 ? "menos" : "más"} ${cup(Math.abs(declaration.carry))} de días anteriores`
                      : undefined
                }
              />
            </div>
            <div className="col-12 sm:col-6 lg:col-3">
              <StatCard
                label="Declarado"
                icon="pi pi-file-check"
                value={cup(declaration.declaredAmount)}
                hint={`${declaration.declaredAmount - declaration.target >= 0 ? "+" : ""}${cup(declaration.declaredAmount - declaration.target)} sobre el objetivo`}
              />
            </div>
            <div className="col-12 sm:col-6 lg:col-3">
              <StatCard
                label="Transferencia fiscal / efectivo"
                icon="pi pi-credit-card"
                value={cup(declaration.fiscalAmount)}
                hint={`y ${cup(declaration.cashAmount)} en efectivo`}
              />
            </div>
          </div>

          <Card className="mb-3">
            {isSaved && (
              <div className="flex flex-wrap align-items-center gap-2 mb-3">
                <Message
                  severity={saved ? "success" : "info"}
                  icon={isLocked && !saved ? "pi pi-lock" : undefined}
                  text={
                    saved
                      ? "Declaración guardada."
                      : isLocked
                        ? "La declaración de este día está guardada y bloqueada: no se puede eliminar ni rehacer. Lo de abajo es el cálculo de ahora."
                        : "La declaración de este día ya está guardada. Lo de abajo es el cálculo de ahora; para repetirla, elimina la guardada."
                  }
                  className="flex-1"
                />
                <Button
                  label="Ver la guardada"
                  icon="pi pi-eye"
                  outlined
                  onClick={() => setOpenSavedId(declaration.savedDeclarationId)}
                />
              </div>
            )}

            {isLocked && !isSaved && (
              <Message
                severity="warn"
                icon="pi pi-lock"
                className="w-full mb-3"
                text={`Este día está bloqueado (hasta el ${formatCalendarDay(lock?.lockedUntil ?? declaration.date)}) y no tiene la declaración guardada: ya no se puede guardar.`}
              />
            )}

            {editable && (
              <div className="mb-3">
                <FormField
                  label="Compensación entre días"
                  htmlFor="declaration-compensation"
                  hint="Si se desactiva, este día no recibe saldo de días anteriores ni transfiere su diferencia a los días siguientes. La declaración y la reposición se conservan."
                >
                  <div className="flex align-items-center gap-2">
                    <InputSwitch
                      inputId="declaration-compensation"
                      checked={declaration.participatesInCompensation !== false}
                      onChange={(e) => setParticipationOverride(e.value)}
                    />
                    <span>
                      {declaration.participatesInCompensation === false
                        ? "No participa"
                        : "Participa"}
                    </span>
                  </div>
                </FormField>
              </div>
            )}

            {adjusted && editable && (
              <div className="flex flex-wrap align-items-center gap-2 mb-3">
                <Message
                  severity="info"
                  className="flex-1"
                  text={`Ajustada a mano: ${included.length} ${included.length === 1 ? "venta añadida" : "ventas añadidas"} y ${excluded.length} sin usar para llegar al objetivo.${participationOverride === false ? " No participa en la compensación." : ""}`}
                />
                <Button
                  label="Quitar los ajustes"
                  icon="pi pi-undo"
                  outlined
                  onClick={() => {
                    setIncluded([]);
                    setExcluded([]);
                    setParticipationOverride(null);
                  }}
                />
              </div>
            )}

            <DeclarationSheet declaration={declaration} saleAction={saleAction} />

            {editable && (
              <FormField label="Notas" htmlFor="declaration-notes">
                <InputTextarea
                  id="declaration-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  autoResize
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
                onClick={() =>
                  downloadXlsx(
                    declarationFileName(declaration),
                    declarationSheets(declaration),
                  )
                }
              />
              <Button
                label="Imprimir o guardar PDF"
                icon="pi pi-print"
                severity="secondary"
                onClick={() => window.print()}
              />
              {editable && (
                <Button
                  label="Guardar declaración"
                  icon="pi pi-save"
                  loading={saving}
                  onClick={handleSave}
                />
              )}
            </div>
          </Card>

          {editable && declaration.undeclaredSales.length > 0 && (
            <Card
              title="Ventas sin declarar"
              subTitle="Las ventas del día que no se declaran completas. «Añadir» la declara entera como efectivo."
              className="mb-3"
            >
              <DataTable
                value={declaration.undeclaredSales}
                size="small"
                dataKey="saleId"
                paginator={declaration.undeclaredSales.length > 10}
                rows={10}
              >
                <Column header="Venta" body={(row) => saleName(row)} />
                <Column header="Hora" body={(row) => timeOf(row.soldAt)} />
                <Column
                  header="Cobro"
                  body={(row) =>
                    row.paymentMethods
                      .map((method) => PAYMENT_LABEL[method] ?? method)
                      .join(", ")
                  }
                />
                <Column
                  header="Importe"
                  className="text-right"
                  body={(row) => cup(row.amount)}
                />
                <Column
                  body={(row) =>
                    excluded.includes(row.saleId) ? (
                      <SaleActionButton
                        label="Volver a usar"
                        icon="pi pi-replay"
                        onClick={() => setExcluded(without(excluded, row.saleId))}
                      />
                    ) : (
                      <SaleActionButton
                        label="Añadir"
                        icon="pi pi-plus"
                        onClick={() => setIncluded([...included, row.saleId])}
                      />
                    )
                  }
                />
              </DataTable>
            </Card>
          )}
        </>
      )}

      <SavedDeclarations
        officeId={choice.officeId}
        officeArg={choice.officeArg}
        lock={lock}
        openId={openSavedId}
        onOpen={setOpenSavedId}
        onClose={() => setOpenSavedId(null)}
      />

      {/* Copia que solo se ve al imprimir; la guardada tiene la suya */}
      {declaration &&
        !openSavedId &&
        createPortal(
          <div className="ui-print-only">
            <DeclarationSheet declaration={declaration} />
          </div>,
          document.body,
        )}
    </>
  );
}

export default DeclarationPage;
