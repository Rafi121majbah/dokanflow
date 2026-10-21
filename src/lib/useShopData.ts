"use client";

import { useCallback, useEffect, useState } from "react";
import { repository } from "./repository";
import { getErrorMessage } from "./utils";
import { NEW_CATEGORY, type ParsedForm } from "./validation";
import type { Category, Product, ProductInput } from "./types";

type Data = { products: Product[]; categories: Category[] };
type Status = "loading" | "ready" | "error";

async function fetchAll(): Promise<Data> {
  const [products, categories] = await Promise.all([
    repository.listProducts(),
    repository.listCategories(),
  ]);
  return { products, categories };
}

// Screens use this hook and never touch storage directly.
export function useShopData() {
  const [data, setData] = useState<Data>({ products: [], categories: [] });
  const [status, setStatus] = useState<Status>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  // Load once when the screen opens (browser only, because localStorage lives there).
  useEffect(() => {
    let active = true;
    fetchAll()
      .then((loaded) => {
        if (!active) return;
        setData(loaded);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setData(await fetchAll());
  }, []);

  // id = null creates a new product, otherwise edits that product.
  const saveProduct = useCallback(
    async (id: string | null, form: ParsedForm) => {
      let categoryId: string | null =
        form.categoryChoice === "" ? null : form.categoryChoice;

      if (form.categoryChoice === NEW_CATEGORY) {
        const category = await repository.createCategory(form.newCategoryName);
        categoryId = category.id;
      }

      const input: ProductInput = {
        name: form.name,
        categoryId,
        costPrice: form.costPrice,
        sellPrice: form.sellPrice,
        stockQty: form.stockQty,
        lowStockLevel: form.lowStockLevel,
      };

      if (id) await repository.updateProduct(id, input);
      else await repository.createProduct(input);
      await reload();
    },
    [reload]
  );

  const removeProduct = useCallback(
    async (id: string) => {
      await repository.deleteProduct(id);
      await reload();
    },
    [reload]
  );

  return {
    products: data.products,
    categories: data.categories,
    status,
    errorMessage,
    saveProduct,
    removeProduct,
  };
}
