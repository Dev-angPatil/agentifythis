"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@/lib/store";

function Results() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [sort, setSort] = useState("");
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams({ q, ...(sort ? { sort } : {}) });
      fetch(`/api/products?${u}`).then((r) => r.json()).then((d) => setItems(d.products));
    }, 250);
    return () => clearTimeout(t);
  }, [q, sort]);
  return (
    <div>
      <h1 className="mb-6 text-4xl font-bold">Search</h1>
      <div className="mb-8 flex gap-3">
        <input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “black chair”" className="input max-w-md" />
        <select name="sort" value={sort} onChange={(e) => setSort(e.target.value)} className="input w-48">
          <option value="">Relevance</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="rating">Top rated</option>
        </select>
      </div>
      {items === null ? <p>Loading…</p> : items.length === 0 ? <p>No results.</p> : (
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return <Suspense><Results /></Suspense>;
}
