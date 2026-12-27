import { useState } from "react";
import { useMutation } from "@apollo/client";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { SelectButton } from "primereact/selectbutton";
import { Tag } from "primereact/tag";
import { FormField, NoData } from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import {
  REMOVE_TAX_EXEMPTION,
  REMOVE_TAX_EXPENSE,
  REMOVE_TAX_SALARY,
  SAVE_TAX_EXEMPTION,
  SAVE_TAX_EXPENSE,
  SAVE_TAX_SALARY,
} from "../graphql/queries";
import {
  EXPENSE_KIND_LABEL,
  cup,
  dateRangeLabel,
  formatCalendarDay,
  fromCalendarDay,
  toCalendarDay,
} from "../format";
import { ConfigCard, RowActions } from "./ConfigCard";

const day = (value) => (value ? fromCalendarDay(value) : null);
const dayOrNull = (value) => (value ? toCalendarDay(value) : null);

/** Diálogo con un formulario, «Cancelar» y «Guardar». */
function FormDialog({ header, onHide, onSubmit, loading, error, children }) {
  return (
    <Dialog header={header} visible onHide={onHide} className="w-full md:w-30rem" modal>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="flex flex-column gap-3"
      >
        {children}
        {error && <Message severity="error" text={getErrorMessage(error)} className="w-full" />}
        <div className="flex justify-content-end gap-2">
          <Button type="button" label="Cancelar" severity="secondary" onClick={onHide} />
          <Button type="submit" label="Guardar" icon="pi pi-save" loading={loading} />
        </div>
      </form>
    </Dialog>
  );
}

function DateField({ id, label, value, onChange, hint, required }) {
  return (
    <FormField label={label} htmlFor={id} hint={hint} required={required}>
      <Calendar
        inputId={id}
        value={value}
        onChange={(e) => onChange(e.value ?? null)}
        dateFormat="dd/mm/yy"
        showIcon
        showButtonBar
        className="w-full"
      />
    </FormField>
  );
}

/** Quita una fila y recarga; el error se muestra en la tarjeta. */
function useRemove(mutation, refetch, setError) {
  const [remove] = useMutation(mutation);
  return (id) => async () => {
    setError(null);
    try {
      await remove({ variables: { id } });
      await refetch();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };
}

// ---------------------------------------------------------------------------
// Salarios
// ---------------------------------------------------------------------------

function SalaryDialog({ salary, config, officeArg, onHide, onSaved }) {
  const [form, setForm] = useState(() => ({
    workerId: salary?.worker.id ?? null,
    monthlyAmount: salary?.monthlyAmount ?? null,
    fromDate: day(salary?.fromDate),
    toDate: day(salary?.toDate),
    notes: salary?.notes ?? "",
  }));
  const [save, { loading, error }] = useMutation(SAVE_TAX_SALARY);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  return (
    <FormDialog
      header={salary ? `Salario de ${salary.worker.name}` : "Añadir salario"}
      onHide={onHide}
      loading={loading}
      error={error}
      onSubmit={async () => {
        try {
          await save({
            variables: {
              input: {
                ...(salary ? { id: salary.id } : officeArg),
                workerId: form.workerId,
                monthlyAmount: form.monthlyAmount ?? 0,
                fromDate: dayOrNull(form.fromDate),
                toDate: dayOrNull(form.toDate),
                notes: form.notes || null,
              },
            },
          });
          onSaved();
        } catch {
          // Se muestra con `error`
        }
      }}
    >
      <FormField label="Trabajador" htmlFor="salary-worker" required>
        <Dropdown
          inputId="salary-worker"
          value={form.workerId}
          options={config.workers.map((worker) => ({ value: worker.id, label: worker.name }))}
          onChange={(e) => {
            const worker = config.workers.find((w) => w.id === e.value);
            update({
              workerId: e.value,
              // Propone el salario base de su ficha si aún no se puso uno
              monthlyAmount:
                form.monthlyAmount ?? (worker?.baseSalary > 0 ? worker.baseSalary : null),
            });
          }}
          placeholder="Elige el trabajador"
          emptyMessage="Esta tienda no tiene trabajadores"
          filter={config.workers.length > 8}
          className="w-full"
          required
        />
      </FormField>
      <FormField
        label="Salario mensual"
        htmlFor="salary-amount"
        hint="En CUP. Un mes empezado o terminado a medias cuenta solo sus días."
        required
      >
        <InputNumber
          inputId="salary-amount"
          value={form.monthlyAmount}
          onValueChange={(e) => update({ monthlyAmount: e.value })}
          mode="decimal"
          minFractionDigits={2}
          maxFractionDigits={2}
          min={0}
          suffix=" CUP"
          className="w-full"
          required
        />
      </FormField>
      <div className="formgrid grid">
        <div className="col-12 md:col-6">
          <DateField
            id="salary-from"
            label="Desde"
            value={form.fromDate}
            onChange={(fromDate) => update({ fromDate })}
            hint="Vacío: desde siempre."
          />
        </div>
        <div className="col-12 md:col-6">
          <DateField
            id="salary-to"
            label="Hasta"
            value={form.toDate}
            onChange={(toDate) => update({ toDate })}
            hint="Vacío: sin fecha de fin."
          />
        </div>
      </div>
      <FormField label="Nota" htmlFor="salary-notes">
        <InputText
          id="salary-notes"
          value={form.notes}
          onChange={(e) => update({ notes: e.target.value })}
          maxLength={500}
          className="w-full"
        />
      </FormField>
    </FormDialog>
  );
}

export function SalariesTab({ config, officeArg, refetch }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);
  const remove = useRemove(REMOVE_TAX_SALARY, refetch, setError);
  const total = config.salaries
    .filter((s) => !s.toDate || s.toDate >= toCalendarDay(new Date()))
    .reduce((sum, s) => sum + s.monthlyAmount, 0);

  return (
    <ConfigCard
      title="Salarios"
      subTitle="Lo que se declara al mes por cada trabajador de la tienda. Sobre estos importes se calculan la fuerza de trabajo, la seguridad social y las retenciones."
      addLabel="Añadir salario"
      onAdd={() => setEditing({})}
    >
      {error && <Message severity="error" text={error} className="w-full mb-3" />}
      {config.salaries.length === 0 ? (
        <NoData message="Aún no hay salarios: pulsa «Añadir salario»" />
      ) : (
        <DataTable
          value={config.salaries}
          dataKey="id"
          size="small"
          footer={`Salarios vigentes: ${cup(total)} al mes`}
        >
          <Column header="Trabajador" body={(s) => s.worker.name} />
          <Column header="Salario mensual" className="text-right" alignHeader="right" body={(s) => cup(s.monthlyAmount)} />
          <Column header="Vigencia" body={(s) => dateRangeLabel(s.fromDate, s.toDate)} />
          <Column header="Nota" body={(s) => s.notes ?? ""} />
          <Column
            body={(s) => (
              <RowActions
                onEdit={() => setEditing(s)}
                removeMessage={`¿Quitar el salario de ${s.worker.name}? Deja de contar en los cálculos; las liquidaciones guardadas no cambian.`}
                onRemove={remove(s.id)}
              />
            )}
          />
        </DataTable>
      )}
      {editing && (
        <SalaryDialog
          salary={editing.id ? editing : null}
          config={config}
          officeArg={officeArg}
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

// ---------------------------------------------------------------------------
// Gastos fijos
// ---------------------------------------------------------------------------

const KIND_OPTIONS = Object.entries(EXPENSE_KIND_LABEL).map(([value, label]) => ({
  value,
  label,
}));

function ExpenseDialog({ expense, officeArg, onHide, onSaved }) {
  const [form, setForm] = useState(() => ({
    concept: expense?.concept ?? "",
    amount: expense?.amount ?? null,
    kind: expense?.kind ?? "MONTHLY",
    fromDate: day(expense?.fromDate) ?? new Date(),
    toDate: day(expense?.toDate),
    deductible: expense?.deductible ?? true,
    notes: expense?.notes ?? "",
  }));
  const [save, { loading, error }] = useMutation(SAVE_TAX_EXPENSE);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const monthly = form.kind === "MONTHLY";

  return (
    <FormDialog
      header={expense ? `Editar «${expense.concept}»` : "Añadir gasto fijo"}
      onHide={onHide}
      loading={loading}
      error={error}
      onSubmit={async () => {
        try {
          await save({
            variables: {
              input: {
                ...(expense ? { id: expense.id } : officeArg),
                concept: form.concept,
                amount: form.amount ?? 0,
                kind: form.kind,
                fromDate: toCalendarDay(form.fromDate ?? new Date()),
                toDate: monthly ? dayOrNull(form.toDate) : null,
                deductible: form.deductible,
                notes: form.notes || null,
              },
            },
          });
          onSaved();
        } catch {
          // Se muestra con `error`
        }
      }}
    >
      <FormField label="Concepto" htmlFor="expense-concept" required>
        <InputText
          id="expense-concept"
          value={form.concept}
          onChange={(e) => update({ concept: e.target.value })}
          placeholder="Alquiler, electricidad, teléfono…"
          maxLength={120}
          className="w-full"
          required
        />
      </FormField>
      <FormField label="Tipo de gasto" htmlFor="expense-kind">
        <SelectButton
          id="expense-kind"
          value={form.kind}
          options={KIND_OPTIONS}
          onChange={(e) => e.value && update({ kind: e.value })}
          allowEmpty={false}
        />
      </FormField>
      <FormField
        label={monthly ? "Importe al mes" : "Importe"}
        htmlFor="expense-amount"
        hint={monthly ? "En CUP. Un mes a medias cuenta solo sus días." : "En CUP."}
        required
      >
        <InputNumber
          inputId="expense-amount"
          value={form.amount}
          onValueChange={(e) => update({ amount: e.value })}
          mode="decimal"
          minFractionDigits={2}
          maxFractionDigits={2}
          min={0}
          suffix=" CUP"
          className="w-full"
          required
        />
      </FormField>
      <div className="formgrid grid">
        <div className={monthly ? "col-12 md:col-6" : "col-12"}>
          <DateField
            id="expense-from"
            label={monthly ? "Desde" : "Fecha"}
            value={form.fromDate}
            onChange={(fromDate) => update({ fromDate })}
            required
          />
        </div>
        {monthly && (
          <div className="col-12 md:col-6">
            <DateField
              id="expense-to"
              label="Hasta"
              value={form.toDate}
              onChange={(toDate) => update({ toDate })}
              hint="Vacío: sin fecha de fin."
            />
          </div>
        )}
      </div>
      <FormField
        label="Deducible en utilidades"
        htmlFor="expense-deductible"
        hint="Solo los gastos necesarios, contabilizados y con justificante."
      >
        <div className="flex align-items-center gap-2">
          <InputSwitch
            inputId="expense-deductible"
            checked={form.deductible}
            onChange={(e) => update({ deductible: e.value })}
          />
          <span>{form.deductible ? "Sí" : "No"}</span>
        </div>
      </FormField>
      <FormField label="Nota" htmlFor="expense-notes">
        <InputText
          id="expense-notes"
          value={form.notes}
          onChange={(e) => update({ notes: e.target.value })}
          maxLength={500}
          className="w-full"
        />
      </FormField>
    </FormDialog>
  );
}

export function ExpensesTab({ config, officeArg, refetch }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);
  const remove = useRemove(REMOVE_TAX_EXPENSE, refetch, setError);

  return (
    <ConfigCard
      title="Gastos fijos"
      subTitle="Gastos de la tienda que no salen de las ventas. Los deducibles se restan al calcular la utilidad."
      addLabel="Añadir gasto"
      onAdd={() => setEditing({})}
    >
      {error && <Message severity="error" text={error} className="w-full mb-3" />}
      {config.expenses.length === 0 ? (
        <NoData message="Aún no hay gastos fijos: pulsa «Añadir gasto»" />
      ) : (
        <DataTable value={config.expenses} dataKey="id" size="small">
          <Column header="Concepto" body={(e) => e.concept} />
          <Column header="Tipo" body={(e) => EXPENSE_KIND_LABEL[e.kind]} />
          <Column header="Importe" className="text-right" alignHeader="right" body={(e) => cup(e.amount)} />
          <Column
            header="Cuándo"
            body={(e) =>
              e.kind === "ONE_TIME"
                ? `El ${formatCalendarDay(e.fromDate)}`
                : dateRangeLabel(e.fromDate, e.toDate)
            }
          />
          <Column
            header="Deducible"
            body={(e) => (
              <Tag
                value={e.deductible ? "Sí" : "No"}
                severity={e.deductible ? "info" : "secondary"}
              />
            )}
          />
          <Column
            body={(e) => (
              <RowActions
                onEdit={() => setEditing(e)}
                removeMessage={`¿Quitar «${e.concept}»?`}
                onRemove={remove(e.id)}
              />
            )}
          />
        </DataTable>
      )}
      {editing && (
        <ExpenseDialog
          expense={editing.id ? editing : null}
          officeArg={officeArg}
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

// ---------------------------------------------------------------------------
// Exenciones
// ---------------------------------------------------------------------------

function ExemptionDialog({ exemption, taxTypes, officeArg, onHide, onSaved }) {
  const [form, setForm] = useState(() => ({
    taxTypeId: exemption?.taxType.id ?? null,
    fromDate: day(exemption?.fromDate) ?? new Date(),
    toDate: day(exemption?.toDate),
    notes: exemption?.notes ?? "",
  }));
  const [save, { loading, error }] = useMutation(SAVE_TAX_EXEMPTION);
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));

  return (
    <FormDialog
      header={exemption ? "Editar exención" : "Añadir exención"}
      onHide={onHide}
      loading={loading}
      error={error}
      onSubmit={async () => {
        try {
          await save({
            variables: {
              input: {
                ...(exemption ? { id: exemption.id } : officeArg),
                taxTypeId: form.taxTypeId,
                fromDate: toCalendarDay(form.fromDate ?? new Date()),
                toDate: dayOrNull(form.toDate),
                notes: form.notes || null,
              },
            },
          });
          onSaved();
        } catch {
          // Se muestra con `error`
        }
      }}
    >
      <FormField label="Impuesto" htmlFor="exemption-tax" required>
        <Dropdown
          inputId="exemption-tax"
          value={form.taxTypeId}
          options={taxTypes
            .filter((type) => type.base !== "PERSONAL_INCOME")
            .map((type) => ({ value: type.id, label: type.name }))}
          onChange={(e) => update({ taxTypeId: e.value })}
          placeholder="Elige el impuesto"
          className="w-full"
          required
        />
      </FormField>
      <div className="formgrid grid">
        <div className="col-12 md:col-6">
          <DateField
            id="exemption-from"
            label="Desde"
            value={form.fromDate}
            onChange={(fromDate) => update({ fromDate })}
            required
          />
        </div>
        <div className="col-12 md:col-6">
          <DateField
            id="exemption-to"
            label="Hasta"
            value={form.toDate}
            onChange={(toDate) => update({ toDate })}
            hint="Vacío: sin fecha de fin."
          />
        </div>
      </div>
      <FormField label="Motivo" htmlFor="exemption-notes">
        <InputText
          id="exemption-notes"
          value={form.notes}
          onChange={(e) => update({ notes: e.target.value })}
          placeholder="Primeros dos años de actividad, resolución…"
          maxLength={500}
          className="w-full"
        />
      </FormField>
    </FormDialog>
  );
}

export function ExemptionsTab({ config, taxTypes, officeArg, refetch }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);
  const remove = useRemove(REMOVE_TAX_EXEMPTION, refetch, setError);

  return (
    <ConfigCard
      title="Exenciones"
      subTitle="Impuestos que esta tienda no paga entre dos fechas, como la contribución territorial en los primeros años de actividad. En utilidades cuenta el último día del periodo."
      addLabel="Añadir exención"
      onAdd={() => setEditing({})}
    >
      {error && <Message severity="error" text={error} className="w-full mb-3" />}
      {config.exemptions.length === 0 ? (
        <NoData message="Esta tienda no tiene exenciones" />
      ) : (
        <DataTable value={config.exemptions} dataKey="id" size="small">
          <Column header="Impuesto" body={(e) => e.taxType.name} />
          <Column header="Vigencia" body={(e) => dateRangeLabel(e.fromDate, e.toDate)} />
          <Column header="Motivo" body={(e) => e.notes ?? ""} />
          <Column
            body={(e) => (
              <RowActions
                onEdit={() => setEditing(e)}
                removeMessage={`¿Quitar la exención de «${e.taxType.name}»?`}
                onRemove={remove(e.id)}
              />
            )}
          />
        </DataTable>
      )}
      {editing && (
        <ExemptionDialog
          exemption={editing.id ? editing : null}
          taxTypes={taxTypes}
          officeArg={officeArg}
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
