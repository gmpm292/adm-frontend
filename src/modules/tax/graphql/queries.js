import { gql } from "@apollo/client";

// Deben coincidir con src/modules/tax/graphql/tax.graphql del backend.

const RATE_VERSION_FIELDS = gql`
  fragment TaxRateVersionFields on TaxRateVersion {
    validFrom
    rate
    notes
    parts {
      name
      rate
    }
    brackets {
      upTo
      rate
    }
  }
`;

const TAX_TYPE_FIELDS = gql`
  fragment TaxTypeFields on TaxType {
    id
    name
    description
    base
    periodicity
    deductible
    enabled
    sortOrder
    rates {
      ...TaxRateVersionFields
    }
  }
  ${RATE_VERSION_FIELDS}
`;

export const GET_TAX_TYPES = gql`
  query TaxTypes {
    taxTypes {
      ...TaxTypeFields
    }
  }
  ${TAX_TYPE_FIELDS}
`;

export const SAVE_TAX_TYPE = gql`
  mutation SaveTaxType($input: SaveTaxTypeInput!) {
    saveTaxType(input: $input) {
      ...TaxTypeFields
    }
  }
  ${TAX_TYPE_FIELDS}
`;

export const REMOVE_TAX_TYPE = gql`
  mutation RemoveTaxType($id: Int!) {
    removeTaxType(id: $id)
  }
`;

export const GET_TAX_OFFICE_CONFIG = gql`
  query TaxOfficeConfig($officeId: Int) {
    taxOfficeConfig(officeId: $officeId) {
      office {
        id
        name
      }
      workers {
        id
        name
        baseSalary
      }
      salaries {
        id
        worker {
          id
          name
        }
        monthlyAmount
        fromDate
        toDate
        notes
      }
      expenses {
        id
        concept
        amount
        kind
        fromDate
        toDate
        deductible
        notes
      }
      exemptions {
        id
        taxType {
          id
          name
        }
        fromDate
        toDate
        notes
      }
    }
  }
`;

export const SAVE_TAX_SALARY = gql`
  mutation SaveTaxSalary($input: SaveTaxSalaryInput!) {
    saveTaxSalary(input: $input) {
      id
    }
  }
`;

export const REMOVE_TAX_SALARY = gql`
  mutation RemoveTaxSalary($id: Int!) {
    removeTaxSalary(id: $id)
  }
`;

export const SAVE_TAX_EXPENSE = gql`
  mutation SaveTaxExpense($input: SaveTaxExpenseInput!) {
    saveTaxExpense(input: $input) {
      id
    }
  }
`;

export const REMOVE_TAX_EXPENSE = gql`
  mutation RemoveTaxExpense($id: Int!) {
    removeTaxExpense(id: $id)
  }
`;

export const SAVE_TAX_EXEMPTION = gql`
  mutation SaveTaxExemption($input: SaveTaxExemptionInput!) {
    saveTaxExemption(input: $input) {
      id
    }
  }
`;

export const REMOVE_TAX_EXEMPTION = gql`
  mutation RemoveTaxExemption($id: Int!) {
    removeTaxExemption(id: $id)
  }
`;

const CALCULATION_FIELDS = gql`
  fragment TaxCalculationFields on TaxCalculation {
    scope
    business {
      id
      name
    }
    office {
      id
      name
    }
    fromDate
    toDate
    periodKind
    summary {
      declaredSales
      declaredDays
      cost
      salaries
      expenses
      deductibleExpenses
    }
    taxes {
      taxTypeId
      name
      base
      periodicity
      deductible
      withheld
      baseAmount
      exemptBase
      amount
      rates {
        fromDate
        toDate
        rate
      }
      parts {
        name
        rate
        amount
      }
    }
    profit {
      taxTypeId
      name
      income
      cost
      salaries
      taxes
      expenses
      taxable
      exemptTaxable
      rate
      tax
      paymentsOnAccount
      toPay
    }
    withholdings {
      taxTypeId
      office {
        id
        name
      }
      workerId
      worker
      salary
      amount
      months {
        month
        salary
        amount
      }
    }
    offices {
      office {
        id
        name
      }
      declaredSales
      declaredDays
      missingDays
      cost
      salaries
      expenses
      deductibleExpenses
      withheld
      taxes {
        taxTypeId
        name
        baseAmount
        amount
      }
      profit {
        taxable
        exempt
        tax
      }
    }
    totalCompany
    totalWithheld
    total
    warnings
    savedSettlementId
  }
`;

export const GET_TAX_CALCULATION = gql`
  query TaxCalculation($input: TaxCalculationInput!) {
    taxCalculation(input: $input) {
      ...TaxCalculationFields
    }
  }
  ${CALCULATION_FIELDS}
`;

const SETTLEMENT_FIELDS = gql`
  fragment TaxSettlementFields on TaxSettlement {
    id
    scope
    business {
      id
      name
    }
    office {
      id
      name
    }
    periodKind
    fromDate
    toDate
    totalCompany
    totalWithheld
    total
    profitTax
    locked
    lockedAt
    lockedBy {
      id
      name
    }
    notes
    createdAt
    createdBy {
      id
      name
    }
  }
`;

export const GET_TAX_SETTLEMENTS = gql`
  query TaxSettlements($input: TaxSettlementsInput!) {
    taxSettlements(input: $input) {
      ...TaxSettlementFields
    }
  }
  ${SETTLEMENT_FIELDS}
`;

export const GET_TAX_SETTLEMENT = gql`
  query TaxSettlement($id: Int!) {
    taxSettlement(id: $id) {
      ...TaxSettlementFields
      result {
        ...TaxCalculationFields
      }
    }
  }
  ${SETTLEMENT_FIELDS}
  ${CALCULATION_FIELDS}
`;

export const SAVE_TAX_SETTLEMENT = gql`
  mutation SaveTaxSettlement($input: SaveTaxSettlementInput!) {
    saveTaxSettlement(input: $input) {
      id
    }
  }
`;

export const REMOVE_TAX_SETTLEMENT = gql`
  mutation RemoveTaxSettlement($id: Int!) {
    removeTaxSettlement(id: $id)
  }
`;

export const LOCK_TAX_SETTLEMENT = gql`
  mutation LockTaxSettlement($id: Int!, $locked: Boolean!) {
    lockTaxSettlement(id: $id, locked: $locked) {
      id
      locked
      lockedAt
      lockedBy {
        id
        name
      }
    }
  }
`;
