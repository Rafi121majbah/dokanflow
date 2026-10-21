// Shared data types for DokanFlow.
// Field names match the Supabase tables.

export type Category = {
  id: string;
  name: string;
  createdAt: string;
};

export type Product = {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  categoryId: string | null;
  costPrice: number;
  sellPrice: number;
  stockQty: number;
  lowStockLevel: number;
  createdAt: string;
  updatedAt: string;
};

// What the user supplies when creating or editing a product.
export type ProductInput = {
  name: string;
  categoryId: string | null;
  costPrice: number;
  sellPrice: number;
  stockQty: number;
  lowStockLevel: number;
};