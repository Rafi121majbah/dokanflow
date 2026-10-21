import type { Category, Product, ProductInput } from "./types";
import { LIMITS, assertValidProductInput, cleanName } from "./validation";
import { supabase } from "./supabase";

export type StockMovement = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  movementType: "stock_in" | "stock_out" | "adjustment";
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  createdAt: string;
};

export interface ShopRepository {
  listProducts(): Promise<Product[]>;
  createProduct(input: ProductInput): Promise<Product>;
  updateProduct(id: string, input: ProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  listCategories(): Promise<Category[]>;
  createCategory(name: string): Promise<Category>;
  adjustStock(
    productId: string,
    quantityChange: number,
    reason?: string,
  ): Promise<{ previousStock: number; newStock: number }>;
  listStockHistory(): Promise<StockMovement[]>;
}

const DEFAULT_CATEGORIES = [
  "Grocery",
  "Beverages",
  "Snacks",
  "Household",
  "Personal Care",
  "Stationery",
];

type CategoryRow = {
  id: string;
  name: string;
  created_at: string;
};

type ProductRow = {
  id: string;
  owner_id: string;
  name: string;
  sku: string | null;
  barcode: string;
  category: string | null;
  category_id: string | null;
  purchase_price: number | string;
  selling_price: number | string;
  stock: number;
  low_stock_level: number;
  created_at: string;
  updated_at: string;
};

type StockMovementRow = {
  id: string;
  product_id: string;
  movement_type: "stock_in" | "stock_out" | "adjustment";
  quantity_change: number;
  previous_stock: number;
  new_stock: number;
  reason: string | null;
  created_at: string;
};

async function getUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;
  if (!data.user) throw new Error("Please log in to continue.");

  return data.user.id;
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  };
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku ?? "",
    barcode: row.barcode,
    name: row.name,
    categoryId: row.category_id,
    costPrice: Number(row.purchase_price),
    sellPrice: Number(row.selling_price),
    stockQty: Number(row.stock),
    lowStockLevel: Number(row.low_stock_level),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureDefaultCategories(
  ownerId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("categories")
    .select("name")
    .eq("owner_id", ownerId);

  if (error) throw error;

  const existing = new Set(
    (data ?? []).map((row) => row.name.toLowerCase()),
  );

  const missing = DEFAULT_CATEGORIES
    .filter((name) => !existing.has(name.toLowerCase()))
    .map((name) => ({ owner_id: ownerId, name }));

  if (missing.length > 0) {
    const { error: insertError } = await supabase
      .from("categories")
      .insert(missing);

    if (insertError) throw insertError;
  }
}

async function getCategoryName(
  categoryId: string | null,
  ownerId: string,
): Promise<string | null> {
  if (!categoryId) return null;

  const { data, error } = await supabase
    .from("categories")
    .select("name")
    .eq("id", categoryId)
    .eq("owner_id", ownerId)
    .single();

  if (error) throw error;

  return data.name;
}

async function nextSku(ownerId: string): Promise<string> {
  const { data, error } = await supabase
    .from("products")
    .select("sku")
    .eq("owner_id", ownerId);

  if (error) throw error;

  const taken = new Set((data ?? []).map((row) => row.sku));

  let counter = 1;
  let sku = "";

  do {
    sku = `DF-${String(counter).padStart(6, "0")}`;
    counter++;
  } while (taken.has(sku));

  return sku;
}

export const repository: ShopRepository = {
  async listProducts() {
    const ownerId = await getUserId();

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return (data ?? []).map((row) =>
      mapProduct(row as ProductRow),
    );
  },

  async createProduct(input) {
    assertValidProductInput(input);

    const ownerId = await getUserId();
    const categoryName = await getCategoryName(
      input.categoryId,
      ownerId,
    );
    const sku = await nextSku(ownerId);

    const { data, error } = await supabase
      .from("products")
      .insert({
        owner_id: ownerId,
        sku,
        name: cleanName(input.name),
        category: categoryName,
        category_id: input.categoryId,
        purchase_price: input.costPrice,
        selling_price: input.sellPrice,
        stock: input.stockQty,
        low_stock_level: input.lowStockLevel,
      })
      .select("*")
      .single();

    if (error) throw error;

    return mapProduct(data as ProductRow);
  },

  async updateProduct(id, input) {
    assertValidProductInput(input);

    const ownerId = await getUserId();
    const categoryName = await getCategoryName(
      input.categoryId,
      ownerId,
    );

    const { data, error } = await supabase
      .from("products")
      .update({
        name: cleanName(input.name),
        category: categoryName,
        category_id: input.categoryId,
        purchase_price: input.costPrice,
        selling_price: input.sellPrice,
        stock: input.stockQty,
        low_stock_level: input.lowStockLevel,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select("*")
      .single();

    if (error) throw error;

    return mapProduct(data as ProductRow);
  },

  async deleteProduct(id) {
    const ownerId = await getUserId();

    const { data, error } = await supabase
      .from("products")
      .delete()
      .eq("id", id)
      .eq("owner_id", ownerId)
      .select("id");

    if (error) throw error;

    if (!data?.length) {
      throw new Error("Product not found or access denied.");
    }
  },

  async listCategories() {
    const ownerId = await getUserId();

    await ensureDefaultCategories(ownerId);

    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("owner_id", ownerId)
      .order("name", { ascending: true });

    if (error) throw error;

    return (data ?? []).map((row) =>
      mapCategory(row as CategoryRow),
    );
  },

  async createCategory(name) {
    const clean = cleanName(name);

    if (!clean || clean.length > LIMITS.categoryLength) {
      throw new Error("Invalid category name.");
    }

    const ownerId = await getUserId();

    const { data, error } = await supabase
      .from("categories")
      .upsert(
        { owner_id: ownerId, name: clean },
        { onConflict: "owner_id,name" },
      )
      .select("*")
      .single();

    if (error) throw error;

    return mapCategory(data as CategoryRow);
  },

  async adjustStock(productId, quantityChange, reason) {
    if (
      !Number.isSafeInteger(quantityChange) ||
      quantityChange === 0
    ) {
      throw new Error("Stock change must be a non-zero whole number.");
    }

    const cleanReason = reason?.trim() || null;

    if (cleanReason && cleanReason.length > 500) {
      throw new Error("Reason must be 500 characters or fewer.");
    }

    await getUserId();

    const { data, error } = await supabase.rpc(
      "adjust_product_stock",
      {
        p_product_id: productId,
        p_quantity_change: quantityChange,
        p_reason: cleanReason,
      },
    );

    if (error) throw error;

    const result = (data as {
      previous_stock: number;
      new_stock: number;
    }[] | null)?.[0];

    if (!result) {
      throw new Error("Stock adjustment returned no result.");
    }

    return {
      previousStock: Number(result.previous_stock),
      newStock: Number(result.new_stock),
    };
  },

  async listStockHistory() {
    const ownerId = await getUserId();

    const { data, error } = await supabase
      .from("inventory_movements")
      .select(
        "id, product_id, movement_type, quantity_change, previous_stock, new_stock, reason, created_at",
      )
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    const movements = (data ?? []) as StockMovementRow[];
    if (movements.length === 0) return [];

    const products = await this.listProducts();
    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );

    return movements.map((movement) => {
      const product = productMap.get(movement.product_id);

      return {
        id: movement.id,
        productId: movement.product_id,
        productName: product?.name ?? "Deleted product",
        sku: product?.sku ?? "",
        movementType: movement.movement_type,
        quantityChange: Number(movement.quantity_change),
        previousStock: Number(movement.previous_stock),
        newStock: Number(movement.new_stock),
        reason: movement.reason,
        createdAt: movement.created_at,
      };
    });
  },
};

export const localRepository: ShopRepository = repository;
