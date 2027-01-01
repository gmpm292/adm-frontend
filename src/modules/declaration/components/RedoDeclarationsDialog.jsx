import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Message } from "primereact/message";
import { FormField } from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { REDO_DECLARATIONS } from "../graphql/queries";
import {
  addCalendarDays,
  cup,
  formatCalendarDay,
  fromCalendarDay,
  toCalendarDay,
} from "../format";

const signed = (amount) => `${amount > 0 ? "+" : ""}${cup(amount)}`;

/**
 * Rehace con la configuración actual las declaraciones guardadas de una
 * tienda desde un día: el backend las elimina y las vuelve a guardar en
 * orden, todo o nada. Después enseña lo declarado antes y ahora.
 */
export function RedoDeclarationsDialog({
  office,
  officeArg,
  startDate,
  lockedUntil,
  declarations,
  onHide,
}) {
  // Primer día que se puede rehacer: el de inicio o el siguiente al bloqueo.
  const firstDay =
    lockedUntil && addCalendarDays(lockedUntil, 1) > startDate
      ? addCalendarDays(lockedUntil, 1)
      : startDate;
  const firstSaved = declarations
    .map((declaration) => declaration.declarationDate)
    .filter((date) => date >= firstDay)
    .sort()[0];
  const [day, setDay] = useState(() =>
    fromCalendarDay(firstSaved ?? firstDay),
  );
  const [redo, { data, loading, error }] = useMutation(REDO_DECLARATIONS, {
    refetchQueries: ["Declarations", "DeclarationPreview"],
  });

  const fromDate = day ? toCalendarDay(day) : null;
  const affected = fromDate
    ? declarations
        .filter((declaration) => declaration.declarationDate >= fromDate)
        .map((declaration) => declaration.declarationDate)
        .sort()
    : [];
  const result = data?.redoDeclarations;

  const handleRedo = async () => {
    try {
      await redo({ variables: { input: { ...officeArg, fromDate } } });
    } catch {
      // Se muestra con `error`
    }
  };

  return (
    <Dialog
      header={`Rehacer declaraciones de ${office.name}`}
      visible
      onHide={onHide}
      className="w-full md:w-40rem"
      modal
      footer={
        <div className="flex justify-content-end gap-2">
          {result ? (
            <Button label="Cerrar" icon="pi pi-check" onClick={onHide} />
          ) : (
            <>
              <Button
                label="Cancelar"
                severity="secondary"
                outlined
                onClick={onHide}
              />
              <Button
                label={`Rehacer ${affected.length} ${affected.length === 1 ? "declaración" : "declaraciones"}`}
                icon="pi pi-replay"
                severity="warning"
                loading={loading}
                disabled={affected.length === 0}
                onClick={handleRedo}
              />
            </>
          )}
        </div>
      }
    >
      {result ? (
        <>
          <Message
            severity="success"
            className="w-full mb-3"
            text={`Se rehicieron ${result.length} ${result.length === 1 ? "declaración" : "declaraciones"} con la configuración actual.`}
          />
          <DataTable value={result} size="small" dataKey="date">
            <Column
              header="Día"
              body={(row) => formatCalendarDay(row.date)}
            />
            <Column
              header="Antes"
              alignHeader="right"
              className="text-right"
              body={(row) => cup(row.previousDeclaredAmount)}
            />
            <Column
              header="Ahora"
              alignHeader="right"
              className="text-right"
              body={(row) => cup(row.declaration.declaredAmount)}
            />
            <Column
              header="Diferencia"
              alignHeader="right"
              className="text-right"
              body={(row) =>
                signed(row.declaration.declaredAmount - row.previousDeclaredAmount)
              }
            />
          </DataTable>
        </>
      ) : (
        <>
          <p className="mt-0">
            Se eliminan las declaraciones guardadas desde el día elegido y se
            vuelven a guardar, de la más antigua a la más reciente, con la
            configuración actual: porcentaje, tarjetas fiscales e inventarios.
            Así cada día compensa con los anteriores ya rehechos. Se conservan
            las ventas añadidas o quitadas a mano, la participación en la
            compensación y las notas.
          </p>
          <FormField label="Rehacer desde el día" htmlFor="redo-from">
            <Calendar
              inputId="redo-from"
              value={day}
              onChange={(e) => setDay(e.value)}
              dateFormat="dd/mm/yy"
              minDate={fromCalendarDay(firstDay)}
              maxDate={new Date()}
              className="w-full md:w-14rem"
              showIcon
            />
          </FormField>
          <Message
            severity={affected.length ? "warn" : "info"}
            className="w-full mb-3"
            text={
              affected.length
                ? `Se rehacen ${affected.length} ${affected.length === 1 ? "declaración guardada" : "declaraciones guardadas"}: del ${formatCalendarDay(affected[0])} al ${formatCalendarDay(affected[affected.length - 1])}. Los días sin guardar no se tocan.`
                : "No hay declaraciones guardadas desde ese día."
            }
          />
          <Message
            severity="info"
            className="w-full"
            content={
              <span>
                No rehagas días ya presentados.{" "}
                {lockedUntil
                  ? `Hasta el ${formatCalendarDay(lockedUntil)} ya están bloqueados; para bloquear más días, ve a `
                  : "Para protegerlos, bloquéalos en "}
                <Link to="/declaration/settings">
                  Configuración › Declaración
                </Link>
                .
              </span>
            }
          />
          {error && (
            <Message
              severity="error"
              text={getErrorMessage(error)}
              className="w-full mt-3"
            />
          )}
        </>
      )}
    </Dialog>
  );
}
