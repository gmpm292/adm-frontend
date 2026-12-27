import { useQuery } from "@apollo/client";
import { Card } from "primereact/card";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Message } from "primereact/message";
import { TabPanel, TabView } from "primereact/tabview";
import { LoadingScreen, PageHeader } from "../../../components/ui";
import { getErrorMessage } from "../../../utils/errors";
import { OfficeSelect } from "../../declaration/components/OfficeSelect";
import { useOfficeChoice } from "../../declaration/hooks/useOfficeChoice";
import { TaxTypesTab } from "../components/TaxTypesTab";
import {
  ExemptionsTab,
  ExpensesTab,
  SalariesTab,
} from "../components/OfficeConfigTabs";
import { GET_TAX_OFFICE_CONFIG, GET_TAX_TYPES } from "../graphql/queries";

/** Lo que se configura por tienda: elige la tienda y muestra la pestaña. */
function OfficeTab({ choice, render }) {
  const { data, loading, error, refetch } = useQuery(GET_TAX_OFFICE_CONFIG, {
    variables: choice.officeArg,
    skip: !choice.ready,
    fetchPolicy: "network-only",
  });
  const { data: typesData } = useQuery(GET_TAX_TYPES);
  const config = data?.taxOfficeConfig;

  return (
    <>
      {!choice.ownOffice && (
        <Card className="mb-3">
          <div className="grid">
            <div className="col-12 md:col-4">
              <OfficeSelect choice={choice} id="tax-office" />
            </div>
          </div>
        </Card>
      )}
      {error ? (
        <Message severity="error" text={getErrorMessage(error)} className="w-full" />
      ) : !config || loading ? (
        <LoadingScreen message="Cargando la configuración..." />
      ) : (
        render({
          config,
          taxTypes: typesData?.taxTypes ?? [],
          officeArg: choice.officeArg,
          refetch,
        })
      )}
    </>
  );
}

/**
 * Configuración › Impuestos: los tipos de impuesto (para todos) y, por
 * tienda, los salarios que se declaran, los gastos fijos y las exenciones.
 */
export function TaxSettingsPage() {
  const choice = useOfficeChoice();

  return (
    <>
      <PageHeader
        title="Configuración de impuestos"
        subtitle="Los tipos de impuesto y, por tienda, los salarios a declarar, los gastos fijos y las exenciones. El cálculo usa esto y lo guardado en Declaración."
      />
      <ConfirmDialog />
      <TabView>
        <TabPanel header="Tipos de impuesto" leftIcon="pi pi-percentage mr-2">
          <TaxTypesTab />
        </TabPanel>
        <TabPanel header="Salarios" leftIcon="pi pi-users mr-2">
          <OfficeTab choice={choice} render={(props) => <SalariesTab {...props} />} />
        </TabPanel>
        <TabPanel header="Gastos fijos" leftIcon="pi pi-wallet mr-2">
          <OfficeTab choice={choice} render={(props) => <ExpensesTab {...props} />} />
        </TabPanel>
        <TabPanel header="Exenciones" leftIcon="pi pi-ban mr-2">
          <OfficeTab choice={choice} render={(props) => <ExemptionsTab {...props} />} />
        </TabPanel>
      </TabView>
    </>
  );
}

export default TaxSettingsPage;
