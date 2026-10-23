"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type MenuItem = {
  label: string;
  href?: string;
};

const menu: MenuItem[] = [
  // Available / Working pages
  { label: "Dashboard", href: "/" },
  { label: "Products", href: "/products" },
  { label: "Daily Purchase", href: "/purchases" },
  { label: "Daily Sales", href: "/sales" },
  { label: "Sales History", href: "/sales-history" },
  { label: "Customer Dues", href: "/customer-dues" },
  { label: "Transaction History", href: "/transactions" },
  { label: "Expenses", href: "/expenses" },
  { label: "Profit Reports", href: "/profit-reports" },

  // Coming Soon pages — kept at the bottom
  { label: "Categories" },
  { label: "Barcode & Labels" },
  { label: "Point of Sale" },
  { label: "Inventory" },
  { label: "Settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-emerald-700">
            DokanFlow
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            SMART SHOP MANAGEMENT
          </p>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex gap-2 overflow-x-auto md:flex-col"
        >
          {menu.map((item) => {
            if (item.href === undefined) {
              return (
                <span
                  key={item.label}
                  aria-disabled="true"
                  className="flex cursor-not-allowed items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm text-slate-400"
                >
                  {item.label}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                    Soon
                  </span>
                </span>
              );
            }

            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  active
                    ? "bg-emerald-50 font-semibold text-emerald-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 hidden rounded-xl bg-slate-50 p-4 md:block">
          <p className="text-sm font-semibold">Your shop</p>
          <p className="mt-1 text-xs text-slate-500">
            Shop management workspace
          </p>
        </div>
      </aside>

      <section className="min-w-0 flex-1 p-5 md:p-8">
        {children}

        <footer className="mt-8 text-center text-xs text-slate-400">
          DokanFlow · Shop smarter, grow faster
        </footer>
      </section>
    </main>
  );
}