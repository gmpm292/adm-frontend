import { Dropdown } from "primereact/dropdown";
import { FormField } from "../../../components/ui";

/** Desplegable de la tienda (`useOfficeChoice`); no sale si la sesión tiene una. */
export function OfficeSelect({ choice, id = "declaration-office" }) {
  if (choice.ownOffice) return null;
  return (
    <FormField label="Tienda" htmlFor={id}>
      <Dropdown
        inputId={id}
        value={choice.officeId}
        options={choice.offices.map((office) => ({
          label: [office.name, office.business?.name]
            .filter(Boolean)
            .join(" · "),
          value: office.id,
        }))}
        onChange={(e) => choice.setOfficeId(e.value)}
        loading={choice.loading}
        placeholder="Elige la tienda"
        filter={choice.offices.length > 8}
        className="w-full"
      />
    </FormField>
  );
}
