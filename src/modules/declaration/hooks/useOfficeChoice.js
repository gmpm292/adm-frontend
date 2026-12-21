import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@apollo/client";
import { useAuthContext } from "../../auth/components/AuthContext";
import { GET_OFFICE_OPTIONS } from "../../company/shared/queries";

/**
 * Tienda con la que se trabaja: la de la sesión o, para quien no tiene
 * (Principal, Super), la elegida; empieza por la primera.
 */
export function useOfficeChoice() {
  const { user } = useAuthContext();
  const ownOffice = user?.office ?? null;
  const [officeId, setOfficeId] = useState(ownOffice?.id ?? null);
  const { data, loading } = useQuery(GET_OFFICE_OPTIONS, {
    skip: !!ownOffice,
  });
  const offices = useMemo(() => data?.offices?.data ?? [], [data]);
  useEffect(() => {
    if (!ownOffice && !officeId && offices.length) setOfficeId(offices[0].id);
  }, [ownOffice, officeId, offices]);

  return {
    ownOffice,
    officeId: ownOffice?.id ?? officeId,
    setOfficeId,
    offices,
    loading,
    /** Para las consultas: sin tienda propia se manda la elegida */
    officeArg: ownOffice ? {} : { officeId },
    ready: !!ownOffice || !!officeId,
  };
}
