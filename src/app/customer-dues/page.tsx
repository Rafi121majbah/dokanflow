
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/lib/supabase";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  created_at?: string;
};

type Sale = {
  id: string;
  customer_id: string | null;
  customer_name: string | null;
  total_amount: number | string | null;
  paid_amount: number | string | null;
  due_amount: number | string | null;
  payment_status: string | null;
  created_at: string;
};

type Payment = {
  id: string;
  customer_id: string;
  sale_id: string;
  amount: number | string;
  payment_method: string;
  notes: string | null;
  collected_at: string;
};

type CustomerSummary = Customer & {
  totalSales: number;
  totalPaid: number;
  totalDue: number;
  dueSales: number;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(value);

const numberValue = (
  value: number | string | null | undefined
) => Number(value ?? 0) || 0;

const dateTime = (value: string) =>
  new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function CustomerDuesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const [selectedSaleId, setSelectedSaleId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [customerResult, salesResult, paymentResult] =
        await Promise.all([
          supabase
            .from("customers")
            .select("id, name, phone, created_at")
            .order("name", { ascending: true }),

          supabase
            .from("sales")
            .select(
              "id, customer_id, customer_name, total_amount, paid_amount, due_amount, payment_status, created_at"
            )
            .order("created_at", { ascending: false }),

          supabase
            .from("customer_due_payments")
            .select(
              "id, customer_id, sale_id, amount, payment_method, notes, collected_at"
            )
            .order("collected_at", { ascending: false })
            .limit(200),
        ]);

      if (customerResult.error) throw customerResult.error;
      if (salesResult.error) throw salesResult.error;
      if (paymentResult.error) throw paymentResult.error;

      setCustomers((customerResult.data ?? []) as Customer[]);
      setSales((salesResult.data ?? []) as Sale[]);
      setPayments((paymentResult.data ?? []) as Payment[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Data load kora jayni."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const customerMap = useMemo(
    () => new Map(customers.map((customer) => [customer.id, customer])),
    [customers]
  );

  const saleMap = useMemo(
    () => new Map(sales.map((sale) => [sale.id, sale])),
    [sales]
  );

  const dueSales = useMemo(
    () =>
      sales.filter(
        (sale) =>
          Boolean(sale.customer_id) &&
          numberValue(sale.due_amount) > 0
      ),
    [sales]
  );

  const selectedSale = dueSales.find(
    (sale) => sale.id === selectedSaleId
  );

  const summaries = useMemo(() => {
    const map = new Map<string, CustomerSummary>();

    for (const customer of customers) {
      map.set(customer.id, {
        ...customer,
        totalSales: 0,
        totalPaid: 0,
        totalDue: 0,
        dueSales: 0,
      });
    }

    for (const sale of sales) {
      if (!sale.customer_id) continue;

      const customer = map.get(sale.customer_id);
      if (!customer) continue;

      customer.totalSales += numberValue(sale.total_amount);
      customer.totalPaid += numberValue(sale.paid_amount);
      customer.totalDue += Math.max(
        0,
        numberValue(sale.due_amount)
      );

      if (numberValue(sale.due_amount) > 0) {
        customer.dueSales += 1;
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalDue - a.totalDue
    );
  }, [customers, sales]);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return summaries.filter((customer) => {
      const matchesSearch =
        !term ||
        customer.name.toLowerCase().includes(term) ||
        (customer.phone ?? "").toLowerCase().includes(term);

      return (
        matchesSearch &&
        (showAll || customer.totalDue > 0)
      );
    });
  }, [summaries, search, showAll]);

  const totalDue = summaries.reduce(
    (sum, customer) => sum + customer.totalDue,
    0
  );

  const customersWithDue = summaries.filter(
    (customer) => customer.totalDue > 0
  ).length;

  const unlinkedDueSales = sales.filter(
    (sale) =>
      !sale.customer_id &&
      numberValue(sale.due_amount) > 0
  );

  async function handleCollectPayment(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const amountNumber = Number(amount);

    if (!selectedSale) {
      setError("Age customer-er due sale select koro.");
      return;
    }

    if (
      !Number.isFinite(amountNumber) ||
      amountNumber <= 0 ||
      Math.round(amountNumber * 100) !== amountNumber * 100
    ) {
      setError("Valid payment amount dao (maximum 2 decimal places).");
      return;
    }

    const currentDue = numberValue(selectedSale.due_amount);

    if (amountNumber > currentDue) {
      setError(
        `Collection amount baki taka ${money(currentDue)}-er beshi hote parbe na.`
      );
      return;
    }

    setCollecting(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "collect_customer_due",
        {
          p_sale_id: selectedSale.id,
          p_amount: amountNumber,
          p_payment_method: paymentMethod,
          p_notes: notes.trim() || null,
        }
      );

      if (rpcError) throw rpcError;

      if (!data || data.success !== true) {
        throw new Error(
          "Payment confirmation paoa jayni. Refresh kore status check koro."
        );
      }

      setSuccess(
        `Payment ${money(amountNumber)} successfully record hoyeche. Baki: ${money(numberValue(data.due_amount))}.`
      );

      setAmount("");
      setNotes("");
      setSelectedSaleId("");

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Payment save kora jayni."
      );
    } finally {
      setCollecting(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Customer Due Ledger
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Customer due, collection ebong payment history
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading || collecting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Refresh Data"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <p className="font-semibold">Problem hoyeche</p>
            <p className="mt-1 break-words">{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            {success}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Total Outstanding Due
            </p>
            <p className="mt-2 text-2xl font-bold text-rose-600">
              {money(totalDue)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Linked customer sales-er baki
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Customers With Due
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {customersWithDue}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Baki taka ache emon customer
            </p>
          </div>
        </div>

        {unlinkedDueSales.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900">
              Demo ba unlinked due record ache
            </p>
            <p className="mt-1 text-sm text-amber-800">
              {unlinkedDueSales.length} ti sale-e due ache kintu
              customer link nei. Egulo customer-wise total-e count
              hoyni, ebong ei page theke collect kora jabe na.
            </p>
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Collect Customer Payment
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Customer-er linked due sale select kore partial ba full payment record koro.
            </p>
          </div>

          <form
            onSubmit={handleCollectPayment}
            className="mt-5 grid gap-4 md:grid-cols-2"
          >
            <div className="md:col-span-2">
              <label
                htmlFor="due-sale"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Customer / Due Sale
              </label>
              <select
                id="due-sale"
                value={selectedSaleId}
                onChange={(event) => {
                  setSelectedSaleId(event.target.value);
                  setError("");
                  setSuccess("");
                }}
                required
                disabled={loading || collecting || dueSales.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100"
              >
                <option value="">Select customer and sale</option>
                {dueSales.map((sale) => {
                  const customer = customerMap.get(
                    sale.customer_id as string
                  );

                  return (
                    <option key={sale.id} value={sale.id}>
                      {customer?.name ?? sale.customer_name ?? "Customer"} — Due{" "}
                      {money(numberValue(sale.due_amount))} — Sale{" "}
                      {sale.id.slice(0, 8)}
                    </option>
                  );
                })}
              </select>

              {dueSales.length === 0 && !loading && (
                <p className="mt-2 text-xs text-amber-700">
                  Payment collect korar jonno kono linked outstanding sale paoa jayni.
                </p>
              )}
            </div>

            {selectedSale && (
              <div className="rounded-lg bg-slate-50 p-4 md:col-span-2">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Customer</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {customerMap.get(selectedSale.customer_id as string)?.name ??
                        selectedSale.customer_name ??
                        "Customer"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Sale Total</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {money(numberValue(selectedSale.total_amount))}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Current Due</p>
                    <p className="mt-1 font-semibold text-rose-600">
                      {money(numberValue(selectedSale.due_amount))}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="payment-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Collection Amount (৳)
              </label>
              <input
                id="payment-amount"
                type="number"
                min="0.01"
                max={selectedSale ? numberValue(selectedSale.due_amount) : undefined}
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                disabled={!selectedSale || collecting}
                placeholder="Enter amount"
                className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100"
              />
              {selectedSale && (
                <button
                  type="button"
                  onClick={() =>
                    setAmount(
                      String(numberValue(selectedSale.due_amount).toFixed(2))
                    )
                  }
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Collect full due ({money(numberValue(selectedSale.due_amount))})
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="payment-method"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Payment Method
              </label>
              <select
                id="payment-method"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                disabled={collecting}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
                <option value="bank">Bank Transfer</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="payment-notes"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Notes (optional)
              </label>
              <input
                id="payment-notes"
                type="text"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={500}
                disabled={collecting}
                placeholder="Transaction ID or other details"
                className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={
                  loading ||
                  collecting ||
                  !selectedSale ||
                  dueSales.length === 0
                }
                className="w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {collecting ? "Saving Payment..." : "Record Payment"}
              </button>
              <p className="mt-2 text-xs text-slate-500">
                Submit korle payment record save hobe ebong selected sale-er due update hobe.
              </p>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Customer Accounts
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Customer-wise sales, paid amount ebong outstanding balance
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showAll}
                onChange={(event) => setShowAll(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
              />
              Show all customers
            </label>
          </div>

          <div className="mt-4">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search customer name or phone..."
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Customer data load hocche...
            </div>
          ) : error && customers.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Customer data load kora jayni.
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Kono customer paoa jayni.
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Total Sales</th>
                    <th className="px-4 py-3 font-semibold">Paid</th>
                    <th className="px-4 py-3 font-semibold">Outstanding</th>
                    <th className="px-4 py-3 font-semibold">Due Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-900">
                          {customer.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {customer.phone || "Phone not saved"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-700">
                        {money(customer.totalSales)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-emerald-700">
                        {money(customer.totalPaid)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold">
                        <span
                          className={
                            customer.totalDue > 0
                              ? "text-rose-600"
                              : "text-slate-500"
                          }
                        >
                          {money(customer.totalDue)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {customer.dueSales}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Payment Collection History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Shesh 200 ta collection record, notun record age
            </p>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Payment history load hocche...
            </p>
          ) : payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Ekhono kono due collection record nei.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Sale</th>
                    <th className="px-4 py-3 font-semibold">Method</th>
                    <th className="px-4 py-3 font-semibold">Amount</th>
                    <th className="px-4 py-3 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => {
                    const customer = customerMap.get(payment.customer_id);
                    const sale = saleMap.get(payment.sale_id);

                    return (
                      <tr
                        key={payment.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                          {dateTime(payment.collected_at)}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-slate-900">
                            {customer?.name ?? "Customer"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {customer?.phone ?? "No phone"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                          {sale
                            ? sale.id.slice(0, 8)
                            : payment.sale_id.slice(0, 8)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 capitalize text-slate-600">
                          {payment.payment_method}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 font-semibold text-emerald-700">
                          {money(numberValue(payment.amount))}
                        </td>
                        <td className="max-w-[220px] px-4 py-4 text-slate-500">
                          {payment.notes || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
