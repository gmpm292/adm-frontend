import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { LoadingScreen } from "../../../components/ui";
import { useHasRole } from "../../../hooks/useHasRole";
import { getErrorMessage } from "../../../utils/errors";
import { GET_TAX_TYPES, REMOVE_TAX_TYPE } from "../graphql/queries";
import {
  BASE_LABEL,
  PERIODICITY_LABEL,
  currentRate,
  formatCalendarDay,
  toCalendarDay,
  versionLabel,
} from "../format";
import { ConfigCard, RowActions } from "./ConfigCard";
import { TaxTypeDialog } from "./TaxTypeDialog";

/** Los tipos de impuesto: una sola tabla para todos los negocios. */
export function TaxTypesTab() {
  const hasRole = useHasRole();
  const canEdit = hasRole("SUPER");
  const { data, loading, error, refetch } = useQuery(GET_TAX_TYPES, {
    fetchPolicy: "network-only",
  });
  const [removeType] = useMutation(REMOVE_TAX_TYPE);
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState(null);
  const types = data?.taxTypes ?? [];
  const today = toCalendarDay(new Date());

  if (loading && !data) return <LoadingScreen message="Cargando los impuestos..." />;

  return (
    <ConfigCard
      title="Tipos de impuesto"
      subTitle={
        canEdit
          ? "Valen para todos los negocios y tiendas. Cada uno guarda sus tipos por fecha."
          : "Valen para todos los negocios y tiendas. Solo SUPER los cambia."
      }
      addLabel="Nuevo impuesto"
      onAdd={canEdit ? () => setEditing({}) : null}
    >
      {(error || actionError) && (
        <Message
          severity="error"
          text={actionError ?? getErrorMessage(error)}
          className="w-full mb-3"
        />
      )}
      <DataTable value={types} dataKey="id" size="small">
        <Column
          header="Impuesto"
          body={(type) => (
            <div>
              <div className="font-medium">{type.name}</div>
              {type.description && (
                <div className="text-sm text-color-secondary">{type.description}</div>
              )}
            </div>
          )}
        />
        <Column header="Sobre" body={(type) => BASE_LABEL[type.base]} />
        <Column
          header="Tipo vigente"
          body={(type) => {
            const version = currentRate(type, today);
            const next = type.rates.find((r) => r.validFrom > today);
            return (
              <div>
                <div>{versionLabel(type.base, version)}</div>
                {next && (
                  <div className="text-sm text-color-secondary">
                    {versionLabel(type.base, next)} desde el {formatCalendarDay(next.validFrom)}
                  </div>
                )}
              </div>
            );
          }}
        />
        <Column header="Se declara" body={(type) => PERIODICITY_LABEL[type.periodicity]} />
        <Column
          header="Estado"
          body={(type) => (
            <div className="flex flex-wrap gap-1">
              <Tag
                value={type.enabled ? "Activo" : "Inactivo"}
                severity={type.enabled ? "success" : "secondary"}
              />
              {type.deductible && <Tag value="Deducible" severity="info" />}
            </div>
          )}
        />
        {canEdit && (
          <Column
            body={(type) => (
              <RowActions
                onEdit={() => setEditing(type)}
                removeMessage={`¿Quitar «${type.name}»? Deja de calcularse, también sus exenciones. Las liquidaciones guardadas no cambian.`}
                onRemove={async () => {
                  setActionError(null);
                  try {
                    await removeType({ variables: { id: type.id } });
                    await refetch();
                  } catch (err) {
                    setActionError(getErrorMessage(err));
                  }
                }}
              />
            )}
          />
        )}
      </DataTable>
      {editing && (
        <TaxTypeDialog
          type={editing.id ? editing : null}
          onHide={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refetch();
          }}
        />
      )}
    </ConfigCard>
  );
}
