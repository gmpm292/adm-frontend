import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { LoadingScreen, NoData } from "../../../components/ui";
import { useHasRole } from "../../../hooks/useHasRole";
import { getErrorMessage } from "../../../utils/errors";
import { downloadXlsx } from "../../../utils/xlsx";
import {
  GET_TAX_SETTLEMENT,
  GET_TAX_SETTLEMENTS,
  LOCK_TAX_SETTLEMENT,
  REMOVE_TAX_SETTLEMENT,
} from "../graphql/queries";
import {
  PERIOD_KIND_LABEL,
  calculationFileName,
  calculationSheets,
  cup,
  periodLabel,
} from "../format";
import { TaxSheet } from "./TaxSheet";

const savedInfo = (settlement) =>
  [
    `Liquidación guardada por ${settlement.createdBy?.name ?? "—"} el ${new Date(settlement.createdAt).toLocaleString("es-ES")}`,
    settlement.locked &&
      `bloqueada por ${settlement.lockedBy?.name ?? "—"}${settlement.lockedAt ? ` el ${new Date(settlement.lockedAt).toLocaleString("es-ES")}` : ""}`,
    settlement.notes,
  ]
    .filter(Boolean)
    .join(" · ");

/** Una liquidación tal como se guardó, para imprimir o exportar. */
function SettlementDialog({ id, onHide }) {
  const { data, loading, error } = useQuery(GET_TAX_SETTLEMENT, {
    variables: { id },
    fetchPolicy: "network-only",
  });
  const settlement = data?.taxSettlement;
  const sheet = settlement && (
    <TaxSheet calc={settlement.result} savedInfo={savedInfo(settlement)} />
  );

  return (
    <Dialog
      header="Liquidación guardada"
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      modal
      footer={
        settlement && (
          <div className="flex justify-content-end gap-2">
            <Button
              label="Exportar a Excel"
              icon="pi pi-file-excel"
              severity="secondary"
              onClick={() =>
                downloadXlsx(
                  calculationFileName(settlement.result),
                  calculationSheets(settlement.result),
                )
              }
            />
            <Button
              label="Imprimir o guardar PDF"
              icon="pi pi-print"
              severity="secondary"
              onClick={() => window.print()}
            />
          </div>
        )
      }
    >
      {error ? (
        <Message severity="error" text={getErrorMessage(error)} />
      ) : loading || !settlement ? (
        <LoadingScreen message="Cargando la liquidación..." />
      ) : (
        <>
          {sheet}
          {createPortal(<div className="ui-print-only">{sheet}</div>, document.body)}
        </>
      )}
    </Dialog>
  );
}

/**
 * Liquidaciones guardadas del mismo alcance (la tienda o todo el negocio)
 * y año. Bloquear evita eliminarlas; desbloquear, solo SUPER.
 */
export function SavedSettlements({ input, year, openId, onOpen, onClose }) {
  const hasRole = useHasRole();
  const isSuper = hasRole("SUPER");
  const { data, loading, error, refetch } = useQuery(GET_TAX_SETTLEMENTS, {
    variables: { input: { ...input, year } },
    fetchPolicy: "network-only",
  });
  const [removeSettlement] = useMutation(REMOVE_TAX_SETTLEMENT, {
    refetchQueries: ["TaxCalculation"],
  });
  const [lockSettlement] = useMutation(LOCK_TAX_SETTLEMENT);
  const [actionError, setActionError] = useState(null);
  const settlements = data?.taxSettlements ?? [];

  const run = async (action) => {
    setActionError(null);
    try {
      await action();
      await refetch();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  return (
    <Card
      title={`Liquidaciones guardadas de ${year}`}
      subTitle="Copias del cálculo de cada periodo: cambiar la configuración después no las altera. En el año completo se restan como pagos a cuenta las de los trimestres."
      className="mb-3"
    >
      {(error || actionError) && (
        <Message
          severity="error"
          text={actionError ?? getErrorMessage(error)}
          className="w-full mb-3"
        />
      )}
      {!loading && settlements.length === 0 ? (
        <NoData message="Aún no se ha guardado ninguna liquidación este año" />
      ) : (
        <DataTable value={settlements} dataKey="id" size="small" loading={loading}>
          <Column header="Periodo" body={(s) => periodLabel(s)} />
          <Column header="Tipo" body={(s) => PERIOD_KIND_LABEL[s.periodKind]} />
          <Column header="Empresa" className="text-right" alignHeader="right" body={(s) => cup(s.totalCompany)} />
          <Column header="Retenido" className="text-right" alignHeader="right" body={(s) => cup(s.totalWithheld)} />
          <Column header="Total" className="text-right" alignHeader="right" body={(s) => cup(s.total)} />
          <Column
            header="Estado"
            body={(s) =>
              s.locked ? (
                <Tag value="Bloqueada" icon="pi pi-lock" severity="warning" />
              ) : (
                <Tag value="Abierta" severity="secondary" />
              )
            }
          />
          <Column
            header="Guardada"
            body={(s) => (
              <span className="text-sm">
                {s.createdBy?.name ?? "—"}
                <br />
                {new Date(s.createdAt).toLocaleDateString("es-ES")}
              </span>
            )}
          />
          <Column
            body={(s) => (
              <div className="flex justify-content-end gap-1">
                <Button
                  icon="pi pi-eye"
                  rounded
                  text
                  aria-label="Ver"
                  tooltip="Ver, imprimir o exportar"
                  tooltipOptions={{ position: "top" }}
                  onClick={() => onOpen(s.id)}
                />
                {(!s.locked || isSuper) && (
                  <Button
                    icon={s.locked ? "pi pi-lock-open" : "pi pi-lock"}
                    rounded
                    text
                    severity="warning"
                    aria-label={s.locked ? "Desbloquear" : "Bloquear"}
                    tooltip={s.locked ? "Desbloquear" : "Bloquear: ya no se podrá eliminar"}
                    tooltipOptions={{ position: "top" }}
                    onClick={() =>
                      run(() =>
                        lockSettlement({ variables: { id: s.id, locked: !s.locked } }),
                      )
                    }
                  />
                )}
                {!s.locked && (
                  <Button
                    icon="pi pi-trash"
                    rounded
                    text
                    severity="danger"
                    aria-label="Eliminar"
                    tooltip="Eliminar"
                    tooltipOptions={{ position: "top" }}
                    onClick={() =>
                      confirmDialog({
                        header: "Eliminar liquidación",
                        message: `¿Eliminar la liquidación de ${periodLabel(s)}? Después se podrá guardar de nuevo con las cifras de ese momento.`,
                        icon: "pi pi-exclamation-triangle",
                        acceptLabel: "Eliminar",
                        rejectLabel: "Cancelar",
                        acceptClassName: "p-button-danger",
                        accept: () =>
                          run(() => removeSettlement({ variables: { id: s.id } })),
                      })
                    }
                  />
                )}
              </div>
            )}
          />
        </DataTable>
      )}
      {openId && <SettlementDialog id={openId} onHide={onClose} />}
    </Card>
  );
}
