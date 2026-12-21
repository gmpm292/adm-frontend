import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Card } from "primereact/card";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import {
  FormField,
  LoadingScreen,
  NoData,
  PageHeader,
} from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { downloadXlsx } from "../../../utils/xlsx";
import { OfficeSelect } from "../components/OfficeSelect";
import { useOfficeChoice } from "../hooks/useOfficeChoice";
import {
  CREATE_REPLENISHMENT,
  GET_REPLENISHMENTS,
  GET_REPLENISHMENT_STATUS,
} from "../graphql/queries";
import { formatCalendarDay, formatNumber, personName } from "../format";

const warehouseLabel = (warehouse) =>
  `${warehouse.location || "Almacén"} · ${formatNumber(warehouse.currentStock)} en existencia`;

/** Registrar la entrada al almacén de unidades pendientes. */
function ReplenishDialog({ line, onHide, onDone }) {
  const [warehouseId, setWarehouseId] = useState(
    line.warehouses[0]?.inventoryId ?? null,
  );
  const [quantity, setQuantity] = useState(line.pendingQuantity);
  const [notes, setNotes] = useState("");
  const [create, { loading, error }] = useMutation(CREATE_REPLENISHMENT);

  const handleSave = async () => {
    try {
      await create({
        variables: {
          input: {
            inventoryId: line.inventoryId,
            warehouseInventoryId: warehouseId,
            quantity,
            notes: notes.trim() || null,
          },
        },
      });
      onDone();
    } catch {
      // Se muestra con `error`
    }
  };

  return (
    <Dialog
      header={`Reponer ${line.product}`}
      visible
      modal
      onHide={onHide}
      className="w-full md:w-30rem"
      footer={
        <div className="flex justify-content-end gap-2">
          <Button label="Cancelar" text onClick={onHide} />
          <Button
            label="Registrar entrada"
            icon="pi pi-check"
            loading={loading}
            disabled={!warehouseId || !quantity}
            onClick={handleSave}
          />
        </div>
      }
    >
      <p className="mt-0">
        Quedan {formatNumber(line.pendingQuantity)} unidades pendientes. Se
        registra una entrada en el almacén con el motivo «Reposición por
        declaración».
      </p>
      <FormField label="Almacén" htmlFor="replenish-warehouse" required>
        <Dropdown
          inputId="replenish-warehouse"
          value={warehouseId}
          options={line.warehouses.map((warehouse) => ({
            label: warehouseLabel(warehouse),
            value: warehouse.inventoryId,
          }))}
          onChange={(e) => setWarehouseId(e.value)}
          className="w-full"
        />
      </FormField>
      <FormField label="Cantidad" htmlFor="replenish-quantity" required>
        <InputNumber
          inputId="replenish-quantity"
          value={quantity}
          onValueChange={(e) => setQuantity(e.value)}
          min={1}
          max={line.pendingQuantity}
          showButtons
          className="w-full"
        />
      </FormField>
      <FormField
        label="Nota"
        htmlFor="replenish-notes"
        hint="Por ejemplo, la factura de compra. Sale como referencia del movimiento."
      >
        <InputText
          id="replenish-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={255}
          className="w-full"
        />
      </FormField>
      {error && (
        <Message
          severity="error"
          text={getErrorMessage(error)}
          className="w-full"
        />
      )}
    </Dialog>
  );
}

function ReplenishmentSheet({ status, lines }) {
  return (
    <div className="ui-report">
      <h2 className="ui-report__title">
        Reposición · {status.office.name} · desde el{" "}
        {formatCalendarDay(status.startDate)}
      </h2>
      <section className="ui-report__group">
        <table className="ui-report__table">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Código</th>
              <th className="text-right">Vendido</th>
              <th className="text-right">Declarado</th>
              <th className="text-right">Repuesto</th>
              <th className="text-right">Pendiente</th>
              <th className="text-right">En almacén</th>
              <th className="text-right">Debe quedar en</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.inventoryId}>
                <td>{line.product}</td>
                <td>{line.code ?? "—"}</td>
                <td className="text-right">{formatNumber(line.soldQuantity)}</td>
                <td className="text-right">
                  {formatNumber(line.declaredQuantity)}
                </td>
                <td className="text-right">
                  {formatNumber(line.replenishedQuantity)}
                </td>
                <td className="text-right">
                  {formatNumber(line.pendingQuantity)}
                </td>
                <td className="text-right">
                  {formatNumber(line.warehouseStock)}
                </td>
                <td className="text-right">
                  {formatNumber(line.targetWarehouseStock)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="ui-report__signatures">
        <span>Elaborado por</span>
        <span>Revisado por</span>
      </div>
    </div>
  );
}

function ReplenishmentHistory({ officeId }) {
  const { data, loading, error } = useQuery(GET_REPLENISHMENTS, {
    variables: {
      options: {
        take: 100,
        sorts: [{ property: "createdAt", direction: "DESC" }],
        ...(officeId && {
          filters: [
            { property: "office.id", operator: "EQUAL", value: String(officeId) },
          ],
        }),
      },
    },
    fetchPolicy: "cache-and-network",
  });
  const rows = data?.replenishments?.data ?? [];
  return (
    <Card title="Reposiciones registradas" subTitle="Las últimas entradas al almacén">
      {error ? (
        <Message severity="error" text={getErrorMessage(error)} />
      ) : !loading && rows.length === 0 ? (
        <NoData message="Aún no se ha registrado ninguna reposición" />
      ) : (
        <DataTable
          value={rows}
          loading={loading && rows.length === 0}
          size="small"
          dataKey="id"
          paginator
          rows={10}
        >
          <Column
            header="Fecha"
            body={(row) => new Date(row.createdAt).toLocaleString("es-ES")}
          />
          <Column header="Tienda" body={(row) => row.office?.name ?? "—"} />
          <Column
            header="Producto"
            body={(row) => row.inventory?.product?.name ?? "—"}
          />
          <Column
            header="Almacén"
            body={(row) => row.warehouseInventory?.location || "Almacén"}
          />
          <Column
            header="Cantidad"
            className="text-right"
            body={(row) => formatNumber(row.quantity)}
          />
          <Column header="Nota" body={(row) => row.notes ?? "—"} />
          <Column
            header="Registrada por"
            body={(row) => personName(row.createdBy) ?? "—"}
          />
        </DataTable>
      )}
    </Card>
  );
}

/**
 * Inventario › Reposición: lo vendido y no declarado de cada producto que
 * tiene que volver a entrar al almacén, y en cuánto tiene que quedar el
 * almacén. Se cuenta desde la fecha de inicio de la declaración.
 */
export function ReplenishmentPage() {
  const choice = useOfficeChoice();
  const [onlyPending, setOnlyPending] = useState(true);
  const [replenishing, setReplenishing] = useState(null);
  const [done, setDone] = useState(null);
  const { data, loading, error, refetch } = useQuery(GET_REPLENISHMENT_STATUS, {
    variables: choice.officeArg,
    skip: !choice.ready,
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });
  const status = data?.replenishmentStatus;
  const lines = useMemo(
    () =>
      (status?.lines ?? []).filter(
        (line) => !onlyPending || line.pendingQuantity > 0,
      ),
    [status, onlyPending],
  );
  const totalPending = (status?.lines ?? []).reduce(
    (sum, line) => sum + line.pendingQuantity,
    0,
  );

  const exportExcel = () =>
    downloadXlsx(`reposicion-${status.office.name}`, [
      {
        name: "Reposición",
        rows: [
          [
            "Producto",
            "Código",
            "Vendido",
            "Declarado",
            "Sin declarar",
            "Repuesto",
            "Pendiente",
            "En almacén",
            "Debe quedar en",
            "Se puede reponer",
          ],
          ...lines.map((line) => [
            line.product,
            line.code ?? "",
            line.soldQuantity,
            line.declaredQuantity,
            line.undeclaredQuantity,
            line.replenishedQuantity,
            line.pendingQuantity,
            line.warehouseStock,
            line.targetWarehouseStock,
            line.replenishable ? "Sí" : "No",
          ]),
        ],
      },
    ]);

  const notConfigured =
    error && /no tiene configurada/.test(getErrorMessage(error));

  return (
    <>
      <PageHeader
        title="Reposición"
        subtitle="Lo vendido y no declarado tiene que volver a entrar al almacén para que los inventarios cuadren con lo declarado."
      />

      <Card className="mb-3">
        <div className="formgrid grid align-items-end">
          {!choice.ownOffice && (
            <div className="col-12 md:col-4">
              <OfficeSelect choice={choice} />
            </div>
          )}
          <div className="col-12 md:col-3">
            <FormField label="Solo lo pendiente" htmlFor="replenish-pending">
              <InputSwitch
                inputId="replenish-pending"
                checked={onlyPending}
                onChange={(e) => setOnlyPending(e.value)}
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
      ) : !status ? (
        <Card className="mb-3">
          {loading ? <LoadingScreen /> : <Message severity="info" text="Elige la tienda" />}
        </Card>
      ) : (
        <Card className="mb-3">
          <p className="mt-0 text-color-secondary">
            Desde el {formatCalendarDay(status.startDate)} ·{" "}
            {formatNumber(status.declarationsCount)}{" "}
            {status.declarationsCount === 1
              ? "declaración guardada"
              : "declaraciones guardadas"}
            {status.lastDeclarationDate &&
              ` (la última, del ${formatCalendarDay(status.lastDeclarationDate)})`}
            {" · "}
            {formatNumber(totalPending)} unidades pendientes de reponer
          </p>
          {done && (
            <Message
              severity="success"
              text={done}
              className="w-full mb-3"
            />
          )}
          <DataTable
            value={lines}
            size="small"
            dataKey="inventoryId"
            paginator={lines.length > 25}
            rows={25}
            emptyMessage={
              onlyPending
                ? "No hay nada pendiente de reponer"
                : "No hay inventarios que participen en la declaración"
            }
          >
            <Column
              field="product"
              header="Producto"
              sortable
              body={(row) => (
                <span className="flex align-items-center gap-2">
                  {row.product}
                  {!row.replenishable && (
                    <Tag value="No se repone" severity="secondary" />
                  )}
                </span>
              )}
            />
            <Column field="code" header="Código" />
            <Column
              header="Vendido"
              className="text-right"
              body={(row) => formatNumber(row.soldQuantity)}
            />
            <Column
              header="Declarado"
              className="text-right"
              body={(row) => formatNumber(row.declaredQuantity)}
            />
            <Column
              header="Repuesto"
              className="text-right"
              body={(row) => formatNumber(row.replenishedQuantity)}
            />
            <Column
              field="pendingQuantity"
              header="Pendiente"
              sortable
              className="text-right font-semibold"
              body={(row) => formatNumber(row.pendingQuantity)}
            />
            <Column
              header="En almacén"
              className="text-right"
              body={(row) => formatNumber(row.warehouseStock)}
            />
            <Column
              header="Debe quedar en"
              className="text-right"
              body={(row) => formatNumber(row.targetWarehouseStock)}
            />
            <Column
              body={(row) =>
                row.pendingQuantity > 0 && (
                  <Button
                    label="Reponer"
                    icon="pi pi-arrow-down"
                    size="small"
                    text
                    disabled={row.warehouses.length === 0}
                    tooltip={
                      row.warehouses.length === 0
                        ? "La tienda no tiene almacén de este producto: créalo en Inventario › Inventarios"
                        : undefined
                    }
                    tooltipOptions={{ showOnDisabled: true }}
                    onClick={() => {
                      setDone(null);
                      setReplenishing(row);
                    }}
                  />
                )
              }
            />
          </DataTable>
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
              disabled={lines.length === 0}
              onClick={exportExcel}
            />
            <Button
              label="Imprimir o guardar PDF"
              icon="pi pi-print"
              severity="secondary"
              disabled={lines.length === 0}
              onClick={() => window.print()}
            />
          </div>
        </Card>
      )}

      {choice.ready && <ReplenishmentHistory officeId={choice.officeId} />}

      {replenishing && (
        <ReplenishDialog
          line={replenishing}
          onHide={() => setReplenishing(null)}
          onDone={async () => {
            setDone(
              `Entrada de ${replenishing.product} registrada en el almacén`,
            );
            setReplenishing(null);
            await refetch();
          }}
        />
      )}

      {status &&
        createPortal(
          <div className="ui-print-only">
            <ReplenishmentSheet status={status} lines={lines} />
          </div>,
          document.body,
        )}
    </>
  );
}

export default ReplenishmentPage;
