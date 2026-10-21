import type { ProductInput } from "./types";

// Special dropdown value meaning "the user wants to type a new category".
export const NEW_CATEGORY = "__new__";

export const LIMITS = {
  nameLength: 100,
  categoryLength: 40,
} as const;

// Raw text exactly as typed in the form.
export type FormValues = {
  name: string;
  categoryChoice: string; // "" = none, NEW_CATEGORY = create new, otherwise a category id
  newCategoryName: string;
  costPrice: string;
  sellPrice: string;
  stockQty: string;
  lowStockLevel: string;
};

export type FormErrors = Partial<Record<keyof FormValues, string>>;

// Cleaned, validated values ready to save.
export type ParsedForm = {
  name: string;
  categoryChoice: string;
  newCategoryName: string;
  costPrice: number;
  sellPrice: number;
  stockQty: number;
  lowStockLevel: number;
};

type ParseResult = { ok: true; value: number } | { ok: false; error: string };

// Trims spaces, removes thousands commas, and converts Bengali digits (০-৯) to 0-9
// so shop owners can type numbers either way.
function normalizeNumberText(raw: string): string {
  return raw
    .trim()
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/,/g, "");
}

export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

// Money: non-negative, up to 2 decimal places (paisa), up to 9 digits before the point.
export function parseMoney(raw: string, label: string): ParseResult {
  const text = normalizeNumberText(raw);
  if (text === "") return { ok: false, error: `Enter the ${label}.` };
  if (text.startsWith("-")) {
    return { ok: false, error: `The ${label} cannot be negative.` };
  }
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) {
    return {
      ok: false,
      error: `Enter the ${label} as a number, like 120 or 120.50.`,
    };
  }
  return { ok: true, value: Number(text) };
}

// Quantities: whole numbers only, non-negative.
export function parseWholeNumber(raw: string, label: string): ParseResult {
  const text = normalizeNumberText(raw);
  if (text === "") return { ok: false, error: `Enter the ${label}.` };
  if (text.startsWith("-")) {
    return { ok: false, error: `The ${label} cannot be negative.` };
  }
  if (!/^\d{1,7}$/.test(text)) {
    return { ok: false, error: `The ${label} must be a whole number, like 10.` };
  }
  return { ok: true, value: Number(text) };
}

export function validateProductForm(values: FormValues): {
  errors: FormErrors;
  data: ParsedForm | null;
} {
  const errors: FormErrors = {};

  const name = cleanName(values.name);
  if (!name) errors.name = "Enter the product name.";
  else if (name.length > LIMITS.nameLength) {
    errors.name = `Keep the name to ${LIMITS.nameLength} characters or fewer.`;
  }

  let newCategoryName = "";
  if (values.categoryChoice === NEW_CATEGORY) {
    newCategoryName = cleanName(values.newCategoryName);
    if (!newCategoryName) {
      errors.newCategoryName = "Enter a name for the new category.";
    } else if (newCategoryName.length > LIMITS.categoryLength) {
      errors.newCategoryName = `Keep the category name to ${LIMITS.categoryLength} characters or fewer.`;
    }
  }

  const cost = parseMoney(values.costPrice, "purchase price");
  if (!cost.ok) errors.costPrice = cost.error;

  const sell = parseMoney(values.sellPrice, "selling price");
  if (!sell.ok) errors.sellPrice = sell.error;

  const stock = parseWholeNumber(values.stockQty, "stock quantity");
  if (!stock.ok) errors.stockQty = stock.error;

  const low = parseWholeNumber(values.lowStockLevel, "low-stock threshold");
  if (!low.ok) errors.lowStockLevel = low.error;

  if (
    Object.keys(errors).length > 0 ||
    !cost.ok ||
    !sell.ok ||
    !stock.ok ||
    !low.ok
  ) {
    return { errors, data: null };
  }

  return {
    errors,
    data: {
      name,
      categoryChoice: values.categoryChoice,
      newCategoryName,
      costPrice: cost.value,
      sellPrice: sell.value,
      stockQty: stock.value,
      lowStockLevel: low.value,
    },
  };
}

// Second line of defence: the storage layer re-checks everything, so bad data
// can never be saved even if a screen forgets to validate. Supabase will get
// the same protection from database CHECK constraints.
export function assertValidProductInput(input: ProductInput): void {
  const name = cleanName(input.name);
  if (!name || name.length > LIMITS.nameLength) {
    throw new Error("Invalid product name.");
  }
  const prices: Array<[string, number]> = [
    ["purchase price", input.costPrice],
    ["selling price", input.sellPrice],
  ];
  for (const [label, value] of prices) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`Invalid ${label}.`);
    }
  }
  const counts: Array<[string, number]> = [
    ["stock quantity", input.stockQty],
    ["low-stock threshold", input.lowStockLevel],
  ];
  for (const [label, value] of counts) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`Invalid ${label}.`);
    }
  }
}
