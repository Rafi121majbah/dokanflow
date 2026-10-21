
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { ConfirmDialog } from "./Modal";
import { ProductFormModal } from "./ProductFormModal";
import { useShopData } from "@/lib/useShopData";
import { repository, type StockMovement } from "@/lib/repository";
import {
  formatBDT,
  getErrorMessage,
  grossProfitPerUnit,
  stockStatus,
} from "@/lib/utils";
import type { Product } from "@/lib/types";

type FormTarget =
  | { mode: "create" }
  | { mode: "edit"; product: Product }
  | null;

type StockTarget = {
  product: Product;
  mode: "in" | "out";
} | null;

function StockBadge({ product }: { product: Product }) {
  const status = stockStatus(product);

  if (status === "out") {
    return (
      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
        Out of stock
      </span>
    );
  }

  if (status === "low") {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
        Low stock
      </span>
    );
  }

  return (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
      In stock
    </span>
  );
}

function Profit({ product }: { product: Product }) {
  const profit = grossProfitPerUnit(
    product.costPrice,
    product.sellPrice,
  );

  return (
    <span
      className={
        profit < 0
          ? "font-medium text-red-600"
          : "font-medium text-emerald-700"
      }
    >
      {formatBDT(profit)}
    </span>
  );
}

const actionButton =
  "rounded-lg px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

function BarcodeLabel({ product }: { product: Product }) {
  const barcodeRef = useRef<SVGSVGElement>(null);
  const [barcodeError, setBarcodeError] = useState(false);

  useEffect(() => {
    if (!barcodeRef.current || !product.barcode) {
      setBarcodeError(true);
      return;
    }

    try {
      JsBarcode(barcodeRef.current, product.barcode, {
        format: "CODE128",
        displayValue: false,
        height: 35,
        width: 1.5,
        margin: 0,
      });
      setBarcodeError(false);
    } catch (error) {
      console.error("Barcode generation failed:", error);
      setBarcodeError(true);
    }
  }, [product.barcode]);

  return (
    <div className="barcode-label">
      <p className="barcode-product-name">{product.name}</p>
      <p className="barcode-price">
        Price: {formatBDT(product.sellPrice)}
      </p>

      <svg
        ref={barcodeRef}
        className="barcode-svg"
        role="img"
        aria-label={`Barcode for ${product.name}`}
      />

      <p className="barcode-number">
        {barcodeError ? "Barcode unavailable" : product.barcode}
      </p>
    </div>
  );
}

function StockAdjustmentModal({
  target,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  target: NonNullable<StockTarget>;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (quantity: number, reason: string) => Promise<void>;
}) {
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");

  const isIn = target.mode === "in";
  const parsedQuantity = Number(quantity);
  const validQuantity =
    Number.isSafeInteger(parsedQuantity) && parsedQuantity > 0;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validQuantity) return;

    await onSubmit(
      isIn ? parsedQuantity : -parsedQuantity,
      reason.trim(),
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              {isIn ? "Stock In" : "Stock Out"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {target.product.name} · {target.product.sku}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
        </div>

        <div className="mb-4 rounded-xl bg-slate-50 p-4">
          <p className="text-sm text-slate-500">Current stock</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {target.product.stockQty}
          </p>
        </div>

        <label
          htmlFor="stock-quantity"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Quantity
        </label>
        <input
          id="stock-quantity"
          type="number"
          min="1"
          step="1"
          required
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />

        <label
          htmlFor="stock-reason"
          className="mb-1 block text-sm font-medium text-slate-700"
        >
          Reason
        </label>
        <input
          id="stock-reason"
          type="text"
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={
            isIn
              ? "e.g. New purchase received"
              : "e.g. Damaged or missing items"
          }
          className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />

        <div className="mb-5 rounded-lg border border-slate-200 p-3 text-sm">
          <span className="text-slate-500">
            Expected stock after change:{" "}
          </span>
          <strong className="text-slate-900">
            {validQuantity
              ? target.product.stockQty +
                (isIn ? parsedQuantity : -parsedQuantity)
              : "—"}
          </strong>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !validQuantity}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Confirm adjustment"}
          </button>
        </div>
      </form>
    </div>
  );
}

function StockHistoryPanel({
  history,
  loading,
  error,
  onRefresh,
}: {
  history: StockMovement[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
}) {
  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Stock History
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Your latest 100 recorded stock adjustments
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? "Loading..." : "Refresh history"}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="p-6 text-sm text-slate-500">
          Loading stock history...
        </p>
      ) : history.length === 0 ? (
        <div className="p-8 text-center">
          <p className="font-medium text-slate-700">
            No stock adjustments recorded yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Your adjustments will appear here after the first change.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 text-right font-medium">Previous</th>
                  <th className="px-4 py-3 text-right font-medium">Change</th>
                  <th className="px-4 py-3 text-right font-medium">New stock</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {new Date(item.createdAt).toLocaleString("en-BD")}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {item.productName}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {item.sku}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.previousStock}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold tabular-nums ${
                        item.quantityChange > 0
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {item.quantityChange > 0 ? "+" : ""}
                      {item.quantityChange}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {item.newStock}
                    </td>
                    <td className="max-w-52 px-4 py-3 text-slate-600">
                      {item.reason || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 p-4 md:hidden">
            {history.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.productName}
                    </p>
                    <p className="text-xs text-slate-500">{item.sku}</p>
                  </div>
                  <span
                    className={`font-semibold ${
                      item.quantityChange > 0
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {item.quantityChange > 0 ? "+" : ""}
                    {item.quantityChange}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {new Date(item.createdAt).toLocaleString("en-BD")}
                </p>
                <p className="mt-2 text-sm text-slate-700">
                  Stock: {item.previousStock} → {item.newStock}
                </p>
                {item.reason && (
                  <p className="mt-1 text-sm text-slate-500">
                    Reason: {item.reason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function ProductsView() {
  const {
    products,
    categories,
    status,
    errorMessage,
    saveProduct,
    removeProduct,
  } = useShopData();

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [stockTarget, setStockTarget] = useState<StockTarget>(null);
  const [stockBusy, setStockBusy] = useState(false);
  const [stockError, setStockError] = useState("");

  const [history, setHistory] = useState<StockMovement[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  const [printTarget, setPrintTarget] = useState<Product | null>(null);
  const [labelQuantity, setLabelQuantity] = useState("1");

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const items = await repository.listStockHistory();
      setHistory(items);
    } catch (error) {
      setHistoryError(getErrorMessage(error));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  function categoryLabel(product: Product): string {
    if (!product.categoryId) return "No category";
    return categoryNames.get(product.categoryId) ?? "No category";
  }

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();

    return products.filter((product) => {
      if (categoryFilter === "none" && product.categoryId !== null) {
        return false;
      }

      if (
        categoryFilter !== "all" &&
        categoryFilter !== "none" &&
        product.categoryId !== categoryFilter
      ) {
        return false;
      }

      if (!text) return true;

      return (
        product.name.toLowerCase().includes(text) ||
        product.sku.toLowerCase().includes(text) ||
        (product.barcode ?? "").toLowerCase().includes(text)
      );
    });
  }, [products, query, categoryFilter]);

  const filtersActive = query.trim() !== "" || categoryFilter !== "all";
  const editingProduct =
    formTarget?.mode === "edit" ? formTarget.product : null;

  function clearFilters() {
    setQuery("");
    setCategoryFilter("all");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await removeProduct(deleteTarget.id);
      setDeleteTarget(null);
      await loadHistory();
    } catch (error) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  async function submitStockAdjustment(
    quantityChange: number,
    reason: string,
  ) {
    if (!stockTarget) return;

    setStockBusy(true);
    setStockError("");

    try {
      await repository.adjustStock(
        stockTarget.product.id,
        quantityChange,
        reason,
      );

      setStockTarget(null);
      await loadHistory();

      window.location.reload();
    } catch (error) {
      setStockError(getErrorMessage(error));
    } finally {
      setStockBusy(false);
    }
  }

  function openLabelPrinter(product: Product) {
    if (!product.barcode) {
      window.alert(
        "This product has no barcode. Please check its barcode in the database.",
      );
      return;
    }

    setLabelQuantity("1");
    setPrintTarget(product);
  }

  const parsedLabelQuantity = Number(labelQuantity);
  const validLabelQuantity =
    Number.isSafeInteger(parsedLabelQuantity) &&
    parsedLabelQuantity >= 1 &&
    parsedLabelQuantity <= 500;

  return (
    <>
      <style jsx global>{`
        #barcode-print-area {
          display: none;
        }

        @media print {
          @page {
            size: 50mm 25mm;
            margin: 0;
          }

          body * {
            visibility: hidden !important;
          }

          #barcode-print-area,
          #barcode-print-area * {
            visibility: visible !important;
          }

          #barcode-print-area {
            display: block !important;
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 50mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .barcode-label {
            box-sizing: border-box;
            width: 50mm;
            height: 25mm;
            overflow: hidden;
            padding: 1.5mm;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            page-break-after: always;
            break-after: page;
            color: #000 !important;
            background: #fff !important;
            font-family: Arial, sans-serif;
          }

          .barcode-product-name {
            max-width: 100%;
            overflow: hidden;
            white-space: nowrap;
            font-size: 9pt;
            font-weight: bold;
            margin: 0;
          }

          .barcode-price {
            font-size: 8pt;
            margin: 1mm 0 0;
          }

          .barcode-svg {
            display: block;
            width: 44mm;
            max-height: 10mm;
            margin-top: 1mm;
          }

          .barcode-number {
            font-family: monospace;
            font-size: 7pt;
            margin: 0.5mm 0 0;
          }
        }
      `}</style>

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Products</h2>
          <p className="mt-1 text-sm text-slate-500">
            {status === "ready"
              ? `${products.length} ${
                  products.length === 1 ? "product" : "products"
                } in your shop`
              : "Manage products, stock, prices and profit."}
          </p>
        </div>

        <button
          type="button"
          disabled={status !== "ready"}
          onClick={() => setFormTarget({ mode: "create" })}
          className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          + Add Product
        </button>
      </header>

      {status === "loading" && (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading products...
        </p>
      )}

      {status === "error" && (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
        >
          Could not load products. {errorMessage}
        </p>
      )}

      {status === "ready" && products.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <span className="text-4xl text-slate-300">▦</span>
          <p className="mt-3 font-medium text-slate-600">No products yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Add your first product to start tracking stock.
          </p>
          <button
            type="button"
            onClick={() => setFormTarget({ mode: "create" })}
            className="mt-5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
          >
            + Add Product
          </button>
        </div>
      )}

      {status === "ready" && products.length > 0 && (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="product-search" className="sr-only">
                Search products
              </label>
              <input
                id="product-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, SKU or barcode"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="category-filter"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 sm:w-56"
              >
                <option value="all">All categories</option>
                <option value="none">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
              <p className="font-medium text-slate-600">
                No products match your search
              </p>
              {filtersActive && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 text-sm font-medium text-emerald-700 underline"
                >
                  Clear search and filter
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="mb-2 text-xs text-slate-500" aria-live="polite">
                Showing {filtered.length} of {products.length}
              </p>

              <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Product</th>
                      <th className="px-4 py-3 text-left font-medium">SKU</th>
                      <th className="px-4 py-3 text-left font-medium">Barcode</th>
                      <th className="px-4 py-3 text-right font-medium">Purchase price</th>
                      <th className="px-4 py-3 text-right font-medium">Selling price</th>
                      <th className="px-4 py-3 text-right font-medium">Stock</th>
                      <th className="px-4 py-3 text-right font-medium">Gross profit / unit</th>
                      <th className="px-4 py-3 text-right font-medium">Stock actions</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((product) => (
                      <tr key={product.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{product.name}</p>
                          <p className="text-xs text-slate-500">{categoryLabel(product)}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {product.sku}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs text-slate-600">
                            {product.barcode || "Missing"}
                          </p>
                          <button
                            type="button"
                            onClick={() => openLabelPrinter(product)}
                            className="mt-1 text-xs font-medium text-emerald-700 underline"
                          >
                            Print Label
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatBDT(product.costPrice)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatBDT(product.sellPrice)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <div className="flex items-center justify-end gap-2">
                            <StockBadge product={product} />
                            <span>{product.stockQty}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <Profit product={product} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setStockError("");
                              setStockTarget({ product, mode: "in" });
                            }}
                            className={`${actionButton} text-emerald-700 hover:bg-emerald-50`}
                          >
                            + In
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStockError("");
                              setStockTarget({ product, mode: "out" });
                            }}
                            className={`${actionButton} text-amber-700 hover:bg-amber-50`}
                          >
                            − Out
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            aria-label={`Edit ${product.name}`}
                            onClick={() => setFormTarget({ mode: "edit", product })}
                            className={`${actionButton} text-slate-700 hover:bg-slate-100`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(product);
                            }}
                            className={`${actionButton} text-red-600 hover:bg-red-50`}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="space-y-3 md:hidden">
                {filtered.map((product) => (
                  <li
                    key={product.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{product.name}</p>
                        <p className="text-xs text-slate-500">{categoryLabel(product)}</p>
                        <p className="mt-1 font-mono text-xs text-slate-500">
                          SKU: {product.sku}
                        </p>
                        <p className="mt-1 break-all font-mono text-xs text-slate-500">
                          Barcode: {product.barcode || "Missing"}
                        </p>
                      </div>
                      <StockBadge product={product} />
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Purchase price</dt>
                        <dd>{formatBDT(product.costPrice)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Selling price</dt>
                        <dd>{formatBDT(product.sellPrice)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Stock</dt>
                        <dd>{product.stockQty}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Gross profit / unit</dt>
                        <dd><Profit product={product} /></dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => openLabelPrinter(product)}
                        className={`${actionButton} border border-emerald-200 text-emerald-700`}
                      >
                        Print Label
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStockError("");
                          setStockTarget({ product, mode: "in" });
                        }}
                        className={`${actionButton} border border-emerald-200 text-emerald-700`}
                      >
                        + Stock In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStockError("");
                          setStockTarget({ product, mode: "out" });
                        }}
                        className={`${actionButton} border border-amber-200 text-amber-700`}
                      >
                        − Stock Out
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormTarget({ mode: "edit", product })}
                        className={`${actionButton} border border-slate-300 text-slate-700`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(product);
                        }}
                        className={`${actionButton} border border-red-200 text-red-600`}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <StockHistoryPanel
        history={history}
        loading={historyLoading}
        error={historyError}
        onRefresh={() => void loadHistory()}
      />

      {stockTarget && (
        <StockAdjustmentModal
          target={stockTarget}
          busy={stockBusy}
          error={stockError}
          onClose={() => {
            if (!stockBusy) setStockTarget(null);
          }}
          onSubmit={submitStockAdjustment}
        />
      )}

      {formTarget && (
        <ProductFormModal
          key={editingProduct ? editingProduct.id : "new"}
          product={editingProduct}
          categories={categories}
          onSave={(form) =>
            saveProduct(editingProduct ? editingProduct.id : null, form)
          }
          onClose={() => setFormTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete product?"
          message={`Delete "${deleteTarget.name}" (${deleteTarget.sku})? This cannot be undone.`}
          confirmLabel="Delete product"
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {printTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Print Barcode Labels
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {printTarget.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintTarget(null)}
                className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <label
              htmlFor="label-quantity"
              className="mb-1 mt-5 block text-sm font-medium text-slate-700"
            >
              Number of labels
            </label>
            <input
              id="label-quantity"
              type="number"
              min="1"
              max="500"
              step="1"
              value={labelQuantity}
              onChange={(event) => setLabelQuantity(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900"
            />

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <p>Product: {printTarget.name}</p>
              <p>Selling price: {formatBDT(printTarget.sellPrice)}</p>
              <p className="break-all">Barcode: {printTarget.barcode}</p>
              <p className="mt-1">
                Labels to print: {validLabelQuantity ? parsedLabelQuantity : "—"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Label size: 50 mm × 25 mm
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!validLabelQuantity}
                onClick={() => window.print()}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Print Labels
              </button>
            </div>
          </div>
        </div>
      )}

      {printTarget && validLabelQuantity && (
        <div id="barcode-print-area" aria-hidden="true">
          {Array.from({ length: parsedLabelQuantity }, (_, index) => (
            <BarcodeLabel
              key={`${printTarget.id}-${index}`}
              product={printTarget}
            />
          ))}
        </div>
      )}
    </>
  );
}
