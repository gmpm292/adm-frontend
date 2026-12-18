import { gql } from "@apollo/client";

// Coinciden con src/modules/wealth/graphql/wealth.graphql del backend.

const WEALTH_VALUE_FIELDS = `
  costUsd
  saleUsd
  marginUsd
  costCup
  saleCup
  marginCup
  units
  products
  unpricedProducts
`;

export const WEALTH_CURRENT = gql`
  query WealthCurrent($input: WealthFilterInput) {
    wealthCurrent(input: $input) {
      usdRateToCup
      computedAt
      total {
        ${WEALTH_VALUE_FIELDS}
      }
      offices {
        business {
          id
          name
        }
        office {
          id
          name
        }
        value {
          ${WEALTH_VALUE_FIELDS}
        }
      }
    }
  }
`;

const WEALTH_CHANGE_FIELDS = `
  start
  end
  change
  changePercent
  annualizedPercent
`;

export const WEALTH_HISTORY = gql`
  query WealthHistory($input: WealthHistoryInput!) {
    wealthHistory(input: $input) {
      points {
        date
        costUsd
        saleUsd
        marginUsd
        costCup
        saleCup
        usdRateToCup
        estimated
      }
      growth {
        startDate
        endDate
        days
        cost {
          ${WEALTH_CHANGE_FIELDS}
        }
        sale {
          ${WEALTH_CHANGE_FIELDS}
        }
        margin {
          ${WEALTH_CHANGE_FIELDS}
        }
        costCup {
          ${WEALTH_CHANGE_FIELDS}
        }
      }
    }
  }
`;

export const GENERATE_WEALTH_SNAPSHOTS = gql`
  mutation GenerateWealthSnapshots($dateFrom: String!, $dateTo: String!) {
    generateWealthSnapshots(dateFrom: $dateFrom, dateTo: $dateTo)
  }
`;

/** Empresas y oficinas para elegir qué ver */
export const WEALTH_PLACES = gql`
  query WealthPlaces($options: ListOptions) {
    businesses(options: $options) {
      data {
        id
        name
      }
    }
    offices(options: $options) {
      data {
        id
        name
        business {
          id
        }
      }
    }
  }
`;
