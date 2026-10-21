import type { Product } from "./types";

// Bangladesh groups digits in lakh/crore (1,00,000), which the "en-IN" format matches.
const bdtNumber = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBDT(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}৳ ${bdtNumber.format(Math.abs(amount))}`;
}

// Gross profit per unit = selling price - purchase price.
// This is NOT net profit: it ignores rent, salaries, electricity and other expenses.
// We calculate in whole paisa (integers) to avoid floating-point errors like 0.1 + 0.2.
export function grossProfitPerUnit(costPrice: number, sellPrice: number): number {
  return (Math.round(sellPrice * 100) - Math.round(costPrice * 100)) / 100;
}

export type StockStatus = "ok" | "low" | "out";

export function stockStatus(
  product: Pick<Product, "stockQty" | "lowStockLevel">
): StockStatus {
  if (product.stockQty <= 0) return "out";
  if (product.stockQty <= product.lowStockLevel) return "low";
  return "ok";
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
