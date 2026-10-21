import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import ProductsView from "@/components/ProductsView";

export const metadata: Metadata = {
  title: "Products | DokanFlow",
};

export default function ProductsPage() {
  return (
    <AppShell>
      <ProductsView />
    </AppShell>
  );
}
