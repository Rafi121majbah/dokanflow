
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/lib/supabase";

type TransactionType = "Sale" | "Purchase" | "Due Collection";

type Transaction = {
  id: string;
  date: string;
  type: TransactionType;
  party: string;
  paymentMethod: string;
  amount: number;
  notes: string;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(amount);

const formatDate = (value: string) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const dateOnly = (value: string) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return year + "-" + month + "-" + day;
};

const methodLabel = (value: string | null | undefined) => {
  if (!value) return "Not specified";

  const labels: Record<string, string> = {
    cash: "Cash",
    bkash: "bKash",
    nagad: "Nagad",
    card: "Card",
    bank: "Bank",
    due: "Due",
  };

  return labels[value.toLowerCase()] || value;
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        salesResult,
        purchasesResult,
        paymentsResult,
        customersResult,
      ] = await Promise.all([
        supabase
          .from("sales")
          .select(
            "id, sale_date, customer_name, payment_method, total_amount, notes, created_at"
          )
          .order("created_at", { ascending: false }),

        supabase
          .from("purchases")
          .select(
            "id, purchase_date, supplier_name, payment_method, total_amount, notes, created_at"
          )
          .order("created_at", { ascending: false }),

        supabase
          .from("customer_due_payments")
          .select(
            "id, customer_id, sale_id, amount, payment_method, notes, collected_at"
          )
          .order("collected_at", { ascending: false }),

        supabase
          .from("customers")
          .select("id, name, phone"),
      ]);

      if (salesResult.error) throw salesResult.error;
      if (purchasesResult.error) throw purchasesResult.error;
      if (paymentsResult.error) throw paymentsResult.error;
      if (customersResult.error) throw customersResult.error;

      const sales = salesResult.data || [];
      const purchases = purchasesResult.data || [];
      const payments = paymentsResult.data || [];
      const customers = customersResult.data || [];

      const customerMap = new Map<
        string,
        { name: string; phone: string | null }
      >();

      customers.forEach((customer) => {
        customerMap.set(customer.id, {
          name: customer.name || "Customer",
          phone: customer.phone,
        });
      });

      const saleMap = new Map<
        string,
        { customerName: string | null }
      >();

      sales.forEach((sale) => {
        saleMap.set(sale.id, {
          customerName: sale.customer_name,
        });
      });

      const saleTransactions: Transaction[] = sales.map((sale) => ({
        id: "sale-" + sale.id,
        date: sale.sale_date || sale.created_at || "",
        type: "Sale",
        party: sale.customer_name || "Walk-in Customer",
        paymentMethod: methodLabel(sale.payment_method),
        amount: Number(sale.total_amount || 0),
        notes: sale.notes || "",
      }));

      const purchaseTransactions: Transaction[] = purchases.map(
        (purchase) => ({
          id: "purchase-" + purchase.id,
          date: purchase.purchase_date || purchase.created_at || "",
          type: "Purchase",
          party: purchase.supplier_name || "Supplier",
          paymentMethod: methodLabel(purchase.payment_method),
          amount: Number(purchase.total_amount || 0),
          notes: purchase.notes || "",
        })
      );

      const collectionTransactions: Transaction[] = payments.map(
        (payment) => {
          const customer = payment.customer_id
            ? customerMap.get(payment.customer_id)
            : undefined;

          const relatedSale = payment.sale_id
            ? saleMap.get(payment.sale_id)
            : undefined;

          const party =
            customer?.name ||
            relatedSale?.customerName ||
            "Customer";

          const phone = customer?.phone?.trim();

          const customerLabel = phone
            ? party + " (" + phone + ")"
            : party;

          return {
            id: "collection-" + payment.id,
            date: payment.collected_at || "",
            type: "Due Collection",
            party: customerLabel,
            paymentMethod: methodLabel(payment.payment_method),
            amount: Number(payment.amount || 0),
            notes: payment.notes || "",
          };
        }
      );

      const combined = [
        ...saleTransactions,
        ...purchaseTransactions,
        ...collectionTransactions,
      ];

      combined.sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      setTransactions(combined);
    } catch (err) {
      console.error("Failed to load transactions:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Transactions load kora jayni. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const filteredTransactions = useMemo(() => {
    const term = search.trim().toLowerCase();

    return transactions.filter((transaction) => {
      const matchesSearch =
        !term ||
        transaction.party.toLowerCase().includes(term) ||
        transaction.type.toLowerCase().includes(term) ||
        transaction.paymentMethod.toLowerCase().includes(term) ||
        transaction.notes.toLowerCase().includes(term) ||
        transaction.id.toLowerCase().includes(term);

      const matchesType =
        typeFilter === "All" || transaction.type === typeFilter;

      const transactionDate = dateOnly(transaction.date);
      const matchesStart = !startDate || transactionDate >= startDate;
      const matchesEnd = !endDate || transactionDate <= endDate;

      return (
        matchesSearch &&
        matchesType &&
        matchesStart &&
        matchesEnd
      );
    });
  }, [transactions, search, typeFilter, startDate, endDate]);

  const salesTotal = useMemo(
    () =>
      filteredTransactions
        .filter((item) => item.type === "Sale")
        .reduce((sum, item) => sum + item.amount, 0),
    [filteredTransactions]
  );

  const purchasesTotal = useMemo(
    () =>
      filteredTransactions
        .filter((item) => item.type === "Purchase")
        .reduce((sum, item) => sum + item.amount, 0),
    [filteredTransactions]
  );

  const collectionsTotal = useMemo(
    () =>
      filteredTransactions
        .filter((item) => item.type === "Due Collection")
        .reduce((sum, item) => sum + item.amount, 0),
    [filteredTransactions]
  );

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("All");
    setStartDate("");
    setEndDate("");
  };

  return (
    <AppShell>
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Finance / Records
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Transactions
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                View sales, purchases and customer due collections in one place.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadTransactions()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span aria-hidden="true">↻</span>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-semibold">Could not load transactions</p>
              <p className="mt-1 break-words">{error}</p>
              <button
                type="button"
                onClick={() => void loadTransactions()}
                className="mt-3 font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}

          {/* Three summary cards only */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">
                  Total Sales
                </p>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                  SALE
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-slate-900">
                {money(salesTotal)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Recorded sale amounts
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">
                  Total Purchases
                </p>
                <span className="rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
                  BUY
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-slate-900">
                {money(purchasesTotal)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Recorded purchase amounts
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">
                  Due Collections
                </p>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  RECEIVED
                </span>
              </div>
              <p className="mt-4 break-words text-2xl font-bold text-emerald-700">
                {money(collectionsTotal)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Separate payments collected against dues
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-col gap-1">
              <h2 className="text-base font-bold text-slate-900">
                Find transactions
              </h2>
              <p className="text-sm text-slate-500">
                Search by customer, supplier, payment method or notes.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <div className="xl:col-span-2">
                <label
                  htmlFor="transaction-search"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Search
                </label>
                <input
                  id="transaction-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Customer, supplier, notes..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="transaction-type"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Transaction Type
                </label>
                <select
                  id="transaction-type"
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="All">All Transactions</option>
                  <option value="Sale">Sales</option>
                  <option value="Purchase">Purchases</option>
                  <option value="Due Collection">Due Collections</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="start-date"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  From Date
                </label>
                <input
                  id="start-date"
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="end-date"
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  To Date
                </label>
                <input
                  id="end-date"
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-800">
                  {filteredTransactions.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-800">
                  {transactions.length}
                </span>{" "}
                transactions
              </p>

              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Clear filters
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">
                  Transaction Register
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Sales, purchases and due collections are listed separately.
                </p>
              </div>

              <Link
                href="/customer-dues"
                className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Customer Due Ledger
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center px-5 py-16">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
                <p className="mt-4 text-sm text-slate-500">
                  Loading transactions...
                </p>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-500">
                  ↗
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">
                  No transactions found
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Try changing the search or date filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="px-5 py-3.5 font-semibold text-slate-600">
                        Date &amp; Time
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-slate-600">
                        Type
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-slate-600">
                        Customer / Supplier
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-slate-600">
                        Payment Method
                      </th>
                      <th className="px-5 py-3.5 text-right font-semibold text-slate-600">
                        Amount
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-slate-600">
                        Notes
                      </th>
                      <th className="px-5 py-3.5 text-right font-semibold text-slate-600">
                        Details
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredTransactions.map((transaction) => {
                      const isSale = transaction.type === "Sale";
                      const isPurchase = transaction.type === "Purchase";
                      const isCollection =
                        transaction.type === "Due Collection";

                      return (
                        <tr
                          key={transaction.id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                            {formatDate(transaction.date)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={
                                "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold " +
                                (isSale
                                  ? "bg-blue-50 text-blue-700"
                                  : isPurchase
                                    ? "bg-orange-50 text-orange-700"
                                    : "bg-emerald-50 text-emerald-700")
                              }
                            >
                              {transaction.type}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {transaction.party}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                            {transaction.paymentMethod}
                          </td>

                          <td
                            className={
                              "whitespace-nowrap px-5 py-4 text-right font-bold tabular-nums " +
                              (isCollection
                                ? "text-emerald-700"
                                : isPurchase
                                  ? "text-orange-700"
                                  : "text-slate-900")
                            }
                          >
                            {money(transaction.amount)}
                          </td>

                          <td className="max-w-[220px] px-5 py-4 text-slate-500">
                            <span className="block truncate">
                              {transaction.notes || "—"}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-right">
                            {isCollection ? (
                              <Link
                                href="/customer-dues"
                                className="font-semibold text-emerald-700 hover:text-emerald-900"
                              >
                                View collection
                              </Link>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && filteredTransactions.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  {filteredTransactions.length} transaction record(s)
                </p>
                <p className="text-xs text-slate-500">
                  Collection records show payments received against customer dues.
                </p>
              </div>
            )}
          </div>

          <p className="px-1 text-xs leading-5 text-slate-500">
            Due collections are recorded separately and are not added again to
            sales totals.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
