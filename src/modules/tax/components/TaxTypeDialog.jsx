import { useState } from "react";
import { useMutation } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormField } from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { SAVE_TAX_TYPE } from "../graphql/queries";
import {
  BASE_HINT,
  BASE_LABEL,
  PERIODICITY_LABEL,
  fromCalendarDay,
  toCalendarDay,
} from "../format";

const options = (labels) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const DEFAULT_BRACKETS = [
  { upTo: 3260, rate: 0 },
  { upTo: 9510, rate: 3 },
  { upTo: null, rate: 5 },
];

let nextKey = 1;
const withKey = (item) => ({ ...item, key: nextKey++ });

const versionForm = (version) =>
  withKey({
    validFrom: fromCalendarDay(version.validFrom),
    rate: version.rate,
    notes: version.notes ?? "",
    parts: (version.parts ?? []).map(withKey),
    brackets: (version.brackets ?? []).map(withKey),
  });

const formFrom = (type) =>
  type
    ? {
        name: type.name,
        description: type.description ?? "",
        base: type.base,
        periodicity: type.periodicity,
        deductible: type.deductible,
        enabled: type.enabled,
        rates: type.rates.map(versionForm),
      }
    : {
        name: "",
        description: "",
        base: "SALES",
        periodicity: "MONTHLY",
        deductible: true,
        enabled: true,
        rates: [
          versionForm({
            validFrom: toCalendarDay(new Date()),
            rate: 0,
            parts: [],
            brackets: [],
          }),
        ],
      };

/** Lista pequeña editable (partes del tipo o tramos de la escala). */
function SmallList({ items, onChange, render, onAdd, addLabel }) {
  return (
    <div className="flex flex-column gap-2">
      {items.map((item, index) => (
        <div key={item.key} className="flex align-items-center gap-2">
          {render(item, (changes) =>
            onChange(items.map((x, i) => (i === index ? { ...x, ...changes } : x))),
          )}
          <Button
            type="button"
            icon="pi pi-minus"
            rounded
            text
            severity="danger"
            aria-label="Quitar"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <div>
        <Button
          type="button"
          label={addLabel}
          icon="pi pi-plus"
          text
          size="small"
          onClick={onAdd}
        />
      </div>
    </div>
  );
}

/**
 * Crear o editar un tipo de impuesto: sobre qué se aplica y sus tipos por
 * fecha (para que un cambio de ley no altere los periodos anteriores).
 */
export function TaxTypeDialog({ type, onHide, onSaved }) {
  const [form, setForm] = useState(() => formFrom(type));
  const [save, { loading, error }] = useMutation(SAVE_TAX_TYPE);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const updateVersion = (key, changes) =>
    update({
      rates: form.rates.map((v) => (v.key === key ? { ...v, ...changes } : v)),
    });
  const isIncome = form.base === "PERSONAL_INCOME";
  const canDeduct = form.base === "SALES" || form.base === "SALARIES";

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      await save({
        variables: {
          input: {
            ...(type ? { id: type.id } : {}),
            name: form.name,
            description: form.description || null,
            base: form.base,
            periodicity: form.periodicity,
            deductible: canDeduct && form.deductible,
            enabled: form.enabled,
            rates: form.rates.map((v) => ({
              validFrom: toCalendarDay(v.validFrom),
              rate: isIncome ? 0 : (v.rate ?? 0),
              notes: v.notes || null,
              parts: isIncome
                ? null
                : v.parts
                    .filter((p) => p.name.trim())
                    .map((p) => ({ name: p.name, rate: p.rate ?? 0 })),
              brackets: isIncome
                ? v.brackets.map((b) => ({ upTo: b.upTo ?? null, rate: b.rate ?? 0 }))
                : null,
            })),
          },
        },
      });
      onSaved();
    } catch {
      // Se muestra con `error`
    }
  };

  return (
    <Dialog
      header={type ? `Editar «${type.name}»` : "Nuevo impuesto"}
      visible
      onHide={onHide}
      className="ui-dialog--wide"
      modal
    >
      <form onSubmit={handleSave} className="flex flex-column gap-3">
        <div className="formgrid grid">
          <div className="col-12">
            <FormField label="Nombre" htmlFor="tax-name" required>
              <InputText
                id="tax-name"
                value={form.name}
                onChange={(e) => update({ name: e.target.value })}
                maxLength={120}
                className="w-full"
                required
              />
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField
              label="Se aplica sobre"
              htmlFor="tax-base"
              hint={BASE_HINT[form.base]}
              required
            >
              <Dropdown
                inputId="tax-base"
                value={form.base}
                options={options(BASE_LABEL)}
                onChange={(e) => {
                  const base = e.value;
                  update({
                    base,
                    rates:
                      base === "PERSONAL_INCOME"
                        ? form.rates.map((v) => ({
                            ...v,
                            brackets: v.brackets.length
                              ? v.brackets
                              : DEFAULT_BRACKETS.map(withKey),
                          }))
                        : form.rates,
                  });
                }}
                className="w-full"
              />
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField label="Se declara" htmlFor="tax-periodicity">
              <Dropdown
                inputId="tax-periodicity"
                value={form.periodicity}
                options={options(PERIODICITY_LABEL)}
                onChange={(e) => update({ periodicity: e.value })}
                className="w-full"
              />
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField
              label="Deducible en utilidades"
              htmlFor="tax-deductible"
              hint={
                canDeduct
                  ? "Se resta como gasto al calcular la utilidad."
                  : "Las retenciones y el propio impuesto sobre utilidades no se deducen."
              }
            >
              <div className="flex align-items-center gap-2">
                <InputSwitch
                  inputId="tax-deductible"
                  checked={canDeduct && form.deductible}
                  disabled={!canDeduct}
                  onChange={(e) => update({ deductible: e.value })}
                />
                <span>{canDeduct && form.deductible ? "Sí" : "No"}</span>
              </div>
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField label="Activo" htmlFor="tax-enabled" hint="Los inactivos no se calculan.">
              <div className="flex align-items-center gap-2">
                <InputSwitch
                  inputId="tax-enabled"
                  checked={form.enabled}
                  onChange={(e) => update({ enabled: e.value })}
                />
                <span>{form.enabled ? "Sí" : "No"}</span>
              </div>
            </FormField>
          </div>
          <div className="col-12">
            <FormField label="Descripción" htmlFor="tax-description">
              <InputTextarea
                id="tax-description"
                value={form.description}
                onChange={(e) => update({ description: e.target.value })}
                rows={2}
                autoResize
                maxLength={2000}
                className="w-full"
              />
            </FormField>
          </div>
        </div>

        <div>
          <h3 className="mt-0 mb-1 text-base">Tipos por fecha</h3>
          <p className="mt-0 mb-3 text-sm text-color-secondary">
            Cada tipo vale desde su fecha hasta que empieza el siguiente. Cuando
            cambie la ley, añade uno nuevo con su fecha: los periodos anteriores
            se siguen calculando con el de entonces.
          </p>
          <div className="flex flex-column gap-3">
            {form.rates.map((version) => (
              <div key={version.key} className="surface-ground border-round p-3">
                <div className="formgrid grid align-items-end">
                  <div className="col-12 md:col-4">
                    <FormField label="Desde" htmlFor={`tax-from-${version.key}`} required>
                      <Calendar
                        inputId={`tax-from-${version.key}`}
                        value={version.validFrom}
                        onChange={(e) =>
                          e.value && updateVersion(version.key, { validFrom: e.value })
                        }
                        dateFormat="dd/mm/yy"
                        showIcon
                      />
                    </FormField>
                  </div>
                  {!isIncome && (
                    <div className="col-12 md:col-3">
                      <FormField label="Tipo" htmlFor={`tax-rate-${version.key}`} required>
                        <InputNumber
                          inputId={`tax-rate-${version.key}`}
                          value={version.rate}
                          onValueChange={(e) =>
                            updateVersion(version.key, { rate: e.value })
                          }
                          min={0}
                          max={100}
                          maxFractionDigits={4}
                          suffix=" %"
                          className="w-full"
                        />
                      </FormField>
                    </div>
                  )}
                  <div className="col-12 md:col-4">
                    <FormField label="Nota" htmlFor={`tax-note-${version.key}`}>
                      <InputText
                        id={`tax-note-${version.key}`}
                        value={version.notes}
                        onChange={(e) =>
                          updateVersion(version.key, { notes: e.target.value })
                        }
                        placeholder="Norma que lo fija"
                        maxLength={500}
                        className="w-full"
                      />
                    </FormField>
                  </div>
                  <div className="col-12 md:col-1 flex justify-content-end">
                    <Button
                      type="button"
                      icon="pi pi-trash"
                      rounded
                      text
                      severity="danger"
                      aria-label="Quitar este tipo"
                      disabled={form.rates.length === 1}
                      onClick={() =>
                        update({
                          rates: form.rates.filter((v) => v.key !== version.key),
                        })
                      }
                    />
                  </div>
                </div>

                {isIncome ? (
                  <FormField
                    label="Escala mensual"
                    hint="Cada tramo se aplica solo a la parte del salario que cae en él. El último va sin límite."
                  >
                    <SmallList
                      items={version.brackets}
                      onChange={(brackets) => updateVersion(version.key, { brackets })}
                      addLabel="Añadir tramo"
                      onAdd={() =>
                        updateVersion(version.key, {
                          brackets: [...version.brackets, withKey({ upTo: null, rate: 0 })],
                        })
                      }
                      render={(bracket, change) => (
                        <>
                          <span className="text-sm">Hasta</span>
                          <InputNumber
                            value={bracket.upTo}
                            onValueChange={(e) => change({ upTo: e.value })}
                            placeholder="Sin límite"
                            min={0}
                            maxFractionDigits={2}
                            aria-label="Hasta"
                            inputClassName="w-8rem"
                          />
                          <span className="text-sm">CUP:</span>
                          <InputNumber
                            value={bracket.rate}
                            onValueChange={(e) => change({ rate: e.value })}
                            min={0}
                            max={100}
                            maxFractionDigits={4}
                            suffix=" %"
                            aria-label="Tipo del tramo"
                            inputClassName="w-6rem"
                          />
                        </>
                      )}
                    />
                  </FormField>
                ) : (
                  <FormField
                    label="Desglose (opcional)"
                    hint="Partes del tipo a las que va el dinero; deben sumar el tipo."
                  >
                    <SmallList
                      items={version.parts}
                      onChange={(parts) => updateVersion(version.key, { parts })}
                      addLabel="Añadir parte"
                      onAdd={() =>
                        updateVersion(version.key, {
                          parts: [...version.parts, withKey({ name: "", rate: 0 })],
                        })
                      }
                      render={(part, change) => (
                        <>
                          <InputText
                            value={part.name}
                            onChange={(e) => change({ name: e.target.value })}
                            placeholder="Destino"
                            aria-label="Destino"
                            maxLength={80}
                            className="flex-1"
                          />
                          <InputNumber
                            value={part.rate}
                            onValueChange={(e) => change({ rate: e.value })}
                            min={0}
                            max={100}
                            maxFractionDigits={4}
                            suffix=" %"
                            aria-label="Tipo de la parte"
                            inputClassName="w-6rem"
                          />
                        </>
                      )}
                    />
                  </FormField>
                )}
              </div>
            ))}
          </div>
          <Button
            type="button"
            label="Añadir tipo con otra fecha"
            icon="pi pi-plus"
            text
            className="mt-2"
            onClick={() => {
              const last = form.rates[form.rates.length - 1];
              update({
                rates: [
                  ...form.rates,
                  withKey({
                    validFrom: new Date(),
                    rate: last?.rate ?? 0,
                    notes: "",
                    parts: (last?.parts ?? []).map((p) => withKey({ ...p })),
                    brackets: (last?.brackets ?? []).map((b) => withKey({ ...b })),
                  }),
                ],
              });
            }}
          />
        </div>

        {error && <Message severity="error" text={getErrorMessage(error)} className="w-full" />}

        <div className="flex justify-content-end gap-2">
          <Button type="button" label="Cancelar" severity="secondary" onClick={onHide} />
          <Button type="submit" label="Guardar" icon="pi pi-save" loading={loading} />
        </div>
      </form>
    </Dialog>
  );
}
