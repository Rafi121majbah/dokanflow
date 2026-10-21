
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/lib/supabase";

type Period = "today" | "week" | "month" | "year" | "all" | "custom";

type SaleItem = {
  id: string;
  product_id: string | null;
  product_name: string | null;
  quantity: number | string;
  unit_price: number | string;
  unit_cost: number | string;
  line_total: number | string | null;
};

type Sale = {
  id: string;
  sale_date: string;
  created_at?: string;
  total_amount: number | string;
  sale_items?: SaleItem[];
};

type Purchase = {
  id: string;
  purchase_date: string;
  created_at?: string;
  total_amount: number | string;
};

type Expense = {
  id: string;
  expense_date: string;
  created_at?: string;
  category: string | null;
  description: string | null;
  amount: number | string;
};

type Product = {
  id: string;
  name: string;
  stock: number | string;
  purchase_price: number | string;
  selling_price: number | string;
};

type ShopProfile = {
  shop_name: string;
  address: string;
  phone: string;
};

type ProductReport = {
  id: string;
  name: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
};

function num(value: unknown): number {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
}

function money(value: number): string {
  const negative = value < 0;
  const formatted = Math.abs(value).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${negative ? "-" : ""}৳ ${formatted}`;
}

function accountingMoney(value: number): string {
  return value < 0
    ? `(${money(Math.abs(value))})`
    : money(value);
}

function dateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function displayDate(value: string): string {
  if (!value) return "—";

  const parts = value.slice(0, 10).split("-");
  if (parts.length !== 3) return value;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function inRange(value: string, from: string, to: string): boolean {
  const date = value?.slice(0, 10) ?? "";

  if (!date) return false;
  if (from && date < from) return false;
  if (to && date > to) return false;

  return true;
}

function getDates(
  period: Period,
  today: string
): { from: string; to: string } {
  if (!today) return { from: "", to: "" };
  if (period === "all") return { from: "", to: today };

  const [year, month, day] = today.split("-").map(Number);

  if (period === "today") return { from: today, to: today };

  if (period === "week") {
    const start = new Date(year, month - 1, day);
    const weekday = start.getDay();
    start.setDate(start.getDate() - (weekday === 0 ? 6 : weekday - 1));

    return { from: dateString(start), to: today };
  }

  if (period === "month") {
    return {
      from: `${year}-${String(month).padStart(2, "0")}-01`,
      to: today,
    };
  }

  if (period === "year") {
    return { from: `${year}-01-01`, to: today };
  }

  return { from: "", to: today };
}

const initialProfile: ShopProfile = {
  shop_name: "DokanFlow",
  address: "",
  phone: "",
};

export default function ProfitReportsPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [profile, setProfile] = useState<ShopProfile>(initialProfile);

  const [today, setToday] = useState("");
  const [period, setPeriod] = useState<Period>("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setToday(dateString(new Date()));
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const [
        salesResult,
        purchasesResult,
        expensesResult,
        productsResult,
        profileResult,
      ] = await Promise.all([
        supabase
          .from("sales")
          .select(
            "id, sale_date, created_at, total_amount, sale_items(id, product_id, product_name, quantity, unit_price, unit_cost, line_total)"
          )
          .order("sale_date", { ascending: false }),

        supabase
          .from("purchases")
          .select("id, purchase_date, created_at, total_amount")
          .order("purchase_date", { ascending: false }),

        supabase
          .from("expenses")
          .select("id, expense_date, created_at, category, description, amount")
          .order("expense_date", { ascending: false }),

        supabase
          .from("products")
          .select("id, name, stock, purchase_price, selling_price")
          .order("name", { ascending: true }),

        supabase
          .from("shop_settings")
          .select("shop_name, address, phone")
          .maybeSingle(),
      ]);

      const errors = [
        salesResult.error,
        purchasesResult.error,
        expensesResult.error,
        productsResult.error,
        profileResult.error,
      ].filter(Boolean);

      if (errors.length) {
        throw new Error(
          errors.map((item) => item?.message).join(" | ")
        );
      }

      setSales((salesResult.data ?? []) as Sale[]);
      setPurchases((purchasesResult.data ?? []) as Purchase[]);
      setExpenses((expensesResult.data ?? []) as Expense[]);
      setProducts((productsResult.data ?? []) as Product[]);

      if (profileResult.data) {
        setProfile({
          shop_name: profileResult.data.shop_name ?? "DokanFlow",
          address: profileResult.data.address ?? "",
          phone: profileResult.data.phone ?? "",
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Report load করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (today) void loadData();
  }, [today, loadData]);

  const range = useMemo(() => {
    if (period === "custom") {
      return { from: customFrom, to: customTo || today };
    }

    return getDates(period, today);
  }, [period, today, customFrom, customTo]);

  const filteredSales = useMemo(
    () =>
      sales.filter((sale) =>
        inRange(sale.sale_date || sale.created_at || "", range.from, range.to)
      ),
    [sales, range]
  );

  const filteredPurchases = useMemo(
    () =>
      purchases.filter((purchase) =>
        inRange(
          purchase.purchase_date || purchase.created_at || "",
          range.from,
          range.to
        )
      ),
    [purchases, range]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((expense) =>
        inRange(
          expense.expense_date || expense.created_at || "",
          range.from,
          range.to
        )
      ),
    [expenses, range]
  );

  const report = useMemo(() => {
    const productMap = new Map<string, ProductReport>();
    const expenseMap = new Map<string, number>();

    let totalSales = 0;
    let totalCOGS = 0;
    let totalUnits = 0;

    for (const sale of filteredSales) {
      const items = sale.sale_items ?? [];

      const itemRevenue = items.reduce((sum, item) => {
        const quantity = num(item.quantity);
        const revenue =
          item.line_total != null
            ? num(item.line_total)
            : quantity * num(item.unit_price);

        return sum + revenue;
      }, 0);

      totalSales +=
        sale.total_amount != null ? num(sale.total_amount) : itemRevenue;

      for (const item of items) {
        const quantity = num(item.quantity);
        const revenue =
          item.line_total != null
            ? num(item.line_total)
            : quantity * num(item.unit_price);

        const cost = quantity * num(item.unit_cost);
        const name = item.product_name?.trim() || "Unnamed Product";
        const key = item.product_id || name;

        totalCOGS += cost;
        totalUnits += quantity;

        const current = productMap.get(key) ?? {
          id: key,
          name,
          quantity: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };

        current.quantity += quantity;
        current.revenue += revenue;
        current.cost += cost;
        current.profit += revenue - cost;

        productMap.set(key, current);
      }
    }

    for (const expense of filteredExpenses) {
      const category = expense.category?.trim() || "Uncategorized";
      expenseMap.set(
        category,
        (expenseMap.get(category) ?? 0) + num(expense.amount)
      );
    }

    const totalExpenses = filteredExpenses.reduce(
      (sum, expense) => sum + num(expense.amount),
      0
    );

    const totalPurchases = filteredPurchases.reduce(
      (sum, purchase) => sum + num(purchase.total_amount),
      0
    );

    const grossProfit = totalSales - totalCOGS;
    const netProfit = grossProfit - totalExpenses;

    const inventoryCost = products.reduce(
      (sum, product) =>
        sum + num(product.stock) * num(product.purchase_price),
      0
    );

    const inventoryRetail = products.reduce(
      (sum, product) =>
        sum + num(product.stock) * num(product.selling_price),
      0
    );

    return {
      totalSales,
      totalCOGS,
      totalExpenses,
      totalPurchases,
      totalUnits,
      grossProfit,
      netProfit,
      grossMargin: totalSales ? (grossProfit / totalSales) * 100 : 0,
      averageSale: filteredSales.length
        ? totalSales / filteredSales.length
        : 0,
      saleCount: filteredSales.length,
      productReports: Array.from(productMap.values()).sort(
        (a, b) => b.profit - a.profit
      ),
      expenseBreakdown: Array.from(expenseMap.entries())
        .map(([category, total]) => ({ category, total }))
        .sort((a, b) => b.total - a.total),
      inventoryCost,
      inventoryRetail,
    };
  }, [filteredSales, filteredPurchases, filteredExpenses, products]);

  async function saveProfile() {
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const { data, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!data.user) throw new Error("আগে login করো।");

      const { error: saveError } = await supabase
        .from("shop_settings")
        .upsert(
          {
            owner_id: data.user.id,
            shop_name: profile.shop_name.trim() || "DokanFlow",
            address: profile.address.trim(),
            phone: profile.phone.trim(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "owner_id" }
        );

      if (saveError) throw saveError;

      setNotice("Shop profile successfully saved.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Profile save করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  }

  const periods: { label: string; value: Period }[] = [
    { label: "Today", value: "today" },
    { label: "This Week", value: "week" },
    { label: "This Month", value: "month" },
    { label: "This Year", value: "year" },
    { label: "All Time", value: "all" },
    { label: "Custom Range", value: "custom" },
  ];

  return (
    <AppShell>
      <main className="report-page space-y-6 p-4 md:p-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
              DokanFlow / Finance
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Financial Reports
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Business performance and profit analysis
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700"
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        {error && (
          <div className="no-print rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <strong>Report error:</strong> {error}
          </div>
        )}

        {notice && (
          <div className="no-print rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {notice}
          </div>
        )}

        <section className="no-print rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-bold text-gray-900">
            Report period
          </h2>

          <div className="flex flex-wrap gap-2">
            {periods.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setPeriod(item.value)}
                className={
                  "rounded-lg px-3 py-2 text-sm font-medium " +
                  (period === item.value
                    ? "bg-blue-700 text-white"
                    : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50")
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          {period === "custom" && (
            <div className="mt-4 flex flex-wrap gap-4">
              <label className="text-sm text-gray-600">
                From
                <input
                  type="date"
                  value={customFrom}
                  max={customTo || today || undefined}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  className="mt-1 block rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              <label className="text-sm text-gray-600">
                To
                <input
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  max={today || undefined}
                  onChange={(event) => setCustomTo(event.target.value)}
                  className="mt-1 block rounded-md border border-gray-300 px-3 py-2"
                />
              </label>
            </div>
          )}
        </section>

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-12 text-center text-gray-500">
            Loading financial report...
          </div>
        ) : (
          <div id="print-report" className="space-y-6">
            <section className="report-paper overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="border-b-4 border-blue-800 px-6 py-7 md:px-10">
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-blue-800">
                      Business Financial Report
                    </p>
                    <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-950">
                      {profile.shop_name || "DokanFlow"}
                    </h2>
                    {profile.address && (
                      <p className="mt-2 text-sm text-gray-600">
                        {profile.address}
                      </p>
                    )}
                    {profile.phone && (
                      <p className="mt-1 text-sm text-gray-600">
                        Phone: {profile.phone}
                      </p>
                    )}
                  </div>

                  <div className="min-w-44 text-left sm:text-right">
                    <p className="text-sm font-bold uppercase tracking-wider text-gray-800">
                      Profit &amp; Loss
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Statement of operations
                    </p>
                    <p className="mt-3 text-xs uppercase tracking-wider text-gray-500">
                      Report generated
                    </p>
                    <p className="mt-1 text-sm font-semibold text-gray-800">
                      {displayDate(today)}
                    </p>
                  </div>
                </div>

                <div className="mt-7 grid grid-cols-1 gap-4 border-t border-gray-200 pt-5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Reporting period
                    </p>
                    <p className="mt-1 text-sm font-bold text-gray-900">
                      {displayDate(range.from) || "Beginning"} –{" "}
                      {displayDate(range.to) || "Present"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Sales transactions
                    </p>
                    <p className="mt-1 text-sm font-bold text-gray-900">
                      {report.saleCount.toLocaleString("en-BD")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Currency
                    </p>
                    <p className="mt-1 text-sm font-bold text-gray-900">
                      BDT (৳)
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-px border-b border-gray-200 bg-gray-200 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Total sales"
                  value={money(report.totalSales)}
                />
                <StatCard
                  label="Gross profit"
                  value={money(report.grossProfit)}
                  positive={report.grossProfit >= 0}
                />
                <StatCard
                  label="Operating expenses"
                  value={money(report.totalExpenses)}
                />
                <StatCard
                  label="Net profit / (loss)"
                  value={accountingMoney(report.netProfit)}
                  positive={report.netProfit >= 0}
                  strong
                />
              </div>

              <div className="px-6 py-7 md:px-10">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-gray-950">
                      Statement of Profit and Loss
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      For the selected reporting period
                    </p>
                  </div>
                  <p className="text-xs text-gray-500">
                    Amounts in Bangladeshi Taka
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="accounting-table w-full min-w-[500px] border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className="border-y border-gray-300 bg-gray-50 px-4 py-3 text-left font-bold text-gray-800">
                          Particulars
                        </th>
                        <th className="border-y border-gray-300 bg-gray-50 px-4 py-3 text-right font-bold text-gray-800">
                          Amount (BDT)
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      <tr>
                        <td
                          colSpan={2}
                          className="border-b border-gray-200 bg-gray-50 px-4 py-3 font-bold uppercase tracking-wider text-gray-700"
                        >
                          Revenue
                        </td>
                      </tr>
                      <tr>
                        <td className="border-b border-gray-100 px-4 py-3 text-gray-700">
                          Sales revenue
                        </td>
                        <td className="border-b border-gray-100 px-4 py-3 text-right tabular-nums">
                          {money(report.totalSales)}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={2}
                          className="border-b border-gray-200 bg-gray-50 px-4 py-3 font-bold uppercase tracking-wider text-gray-700"
                        >
                          Cost of sales
                        </td>
                      </tr>
                      <tr>
                        <td className="border-b border-gray-100 px-4 py-3 text-gray-700">
                          Cost of goods sold
                        </td>
                        <td className="border-b border-gray-100 px-4 py-3 text-right tabular-nums">
                          {accountingMoney(-report.totalCOGS)}
                        </td>
                      </tr>
                      <tr className="font-bold">
                        <td className="border-b border-gray-300 px-4 py-3 text-gray-900">
                          Gross profit
                        </td>
                        <td className="border-b border-gray-300 px-4 py-3 text-right tabular-nums text-gray-950">
                          {accountingMoney(report.grossProfit)}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={2}
                          className="border-b border-gray-200 bg-gray-50 px-4 py-3 font-bold uppercase tracking-wider text-gray-700"
                        >
                          Operating expenses
                        </td>
                      </tr>
                      {report.expenseBreakdown.length ? (
                        report.expenseBreakdown.map((expense) => (
                          <tr key={expense.category}>
                            <td className="border-b border-gray-100 px-4 py-3 text-gray-700">
                              {expense.category}
                            </td>
                            <td className="border-b border-gray-100 px-4 py-3 text-right tabular-nums">
                              {accountingMoney(-expense.total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="border-b border-gray-100 px-4 py-3 text-gray-500">
                            No recorded expenses
                          </td>
                          <td className="border-b border-gray-100 px-4 py-3 text-right">
                            {money(0)}
                          </td>
                        </tr>
                      )}

                      <tr className="net-profit-row font-bold">
                        <td className="border-y-2 border-gray-900 px-4 py-4 text-gray-950">
                          NET PROFIT / (LOSS)
                        </td>
                        <td className="border-y-2 border-gray-900 px-4 py-4 text-right text-base tabular-nums text-gray-950">
                          {accountingMoney(report.netProfit)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <InfoCard
                    label="Gross profit margin"
                    value={`${report.grossMargin.toFixed(2)}%`}
                  />
                  <InfoCard
                    label="Average sale value"
                    value={money(report.averageSale)}
                  />
                  <InfoCard
                    label="Units sold"
                    value={report.totalUnits.toLocaleString("en-BD")}
                  />
                </div>

                <p className="mt-6 border-t border-gray-200 pt-4 text-xs leading-5 text-gray-500">
                  Basis of preparation: figures are calculated from recorded
                  sales, sale-item costs and expenses for the selected period.
                  Purchases are presented separately and are not deducted
                  again from profit. Actual accounting results depend on the
                  completeness and accuracy of the underlying records.
                </p>
              </div>
            </section>

            <section className="report-paper rounded-xl border border-gray-200 bg-white p-6 md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gray-800 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-blue-800">
                    Supporting schedule 01
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-gray-950">
                    Product-wise Sales &amp; Profit
                  </h3>
                </div>
                <p className="text-sm text-gray-500">
                  {report.productReports.length} products sold
                </p>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="accounting-table w-full min-w-[650px] border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-b border-gray-300 px-3 py-3 text-left font-bold">
                        Product
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        Qty
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        Revenue
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        Cost
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        Profit
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.productReports.length ? (
                      report.productReports.map((item) => (
                        <tr key={item.id}>
                          <td className="border-b border-gray-100 px-3 py-3 font-medium text-gray-800">
                            {item.name}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right tabular-nums">
                            {item.quantity.toLocaleString("en-BD")}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right tabular-nums">
                            {money(item.revenue)}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right tabular-nums">
                            {money(item.cost)}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right font-semibold tabular-nums">
                            {accountingMoney(item.profit)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-8 text-center text-gray-500"
                        >
                          No sale-item records found for this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 font-bold">
                      <td className="border-t-2 border-gray-400 px-3 py-3">
                        Total
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right tabular-nums">
                        {report.totalUnits.toLocaleString("en-BD")}
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right tabular-nums">
                        {money(
                          report.productReports.reduce(
                            (sum, item) => sum + item.revenue,
                            0
                          )
                        )}
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right tabular-nums">
                        {money(report.totalCOGS)}
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right tabular-nums">
                        {accountingMoney(report.grossProfit)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <section className="report-paper rounded-xl border border-gray-200 bg-white p-6 md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gray-800 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-blue-800">
                    Supporting schedule 02
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-gray-950">
                    Expense Analysis
                  </h3>
                </div>
                <p className="text-sm text-gray-500">
                  Total: {money(report.totalExpenses)}
                </p>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="accounting-table w-full min-w-[500px] border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-b border-gray-300 px-3 py-3 text-left font-bold">
                        Expense category
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        Amount (BDT)
                      </th>
                      <th className="border-b border-gray-300 px-3 py-3 text-right font-bold">
                        % of expenses
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.expenseBreakdown.length ? (
                      report.expenseBreakdown.map((item) => (
                        <tr key={item.category}>
                          <td className="border-b border-gray-100 px-3 py-3 text-gray-800">
                            {item.category}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right tabular-nums">
                            {money(item.total)}
                          </td>
                          <td className="border-b border-gray-100 px-3 py-3 text-right tabular-nums">
                            {report.totalExpenses
                              ? (
                                  (item.total / report.totalExpenses) *
                                  100
                                ).toFixed(2)
                              : "0.00"}
                            %
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-3 py-8 text-center text-gray-500"
                        >
                          No expenses recorded for this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 font-bold">
                      <td className="border-t-2 border-gray-400 px-3 py-3">
                        Total operating expenses
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right tabular-nums">
                        {money(report.totalExpenses)}
                      </td>
                      <td className="border-t-2 border-gray-400 px-3 py-3 text-right">
                        {report.totalExpenses ? "100.00%" : "0.00%"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <section className="report-paper rounded-xl border border-gray-200 bg-white p-6 md:p-8">
              <div className="border-b-2 border-gray-800 pb-4">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-800">
                  Supporting schedule 03
                </p>
                <h3 className="mt-1 text-xl font-bold text-gray-950">
                  Inventory &amp; Purchases Summary
                </h3>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InfoCard
                  label="Products in catalogue"
                  value={products.length.toLocaleString("en-BD")}
                />
                <InfoCard
                  label="Inventory cost value"
                  value={money(report.inventoryCost)}
                />
                <InfoCard
                  label="Potential sales value"
                  value={money(report.inventoryRetail)}
                />
                <InfoCard
                  label="Purchases during period"
                  value={money(report.totalPurchases)}
                />
              </div>

              <p className="mt-5 text-xs leading-5 text-gray-500">
                Inventory values are estimates based on current product stock,
                purchase price and selling price. They are not historical
                inventory balances. Batch-specific quantities and costs are
                not included in this summary.
              </p>
            </section>
          </div>
        )}

        <section className="no-print rounded-xl border border-gray-200 bg-white p-5">
          <h3 className="text-lg font-bold text-gray-900">
            Business information
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            These details appear on the printed financial report.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="text-sm text-gray-600">
              Business name
              <input
                value={profile.shop_name}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    shop_name: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
              />
            </label>

            <label className="text-sm text-gray-600">
              Business address
              <input
                value={profile.address}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
              />
            </label>

            <label className="text-sm text-gray-600">
              Phone number
              <input
                value={profile.phone}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={saving}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save business information"}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Print / Save as PDF
            </button>

            <Link
              href="/sales-history"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700"
            >
              View sales history
            </Link>
          </div>
        </section>

        <p className="no-print text-center text-xs text-gray-400">
          DokanFlow Financial Reporting · Verify records before using this
          statement for official accounting or tax purposes.
        </p>
      </main>

      <style jsx global>{`
        @page {
          size: A4 portrait;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: #ffffff !important;
            color: #111827 !important;
            font-size: 10pt !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          body * {
            visibility: hidden;
          }

          #print-report,
          #print-report * {
            visibility: visible;
          }

          #print-report {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .no-print {
            display: none !important;
          }

          .report-page {
            margin: 0 !important;
            padding: 0 !important;
            gap: 8mm !important;
          }

          .report-paper {
            width: 100% !important;
            margin: 0 0 8mm 0 !important;
            overflow: visible !important;
            border: 1px solid #d1d5db !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            break-inside: auto;
          }

          #print-report > section:first-child {
            break-after: page;
          }

          #print-report > section:not(:first-child) {
            break-inside: auto;
          }

          table {
            width: 100% !important;
            min-width: 0 !important;
            font-size: 9pt !important;
          }

          thead {
            display: table-header-group;
          }

          tr {
            break-inside: avoid;
          }

          th,
          td {
            padding: 7px 8px !important;
          }

          .accounting-table {
            border-collapse: collapse !important;
          }

          .accounting-table th,
          .accounting-table td {
            border-color: #d1d5db !important;
          }

          button,
          input,
          a {
            display: none !important;
          }
        }
      `}</style>
    </AppShell>
  );
}

function StatCard({
  label,
  value,
  positive,
  strong = false,
}: {
  label: string;
  value: string;
  positive?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="bg-white px-5 py-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
        {label}
      </p>
      <p
        className={
          "mt-2 break-words tabular-nums " +
          (strong ? "text-xl font-extrabold" : "text-lg font-bold") +
          " " +
          (positive === undefined
            ? "text-gray-950"
            : positive
              ? "text-emerald-800"
              : "text-red-700")
        }
      >
        {value}
      </p>
    </div>
  );
}

function InfoCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
        {label}
      </p>
      <p className="mt-2 break-words text-lg font-bold tabular-nums text-gray-900">
        {value}
      </p>
    </div>
  );
}
