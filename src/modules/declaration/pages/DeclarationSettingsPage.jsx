import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Card } from "primereact/card";
import { Checkbox } from "primereact/checkbox";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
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
import { DeclarationLockCard } from "../components/DeclarationLockCard";
import { OfficeSelect } from "../components/OfficeSelect";
import { useOfficeChoice } from "../hooks/useOfficeChoice";
import {
  GET_DECLARATION_SETTINGS,
  SAVE_DECLARATION_SETTINGS,
} from "../graphql/queries";
import {
  addCalendarDays,
  cardLabel,
  formatCalendarDay,
  formatNumber,
  fromCalendarDay,
  toCalendarDay,
} from "../format";

/** Estado del formulario a partir de lo guardado (o lo de por defecto). */
const formFrom = (settings) => ({
  enabled: settings.saved ? settings.enabled : true,
  percentage: settings.percentage,
  startDate: fromCalendarDay(settings.startDate),
  fiscalCardIds: settings.cards.filter((c) => c.selected).map((c) => c.id),
  excluded: settings.inventories
    .filter((i) => !i.participates)
    .map((i) => i.inventoryId),
  nonReplenishable: settings.inventories
    .filter((i) => !i.replenishable)
    .map((i) => i.inventoryId),
});

const toggle = (list, id, on) =>
  on ? [...new Set([...list, id])] : list.filter((item) => item !== id);

/**
 * Configuración › Declaración: por tienda, el porcentaje de las ventas del
 * día que se declara, desde qué día, con qué tarjetas fiscales y qué
 * inventarios de venta no participan o no se pueden reponer.
 */
export function DeclarationSettingsPage() {
  const choice = useOfficeChoice();
  const { data, loading, error } = useQuery(GET_DECLARATION_SETTINGS, {
    variables: choice.officeArg,
    skip: !choice.ready,
    fetchPolicy: "network-only",
  });
  const settings = data?.declarationSettings;
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState("");
  const [savedOk, setSavedOk] = useState(false);
  // El bloqueo se cambia aparte: no toca lo que se está editando.
  const [lockView, setLockView] = useState(null);

  useEffect(() => {
    setForm(settings ? formFrom(settings) : null);
    setSavedOk(false);
    setLockView(null);
  }, [settings]);

  const lockState = lockView ?? settings;
  const lockedUntil = lockState?.lockedUntil ?? null;
  // La fecha de inicio no puede entrar ni salir del periodo bloqueado.
  const startLocked = !!lockedUntil && settings?.startDate <= lockedUntil;

  const [save, { loading: saving, error: saveError }] = useMutation(
    SAVE_DECLARATION_SETTINGS,
  );

  const inventories = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = settings?.inventories ?? [];
    return term
      ? all.filter((i) =>
          [i.product, i.code, i.location]
            .filter(Boolean)
            .some((text) => text.toLowerCase().includes(term)),
        )
      : all;
  }, [settings, search]);

  const update = (changes) => {
    setSavedOk(false);
    setForm((current) => ({ ...current, ...changes }));
  };

  const handleSave = async () => {
    try {
      await save({
        variables: {
          input: {
            ...choice.officeArg,
            enabled: form.enabled,
            percentage: form.percentage ?? 0,
            startDate: toCalendarDay(form.startDate),
            fiscalCardIds: form.fiscalCardIds,
            excludedInventoryIds: form.excluded,
            nonReplenishableInventoryIds: form.nonReplenishable.filter(
              (id) => !form.excluded.includes(id),
            ),
          },
        },
        refetchQueries: ["DeclarationSettings"],
        awaitRefetchQueries: true,
      });
      setSavedOk(true);
    } catch {
      // Se muestra con `saveError`
    }
  };

  return (
    <>
      <PageHeader
        title="Configuración de la declaración"
        subtitle="Por tienda: qué parte de las ventas del día se declara, con qué tarjetas fiscales y qué inventarios participan."
      />

      {!choice.ownOffice && (
        <Card className="mb-3">
          <div className="grid">
            <div className="col-12 md:col-4">
              <OfficeSelect choice={choice} />
            </div>
          </div>
        </Card>
      )}

      {error ? (
        <Message
          severity="error"
          text={getErrorMessage(error)}
          className="w-full"
        />
      ) : !form || loading ? (
        <LoadingScreen message="Cargando la configuración..." />
      ) : (
        <>
          {!settings.saved && (
            <Message
              severity="info"
              className="w-full mb-3"
              text="Esta tienda aún no tiene la declaración configurada. Revisa los valores y pulsa «Guardar configuración»."
            />
          )}

          <Card title="General" className="mb-3">
            <div className="formgrid grid">
              <div className="col-12 md:col-3">
                <FormField label="Declaración activa" htmlFor="decl-enabled">
                  <div className="flex align-items-center gap-2">
                    <InputSwitch
                      inputId="decl-enabled"
                      checked={form.enabled}
                      onChange={(e) => update({ enabled: e.value })}
                    />
                    <span>{form.enabled ? "Sí" : "No"}</span>
                  </div>
                </FormField>
              </div>
              <div className="col-12 md:col-3">
                <FormField
                  label="Porcentaje a declarar"
                  htmlFor="decl-percentage"
                  hint="Del total de ventas del día de la tienda, en CUP."
                  required
                >
                  <InputNumber
                    inputId="decl-percentage"
                    value={form.percentage}
                    onValueChange={(e) => update({ percentage: e.value })}
                    min={0}
                    max={100}
                    maxFractionDigits={2}
                    suffix=" %"
                    className="w-full"
                  />
                </FormField>
              </div>
              <div className="col-12 md:col-6">
                <FormField
                  label="Fecha de inicio"
                  htmlFor="decl-start"
                  hint={
                    startLocked
                      ? `No se puede cambiar: está en el periodo bloqueado (hasta el ${formatCalendarDay(lockedUntil)}).`
                      : "Primer día que se declara. Lo anterior no cuenta para la reposición ni para compensar entre días: ponla el día en que los inventarios estén cuadrados."
                  }
                  required
                >
                  <Calendar
                    inputId="decl-start"
                    value={form.startDate}
                    onChange={(e) => e.value && update({ startDate: e.value })}
                    dateFormat="dd/mm/yy"
                    disabled={startLocked}
                    minDate={
                      lockedUntil && !startLocked
                        ? fromCalendarDay(addCalendarDays(lockedUntil, 1))
                        : undefined
                    }
                    showIcon
                  />
                </FormField>
              </div>
            </div>
          </Card>

          <Card
            title="Tarjetas fiscales"
            subTitle="Las ventas transferidas a estas tarjetas se declaran siempre. Se ofrecen las tarjetas que la tienda puede usar para cobrar."
            className="mb-3"
          >
            {settings.cards.length === 0 ? (
              <NoData message="Esta tienda no tiene tarjetas para transferencias: créalas en Ventas › Tarjetas para transferencias" />
            ) : (
              <ul className="list-none p-0 m-0 flex flex-column gap-2">
                {settings.cards.map((card) => {
                  const id = `decl-card-${card.id}`;
                  return (
                    <li key={card.id} className="flex align-items-center gap-2">
                      <Checkbox
                        inputId={id}
                        checked={form.fiscalCardIds.includes(card.id)}
                        onChange={(e) =>
                          update({
                            fiscalCardIds: toggle(
                              form.fiscalCardIds,
                              card.id,
                              e.checked,
                            ),
                          })
                        }
                      />
                      <label htmlFor={id}>{cardLabel(card)}</label>
                      {card.isFiscalAccount && (
                        <Tag value="Cuenta fiscal" severity="info" />
                      )}
                      {!card.isActive && (
                        <Tag value="Inactiva" severity="secondary" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="Inventarios de venta"
            subTitle="Los que no participan no se declaran ni se reponen. Los que no se pueden reponer se declaran completos cada día."
            className="mb-3"
          >
            <div className="mb-3">
              <IconField iconPosition="left" className="w-full md:w-20rem">
                <InputIcon className="pi pi-search" />
                <InputText
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar producto, código o ubicación"
                  className="w-full"
                />
              </IconField>
            </div>
            <DataTable
              value={inventories}
              size="small"
              dataKey="inventoryId"
              paginator={inventories.length > 25}
              rows={25}
              emptyMessage="Esta tienda no tiene inventarios de venta"
            >
              <Column field="product" header="Producto" sortable />
              <Column field="code" header="Código" />
              <Column field="location" header="Ubicación" />
              <Column
                header="Existencia"
                className="text-right"
                body={(row) => formatNumber(row.currentStock)}
              />
              <Column
                header="Participa"
                body={(row) => (
                  <Checkbox
                    aria-label={`${row.product} participa`}
                    checked={!form.excluded.includes(row.inventoryId)}
                    onChange={(e) =>
                      update({
                        excluded: toggle(
                          form.excluded,
                          row.inventoryId,
                          !e.checked,
                        ),
                      })
                    }
                  />
                )}
              />
              <Column
                header="Se puede reponer"
                body={(row) => (
                  <Checkbox
                    aria-label={`${row.product} se puede reponer`}
                    disabled={form.excluded.includes(row.inventoryId)}
                    checked={
                      !form.excluded.includes(row.inventoryId) &&
                      !form.nonReplenishable.includes(row.inventoryId)
                    }
                    onChange={(e) =>
                      update({
                        nonReplenishable: toggle(
                          form.nonReplenishable,
                          row.inventoryId,
                          !e.checked,
                        ),
                      })
                    }
                  />
                )}
              />
            </DataTable>
          </Card>

          {saveError && (
            <Message
              severity="error"
              text={getErrorMessage(saveError)}
              className="w-full mb-3"
            />
          )}
          {savedOk && (
            <Message
              severity="success"
              text="Configuración guardada"
              className="w-full mb-3"
            />
          )}
          <div className="flex justify-content-end gap-2">
            <Button
              label="Deshacer cambios"
              icon="pi pi-undo"
              severity="secondary"
              outlined
              onClick={() => {
                setForm(formFrom(settings));
                setSavedOk(false);
              }}
            />
            <Button
              label="Guardar configuración"
              icon="pi pi-save"
              loading={saving}
              disabled={form.percentage === null}
              onClick={handleSave}
            />
          </div>

          <div className="mt-4">
            <DeclarationLockCard
              key={settings.office.id}
              settings={lockState}
              officeArg={choice.officeArg}
              onChange={setLockView}
            />
          </div>
        </>
      )}
    </>
  );
}

export default DeclarationSettingsPage;
