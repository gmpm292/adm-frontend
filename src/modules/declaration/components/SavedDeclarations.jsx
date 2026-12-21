import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { LoadingScreen, NoData } from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { downloadXlsx } from "../../../utils/xlsx";
import {
  GET_DECLARATION,
  GET_DECLARATIONS,
  REMOVE_DECLARATIONS,
} from "../graphql/queries";
import {
  cup,
  declarationFileName,
  declarationSheets,
  formatCalendarDay,
  personName,
} from "../format";
import { DeclarationSheet } from "./DeclarationSheet";

const LATEST = 100;

/** Una declaración guardada, tal como se guardó, para imprimir o exportar. */
function SavedDeclarationDialog({ id, onHide }) {
  const { data, loading, error } = useQuery(GET_DECLARATION, {
    variables: { id },
    fetchPolicy: "network-only",
  });
  const declaration = data?.declaration;
  const sheet = declaration && <DeclarationSheet declaration={declaration} />;

  return (
    <Dialog
      header="Declaración guardada"
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      modal
      footer={
        declaration && (
          <div className="flex justify-content-end gap-2">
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
              onClick={() => window.print()}
            />
          </div>
        )
      }
    >
      {loading ? (
        <LoadingScreen />
      ) : error ? (
        <Message severity="error" text={getErrorMessage(error)} />
      ) : (
        sheet
      )}
      {sheet &&
        createPortal(
          <div className="ui-print-only">{sheet}</div>,
          document.body,
        )}
    </Dialog>
  );
}

/** Últimas declaraciones guardadas; se pueden eliminar para repetirlas. */
export function SavedDeclarations({ openId, onOpen, onClose }) {
  const { data, loading, error, refetch } = useQuery(GET_DECLARATIONS, {
    variables: {
      options: {
        take: LATEST,
        sorts: [
          { property: "declarationDate", direction: "DESC" },
          { property: "createdAt", direction: "DESC" },
        ],
      },
    },
    fetchPolicy: "cache-and-network",
  });
  const [removeDeclarations] = useMutation(REMOVE_DECLARATIONS);
  const [removeError, setRemoveError] = useState(null);
  const declarations = data?.declarations?.data ?? [];

  const confirmRemove = (declaration) =>
    confirmDialog({
      header: "Eliminar declaración",
      message: `¿Eliminar la declaración del ${formatCalendarDay(declaration.declarationDate)} de ${declaration.office?.name}? Después se podrá hacer de nuevo. Las de días siguientes no se recalculan.`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Eliminar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: async () => {
        setRemoveError(null);
        try {
          await removeDeclarations({ variables: { ids: [declaration.id] } });
          await refetch();
        } catch (err) {
          setRemoveError(getErrorMessage(err));
        }
      },
    });

  return (
    <Card title="Declaraciones guardadas" subTitle="Las últimas guardadas">
      <ConfirmDialog />
      {removeError && (
        <Message severity="error" text={removeError} className="w-full mb-3" />
      )}
      {error ? (
        <Message severity="error" text={getErrorMessage(error)} />
      ) : !loading && declarations.length === 0 ? (
        <NoData message="Aún no se ha guardado ninguna declaración" />
      ) : (
        <DataTable
          value={declarations}
          loading={loading && declarations.length === 0}
          paginator
          rows={10}
          size="small"
          dataKey="id"
        >
          <Column
            header="Día"
            body={(row) => formatCalendarDay(row.declarationDate)}
          />
          <Column header="Tienda" body={(row) => row.office?.name ?? "—"} />
          <Column
            header="Ventas"
            className="text-right"
            body={(row) => cup(row.totalSales)}
          />
          <Column
            header="Objetivo"
            className="text-right"
            body={(row) => cup(row.target)}
          />
          <Column
            header="Declarado"
            className="text-right"
            body={(row) => cup(row.declaredAmount)}
          />
          <Column
            header="Guardada"
            body={(row) => (
              <span className="flex align-items-center gap-2">
                {row.isAutomatic
                  ? "Automáticamente"
                  : (personName(row.createdBy) ?? "—")}
                {row.alerts?.length > 0 && (
                  <Tag
                    severity="warning"
                    value={`${row.alerts.length} ${row.alerts.length === 1 ? "aviso" : "avisos"}`}
                  />
                )}
              </span>
            )}
          />
          <Column
            header="Acciones"
            body={(row) => (
              <div className="flex gap-1">
                <Button
                  icon="pi pi-eye"
                  rounded
                  text
                  aria-label="Ver"
                  tooltip="Ver, imprimir o exportar"
                  onClick={() => onOpen(row.id)}
                />
                <Button
                  icon="pi pi-trash"
                  rounded
                  text
                  severity="danger"
                  aria-label="Eliminar"
                  tooltip="Eliminar para hacerla de nuevo"
                  onClick={() => confirmRemove(row)}
                />
              </div>
            )}
          />
        </DataTable>
      )}
      {openId && <SavedDeclarationDialog id={openId} onHide={onClose} />}
    </Card>
  );
}
