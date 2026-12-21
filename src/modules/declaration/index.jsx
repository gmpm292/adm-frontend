import { Routes, Route } from "react-router-dom";
import { DeclarationSettingsPage } from "./pages/DeclarationSettingsPage";
import { DeclarationPage } from "./pages/DeclarationPage";
import { ReplenishmentPage } from "./pages/ReplenishmentPage";

/** Declaración fiscal: configuración, declaración del día y reposición */
export function DeclarationModule() {
  return (
    <Routes>
      <Route path="settings" element={<DeclarationSettingsPage />} />
      <Route path="days" element={<DeclarationPage />} />
      <Route path="replenishment" element={<ReplenishmentPage />} />
    </Routes>
  );
}
