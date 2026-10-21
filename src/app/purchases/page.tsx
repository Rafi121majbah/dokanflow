"use client";

import { useState } from "react";
import Link from "next/link";
import type { FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useShopData } from "@/lib/useShopData";
import { supabase } from "@/lib/supabase";

const paymentMethods = [
  { value: "cash", label: "Cash" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "card", label: "Card" },
  { value: "bank", label: "Bank Transfer" },
  { value: "due", label: "Due / Credit" },
  { value: "other", label: "Other" },
];

function formatBDT(amount: number | string | null | undefined) {
  const parsed = Number(amount ?? 0);
  const safeAmount = Number.isFinite(parsed) ? parsed : 0;

  return (
    "৳ " +
    safeAmount.toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export default function PurchasesPage() {
  const { products, status, errorMessage } = useShopData();

  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedProduct = products.find((p) => p.id === productId);

  const qty = Number(quantity);
  const cost = Number(unitCost);
  const price = Number(sellingPrice);

  const purchaseTotal =
    quantity.trim() !== "" &&
    Number.isSafeInteger(qty) &&
    qty > 0 &&
    unitCost.trim() !== "" &&
    Number.isFinite(cost) &&
    cost >= 0
      ? qty * cost
      : 0;

  function handleProductChange(id: string) {
    setProductId(id);
    setMessage("");
    setError("");

    const product = products.find((p) => p.id === id);

    if (product) {
      setUnitCost(String(Number(product.costPrice ?? 0)));
      setSellingPrice(String(Number(product.sellPrice ?? 0)));
    } else {
      setUnitCost("");
      setSellingPrice("");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!productId) {
      setError("Please select a product.");
      return;
    }

    if (!Number.isSafeInteger(qty) || qty <= 0) {
      setError("Quantity must be a positive whole number.");
      return;
    }

    if (
      unitCost.trim() === "" ||
      sellingPrice.trim() === "" ||
      !Number.isFinite(cost) ||
      !Number.isFinite(price) ||
      cost < 0 ||
      price < 0
    ) {
      setError("Enter valid purchase cost and selling price.");
      return;
    }

    if (
      !Number.isFinite(purchaseTotal) ||
      purchaseTotal > 999999999999.99
    ) {
      setError("Purchase total is too large.");
      return;
    }

    if (supplierName.trim().length > 200 || notes.trim().length > 1000) {
      setError("Supplier name or notes are too long.");
      return;
    }

    setSaving(true);

    try {
      const { data, error: purchaseError } = await supabase.rpc(
        "record_purchase",
        {
          p_product_id: productId,
          p_quantity: qty,
          p_unit_cost: cost,
          p_selling_price: price,
          p_supplier_name: supplierName.trim() || null,
          p_payment_method: paymentMethod,
          p_notes: notes.trim() || null,
        }
      );

      if (purchaseError) {
        throw purchaseError;
      }

      const result = data as {
        success?: boolean;
        new_stock?: number;
        weighted_average_cost?: number;
        purchase_total?: number;
      };

      if (!result?.success) {
        throw new Error("The purchase was not confirmed by the database.");
      }

      setMessage(
        `Purchase saved successfully. New stock: ${
          result.new_stock ?? "updated"
        }. Weighted average cost: ${formatBDT(
          result.weighted_average_cost
        )}.`
      );

      setQuantity("1");
      setSupplierName("");
      setNotes("");

      // Reload inventory data from Supabase after a successful purchase.
      window.location.reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the purchase. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Daily Purchase</h2>
          <p className="mt-1 text-sm text-slate-500">
            Record incoming stock and preserve each batch&apos;s selling price.
          </p>
        </div>

        <Link
          href="/"
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
        >
          ← Dashboard
        </Link>
      </header>

      {status === "loading" && (
        <p className="mb-4 text-sm text-slate-500">Loading products...</p>
      )}

      {status === "error" && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Could not load products: {errorMessage}
        </p>
      )}

      {status === "ready" && products.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="font-semibold">No products available</p>
          <p className="mt-1 text-sm text-slate-600">
            Add a product before recording a purchase.
          </p>
          <Link
            href="/products"
            className="mt-3 inline-block font-medium text-emerald-700 hover:underline"
          >
            Go to Products →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
          <h3 className="mb-6 text-lg font-semibold">Purchase Details</h3>

          {message && (
            <p
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
            >
              {message}
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Select Product *
              </label>

              <select
                required
                value={productId}
                onChange={(event) => handleProductChange(event.target.value)}
                disabled={status !== "ready" || saving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600"
              >
                <option value="">Choose a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} — Current stock: {product.stockQty}
                  </option>
                ))}
              </select>
            </div>

            {selectedProduct && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-medium">{selectedProduct.name}</p>
                <p className="mt-1 text-slate-500">
                  Current stock: {selectedProduct.stockQty} units
                </p>
                <p className="mt-1 text-slate-500">
                  Current average cost: {formatBDT(selectedProduct.costPrice)}
                </p>
                <p className="mt-1 text-slate-500">
                  Current product selling price:{" "}
                  {formatBDT(selectedProduct.sellPrice)}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Quantity *
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={saving}
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Purchase Cost per Unit (৳) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitCost}
                  onChange={(event) => setUnitCost(event.target.value)}
                  disabled={saving}
                  placeholder="e.g. 100"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  New Batch Selling Price per Unit (৳) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={sellingPrice}
                  onChange={(event) => setSellingPrice(event.target.value)}
                  disabled={saving}
                  placeholder="e.g. 120"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600"
                />
                <p className="mt-1 text-xs text-slate-500">
                  This price applies to this new batch, not earlier batches.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Supplier Name
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={supplierName}
                  onChange={(event) => setSupplierName(event.target.value)}
                  disabled={saving}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Payment Method *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  disabled={saving}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600"
                >
                  {paymentMethods.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-medium">
                  Notes
                </label>
                <textarea
                  maxLength={1000}
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  disabled={saving}
                  placeholder="Invoice number or other details (optional)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
              <div>
                <p className="text-sm text-slate-500">Total Purchase Cost</p>
                <p className="mt-1 text-2xl font-bold">
                  {formatBDT(purchaseTotal)}
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  saving || status !== "ready" || products.length === 0
                }
                className="rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving Purchase..." : "Save Purchase"}
              </button>
            </div>
          </form>
        </section>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold">How it works</h3>

          <ul className="mt-4 space-y-4 text-sm text-slate-600">
            <li>
              <span className="font-semibold text-slate-800">1. Stock In</span>
              <p className="mt-1">
                Purchased quantity is added to your current inventory.
              </p>
            </li>

            <li>
              <span className="font-semibold text-slate-800">
                2. Weighted Average Cost
              </span>
              <p className="mt-1">
                The product&apos;s average purchase cost is recalculated for
                inventory valuation.
              </p>
            </li>

            <li>
              <span className="font-semibold text-slate-800">
                3. Batch Selling Price
              </span>
              <p className="mt-1">
                The new batch keeps its own selling price, so earlier batches
                retain their original prices.
              </p>
            </li>

            <li>
              <span className="font-semibold text-slate-800">
                4. Purchase Record
              </span>
              <p className="mt-1">
                The purchase and inventory movement are recorded in the
                database.
              </p>
            </li>
          </ul>

          <Link
            href="/products"
            className="mt-6 inline-block text-sm font-medium text-emerald-700 hover:underline"
          >
            View inventory →
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
