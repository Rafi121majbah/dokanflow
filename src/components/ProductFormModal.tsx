"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Modal } from "./Modal";
import { formatBDT, getErrorMessage, grossProfitPerUnit } from "@/lib/utils";
import {
  NEW_CATEGORY,
  parseMoney,
  validateProductForm,
  type FormErrors,
  type FormValues,
  type ParsedForm,
} from "@/lib/validation";
import type { Category, Product } from "@/lib/types";

type Props = {
  product: Product | null; // null = adding a new product
  categories: Category[];
  onSave: (form: ParsedForm) => Promise<void>;
  onClose: () => void;
};

const emptyValues: FormValues = {
  name: "",
  categoryChoice: "",
  newCategoryName: "",
  costPrice: "",
  sellPrice: "",
  stockQty: "0",
  lowStockLevel: "5",
};

function valuesFromProduct(product: Product): FormValues {
  return {
    name: product.name,
    categoryChoice: product.categoryId ?? "",
    newCategoryName: "",
    costPrice: String(product.costPrice),
    sellPrice: String(product.sellPrice),
    stockQty: String(product.stockQty),
    lowStockLevel: String(product.lowStockLevel),
  };
}

function inputClass(hasError: boolean, money = false): string {
  return [
    "w-full rounded-lg border bg-white py-2.5 text-sm text-slate-900",
    "placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600",
    money ? "pl-8 pr-3" : "px-3",
    hasError ? "border-red-400" : "border-slate-300",
  ].join(" ");
}

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
};

function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function ProductFormModal({ product, categories, onSave, onClose }: Props) {
  const uid = useId();
  const fieldId = (name: keyof FormValues) => `${uid}-${name}`;

  const [values, setValues] = useState<FormValues>(() =>
    product ? valuesFromProduct(product) : emptyValues
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const isEdit = product !== null;

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }

  function describedBy(name: keyof FormValues, hasHint = false): string | undefined {
    if (errors[name]) return `${fieldId(name)}-error`;
    if (hasHint) return `${fieldId(name)}-hint`;
    return undefined;
  }

  // Live preview of gross profit per unit while typing.
  const cost = parseMoney(values.costPrice, "purchase price");
  const sell = parseMoney(values.sellPrice, "selling price");
  const profitPreview = cost.ok && sell.ok ? grossProfitPerUnit(cost.value, sell.value) : null;

  function requestClose() {
    if (!saving) onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSubmitError("");

    const result = validateProductForm(values);
    setErrors(result.errors);
    if (!result.data) return;

    setSaving(true);
    try {
      await onSave(result.data);
      onClose(); // success: the parent closes this window
    } catch (error) {
      setSubmitError(getErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? "Edit product" : "Add product"} onClose={requestClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field id={fieldId("name")} label="Product name" error={errors.name}>
          <input
            id={fieldId("name")}
            type="text"
            autoFocus
            maxLength={120}
            value={values.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g. Miniket Rice 5kg"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy("name")}
            className={inputClass(Boolean(errors.name))}
          />
        </Field>

        <Field id={fieldId("categoryChoice")} label="Category">
          <select
            id={fieldId("categoryChoice")}
            value={values.categoryChoice}
            onChange={(e) => setField("categoryChoice", e.target.value)}
            className={inputClass(false)}
          >
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
            <option value={NEW_CATEGORY}>+ Add new category...</option>
          </select>
        </Field>

        {values.categoryChoice === NEW_CATEGORY && (
          <Field
            id={fieldId("newCategoryName")}
            label="New category name"
            error={errors.newCategoryName}
          >
            <input
              id={fieldId("newCategoryName")}
              type="text"
              maxLength={50}
              value={values.newCategoryName}
              onChange={(e) => setField("newCategoryName", e.target.value)}
              placeholder="e.g. Frozen Food"
              aria-invalid={errors.newCategoryName ? true : undefined}
              aria-describedby={describedBy("newCategoryName")}
              className={inputClass(Boolean(errors.newCategoryName))}
            />
          </Field>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id={fieldId("costPrice")}
            label="Purchase price (BDT)"
            error={errors.costPrice}
          >
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                ৳
              </span>
              <input
                id={fieldId("costPrice")}
                type="text"
                inputMode="decimal"
                value={values.costPrice}
                onChange={(e) => setField("costPrice", e.target.value)}
                placeholder="0.00"
                aria-invalid={errors.costPrice ? true : undefined}
                aria-describedby={describedBy("costPrice")}
                className={inputClass(Boolean(errors.costPrice), true)}
              />
            </div>
          </Field>

          <Field
            id={fieldId("sellPrice")}
            label="Selling price (BDT)"
            error={errors.sellPrice}
          >
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                ৳
              </span>
              <input
                id={fieldId("sellPrice")}
                type="text"
                inputMode="decimal"
                value={values.sellPrice}
                onChange={(e) => setField("sellPrice", e.target.value)}
                placeholder="0.00"
                aria-invalid={errors.sellPrice ? true : undefined}
                aria-describedby={describedBy("sellPrice")}
                className={inputClass(Boolean(errors.sellPrice), true)}
              />
            </div>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            id={fieldId("stockQty")}
            label={isEdit ? "Stock quantity" : "Initial stock quantity"}
            error={errors.stockQty}
          >
            <input
              id={fieldId("stockQty")}
              type="text"
              inputMode="numeric"
              value={values.stockQty}
              onChange={(e) => setField("stockQty", e.target.value)}
              aria-invalid={errors.stockQty ? true : undefined}
              aria-describedby={describedBy("stockQty")}
              className={inputClass(Boolean(errors.stockQty))}
            />
          </Field>

          <Field
            id={fieldId("lowStockLevel")}
            label="Low-stock threshold"
            error={errors.lowStockLevel}
            hint="Warn when stock is at or below this number."
          >
            <input
              id={fieldId("lowStockLevel")}
              type="text"
              inputMode="numeric"
              value={values.lowStockLevel}
              onChange={(e) => setField("lowStockLevel", e.target.value)}
              aria-invalid={errors.lowStockLevel ? true : undefined}
              aria-describedby={describedBy("lowStockLevel", true)}
              className={inputClass(Boolean(errors.lowStockLevel))}
            />
          </Field>
        </div>

        <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
          <p className="text-slate-500">Gross profit per unit (selling price minus purchase price)</p>
          {profitPreview === null ? (
            <p className="mt-1 text-slate-400">Enter both prices to see it.</p>
          ) : (
            <>
              <p
                className={`mt-1 text-lg font-bold ${
                  profitPreview < 0 ? "text-red-600" : "text-emerald-700"
                }`}
              >
                {formatBDT(profitPreview)}
              </p>
              {profitPreview < 0 && (
                <p className="mt-1 text-xs text-red-600">
                  The selling price is below the purchase price, so you lose money on each unit.
                </p>
              )}
            </>
          )}
        </div>

        {isEdit && product && (
          <p className="text-xs text-slate-500">
            SKU <span className="font-mono text-slate-700">{product.sku}</span> is set
            automatically and cannot be changed.
          </p>
        )}

        {submitError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
          >
            {saving ? "Saving..." : isEdit ? "Save changes" : "Save product"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
