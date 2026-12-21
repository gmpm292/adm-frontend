import { useState } from "react";
import { useMutation } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Message } from "primereact/message";
import { FormField } from "../../../components/ui";
import { useHasRole } from "../../../hooks/useHasRole";
import { getErrorMessage } from "../../../utils/errors";
import { LOCK_DECLARATIONS } from "../graphql/queries";
import {
  addCalendarDays,
  formatCalendarDay,
  fromCalendarDay,
  toCalendarDay,
} from "../format";

const dateTime = (value) =>
  new Date(value).toLocaleString("es", {
    dateStyle: "short",
    timeStyle: "short",
  });

/**
 * Bloqueo de lo ya declarado de una tienda: hasta el día elegido las
 * declaraciones no se guardan, eliminan ni rehacen. Adelantarlo lo puede
 * hacer quien configura; atrasarlo o quitarlo, solo SUPER.
 */
export function DeclarationLockCard({ settings, officeArg, onChange }) {
  const hasRole = useHasRole();
  const isSuper = hasRole("SUPER");
  const yesterday = addCalendarDays(toCalendarDay(new Date()), -1);
  const lockedUntil = settings.lockedUntil;
  const [day, setDay] = useState(() =>
    fromCalendarDay(lockedUntil ?? yesterday),
  );
  const [lock, { loading, error }] = useMutation(LOCK_DECLARATIONS);

  const apply = async (value) => {
    try {
      const { data } = await lock({
        variables: { input: { ...officeArg, lockedUntil: value } },
      });
      onChange(data.lockDeclarations);
    } catch {
      // Se muestra con `error`
    }
  };

  const chosen = day ? toCalendarDay(day) : null;
  const loosens = !!lockedUntil && !!chosen && chosen < lockedUntil;

  const confirmLock = () =>
    confirmDialog({
      header: "Bloquear lo declarado",
      message: `Las declaraciones de ${settings.office.name} hasta el ${formatCalendarDay(chosen)} (incluido) no se podrán guardar, eliminar ni rehacer. Los días de ese periodo que no tengan la declaración guardada ya no se podrán guardar.${isSuper ? "" : " Solo SUPER podrá atrasar o quitar el bloqueo."}`,
      icon: "pi pi-lock",
      acceptLabel: "Bloquear",
      rejectLabel: "Cancelar",
      accept: () => apply(chosen),
    });

  const confirmUnlock = () =>
    confirmDialog({
      header: "Quitar el bloqueo",
      message: `Las declaraciones de ${settings.office.name} se podrán volver a eliminar y rehacer.`,
      icon: "pi pi-lock-open",
      acceptLabel: "Quitar el bloqueo",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: () => apply(null),
    });

  return (
    <Card
      title="Bloqueo de lo declarado"
      subTitle="Para que nada cambie lo ya presentado: hasta el día bloqueado las declaraciones no se guardan, eliminan ni rehacen, y la fecha de inicio no puede entrar en ese periodo."
      className="mb-3"
    >
      <ConfirmDialog />
      {!settings.saved ? (
        <Message
          severity="info"
          className="w-full"
          text="Guarda primero la configuración de la tienda."
        />
      ) : (
        <>
          <Message
            severity={lockedUntil ? "warn" : "info"}
            icon={lockedUntil ? "pi pi-lock" : "pi pi-lock-open"}
            className="w-full mb-3"
            text={
              lockedUntil
                ? `Bloqueadas hasta el ${formatCalendarDay(lockedUntil)} (incluido)${settings.lockedBy ? `. Lo puso ${settings.lockedBy.name}` : ""}${settings.lockedAt ? ` el ${dateTime(settings.lockedAt)}` : ""}.`
                : "Sin bloqueo: cualquier declaración guardada se puede eliminar o rehacer."
            }
          />
          <div className="formgrid grid align-items-end">
            <div className="col-12 md:col-4">
              <FormField
                label="Bloquear hasta el día"
                htmlFor="decl-lock"
                hint={
                  isSuper
                    ? "Solo días ya terminados."
                    : "Solo días ya terminados. Para atrasarlo o quitarlo hace falta SUPER."
                }
              >
                <Calendar
                  inputId="decl-lock"
                  value={day}
                  onChange={(e) => setDay(e.value)}
                  dateFormat="dd/mm/yy"
                  minDate={
                    !isSuper && lockedUntil
                      ? fromCalendarDay(lockedUntil)
                      : undefined
                  }
                  maxDate={fromCalendarDay(yesterday)}
                  showIcon
                />
              </FormField>
            </div>
            <div className="col-12 md:col-8 flex flex-wrap gap-2 mb-3">
              <Button
                label={loosens ? "Atrasar el bloqueo" : "Bloquear hasta este día"}
                icon="pi pi-lock"
                loading={loading}
                disabled={!chosen || chosen === lockedUntil || chosen > yesterday}
                onClick={confirmLock}
              />
              {lockedUntil && isSuper && (
                <Button
                  label="Quitar el bloqueo"
                  icon="pi pi-lock-open"
                  severity="danger"
                  outlined
                  disabled={loading}
                  onClick={confirmUnlock}
                />
              )}
            </div>
          </div>
          {error && (
            <Message
              severity="error"
              text={getErrorMessage(error)}
              className="w-full"
            />
          )}
        </>
      )}
    </Card>
  );
}
