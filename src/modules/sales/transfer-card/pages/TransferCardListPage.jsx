import { PageHeader } from "../../../../components/ui";
import { TransferCardTable } from "../components/TransferCardTable";

export function TransferCardListPage() {
  return (
    <>
      <PageHeader
        title="Tarjetas para transferencias"
        subtitle="Las tarjetas a las que los clientes pueden transferir al pagar una venta. Una tarjeta solo de la empresa sirve en todas sus oficinas; con oficina, solo en esa."
      />
      <TransferCardTable />
    </>
  );
}

export default TransferCardListPage;
