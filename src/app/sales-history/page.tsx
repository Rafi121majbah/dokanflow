
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/lib/supabase";

type SaleItem = {
  id: string;
  product_name: string;
  quantity: number | string;
  unit_price: number | string;
  unit_cost: number | string;
  line_total: number | string;
};

type Sale = {
  id: string;
  sale_date: string;
  customer_name: string | null;
  payment_method: string;
  total_amount: number | string;
  notes: string | null;
  created_at: string;
  sale_items: SaleItem[] | null;
};

function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatBDT(value: number | string | null | undefined) {
  return (
    "৳ " +
    toNumber(value).toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function calculateProfit(items: SaleItem[]) {
  return items.reduce((sum, item) => {
    return (
      sum +
      (toNumber(item.unit_price) - toNumber(item.unit_cost)) *
        toNumber(item.quantity)
    );
  }, 0);
}

export default function SalesHistoryPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const loadSales = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const { data, error: queryError } = await supabase
        .from("sales")
        .select(`
          id,
          sale_date,
          customer_name,
          payment_method,
          total_amount,
          notes,
          created_at,
          sale_items (
            id,
            product_name,
            quantity,
            unit_price,
            unit_cost,
            line_total
          )
        `)
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setSales((data ?? []) as unknown as Sale[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sales history could not be loaded."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const filteredSales = useMemo(() => {
    const term = search.trim().toLowerCase();

    return sales.filter((sale) => {
      const items = sale.sale_items ?? [];
      const saleDate = sale.sale_date || sale.created_at;
      const dateKey = saleDate ? saleDate.slice(0, 10) : "";

      const matchesSearch =
        !term ||
        (sale.customer_name ?? "").toLowerCase().includes(term) ||
        (sale.payment_method ?? "").toLowerCase().includes(term) ||
        sale.id.toLowerCase().includes(term) ||
        items.some((item) =>
          item.product_name.toLowerCase().includes(term)
        );

      const matchesFrom = !dateFrom || dateKey >= dateFrom;
      const matchesTo = !dateTo || dateKey <= dateTo;

      return matchesSearch && matchesFrom && matchesTo;
    });
  }, [sales, search, dateFrom, dateTo]);

  const totalSales = filteredSales.reduce(
    (sum, sale) => sum + toNumber(sale.total_amount),
    0
  );

  const totalProfit = filteredSales.reduce(
    (sum, sale) => sum + calculateProfit(sale.sale_items ?? []),
    0
  );

  const totalUnits = filteredSales.reduce(
    (sum, sale) =>
      sum +
      (sale.sale_items ?? []).reduce(
        (itemSum, item) => itemSum + toNumber(item.quantity),
        0
      ),
    0
  );

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Sales History
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              View previous sales, product prices, quantities and gross profit.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadSales(true)}
              disabled={loading || refreshing}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {refreshing ? "Refreshing..." : "↻ Refresh"}
            </button>

            <Link
              href="/sales"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              + New Sale
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Total Sales</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {formatBDT(totalSales)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {filteredSales.length} transactions
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Gross Profit</p>
            <p
              className={`mt-2 text-2xl font-bold ${
                totalProfit < 0 ? "text-red-600" : "text-green-700"
              }`}
            >
              {formatBDT(totalProfit)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Based on recorded batch costs
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Units Sold</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {totalUnits.toLocaleString("en-BD")}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Across matching transactions
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Transactions</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {filteredSales.length}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {sales.length} total records loaded
            </p>
          </div>
        </div>

        <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="font-semibold text-gray-900">
            Search and filter
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="sales-search"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Search sales
              </label>
              <input
                id="sales-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Product, customer, payment..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="date-from"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                From date
              </label>
              <input
                id="date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => setDateFrom(event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="date-to"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                To date
              </label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500">
              Showing {filteredSales.length} of {sales.length} transactions
            </p>

            <button
              type="button"
              onClick={() => {
                setSearch("");
                setDateFrom("");
                setDateTo("");
              }}
              className="rounded-lg px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              Clear filters
            </button>
          </div>
        </section>

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
            Loading sales history...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <p className="font-semibold">
              Could not load sales history.
            </p>
            <p className="mt-2 break-words">{error}</p>
            <button
              type="button"
              onClick={() => void loadSales(true)}
              className="mt-3 rounded-lg bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
            >
              Try again
            </button>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
            <h2 className="font-semibold text-gray-800">
              No sales found
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              {search.trim() || dateFrom || dateTo
                ? "Try changing or clearing your search and date filters."
                : "Completed sales will appear here after you record a sale."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSales.map((sale) => {
              const items = sale.sale_items ?? [];
              const saleProfit = calculateProfit(items);
              const dateValue = sale.created_at || sale.sale_date;

              return (
                <section
                  key={sale.id}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900">
                        {sale.customer_name?.trim() || "Walk-in Customer"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Date: {formatDate(dateValue)}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        Payment: {sale.payment_method}
                      </p>

                      <p className="mt-1 break-all text-xs text-gray-400">
                        Sale ID: {sale.id}
                      </p>

                      {sale.notes?.trim() && (
                        <p className="mt-2 text-sm text-gray-600">
                          Notes: {sale.notes}
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-gray-500">Sale total</p>
                      <p className="text-xl font-bold text-gray-900">
                        {formatBDT(sale.total_amount)}
                      </p>
                      <p className="mt-2 text-xs text-gray-500">Gross profit</p>
                      <p
                        className={`text-sm font-semibold ${
                          saleProfit < 0 ? "text-red-600" : "text-green-700"
                        }`}
                      >
                        {formatBDT(saleProfit)}
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className="bg-gray-50 text-gray-500">
                        <tr>
                          <th className="px-4 py-3 font-medium">Product</th>
                          <th className="px-4 py-3 text-right font-medium">
                            Qty
                          </th>
                          <th className="px-4 py-3 text-right font-medium">
                            Selling Price
                          </th>
                          <th className="px-4 py-3 text-right font-medium">
                            Unit Cost
                          </th>
                          <th className="px-4 py-3 text-right font-medium">
                            Line Total
                          </th>
                          <th className="px-4 py-3 text-right font-medium">
                            Item Profit
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {items.map((item) => {
                          const quantity = toNumber(item.quantity);
                          const unitPrice = toNumber(item.unit_price);
                          const unitCost = toNumber(item.unit_cost);
                          const itemProfit =
                            (unitPrice - unitCost) * quantity;

                          return (
                            <tr key={item.id}>
                              <td className="px-4 py-3 font-medium text-gray-800">
                                {item.product_name}
                              </td>
                              <td className="px-4 py-3 text-right text-gray-700">
                                {quantity}
                              </td>
                              <td className="px-4 py-3 text-right text-gray-700">
                                {formatBDT(unitPrice)}
                              </td>
                              <td className="px-4 py-3 text-right text-gray-700">
                                {formatBDT(unitCost)}
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-gray-900">
                                {formatBDT(item.line_total)}
                              </td>
                              <td
                                className={`px-4 py-3 text-right font-medium ${
                                  itemProfit < 0
                                    ? "text-red-600"
                                    : "text-green-700"
                                }`}
                              >
                                {formatBDT(itemProfit)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>

                      <tfoot className="border-t border-gray-200 bg-gray-50">
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-3 text-right font-semibold text-gray-700"
                          >
                            Sale total
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-gray-900">
                            {formatBDT(sale.total_amount)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-green-700">
                            {formatBDT(saleProfit)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </AppShell>
  );
}
