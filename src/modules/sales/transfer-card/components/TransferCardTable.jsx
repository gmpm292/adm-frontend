import { useCallback, useRef, useState } from "react";
import { useLazyQuery, useMutation } from "@apollo/client";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Tag } from "primereact/tag";
import { Toast } from "primereact/toast";
import GenericDataTable from "../../../../components/BaseTable";
import { getErrorMessage } from "../../../../utils/errors";
import { formatCardNumber } from "../../format";
import {
  GET_TRANSFER_CARDS,
  REMOVE_TRANSFER_CARDS,
  RESTORE_TRANSFER_CARDS,
} from "../graphql/queries";
import { cardScopeLabel, useTransferCardAccess } from "../cardAccess";
import { TransferCardForm } from "./TransferCardForm";

const cardColumns = [
  {
    field: "number",
    header: "Número",
    sortable: true,
    filter: true,
    bodyClassName: "white-space-nowrap font-medium text-900",
    body: (row) => formatCardNumber(row.number),
  },
  {
    field: "holder",
    header: "Titular",
    sortable: true,
    filter: true,
  },
  {
    field: "bank",
    header: "Banco",
    sortable: true,
    filter: true,
  },
  {
    field: "office.name",
    header: "Dónde se usa",
    sortable: true,
    body: (row) => cardScopeLabel(row),
  },
  {
    field: "isFiscalAccount",
    header: "Cuenta fiscal",
    sortable: true,
    body: (row) =>
      row.isFiscalAccount ? <Tag value="Fiscal" severity="info" /> : "No",
  },
  {
    field: "isActive",
    header: "Estado",
    sortable: true,
    body: (row) =>
      row.isActive ? (
        <Tag value="Activa" severity="success" />
      ) : (
        <Tag value="Inactiva" severity="secondary" />
      ),
  },
];

const businessColumn = {
  field: "business.name",
  header: "Empresa",
  sortable: true,
  filter: true,
  body: (row) => row.business?.name,
};

/** Cards customers can transfer to. Only ADMIN and above reach this page. */
export function TransferCardTable() {
  const toast = useRef(null);
  const lastParams = useRef(null);
  const { isSuper, canManage } = useTransferCardAccess();
  // { card } to edit, {} to create
  const [form, setForm] = useState(null);
  const [fetchCards, { loading, data, error }] = useLazyQuery(
    GET_TRANSFER_CARDS,
    { fetchPolicy: "network-only" },
  );
  const [removeCards] = useMutation(REMOVE_TRANSFER_CARDS);
  const [restoreCards] = useMutation(RESTORE_TRANSFER_CARDS);

  const handleFetchData = useCallback(
    async (params) => {
      lastParams.current = params;
      try {
        const { data: response } = await fetchCards({
          variables: {
            options: {
              skip: params.skip,
              take: params.take,
              withDeleted: params.showDeleted,
              filters: params.filters,
              sorts: params.sorts,
            },
          },
        });
        return {
          data: response?.transferCards?.data,
          totalCount: response?.transferCards?.totalCount,
        };
      } catch {
        return { data: [], totalCount: 0 };
      }
    },
    [fetchCards],
  );

  const handleRefresh = useCallback(() => {
    if (lastParams.current) handleFetchData(lastParams.current);
  }, [handleFetchData]);

  const notify = (severity, summary, detail) =>
    toast.current?.show({ severity, summary, detail, life: 6000 });

  const handleSaved = (saved, { created }) => {
    setForm(null);
    handleRefresh();
    notify(
      "success",
      created ? "Tarjeta creada" : "Tarjeta actualizada",
      formatCardNumber(saved?.number),
    );
  };

  const handleDelete = (row) =>
    confirmDialog({
      header: "Eliminar tarjeta",
      message: `Se eliminará la tarjeta ${formatCardNumber(row.number)} (${row.holder}). Ya no se podrá elegir al cobrar; las ventas anteriores la conservan.`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Eliminar",
      rejectLabel: "Cancelar",
      acceptClassName: "p-button-danger",
      accept: async () => {
        try {
          await removeCards({ variables: { ids: [row.id] } });
          notify("success", "Tarjeta eliminada", formatCardNumber(row.number));
          handleRefresh();
        } catch (err) {
          notify("error", "No se pudo eliminar", getErrorMessage(err));
        }
      },
    });

  const handleRestore = async (row) => {
    try {
      await restoreCards({ variables: { ids: [row.id] } });
      notify("success", "Tarjeta restaurada", formatCardNumber(row.number));
      handleRefresh();
    } catch (err) {
      notify("error", "No se pudo restaurar", getErrorMessage(err));
    }
  };

  const actionBodyTemplate = (row) => {
    if (!canManage(row)) return null;
    return row.deletedAt ? (
      <div className="actions-column">
        <Button
          icon="pi pi-history"
          text
          rounded
          severity="success"
          tooltip="Restaurar tarjeta"
          tooltipOptions={{ position: "top" }}
          aria-label="Restaurar tarjeta"
          onClick={() => handleRestore(row)}
        />
      </div>
    ) : (
      <div className="actions-column">
        <Button
          icon="pi pi-pencil"
          text
          rounded
          tooltip="Editar tarjeta"
          tooltipOptions={{ position: "top" }}
          aria-label="Editar tarjeta"
          onClick={() => setForm({ card: row })}
        />
        <Button
          icon="pi pi-trash"
          text
          rounded
          severity="danger"
          tooltip="Eliminar tarjeta"
          tooltipOptions={{ position: "top" }}
          aria-label="Eliminar tarjeta"
          onClick={() => handleDelete(row)}
        />
      </div>
    );
  };

  return (
    <>
      <Toast ref={toast} />
      <ConfirmDialog />

      <GenericDataTable
        columns={[...cardColumns, ...(isSuper ? [businessColumn] : [])]}
        data={data?.transferCards?.data}
        totalRecords={data?.transferCards?.totalCount}
        loading={loading}
        error={error}
        globalFilterFields={["number", "holder", "bank"]}
        emptyMessage="No hay tarjetas"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} tarjetas"
        onRefresh={handleRefresh}
        onFetchData={handleFetchData}
        initialPageSize={10}
        initialSorts={[{ field: "bank", order: 1 }]}
        header={
          <Button
            label="Nueva tarjeta"
            icon="pi pi-plus"
            onClick={() => setForm({})}
          />
        }
        showDeleted
      >
        <Column
          body={actionBodyTemplate}
          header="Acciones"
          className="w-8rem"
        />
      </GenericDataTable>

      {form && (
        <TransferCardForm
          card={form.card}
          onHide={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default TransferCardTable;
