import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { FormField, FormSection } from "../../../../components/ui";
import { getErrorMessage } from "../../../../utils/errors";
import { BusinessField } from "../../../company/shared/BusinessField";
import {
  GET_DEPARTMENT_OPTIONS,
  GET_OFFICE_OPTIONS,
} from "../../../company/shared/queries";
import {
  CREATE_TRANSFER_CARD,
  GET_TEAM_OPTIONS,
  UPDATE_TRANSFER_CARD,
} from "../graphql/queries";
import { useTransferCardAccess } from "../cardAccess";

/** Digits only, as the backend stores it. */
const cleanNumber = (value) => value.replace(/[\s-]/g, "");

/**
 * Create or edit (with `card`) a card customers can transfer to. Where it is
 * used goes from the business down: each level left empty means "all of the
 * level above". SUPER chooses the business, SUPER and PRINCIPAL the office;
 * an ADMIN's cards stay in their office.
 */
export function TransferCardForm({ card, onHide, onSaved }) {
  const isEdit = !!card;
  const { isSuper, choosesOffice, ownOffice } = useTransferCardAccess();
  const [form, setForm] = useState({
    businessId: card?.business?.id ?? null,
    officeId: card?.office?.id ?? (choosesOffice ? null : ownOffice?.id),
    departmentId: card?.department?.id ?? null,
    teamId: card?.team?.id ?? null,
    number: card?.number ?? "",
    holder: card?.holder ?? "",
    bank: card?.bank ?? "",
    isFiscalAccount: card?.isFiscalAccount ?? false,
    isActive: card?.isActive ?? true,
  });
  const [submitted, setSubmitted] = useState(false);

  const { data: officeData, loading: loadingOffices } = useQuery(
    GET_OFFICE_OPTIONS,
    { skip: !choosesOffice },
  );
  const { data: departmentData, loading: loadingDepartments } = useQuery(
    GET_DEPARTMENT_OPTIONS,
    { skip: !form.officeId },
  );
  const { data: teamData, loading: loadingTeams } = useQuery(
    GET_TEAM_OPTIONS,
    { skip: !form.departmentId },
  );
  const [createCard, createState] = useMutation(CREATE_TRANSFER_CARD);
  const [updateCard, updateState] = useMutation(UPDATE_TRANSFER_CARD);
  const saving = createState.loading || updateState.loading;
  const error = createState.error ?? updateState.error;

  const offices = choosesOffice
    ? (officeData?.offices?.data ?? []).filter(
        (office) => !isSuper || office.business?.id === form.businessId,
      )
    : ownOffice
      ? [ownOffice]
      : [];
  const departments = (departmentData?.departments?.data ?? []).filter(
    (department) => department.office?.id === form.officeId,
  );
  const teams = (teamData?.teams?.data ?? []).filter(
    (team) => team.department?.id === form.departmentId,
  );

  const number = cleanNumber(form.number);
  const errors = {
    businessId: isSuper && !form.businessId ? "Elige la empresa" : null,
    number: /^\d{12,19}$/.test(number)
      ? null
      : "Escribe el número: entre 12 y 19 dígitos",
    holder: form.holder.trim() ? null : "Escribe el titular",
    bank: form.bank.trim() ? null : "Escribe el banco",
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const shown = (field) => (submitted ? errors[field] : null);

  const set = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));
  // Changing a level empties the ones below it, which belong to the old one.
  const setBusiness = (value) =>
    setForm((current) => ({
      ...current,
      businessId: value,
      officeId: null,
      departmentId: null,
      teamId: null,
    }));
  const setOffice = (value) =>
    setForm((current) => ({
      ...current,
      officeId: value ?? null,
      departmentId: null,
      teamId: null,
    }));
  const setDepartment = (value) =>
    setForm((current) => ({
      ...current,
      departmentId: value ?? null,
      teamId: null,
    }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;

    const values = {
      number,
      holder: form.holder.trim(),
      bank: form.bank.trim(),
      isFiscalAccount: form.isFiscalAccount,
      isActive: form.isActive,
      officeId: form.officeId ?? null,
      departmentId: form.departmentId ?? null,
      teamId: form.teamId ?? null,
      ...(isSuper && { businessId: form.businessId }),
    };
    try {
      if (isEdit) {
        const { data } = await updateCard({
          variables: { input: { id: card.id, ...values } },
        });
        onSaved(data.updateTransferCard, { created: false });
      } else {
        const { data } = await createCard({ variables: { input: values } });
        onSaved(data.createTransferCard, { created: true });
      }
    } catch {
      // The message is shown from `error`
    }
  };

  return (
    <Dialog
      header={isEdit ? "Editar tarjeta" : "Nueva tarjeta"}
      visible
      onHide={onHide}
      className="w-full md:w-30rem"
      closable={!saving}
      modal
    >
      <form onSubmit={handleSubmit} noValidate>
        {error && (
          <Message
            severity="error"
            text={getErrorMessage(error)}
            className="w-full mb-3"
          />
        )}
        <div className="formgrid grid">
          <div className="col-12">
            <FormField
              label="Número"
              htmlFor="card-number"
              required
              error={shown("number")}
            >
              <InputText
                id="card-number"
                value={form.number}
                onChange={(e) => set("number", e.target.value)}
                placeholder="9204 0699 9123 4567"
                inputMode="numeric"
                maxLength={40}
                invalid={!!shown("number")}
                autoFocus
              />
            </FormField>
          </div>
          <div className="col-12">
            <FormField
              label="Titular"
              htmlFor="card-holder"
              required
              error={shown("holder")}
            >
              <InputText
                id="card-holder"
                value={form.holder}
                onChange={(e) => set("holder", e.target.value)}
                maxLength={150}
                invalid={!!shown("holder")}
              />
            </FormField>
          </div>
          <div className="col-12">
            <FormField
              label="Banco"
              htmlFor="card-bank"
              required
              error={shown("bank")}
            >
              <InputText
                id="card-bank"
                value={form.bank}
                onChange={(e) => set("bank", e.target.value)}
                placeholder="Por ejemplo: BANDEC"
                maxLength={100}
                invalid={!!shown("bank")}
              />
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField>
              <div className="flex align-items-center gap-2">
                <Checkbox
                  inputId="card-fiscal"
                  checked={form.isFiscalAccount}
                  onChange={(e) => set("isFiscalAccount", !!e.checked)}
                />
                <label htmlFor="card-fiscal">Cuenta fiscal</label>
              </div>
            </FormField>
          </div>
          <div className="col-12 md:col-6">
            <FormField
              label="Activa"
              htmlFor="card-active"
              hint="Solo las activas se pueden elegir al cobrar"
            >
              <InputSwitch
                inputId="card-active"
                checked={form.isActive}
                onChange={(e) => set("isActive", !!e.value)}
              />
            </FormField>
          </div>
        </div>

        <FormSection
          title="Dónde se usa"
          hint="Cada nivel que dejes vacío incluye todo el nivel de arriba: sin oficina, la usan todas las oficinas de la empresa."
        >
          <div className="formgrid grid">
            {isSuper && (
              <div className="col-12">
                <BusinessField
                  id="card-business"
                  value={form.businessId}
                  onChange={setBusiness}
                  error={shown("businessId")}
                />
              </div>
            )}
            <div className="col-12">
              <FormField label="Oficina" htmlFor="card-office">
                <Dropdown
                  inputId="card-office"
                  value={form.officeId}
                  options={offices}
                  optionLabel="name"
                  optionValue="id"
                  onChange={(e) => setOffice(e.value)}
                  placeholder="Todas las oficinas"
                  emptyMessage="No hay oficinas"
                  loading={loadingOffices}
                  disabled={!choosesOffice || (isSuper && !form.businessId)}
                  showClear={choosesOffice}
                  filter={offices.length > 8}
                />
              </FormField>
            </div>
            <div className="col-12 md:col-6">
              <FormField label="Departamento" htmlFor="card-department">
                <Dropdown
                  inputId="card-department"
                  value={form.departmentId}
                  options={departments}
                  optionLabel="name"
                  optionValue="id"
                  onChange={(e) => setDepartment(e.value)}
                  placeholder={
                    form.officeId ? "Todos" : "Elige antes la oficina"
                  }
                  emptyMessage="Esta oficina no tiene departamentos"
                  loading={loadingDepartments}
                  disabled={!form.officeId}
                  showClear
                />
              </FormField>
            </div>
            <div className="col-12 md:col-6">
              <FormField label="Equipo" htmlFor="card-team">
                <Dropdown
                  inputId="card-team"
                  value={form.teamId}
                  options={teams}
                  optionLabel="name"
                  optionValue="id"
                  onChange={(e) => set("teamId", e.value ?? null)}
                  placeholder={
                    form.departmentId ? "Todos" : "Elige antes el departamento"
                  }
                  emptyMessage="Este departamento no tiene equipos"
                  loading={loadingTeams}
                  disabled={!form.departmentId}
                  showClear
                />
              </FormField>
            </div>
          </div>
        </FormSection>

        <div className="flex justify-content-end gap-2 mt-3">
          <Button
            type="button"
            label="Cancelar"
            severity="secondary"
            onClick={onHide}
            disabled={saving}
          />
          <Button
            type="submit"
            label={isEdit ? "Guardar cambios" : "Guardar tarjeta"}
            loading={saving}
          />
        </div>
      </form>
    </Dialog>
  );
}
