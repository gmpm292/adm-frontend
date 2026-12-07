import { gql } from "@apollo/client";

const TRANSFER_CARD_FIELDS = `
  id
  deletedAt
  number
  holder
  bank
  isFiscalAccount
  isActive
  business {
    id
    name
  }
  office {
    id
    name
  }
  department {
    id
    name
  }
  team {
    id
    name
  }
`;

export const GET_TRANSFER_CARDS = gql`
  query TransferCards($options: ListOptions) {
    transferCards(options: $options) {
      totalCount
      data {
        ${TRANSFER_CARD_FIELDS}
      }
    }
  }
`;

export const CREATE_TRANSFER_CARD = gql`
  mutation CreateTransferCard($input: CreateTransferCardInput!) {
    createTransferCard(createTransferCardInput: $input) {
      ${TRANSFER_CARD_FIELDS}
    }
  }
`;

export const UPDATE_TRANSFER_CARD = gql`
  mutation UpdateTransferCard($input: UpdateTransferCardInput!) {
    updateTransferCard(updateTransferCardInput: $input) {
      ${TRANSFER_CARD_FIELDS}
    }
  }
`;

export const REMOVE_TRANSFER_CARDS = gql`
  mutation RemoveTransferCards($ids: [Int!]!) {
    removeTransferCards(ids: $ids) {
      id
    }
  }
`;

export const RESTORE_TRANSFER_CARDS = gql`
  mutation RestoreTransferCards($ids: [Int!]!) {
    restoreTransferCards(ids: $ids)
  }
`;

/** Teams to choose where a card applies, with their department. */
export const GET_TEAM_OPTIONS = gql`
  query TransferCardTeamOptions {
    teams(options: { skip: 0 }) {
      data {
        id
        name
        department {
          id
        }
      }
    }
  }
`;
