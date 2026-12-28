import { Button } from "primereact/button";
import { Card } from "primereact/card";
import { confirmDialog } from "primereact/confirmdialog";

/** Tarjeta de una tabla de la configuración, con «+» para añadir. */
export function ConfigCard({ title, subTitle, onAdd, addLabel, children }) {
  return (
    <Card
      title={
        <div className="flex flex-wrap align-items-center justify-content-between gap-2">
          <span>{title}</span>
          {onAdd && (
            <Button
              icon="pi pi-plus"
              label={addLabel}
              size="small"
              onClick={onAdd}
            />
          )}
        </div>
      }
      subTitle={subTitle}
      className="mb-3"
    >
      {children}
    </Card>
  );
}

/** Lápiz para editar y «−» para quitar (con confirmación). */
export function RowActions({ onEdit, onRemove, removeMessage }) {
  return (
    <div className="flex justify-content-end gap-1">
      {onEdit && (
        <Button
          icon="pi pi-pencil"
          rounded
          text
          aria-label="Editar"
          tooltip="Editar"
          tooltipOptions={{ position: "top" }}
          onClick={onEdit}
        />
      )}
      {onRemove && (
        <Button
          icon="pi pi-minus"
          rounded
          text
          severity="danger"
          aria-label="Quitar"
          tooltip="Quitar"
          tooltipOptions={{ position: "top" }}
          onClick={() =>
            confirmDialog({
              header: "Quitar",
              message: removeMessage,
              icon: "pi pi-exclamation-triangle",
              acceptLabel: "Quitar",
              rejectLabel: "Cancelar",
              acceptClassName: "p-button-danger",
              accept: onRemove,
            })
          }
        />
      )}
    </div>
  );
}
