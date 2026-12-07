import Link from "next/link";
import type { Product } from "@/lib/store";

const swatch: Record<string, string> = {
  black: "#222", oak: "#c8a165", green: "#5b7b5a", white: "#eee", grey: "#9a9a9a", natural: "#d9c39a",
  walnut: "#6b4a32", blue: "#4a6c9b", beige: "#d8c7ad", brass: "#b8973f",
};

export function ProductArt({ p, big = false }: { p: Product; big?: boolean }) {
  return (
    <div
      className={`relative flex items-end justify-center overflow-hidden rounded-2xl ${big ? "h-96" : "h-48"}`}
      style={{ background: `linear-gradient(160deg, #efe9df, ${swatch[p.color] ?? "#ccc"}55)` }}
      aria-hidden
    >
      <div className="mb-8 rounded-t-[40%] rounded-b-lg" style={{ width: big ? 180 : 90, height: big ? 160 : 80, background: swatch[p.color] ?? "#999" }} />
      <span className="absolute left-3 top-3 rounded-full bg-white/80 px-2 py-0.5 text-xs uppercase tracking-wide">{p.category}</span>
    </div>
  );
}

export function ProductCard({ p }: { p: Product }) {
  return (
    <Link href={`/product/${p.id}`} className="group block">
      <ProductArt p={p} />
      <div className="mt-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium group-hover:text-clay">{p.name}</h3>
          <p className="text-sm capitalize text-stone-500">{p.color} · ★ {p.rating}</p>
        </div>
        <p className="font-semibold">${p.price}</p>
      </div>
    </Link>
  );
}
