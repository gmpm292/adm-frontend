import { gql } from "@apollo/client";

/* --- Configuración --------------------------------------------------------- */

const SETTINGS_FIELDS = `
  office {
    id
    name
  }
  saved
  enabled
  percentage
  startDate
  lockedUntil
  lockedAt
  lockedBy {
    id
    name
  }
  cards {
    id
    number
    holder
    bank
    isFiscalAccount
    isActive
    selected
  }
  inventories {
    inventoryId
    productId
    product
    code
    location
    currentStock
    participates
    replenishable
  }
`;

export const GET_DECLARATION_SETTINGS = gql`
  query DeclarationSettings($officeId: Int) {
    declarationSettings(officeId: $officeId) {
      ${SETTINGS_FIELDS}
    }
  }
`;

export const SAVE_DECLARATION_SETTINGS = gql`
  mutation SaveDeclarationSettings($input: SaveDeclarationSettingsInput!) {
    saveDeclarationSettings(input: $input) {
      ${SETTINGS_FIELDS}
    }
  }
`;

/** Lo justo para saber desde cuándo se declara y hasta cuándo está bloqueado */
export const GET_DECLARATION_LOCK = gql`
  query DeclarationLock($officeId: Int) {
    declarationSettings(officeId: $officeId) {
      office {
        id
        name
      }
      saved
      startDate
      lockedUntil
    }
  }
`;

export const LOCK_DECLARATIONS = gql`
  mutation LockDeclarations($input: LockDeclarationsInput!) {
    lockDeclarations(input: $input) {
      ${SETTINGS_FIELDS}
    }
  }
`;

/* --- Declaración ----------------------------------------------------------- */

const DECLARATION_FIELDS = `
  percentage
  totalSales
  dayTarget
  carry
  target
  participatesInCompensation
  declaredAmount
  fiscalAmount
  cashAmount
  rates {
    currency
    rate
  }
  alerts {
    code
    message
    saleId
  }
  sales {
    saleId
    invoiceNumber
    soldAt
    kind
    currency
    rate
    saleAmount
    amount
    fiscalAmount
    cashAmount
    partial
    fiscalCards {
      cardId
      number
      holder
      bank
      amount
    }
    lines {
      saleId
      detailId
      productId
      product
      code
      inventoryId
      quantity
      unitPrice
      amount
      reason
    }
    replacedLines {
      detailId
      product
      code
      quantity
      amount
    }
  }
  inventories {
    inventoryId
    productId
    product
    code
    soldQuantity
    declaredQuantity
    replenishable
  }
`;

/** La declaración calculada ahora, antes de guardarla */
export const GET_DECLARATION_PREVIEW = gql`
  query DeclarationPreview($input: DeclarationInput!) {
    declarationPreview(input: $input) {
      office {
        id
        name
      }
      date
      fiscalCardIds
      ${DECLARATION_FIELDS}
      undeclaredSales {
        saleId
        invoiceNumber
        soldAt
        amount
        paymentMethods
      }
      savedDeclarationId
      locked
    }
  }
`;

export const GET_DECLARATIONS = gql`
  query Declarations($options: ListOptions) {
    declarations(options: $options) {
      totalCount
      data {
        id
        createdAt
        declarationDate
        percentage
        totalSales
        target
        participatesInCompensation
        declaredAmount
        fiscalAmount
        isAutomatic
        alerts {
          code
        }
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

export const GET_DECLARATION = gql`
  query Declaration($id: Int!) {
    declaration(id: $id) {
      id
      createdAt
      declarationDate
      isAutomatic
      notes
      office {
        id
        name
      }
      createdBy {
        id
        name
        lastName
      }
      ${DECLARATION_FIELDS}
    }
  }
`;

export const CREATE_DECLARATION = gql`
  mutation CreateDeclaration($input: CreateDeclarationInput!) {
    createDeclaration(input: $input) {
      id
    }
  }
`;

export const REDO_DECLARATIONS = gql`
  mutation RedoDeclarations($input: RedoDeclarationsInput!) {
    redoDeclarations(input: $input) {
      date
      previousDeclaredAmount
      previousCarry
      declaration {
        id
        declaredAmount
        carry
        target
      }
    }
  }
`;

export const REMOVE_DECLARATIONS = gql`
  mutation RemoveDeclarations($ids: [Int!]!) {
    removeDeclarations(ids: $ids) {
      id
    }
  }
`;

/* --- Reposición ------------------------------------------------------------ */

export const GET_REPLENISHMENT_STATUS = gql`
  query ReplenishmentStatus($officeId: Int) {
    replenishmentStatus(officeId: $officeId) {
      office {
        id
        name
      }
      startDate
      declarationsCount
      lastDeclarationDate
      lines {
        inventoryId
        productId
        product
        code
        location
        replenishable
        saleStock
        soldQuantity
        declaredQuantity
        undeclaredQuantity
        replenishedQuantity
        pendingQuantity
        warehouseStock
        targetWarehouseStock
        warehouses {
          inventoryId
          location
          currentStock
        }
      }
    }
  }
`;

export const GET_REPLENISHMENTS = gql`
  query Replenishments($options: ListOptions) {
    replenishments(options: $options) {
      totalCount
      data {
        id
        createdAt
        quantity
        notes
        office {
          id
          name
        }
        inventory {
          id
          product {
            id
            name
          }
        }
        warehouseInventory {
          id
          location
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

export const CREATE_REPLENISHMENT = gql`
  mutation CreateReplenishment($input: CreateReplenishmentInput!) {
    createReplenishment(input: $input) {
      id
      quantity
    }
  }
`;
