
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/lib/supabase";

type Expense = {
  id: string;
  expense_date: string;
  category: string;
  description: string | null;
  amount: number | string;
  payment_method: string;
  notes: string | null;
  created_at: string;
};

const categories = [
  "Rent",
  "Electricity",
  "Water Bill",
  "Internet",
  "Salary",
  "Transport",
  "Repair & Maintenance",
  "Packaging",
  "Other",
];

const paymentMethods = [
  "cash",
  "bkash",
  "nagad",
  "card",
  "bank",
  "other",
];

function formatBDT(value: number) {
  return (
    "৳ " +
    value.toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatDate(value: string) {
  if (!value) return "—";

  return new Date(value + "T00:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [today, setToday] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [category, setCategory] = useState("Electricity");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Read the current date after the component mounts.
  useEffect(() => {
    const currentDate = getToday();

    setToday(currentDate);
    setExpenseDate(currentDate);
    setFilterFrom(currentDate.slice(0, 8) + "01");
    setFilterTo(currentDate);
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError("");

    let query = supabase
      .from("expenses")
      .select(
        "id, expense_date, category, description, amount, payment_method, notes, created_at"
      )
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (filterFrom) {
      query = query.gte("expense_date", filterFrom);
    }

    if (filterTo) {
      query = query.lte("expense_date", filterTo);
    }

    const { data, error: queryError } = await query;

    if (queryError) {
      setError(queryError.message);
      setExpenses([]);
    } else {
      setExpenses((data ?? []) as Expense[]);
    }

    setLoading(false);
  }, [filterFrom, filterTo]);

  useEffect(() => {
    if (filterFrom && filterTo && filterFrom <= filterTo) {
      void loadExpenses();
    } else if (filterFrom && filterTo && filterFrom > filterTo) {
      setExpenses([]);
      setLoading(false);
    }
  }, [filterFrom, filterTo, loadExpenses]);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const numericAmount = Number(amount);

    if (!expenseDate) {
      setError("Please select the expense date.");
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Amount must be greater than zero.");
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase.from("expenses").insert({
      expense_date: expenseDate,
      category,
      description: description.trim() || null,
      amount: numericAmount,
      payment_method: paymentMethod,
      notes: notes.trim() || null,
    });

    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setAmount("");
    setDescription("");
    setNotes("");
    setSuccess("Expense added successfully.");

    await loadExpenses();
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this expense?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(id);

    const { error: deleteError } = await supabase
      .from("expenses")
      .delete()
      .eq("id", id);

    setDeletingId("");

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess("Expense deleted successfully.");
    await loadExpenses();
  }

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  const todayExpenses = today
    ? expenses
        .filter((expense) => expense.expense_date === today)
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
    : 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
            <p className="mt-1 text-sm text-gray-500">
              Record and manage your shop operating expenses.
            </p>
          </div>

          <Link
            href="/profit-reports"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Profit Reports
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">
              Expenses in Selected Period
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {formatBDT(totalExpenses)}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Today&apos;s Expenses</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {formatBDT(todayExpenses)}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Add New Expense
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-sm font-medium text-gray-700">
                Expense Date *
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(event) => setExpenseDate(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </label>

              <label className="block text-sm font-medium text-gray-700">
                Category *
                <select
                  required
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium text-gray-700">
                Amount (BDT) *
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="e.g. 1500"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </label>

              <label className="block text-sm font-medium text-gray-700">
                Description
                <input
                  type="text"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="e.g. October electricity bill"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </label>

              <label className="block text-sm font-medium text-gray-700">
                Payment Method *
                <select
                  required
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                >
                  {paymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {method.charAt(0).toUpperCase() + method.slice(1)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium text-gray-700">
                Notes
                <input
                  type="text"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Optional notes"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </label>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {success && (
              <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || !today}
              className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Add Expense"}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              Expense History
            </h2>

            <button
              type="button"
              onClick={() => void loadExpenses()}
              disabled={loading || !filterFrom || !filterTo || filterFrom > filterTo}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-60"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">
              From
              <input
                type="date"
                value={filterFrom}
                max={filterTo || undefined}
                onChange={(event) => setFilterFrom(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>

            <label className="text-sm font-medium text-gray-700">
              To
              <input
                type="date"
                value={filterTo}
                min={filterFrom || undefined}
                onChange={(event) => setFilterTo(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
          </div>

          {filterFrom && filterTo && filterFrom > filterTo && (
            <p className="mt-3 text-sm text-red-600">
              Start date cannot be later than end date.
            </p>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3">Notes</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-8 text-center text-gray-500"
                    >
                      Loading expenses...
                    </td>
                  </tr>
                ) : expenses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-8 text-center text-gray-500"
                    >
                      No expenses found for this period.
                    </td>
                  </tr>
                ) : (
                  expenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-3 py-3">
                        {formatDate(expense.expense_date)}
                      </td>
                      <td className="px-3 py-3 font-medium text-gray-800">
                        {expense.category}
                      </td>
                      <td className="px-3 py-3">
                        {expense.description || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                        {formatBDT(Number(expense.amount || 0))}
                      </td>
                      <td className="px-3 py-3 capitalize">
                        {expense.payment_method}
                      </td>
                      <td className="px-3 py-3">{expense.notes || "—"}</td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => void handleDelete(expense.id)}
                          disabled={deletingId === expense.id}
                          className="rounded-md px-2 py-1 text-red-600 hover:bg-red-50 disabled:opacity-60"
                        >
                          {deletingId === expense.id ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              {!loading && expenses.length > 0 && (
                <tfoot className="border-t bg-gray-50">
                  <tr>
                    <td colSpan={3} className="px-3 py-3 font-semibold">
                      Total
                    </td>
                    <td className="px-3 py-3 text-right font-bold">
                      {formatBDT(totalExpenses)}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
