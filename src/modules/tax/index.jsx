import { Routes, Route } from "react-router-dom";
import { TaxCalculationPage } from "./pages/TaxCalculationPage";
import { TaxSettingsPage } from "./pages/TaxSettingsPage";

/** Impuestos: configuración y cálculo de un periodo */
export function TaxModule() {
  return (
    <Routes>
      <Route path="settings" element={<TaxSettingsPage />} />
      <Route path="calculation" element={<TaxCalculationPage />} />
    </Routes>
  );
}
