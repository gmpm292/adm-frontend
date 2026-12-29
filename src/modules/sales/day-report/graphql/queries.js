import { gql } from "@apollo/client";

const SUMMARY_FIELDS = `
  revenue
  salesCount
  refundedAmount
  cash {
    amount
    salesCount
  }
  transfer {
    amount
    salesCount
  }
  transferCards {
    cardId
    number
    holder
    bank
    isFiscalAccount
    amount
    salesCount
  }
  other {
    amount
    salesCount
  }
`;

const LINE_FIELDS = `
  inventoryId
  productId
  code
  category
  location
  product
  unit
  unitPrice
  openingStock
  soldQuantity
  amount
  closingStock
  expectedStock
  counted
  difference
`;

/** The report computed now, before saving it */
export const GET_DAY_REPORT_PREVIEW = gql`
  query DayReportPreview($input: DayReportInput!) {
    dayReportPreview(input: $input) {
      office {
        id
        name
      }
      date
      moment
      inventoryKind
      currency
      currencies
      summary {
        ${SUMMARY_FIELDS}
      }
      lines {
        ${LINE_FIELDS}
      }
      savedReportId
    }
  }
`;

export const GET_DAY_REPORTS = gql`
  query DayReports($options: ListOptions) {
    dayReports(options: $options) {
      totalCount
      data {
        id
        reportDate
        moment
        inventoryKind
        currency
        createdAt
        office {
          id
          name
        }
        createdBy {
          id
          name
          lastName
        }
      }
    }
  }
`;

export const GET_DAY_REPORT = gql`
  query DayReport($id: Int!) {
    dayReport(id: $id) {
      id
      reportDate
      moment
      inventoryKind
      currency
      notes
      createdAt
      office {
        id
        name
      }
      createdBy {
        id
        name
        lastName
      }
      summary {
        ${SUMMARY_FIELDS}
      }
      lines {
        ${LINE_FIELDS}
      }
    }
  }
`;

export const CREATE_DAY_REPORT = gql`
  mutation CreateDayReport($input: CreateDayReportInput!) {
    createDayReport(input: $input) {
      id
    }
  }
`;

export const REMOVE_DAY_REPORTS = gql`
  mutation RemoveDayReports($ids: [Int!]!) {
    removeDayReports(ids: $ids) {
      id
    }
  }
`;

export const REFRESH_DAY_REPORT_SUMMARY = gql`
  mutation RefreshDayReportSummary($id: Int!) {
    refreshDayReportSummary(id: $id) {
      id
      updatedAt
    }
  }
`;
