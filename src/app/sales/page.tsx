
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useShopData } from "@/lib/useShopData";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  stockQty: number;
  sellPrice: number;
};

type Batch = {
  id: string;
  product_id: string;
  unit_cost: number | string;
  selling_price: number | string;
  quantity_remaining: number;
  is_initial: boolean;
  created_at: string;
};

type CartItem = {
  product: Product;
  quantity: number;
};

type ReceiptItem = {
  product_name?: string;
  quantity: number;
  unit_price: number | string;
  line_total?: number | string;
};

type SaleResult = {
  success?: boolean;
  message?: string;
  error?: string;
  sale_id?: string;
  customer_id?: string;
  quantity_sold?: number;
  total_amount?: number | string;
  paid_amount?: number | string;
  due_amount?: number | string;
  payment_status?: string;
  gross_profit?: number | string;
  items?: ReceiptItem[];
};

type ReceiptDetails = {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  paymentMethod: string;
  notes: string;
  createdAt: string;
};

const paymentMethods = [
  { value: "cash", label: "Cash" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "card", label: "Card" },
  { value: "bank", label: "Bank" },
  { value: "other", label: "Other" },
  { value: "due", label: "Due" },
];

const paymentLabel = (method: string) =>
  paymentMethods.find((item) => item.value === method)?.label ?? method;

const money = (value: number | string | null | undefined) =>
  `BDT ${Number(value ?? 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function SalesPage() {
  const { products, status, errorMessage } = useShopData();

  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchError, setBatchError] = useState("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paidAmount, setPaidAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState("");
  const [receipt, setReceipt] = useState<SaleResult | null>(null);
  const [receiptDetails, setReceiptDetails] =
    useState<ReceiptDetails | null>(null);
  const [emailStatus, setEmailStatus] = useState("");

  const loadBatches = useCallback(async () => {
    setBatchError("");

    const { data, error } = await supabase
      .from("product_batches")
      .select(
        "id, product_id, unit_cost, selling_price, quantity_remaining, is_initial, created_at"
      )
      .gt("quantity_remaining", 0)
      .order("is_initial", { ascending: false })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      setBatchError("Batch price load kora jayni: " + error.message);
      return;
    }

    setBatches((data ?? []) as Batch[]);
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return (products as Product[])
      .filter((product) =>
        term ? product.name.toLowerCase().includes(term) : true
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search]);

  const cartQuantity = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartLines = useMemo(
    () =>
      cart.map((item) => {
        let remaining = item.quantity;
        let total = 0;

        const productBatches = batches.filter(
          (batch) => batch.product_id === item.product.id
        );

        for (const batch of productBatches) {
          if (remaining <= 0) break;

          const take = Math.min(
            remaining,
            Number(batch.quantity_remaining)
          );

          total += take * Number(batch.selling_price);
          remaining -= take;
        }

        if (remaining > 0 && productBatches.length === 0) {
          total += remaining * Number(item.product.sellPrice);
          remaining = 0;
        }

        return {
          ...item,
          estimatedTotal: total,
          remainingUnpriced: remaining,
        };
      }),
    [cart, batches]
  );

  const estimatedTotal = useMemo(
    () => cartLines.reduce((sum, item) => sum + item.estimatedTotal, 0),
    [cartLines]
  );

  const amountPaid =
    paymentMethod === "due"
      ? 0
      : paidAmount.trim() === ""
        ? estimatedTotal
        : Number(paidAmount);

  const estimatedDue = Math.max(0, estimatedTotal - amountPaid);

  function addToCart(product: Product) {
    setPageError("");
    setReceipt(null);
    setReceiptDetails(null);
    setEmailStatus("");

    if (Number(product.stockQty) <= 0) {
      setPageError(`${product.name}: stock nei.`);
      return;
    }

    setCart((current) => {
      const existing = current.find(
        (item) => item.product.id === product.id
      );

      if (existing) {
        if (existing.quantity >= Number(product.stockQty)) {
          setPageError(
            `${product.name}: available stock-er beshi add kora jabe na.`
          );
          return current;
        }

        return current.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { product, quantity: 1 }];
    });
  }

  function changeQuantity(productId: string, value: number) {
    setPageError("");
    setReceipt(null);
    setReceiptDetails(null);
    setEmailStatus("");

    if (!Number.isInteger(value) || value < 1) return;

    setCart((current) =>
      current.map((item) => {
        if (item.product.id !== productId) return item;

        if (value > Number(item.product.stockQty)) {
          setPageError(
            `${item.product.name}: available stock ${item.product.stockQty}.`
          );
          return item;
        }

        return { ...item, quantity: value };
      })
    );
  }

  function removeFromCart(productId: string) {
    setCart((current) =>
      current.filter((item) => item.product.id !== productId)
    );
    setReceipt(null);
    setReceiptDetails(null);
    setPageError("");
    setEmailStatus("");
  }

  function clearCart() {
    setCart([]);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setPaymentMethod("cash");
    setPaidAmount("");
    setNotes("");
    setPageError("");
    setReceipt(null);
    setReceiptDetails(null);
    setEmailStatus("");
  }

  async function checkout() {
    if (saving) return;

    setPageError("");
    setReceipt(null);
    setReceiptDetails(null);
    setEmailStatus("");

    if (cart.length === 0) {
      setPageError("Age cart-e product add koro.");
      return;
    }

    if (batchError) {
      setPageError("Batch data load hoyni. Page refresh kore try koro.");
      return;
    }

    for (const item of cart) {
      if (
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > Number(item.product.stockQty)
      ) {
        setPageError(`${item.product.name}: quantity ba stock check koro.`);
        return;
      }

      const productBatches = batches.filter(
        (batch) => batch.product_id === item.product.id
      );

      const availableBatches = productBatches.reduce(
        (sum, batch) => sum + Number(batch.quantity_remaining),
        0
      );

      if (
        productBatches.length > 0 &&
        item.quantity > availableBatches
      ) {
        setPageError(
          `${item.product.name}: batch stock ${availableBatches}, cart quantity ${item.quantity}.`
        );
        return;
      }
    }

    const normalizedEmail = customerEmail.trim().toLowerCase();

    if (normalizedEmail) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (
        normalizedEmail.length > 254 ||
        !emailPattern.test(normalizedEmail)
      ) {
        setPageError("Customer-er valid email address dao.");
        return;
      }

      if (!customerName.trim() || !customerPhone.trim()) {
        setPageError(
          "Email save korte customer name ebong phone duita-i dite hobe."
        );
        return;
      }
    }

    if (
      paymentMethod === "due" &&
      (!customerName.trim() || !customerPhone.trim())
    ) {
      setPageError("Due sale-er jonno customer name ebong phone dorkar.");
      return;
    }

    if (paymentMethod !== "due") {
      if (
        !Number.isFinite(amountPaid) ||
        amountPaid < 0 ||
        amountPaid > estimatedTotal
      ) {
        setPageError("Paid amount bill total-er moddhe dite hobe.");
        return;
      }

      if (amountPaid < estimatedTotal) {
        if (!customerName.trim() || !customerPhone.trim()) {
          setPageError(
            "Partial payment hole customer name ebong phone dite hobe."
          );
          return;
        }
      }
    }

    setSaving(true);

    try {
      const details: ReceiptDetails = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: normalizedEmail,
        paymentMethod,
        notes: notes.trim(),
        createdAt: new Date().toLocaleString("en-BD"),
      };

      const { data, error } = await supabase.rpc(
        "record_pos_sale_with_email",
        {
          p_items: cart.map((item) => ({
            product_id: item.product.id,
            quantity: item.quantity,
          })),
          p_customer_name: details.customerName || null,
          p_customer_phone: details.customerPhone || null,
          p_payment_method: paymentMethod,
          p_notes: details.notes || null,
          p_paid_amount: paymentMethod === "due" ? 0 : amountPaid,
          p_customer_email: details.customerEmail || null,
        }
      );

      if (error) {
        setPageError("Sale save failed: " + error.message);
        return;
      }

      const result = data as SaleResult | null;

      if (!result || result.success !== true) {
        setPageError(
          result?.message ||
            result?.error ||
            "Sale save hoyni. Database response check koro."
        );
        return;
      }

      // Save the receipt immediately after the sale succeeds.
      // Never retry the sale just because email sending fails.
      setReceiptDetails(details);
      setReceipt(result);
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setPaymentMethod("cash");
      setPaidAmount("");
      setNotes("");

      await loadBatches();

      if (details.customerEmail) {
        setEmailStatus("Sending receipt email...");

        try {
          const emailItems = (result.items ?? []).map((item) => ({
            product_name: item.product_name ?? "Product",
            quantity: Number(item.quantity),
            unit_price: Number(item.unit_price),
            line_total: Number(
              item.line_total ??
                Number(item.quantity) * Number(item.unit_price)
            ),
          }));

          if (emailItems.length === 0) {
            setEmailStatus(
              "Sale saved, but email was not sent: receipt items are missing from the database response. Check the RPC result."
            );
          } else {
            const { data: emailData, error: emailError } =
              await supabase.functions.invoke("send-sale-receipt", {
                body: {
                  email: details.customerEmail,
                  customerName: details.customerName || "Customer",
                  saleId: result.sale_id ?? "",
                  items: emailItems,
                  total: Number(result.total_amount ?? 0),
                  paid: Number(result.paid_amount ?? 0),
                  due: Number(result.due_amount ?? 0),
                },
              });

            if (emailError) {
              console.error("Receipt email function error:", emailError);

              let detailsMessage = emailError.message;

              try {
                const response = (
                  emailError as typeof emailError & {
                    context?: Response;
                  }
                ).context;

                if (response) {
                  const responseText = await response.clone().text();
                  if (responseText) {
                    detailsMessage += ` | Details: ${responseText}`;
                  }
                }
              } catch (readError) {
                console.error("Could not read email error details:", readError);
              }

              setEmailStatus(
                `Sale saved, but email request failed: ${detailsMessage}`
              );
            } else {
              console.log("Receipt email function response:", emailData);

              if (emailData?.success === true) {
                setEmailStatus(
                  `Email function reported success for ${details.customerEmail}. Check Resend Logs to confirm delivery.`
                );
              } else {
                const responseMessage =
                  emailData?.error ||
                  emailData?.message ||
                  JSON.stringify(emailData);

                setEmailStatus(
                  `Sale saved, but email was not confirmed as sent. Function response: ${responseMessage}`
                );
              }
            }
          }
        } catch (emailError) {
          console.error("Receipt email unexpected error:", emailError);

          setEmailStatus(
            `Sale saved, but email sending encountered an error: ${
              emailError instanceof Error
                ? emailError.message
                : String(emailError)
            }`
          );
        }
      } else {
        setEmailStatus("");
      }
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : "Unexpected error hoyeche."
      );
    } finally {
      setSaving(false);
    }
  }

  const receiptItems = receipt?.items ?? [];
  const receiptTotal = Number(receipt?.total_amount ?? 0);
  const receiptPaid = Number(receipt?.paid_amount ?? 0);
  const receiptDue = Number(receipt?.due_amount ?? 0);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden !important;
            }

            #pos-print-receipt,
            #pos-print-receipt * {
              visibility: visible !important;
            }

            #pos-print-receipt {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: 80mm !important;
              padding: 4mm !important;
              margin: 0 !important;
              color: #000 !important;
              background: #fff !important;
              font-size: 12px !important;
            }

            #pos-print-receipt table {
              width: 100% !important;
              border-collapse: collapse !important;
              table-layout: fixed !important;
            }

            #pos-print-receipt th,
            #pos-print-receipt td {
              padding: 4px 2px !important;
              border-bottom: 1px dashed #999 !important;
              text-align: left !important;
              overflow-wrap: anywhere !important;
              word-break: break-word !important;
            }

            #pos-print-receipt .receipt-right {
              text-align: right !important;
            }

            .no-print {
              display: none !important;
            }
          }
        `}</style>

        <div className="no-print flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Point of Sale</h1>
            <p className="mt-1 text-sm text-gray-500">
              Product select koro, cart banao, ek bill-e checkout koro.
            </p>
          </div>

          <button
            onClick={clearCart}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
          >
            New Bill / Clear
          </button>
        </div>

        {status === "error" && (
          <div className="no-print rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessage || "Product load kora jayni."}
          </div>
        )}

        {batchError && (
          <div className="no-print rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            {batchError}
          </div>
        )}

        {pageError && (
          <div className="no-print rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {pageError}
          </div>
        )}

        {receipt && (
          <section className="space-y-4">
            <div className="no-print rounded-xl border border-green-200 bg-green-50 p-4">
              <h2 className="text-lg font-bold text-green-800">
                Sale saved successfully
              </h2>
              <p className="mt-1 text-sm text-green-700">
                Bill total: {money(receiptTotal)} · Paid: {money(receiptPaid)} ·
                Due: {money(receiptDue)}
              </p>

              {emailStatus && (
                <p
                  className="mt-2 break-words text-sm text-gray-700"
                  role="status"
                >
                  {emailStatus}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => window.print()}
                  className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800"
                >
                  Print Receipt
                </button>
                <button
                  onClick={clearCart}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-50"
                >
                  Start New Bill
                </button>
              </div>
            </div>

            <div
              id="pos-print-receipt"
              className="mx-auto max-w-md rounded-xl border border-gray-200 bg-white p-5 text-gray-900"
            >
              <div className="text-center">
                <h2 className="text-xl font-bold">DokanFlow</h2>
                <p className="text-sm">Sales Receipt</p>
                <p className="mt-2 break-all text-xs">
                  Bill ID: {receipt.sale_id || "—"}
                </p>
                <p className="text-xs">
                  {receiptDetails?.createdAt || "—"}
                </p>
              </div>

              <div className="my-4 border-t border-dashed border-gray-400" />

              <div className="space-y-1 text-sm">
                <p>
                  <strong>Customer:</strong>{" "}
                  {receiptDetails?.customerName || "Walk-in customer"}
                </p>

                {receiptDetails?.customerPhone && (
                  <p>
                    <strong>Phone:</strong> {receiptDetails.customerPhone}
                  </p>
                )}

                {receiptDetails?.customerEmail && (
                  <p className="break-all">
                    <strong>Email:</strong> {receiptDetails.customerEmail}
                  </p>
                )}

                <p>
                  <strong>Payment Method:</strong>{" "}
                  {paymentLabel(receiptDetails?.paymentMethod || "")}
                </p>
              </div>

              <table className="mt-4 w-full table-fixed text-xs">
                <colgroup>
                  <col style={{ width: "38%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "25%" }} />
                  <col style={{ width: "25%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="receipt-right">Qty</th>
                    <th className="receipt-right">Price</th>
                    <th className="receipt-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {receiptItems.map((item, index) => (
                    <tr key={`${item.product_name ?? "item"}-${index}`}>
                      <td>{item.product_name || "Product"}</td>
                      <td className="receipt-right">{item.quantity}</td>
                      <td className="receipt-right">
                        {money(item.unit_price)}
                      </td>
                      <td className="receipt-right">
                        {money(
                          item.line_total ??
                            Number(item.quantity) * Number(item.unit_price)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="my-3 border-t border-dashed border-gray-400" />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between font-bold">
                  <span>Bill Total</span>
                  <span>{money(receiptTotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span>Paid</span>
                  <span>{money(receiptPaid)}</span>
                </div>

                <div className="flex justify-between font-bold">
                  <span>Due</span>
                  <span>{money(receiptDue)}</span>
                </div>
              </div>

              {receiptDetails?.notes && (
                <>
                  <div className="my-3 border-t border-dashed border-gray-400" />
                  <p className="text-xs">
                    <strong>Note:</strong> {receiptDetails.notes}
                  </p>
                </>
              )}

              <div className="my-4 border-t border-dashed border-gray-400" />

              <p className="text-center text-xs">
                Thank you for shopping with us!
              </p>
            </div>
          </section>
        )}

        <div className="no-print grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
          <section className="space-y-4 lg:col-span-3">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <label
                htmlFor="product-search"
                className="mb-2 block text-sm font-semibold text-gray-700"
              >
                Search Products
              </label>
              <input
                id="product-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Product name likhe search koro..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <p className="mt-2 text-xs text-gray-500">
                Product-e click korle cart-e add hobe.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addToCart(product)}
                  disabled={saving || Number(product.stockQty) <= 0}
                  className="rounded-xl border border-gray-200 bg-white p-4 text-left transition hover:border-blue-400 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-semibold text-gray-900">
                      {product.name}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">
                      {money(product.sellPrice)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                    <span>Stock: {product.stockQty}</span>
                    <span className="font-semibold text-blue-700">+ Add</span>
                  </div>
                </button>
              ))}

              {filteredProducts.length === 0 && (
                <div className="rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-500 sm:col-span-2">
                  Kono product paoa jayni.
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4 lg:col-span-2">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">
                  Current Bill
                </h2>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                  {cartQuantity} items
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="mt-5 rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
                  Cart empty. Bamer dik theke product add koro.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {cartLines.map((item) => (
                    <div
                      key={item.product.id}
                      className="rounded-lg border border-gray-200 p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">
                            {item.product.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Estimated total: {money(item.estimatedTotal)}
                          </p>
                          {item.remainingUnpriced > 0 && (
                            <p className="mt-1 text-xs text-amber-700">
                              Full price estimate unavailable for this quantity.
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          className="text-xs font-semibold text-red-600 hover:text-red-800"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(item.product.id, item.quantity - 1)
                            }
                            disabled={item.quantity <= 1}
                            className="h-8 w-8 rounded-md border border-gray-300 font-bold disabled:opacity-40"
                          >
                            −
                          </button>

                          <input
                            aria-label={`Quantity for ${item.product.name}`}
                            type="number"
                            min={1}
                            max={item.product.stockQty}
                            step={1}
                            value={item.quantity}
                            onChange={(event) =>
                              changeQuantity(
                                item.product.id,
                                Number(event.target.value)
                              )
                            }
                            className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-center text-sm"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(item.product.id, item.quantity + 1)
                            }
                            disabled={
                              item.quantity >= Number(item.product.stockQty)
                            }
                            className="h-8 w-8 rounded-md border border-gray-300 font-bold disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <span className="font-bold text-gray-900">
                          {money(item.estimatedTotal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 border-t border-dashed border-gray-300 pt-4">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Total quantity</span>
                  <span>{cartQuantity}</span>
                </div>
                <div className="mt-2 flex justify-between text-xl font-bold text-gray-900">
                  <span>Estimated Bill</span>
                  <span>{money(estimatedTotal)}</span>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  Final amount database-er FIFO batch price diye calculate hobe.
                </p>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="text-lg font-bold text-gray-900">
                Checkout Details
              </h2>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Customer Name
                </label>
                <input
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Walk-in hole blank rakha jabe"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Customer Phone
                </label>
                <input
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="Due thakle phone dorkar"
                  inputMode="tel"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Customer Email (Optional)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  placeholder="customer@example.com"
                  autoComplete="email"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Email save korte customer name ebong phone-o dite hobe.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(event) => {
                    const method = event.target.value;
                    setPaymentMethod(method);
                    setPaidAmount(method === "due" ? "0" : "");
                  }}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  {paymentMethods.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>
              </div>

              {paymentMethod !== "due" && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Amount Paid
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={estimatedTotal}
                    step="0.01"
                    value={paidAmount}
                    onChange={(event) => setPaidAmount(event.target.value)}
                    placeholder={`Default: ${estimatedTotal.toFixed(2)}`}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Blank rakhle full bill paid dhora hobe.
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={2}
                  placeholder="Sale-er note..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2 rounded-lg bg-gray-50 p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Bill Total</span>
                  <span className="font-semibold">
                    {money(estimatedTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Paid</span>
                  <span>{money(amountPaid)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Estimated Due</span>
                  <span
                    className={
                      estimatedDue > 0 ? "text-red-600" : "text-green-700"
                    }
                  >
                    {money(estimatedDue)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={checkout}
                disabled={saving || cart.length === 0 || Boolean(batchError)}
                className="w-full rounded-lg bg-blue-600 px-4 py-3 font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving Sale..." : "Complete Sale"}
              </button>

              <p className="text-xs leading-5 text-gray-500">
                Complete Sale click korle cart-er sob product ekta bill-e save
                hobe. Database stock, batch pricing, paid amount ebong due
                record korbe.
              </p>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
