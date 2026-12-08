import { useEffect, useMemo, useRef, useState } from "react";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import { Tag } from "primereact/tag";
import { NoData } from "../../../../components/ui";
import { formatMoney, formatNumber } from "../../../statistics/format";

// Por debajo de estas unidades se avisa de que queda poco
const LOW_STOCK = 5;
const ALL_CATEGORIES = 0;
// A hand scanner types a whole code in a few milliseconds and ends with
// Enter; a person types much slower.
const SCANNER_KEY_GAP_MS = 50;
const SCANNER_MIN_LENGTH = 3;

const normalize = (text) =>
  (text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Precio a mostrar: en la moneda elegida o, si no se vende en ella, en la suya */
const priceOf = (product, currency) =>
  product.prices.find((price) => price.currency === currency) ??
  product.prices.find((price) => price.currency === product.baseCurrency) ??
  product.prices[0];

/**
 * Catálogo de la tienda: se busca, se filtra por categoría y cada toque sobre
 * un producto suma una unidad a la venta.
 */
export function ProductCatalog({
  products,
  categories,
  currencies,
  currency,
  onCurrencyChange,
  quantities,
  onAdd,
}) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(ALL_CATEGORIES);

  const visible = useMemo(() => {
    const term = normalize(search.trim());
    // Products without a sale inventory or out of stock are not offered.
    return products.filter(
      (product) =>
        product.stock > 0 &&
        (categoryId === ALL_CATEGORIES || product.categoryId === categoryId) &&
        (!term ||
          normalize(product.name).includes(term) ||
          normalize(product.code).includes(term) ||
          normalize(product.barcode).includes(term)),
    );
  }, [products, search, categoryId]);

  const leftOf = (product) => product.stock - (quantities.get(product.id) ?? 0);

  /** Product whose barcode or code is exactly `text`, if it can be sold. */
  const findByCode = (text) => {
    const term = text.trim().toLowerCase();
    if (!term) return undefined;
    return products.find(
      (product) =>
        product.stock > 0 &&
        (product.barcode?.toLowerCase() === term ||
          product.code?.toLowerCase() === term),
    );
  };

  /**
   * Adds the product with that exact barcode or code. Returns false when
   * there is none or it has no units left, so the caller can show the text.
   */
  const addByCode = (text) => {
    const product = findByCode(text);
    if (!product || leftOf(product) <= 0) return false;
    onAdd(product);
    return true;
  };

  // Enter adds the product whose barcode or code was typed or scanned; with
  // a single result, that one: sirve para vender tecleando
  const handleSearchKeyDown = (event) => {
    if (event.key !== "Enter") return;
    if (addByCode(search)) {
      setSearch("");
      return;
    }
    if (visible.length === 1 && leftOf(visible[0]) > 0) {
      onAdd(visible[0]);
      setSearch("");
    }
  };

  // Scans made while no text box has the focus (after tapping a product,
  // for example) also add the product. With no match the scanned text goes
  // to the search box, so the cashier sees what was read.
  const addByCodeRef = useRef(addByCode);
  addByCodeRef.current = addByCode;
  useEffect(() => {
    let buffer = "";
    let lastKeyAt = 0;
    const handleKeyDown = (event) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      // Not while writing somewhere or with a dialog open (charging).
      if (typing || document.querySelector(".p-dialog-mask")) {
        buffer = "";
        return;
      }
      const now = Date.now();
      if (now - lastKeyAt > SCANNER_KEY_GAP_MS) buffer = "";
      lastKeyAt = now;

      if (event.key === "Enter") {
        if (buffer.length >= SCANNER_MIN_LENGTH) {
          event.preventDefault();
          if (!addByCodeRef.current(buffer)) setSearch(buffer);
        }
        buffer = "";
      } else if (event.key.length === 1) {
        buffer += event.key;
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Leaving the search box for somewhere else on the page clears it on
  // return. Switching browser tab or window does not count as leaving.
  const leftSearch = useRef(false);
  const handleSearchBlur = () => {
    leftSearch.current = document.hasFocus();
  };
  const handleSearchFocus = () => {
    if (leftSearch.current) setSearch("");
    leftSearch.current = false;
  };

  return (
    <section>
      <div className="pos-catalog__filters">
        <IconField iconPosition="left" className="pos-catalog__search">
          <InputIcon className="pi pi-search" />
          <InputText
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            onBlur={handleSearchBlur}
            onFocus={handleSearchFocus}
            placeholder="Buscar o escanear producto"
            aria-label="Buscar producto por nombre, código o código de barras"
            autoFocus
          />
        </IconField>
        {currencies.length > 1 && (
          <SelectButton
            value={currency}
            options={currencies.map((c) => ({ label: c.code, value: c.code }))}
            onChange={(e) => onCurrencyChange(e.value)}
            allowEmpty={false}
            aria-label="Moneda de los precios"
          />
        )}
      </div>

      {categories.length > 1 && (
        <div className="pos-catalog__categories">
          {[{ id: ALL_CATEGORIES, name: "Todas" }, ...categories].map(
            (category) => (
              <button
                key={category.id}
                type="button"
                className={
                  category.id === categoryId
                    ? "pos-chip pos-chip--active"
                    : "pos-chip"
                }
                aria-pressed={category.id === categoryId}
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
              </button>
            ),
          )}
        </div>
      )}

      {visible.length === 0 ? (
        <NoData
          message={
            products.length === 0
              ? "Esta tienda no tiene productos con precio para vender"
              : "Ningún producto coincide con la búsqueda"
          }
        />
      ) : (
        <div className="pos-products">
          {visible.map((product) => {
            const inCart = quantities.get(product.id) ?? 0;
            const left = leftOf(product);
            const price = priceOf(product, currency);

            return (
              <button
                key={product.id}
                type="button"
                className={
                  inCart > 0
                    ? "pos-product pos-product--in-cart"
                    : "pos-product"
                }
                disabled={left <= 0}
                onClick={() => onAdd(product)}
              >
                <span className="pos-product__name">{product.name}</span>
                <span className="pos-product__category">
                  {product.categoryName ?? "Sin categoría"}
                </span>
                <span className="pos-product__price">
                  {formatMoney(price.unitPrice, price.currency)}
                </span>
                <span className="pos-product__foot">
                  {left <= 0 ? (
                    <Tag severity="danger" value="Agotado" />
                  ) : left <= LOW_STOCK ? (
                    <Tag
                      severity="warning"
                      value={left === 1 ? "Queda 1" : `Quedan ${left}`}
                    />
                  ) : (
                    <span>{formatNumber(left)} disponibles</span>
                  )}
                  {inCart > 0 && (
                    <span
                      className="pos-product__count"
                      aria-label={`${inCart} en la venta`}
                    >
                      {inCart}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
