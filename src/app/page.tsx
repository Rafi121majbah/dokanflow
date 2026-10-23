
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useShopData } from "@/lib/useShopData";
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
  payment_method: string | null;
  total_amount: number | string;
  sale_items: SaleItem[] | null;
};

type Purchase = {
  id: string;
  purchase_date: string;
  supplier_name: string | null;
  payment_method: string | null;
  total_amount: number | string;
};

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
};

type RecentTransaction = {
  id: string;
  date: string;
  type: "Sale" | "Purchase";
  party: string;
  amount: number;
};

function numberValue(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatBDT(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  return (
    "৳ " +
    safeAmount.toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

// Use Bangladesh local time for dashboard date filters. Supabase timestamps
// are stored in UTC, so slicing the raw timestamp can show the wrong day.
function getDhakaDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";

  return year && month && day ? `${year}-${month}-${day}` : "";
}

function getLocalDate(): string {
  return getDhakaDateKey(new Date());
}

function getMonthStart(date: string): string {
  return date ? date.slice(0, 7) + "-01" : "";
}

function formatDate(value: string): string {
  if (!value) return "—";

  const date = new Date(value.slice(0, 10) + "T12:00:00");

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const quickActions = [
  {
    title: "Daily Purchase",
    description: "Record new stock, supplier cost and selling price.",
    href: "/purchases",
    icon: "+",
  },
  {
    title: "Daily Sales",
    description: "Record sales and automatically deduct stock.",
    href: "/sales",
    icon: "৳",
  },
  {
    title: "Sales History",
    description: "View previous sales, selling prices and gross profit.",
    href: "/sales-history",
    icon: "▤",
  },
  {
    title: "Transaction History",
    description: "Review your sales and purchase records.",
    href: "/transactions",
    icon: "↗",
  },
  {
    title: "Expenses",
    description: "Record rent, salaries, bills and other shop expenses.",
    href: "/expenses",
    icon: "−",
  },
  {
    title: "Profit Reports",
    description: "View product-wise profit and sales reports.",
    href: "/profit-reports",
    icon: "%",
  },
];

export default function Home() {
  const { products, categories, status, errorMessage } = useShopData();

  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState("");
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(getLocalDate());
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDashboardReports() {
      setReportLoading(true);
      setReportError("");

      try {
        const [salesResult, purchasesResult, expensesResult] =
          await Promise.all([
            supabase
              .from("sales")
              .select(`
                id,
                sale_date,
                customer_name,
                payment_method,
                total_amount,
                sale_items (
                  id,
                  product_name,
                  quantity,
                  unit_price,
                  unit_cost,
                  line_total
                )
              `)
              .order("sale_date", { ascending: false }),

            supabase
              .from("purchases")
              .select(
                "id, purchase_date, supplier_name, payment_method, total_amount"
              )
              .order("purchase_date", { ascending: false }),

            supabase
              .from("expenses")
              .select("id, expense_date, amount")
              .order("expense_date", { ascending: false }),
          ]);

        if (salesResult.error) throw salesResult.error;
        if (purchasesResult.error) throw purchasesResult.error;
        if (expensesResult.error) throw expensesResult.error;

        if (!active) return;

        setSales((salesResult.data ?? []) as unknown as Sale[]);
        setPurchases((purchasesResult.data ?? []) as Purchase[]);
        setExpenses((expensesResult.data ?? []) as Expense[]);
      } catch (error) {
        if (!active) return;

        setReportError(
          error instanceof Error
            ? error.message
            : "Could not load dashboard reports."
        );
      } finally {
        if (active) setReportLoading(false);
      }
    }

    void loadDashboardReports();

    return () => {
      active = false;
    };
  }, []);

  const monthStart = getMonthStart(today);

  const todaysSales = today
    ? sales.filter((sale) => getDhakaDateKey(sale.sale_date) === today)
    : [];

  const todaysPurchases = today
    ? purchases.filter(
        (purchase) => getDhakaDateKey(purchase.purchase_date) === today
      )
    : [];

  const todaysExpenses = today
    ? expenses.filter(
        (expense) => getDhakaDateKey(expense.expense_date) === today
      )
    : [];

  const monthlySales = monthStart
    ? sales.filter((sale) => {
        const date = getDhakaDateKey(sale.sale_date);
        return date >= monthStart && date <= today;
      })
    : [];

  const monthlyExpenses = monthStart
    ? expenses.filter((expense) => {
        const date = getDhakaDateKey(expense.expense_date);
        return date >= monthStart && date <= today;
      })
    : [];

  const todaysSalesAmount = todaysSales.reduce(
    (total, sale) => total + numberValue(sale.total_amount),
    0
  );

  const todaysPurchaseAmount = todaysPurchases.reduce(
    (total, purchase) => total + numberValue(purchase.total_amount),
    0
  );

  function calculateGrossProfit(saleList: Sale[]): number {
    return saleList.reduce((total, sale) => {
      const saleProfit = (sale.sale_items ?? []).reduce((itemTotal, item) => {
        const quantity = numberValue(item.quantity);
        const revenue =
          item.line_total != null
            ? numberValue(item.line_total)
            : quantity * numberValue(item.unit_price);
        const cost = quantity * numberValue(item.unit_cost);

        return itemTotal + revenue - cost;
      }, 0);

      return total + saleProfit;
    }, 0);
  }

  const todaysGrossProfit = calculateGrossProfit(todaysSales);
  const monthlyGrossProfit = calculateGrossProfit(monthlySales);

  const todaysExpenseAmount = todaysExpenses.reduce(
    (total, expense) => total + numberValue(expense.amount),
    0
  );

  const monthlyExpenseAmount = monthlyExpenses.reduce(
    (total, expense) => total + numberValue(expense.amount),
    0
  );

  const todaysNetProfit = todaysGrossProfit - todaysExpenseAmount;
  const monthlyNetProfit = monthlyGrossProfit - monthlyExpenseAmount;

  const lowStockProducts = products.filter(
    (product) => product.stockQty <= product.lowStockLevel
  );

  const outOfStockProducts = products.filter(
    (product) => product.stockQty <= 0
  );

  const inventoryValue = products.reduce(
    (total, product) =>
      total + product.stockQty * numberValue(product.costPrice),
    0
  );

  const totalUnits = products.reduce(
    (total, product) => total + product.stockQty,
    0
  );

  const stats = [
    {
      label: "Today's Sales",
      value: reportLoading || !today ? "Loading..." : formatBDT(todaysSalesAmount),
      icon: "৳",
      color: "bg-blue-50 text-blue-700",
      note: today ? todaysSales.length + " sales transactions today" : "Preparing today's report",
    },
    {
      label: "Today's Gross Profit",
      value: reportLoading || !today ? "Loading..." : formatBDT(todaysGrossProfit),
      icon: "↗",
      color: "bg-emerald-50 text-emerald-700",
      note: "Sales revenue minus recorded item costs",
    },
    {
      label: "Today's Net Profit",
      value: reportLoading || !today ? "Loading..." : formatBDT(todaysNetProfit),
      icon: "৳",
      color: todaysNetProfit >= 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700",
      note: formatBDT(todaysExpenseAmount) + " expenses deducted",
    },
    {
      label: "This Month's Net Profit",
      value: reportLoading || !today ? "Loading..." : formatBDT(monthlyNetProfit),
      icon: "%",
      color: monthlyNetProfit >= 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700",
      note: formatBDT(monthlyExpenseAmount) + " expenses this month",
    },
    {
      label: "Products",
      value: status === "ready" ? String(products.length) : "—",
      icon: "▦",
      color: "bg-violet-50 text-violet-700",
      note: "Total products in your shop",
    },
    {
      label: "Low Stock",
      value: status === "ready" ? String(lowStockProducts.length) : "—",
      icon: "!",
      color: "bg-amber-50 text-amber-700",
      note: "At or below stock limit",
    },
    {
      label: "Inventory Value",
      value: status === "ready" ? formatBDT(inventoryValue) : "—",
      icon: "৳",
      color: "bg-cyan-50 text-cyan-700",
      note: "Current stock × saved average purchase cost",
    },
    {
      label: "Categories",
      value: status === "ready" ? String(categories.length) : "—",
      icon: "▤",
      color: "bg-orange-50 text-orange-700",
      note: "Product categories in your shop",
    },
  ];

  const recentTransactions: RecentTransaction[] = [
    ...sales.map((sale) => ({
      id: "sale-" + sale.id,
      date: sale.sale_date,
      type: "Sale" as const,
      party: sale.customer_name?.trim() || "Walk-in Customer",
      amount: numberValue(sale.total_amount),
    })),
    ...purchases.map((purchase) => ({
      id: "purchase-" + purchase.id,
      date: purchase.purchase_date,
      type: "Purchase" as const,
      party: purchase.supplier_name?.trim() || "Supplier not specified",
      amount: numberValue(purchase.total_amount),
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  return (
    <AppShell>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500">
            Here's what's happening in your shop today.
          </p>
        </div>

        <Link
          href="/products"
          className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
        >
          + Add Product
        </Link>
      </header>

      <section className="mb-8">
        <h3 className="mb-4 text-lg font-semibold">Quick Actions</h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xl font-bold text-emerald-700">
                  {action.icon}
                </span>
                <div>
                  <h4 className="font-semibold group-hover:text-emerald-700">
                    {action.title}
                  </h4>
                  <p className="mt-1 text-sm text-slate-500">
                    {action.description}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm font-medium text-emerald-700">
                Open page →
              </p>
            </Link>
          ))}
        </div>
      </section>

      {status === "loading" && (
        <p className="mb-4 text-sm text-slate-500">
          Loading your inventory data...
        </p>
      )}

      {status === "error" && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load inventory data: {errorMessage}
        </p>
      )}

      {reportError && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load dashboard reports: {reportError}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ml-3 font-semibold underline"
          >
            Reload
          </button>
        </div>
      )}

      <section>
        <div className="mb-4">
          <h3 className="text-lg font-semibold">Shop Summary</h3>
          <p className="mt-1 text-sm text-slate-500">
            Today's sales, gross profit, net profit and inventory summary.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stats.map((stat) => (
            <article key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500">{stat.label}</p>
                <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold " + stat.color}>
                  {stat.icon}
                </span>
              </div>
              <p className="mt-5 break-words text-2xl font-bold">{stat.value}</p>
              <p className="mt-2 text-xs text-slate-400">{stat.note}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Inventory Overview</h3>
              <p className="mt-1 text-sm text-slate-500">Current stock summary</p>
            </div>
            <Link href="/products" className="text-sm font-medium text-emerald-700 hover:underline">
              View products →
            </Link>
          </div>

          {status === "ready" && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Total stock units</p>
                <p className="mt-2 text-xl font-bold">{totalUnits.toLocaleString("en-BD")}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Out of stock</p>
                <p className="mt-2 text-xl font-bold text-red-600">{outOfStockProducts.length}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Low stock</p>
                <p className="mt-2 text-xl font-bold text-amber-600">{lowStockProducts.length}</p>
              </div>
            </div>
          )}

          <p className="mt-5 text-xs text-slate-400">
            Inventory value uses the average purchase cost saved for each product. It is not your cash balance.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold">Inventory Alerts</h3>
              <p className="mt-1 text-sm text-slate-500">Products needing attention</p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
              {status === "ready" ? lowStockProducts.length : "—"}
            </span>
          </div>

          {status === "ready" && lowStockProducts.length === 0 && (
            <div className="py-10 text-center">
              <span className="text-3xl text-emerald-600">✓</span>
              <p className="mt-3 text-sm font-medium">No low-stock alerts</p>
              <p className="mt-1 text-xs text-slate-400">All products are above their stock limits.</p>
            </div>
          )}

          {status === "ready" && lowStockProducts.length > 0 && (
            <div className="mt-5 space-y-3">
              {lowStockProducts.slice(0, 5).map((product) => (
                <div key={product.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{product.name}</p>
                    <p className="text-xs text-slate-500">
                      {product.stockQty <= 0 ? "Out of stock" : "Low stock"}
                    </p>
                  </div>
                  <span className={"shrink-0 text-sm font-semibold " + (product.stockQty <= 0 ? "text-red-600" : "text-amber-600")}>
                    {product.stockQty} left
                  </span>
                </div>
              ))}
              {lowStockProducts.length > 5 && (
                <p className="text-xs text-slate-500">
                  And {lowStockProducts.length - 5} more products need attention.
                </p>
              )}
              <Link href="/products" className="inline-block pt-2 text-sm font-medium text-emerald-700 hover:underline">
                Manage products →
              </Link>
            </div>
          )}

          {status !== "ready" && (
            <p className="py-8 text-center text-sm text-slate-400">
              Inventory status will appear when data loads.
            </p>
          )}
        </article>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-semibold">Today's Purchases</h3>
          <p className="mt-1 text-sm text-slate-500">Total value of purchases recorded today</p>
          <p className="mt-5 text-2xl font-bold">
            {reportLoading || !today ? "Loading..." : formatBDT(todaysPurchaseAmount)}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            {today ? todaysPurchases.length + " purchase records today" : "Preparing today's report"}
          </p>
          <Link href="/purchases" className="mt-5 inline-block text-sm font-medium text-emerald-700 hover:underline">
            Record purchase →
          </Link>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-semibold">Today's Expenses</h3>
          <p className="mt-1 text-sm text-slate-500">Recorded operating expenses for today</p>
          <p className="mt-5 text-2xl font-bold">
            {reportLoading || !today ? "Loading..." : formatBDT(todaysExpenseAmount)}
          </p>
          <p className="mt-2 text-xs text-slate-400">{todaysExpenses.length} expense records today</p>
          <Link href="/expenses" className="mt-5 inline-block text-sm font-medium text-emerald-700 hover:underline">
            Manage expenses →
          </Link>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Recent Transactions</h3>
              <p className="mt-1 text-sm text-slate-500">Latest sales and purchases</p>
            </div>
            <Link href="/transactions" className="text-sm font-medium text-emerald-700 hover:underline">
              View all →
            </Link>
          </div>

          {reportLoading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading transactions...</p>
          ) : recentTransactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No sales or purchases recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {recentTransactions.map((transaction) => (
                <div key={transaction.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold " + (transaction.type === "Sale" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700")}>
                      {transaction.type === "Sale" ? "S" : "P"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{transaction.party}</p>
                      <p className="text-xs text-slate-500">
                        {transaction.type} · {formatDate(transaction.date)}
                      </p>
                    </div>
                  </div>
                  <p className={"shrink-0 text-sm font-semibold " + (transaction.type === "Sale" ? "text-emerald-700" : "text-slate-800")}>
                    {formatBDT(transaction.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <p className="mt-6 text-xs text-slate-400">
        Net profit = recorded sales gross profit minus recorded operating expenses.
        Purchases are not deducted again because sold-item costs are already included in gross profit.
        Unrecorded expenses, taxes and other costs are excluded.
      </p>
    </AppShell>
  );
}
