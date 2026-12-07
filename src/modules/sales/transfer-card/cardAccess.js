import { useAuthContext } from "../../auth/components/AuthContext";
import { useHasRole } from "../../../hooks/useHasRole";

/** Where a card can be used: "Toda la empresa" or "Office · Department · Team". */
export const cardScopeLabel = (card) =>
  [card.office?.name, card.department?.name, card.team?.name]
    .filter(Boolean)
    .join(" · ") || "Toda la empresa";

/**
 * Same rules as the backend: SUPER chooses the business, SUPER and PRINCIPAL
 * the office, and an ADMIN manages only the cards of their own office
 * (business-wide ones are read-only to them).
 */
export function useTransferCardAccess() {
  const { user } = useAuthContext();
  const hasRole = useHasRole();
  const isSuper = hasRole("SUPER");
  const choosesOffice = hasRole("SUPER", "PRINCIPAL");
  const ownOffice = user?.office ?? null;

  const canManage = (card) =>
    choosesOffice || (!!ownOffice?.id && card.office?.id === ownOffice.id);

  return { isSuper, choosesOffice, ownOffice, canManage };
}
