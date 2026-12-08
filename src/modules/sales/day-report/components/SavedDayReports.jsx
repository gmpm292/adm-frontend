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
import { LoadingScreen, NoData } from "../../../../components/ui";
import { getErrorMessage } from "../../../../utils/errors";
import { useHasRole } from "../../../../hooks/useHasRole";
import {
  GET_DAY_REPORT,
  GET_DAY_REPORTS,
  REMOVE_DAY_REPORTS,
} from "../graphql/queries";
import {
  KIND_LABEL,
  MOMENT_LABEL,
  formatCalendarDay,
  personName,
  reportTitle,
} from "../format";
import { DayReportSheet } from "./DayReportSheet";

const LATEST = 100;

/** A saved report, as it was when saved, ready to print again. */
function SavedDayReportDialog({ id, onHide }) {
  const { data, loading, error } = useQuery(GET_DAY_REPORT, {
    variables: { id },
    fetchPolicy: "network-only",
  });
  const report = data?.dayReport;
  const sheet = report && <DayReportSheet report={report} />;

  return (
    <Dialog
      header={report ? reportTitle(report) : "Reporte guardado"}
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      modal
      footer={
        report && (
          <Button
            label="Imprimir o guardar PDF"
            icon="pi pi-print"
            onClick={() => window.print()}
          />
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

/**
 * Latest saved opening and closing reports. ADMIN and above can delete one
 * so that the report of that day can be made again.
 */
export function SavedDayReports({ openId, onOpen, onClose }) {
  const hasRole = useHasRole();
  const canRemove = hasRole("SUPER", "PRINCIPAL", "ADMIN");
  const { data, loading, error, refetch } = useQuery(GET_DAY_REPORTS, {
    variables: {
      options: {
        take: LATEST,
        sorts: [
          { property: "reportDate", direction: "DESC" },
          { property: "createdAt", direction: "DESC" },
        ],
      },
    },
    fetchPolicy: "cache-and-network",
  });
  const [removeReports] = useMutation(REMOVE_DAY_REPORTS);
  const [removeError, setRemoveError] = useState(null);
  const reports = data?.dayReports?.data ?? [];

  const confirmRemove = (report) =>
    confirmDialog({
      header: "Eliminar reporte",
      message: `¿Eliminar ${reportTitle(report).toLowerCase()} del ${formatCalendarDay(report.reportDate)} de ${report.office?.name}? Después se podrá hacer de nuevo.`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Eliminar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: async () => {
        setRemoveError(null);
        try {
          await removeReports({ variables: { ids: [report.id] } });
          await refetch();
        } catch (err) {
          setRemoveError(getErrorMessage(err));
        }
      },
    });

  return (
    <Card title="Reportes guardados" subTitle="Los últimos guardados">
      <ConfirmDialog />
      {removeError && (
        <Message severity="error" text={removeError} className="w-full mb-3" />
      )}
      {error ? (
        <Message severity="error" text={getErrorMessage(error)} />
      ) : !loading && reports.length === 0 ? (
        <NoData message="Aún no se ha guardado ninguna apertura ni cierre" />
      ) : (
        <DataTable
          value={reports}
          loading={loading && reports.length === 0}
          paginator
          rows={10}
          size="small"
          dataKey="id"
        >
          <Column
            header="Día"
            body={(row) => formatCalendarDay(row.reportDate)}
          />
          <Column header="Tienda" body={(row) => row.office?.name ?? "—"} />
          <Column header="Momento" body={(row) => MOMENT_LABEL[row.moment]} />
          <Column
            header="Inventarios"
            body={(row) => KIND_LABEL[row.inventoryKind]}
          />
          <Column
            header="Guardado por"
            body={(row) => personName(row.createdBy) ?? "—"}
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
                  tooltip="Ver e imprimir"
                  onClick={() => onOpen(row.id)}
                />
                {canRemove && (
                  <Button
                    icon="pi pi-trash"
                    rounded
                    text
                    severity="danger"
                    aria-label="Eliminar"
                    tooltip="Eliminar para hacerlo de nuevo"
                    onClick={() => confirmRemove(row)}
                  />
                )}
              </div>
            )}
          />
        </DataTable>
      )}
      {openId && <SavedDayReportDialog id={openId} onHide={onClose} />}
    </Card>
  );
}
