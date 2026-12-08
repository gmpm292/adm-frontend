import React from "react";
import { Routes, Route } from "react-router-dom";
import { CustomerListPage } from "./customer/pages/CustomerListPage";
import { SaleListPage } from "./sale/pages/SaleListPage";
import { SaleDetailListPage } from "./sale-detail/pages/SaleDetailListPage";
import { SalePointPage } from "./integrated-sale/pages/SalePointPage";
import { DeliveryListPage } from "./delivery/pages/DeliveryListPage";
import { TransferCardListPage } from "./transfer-card/pages/TransferCardListPage";
import { DayReportPage } from "./day-report/pages/DayReportPage";

export function SalesModule() {
  return (
    <Routes>
      <Route path="customers" element={<CustomerListPage />} />
      <Route path="sales" element={<SaleListPage />} />
      <Route path="sale-details" element={<SaleDetailListPage />} />
      <Route path="sales/:saleId/details" element={<SaleDetailListPage />} />
      <Route path="integrated-sale" element={<SalePointPage />} />
      <Route path="deliveries" element={<DeliveryListPage />} />
      <Route path="transfer-cards" element={<TransferCardListPage />} />
      <Route path="day-reports" element={<DayReportPage />} />
    </Routes>
  );
}
