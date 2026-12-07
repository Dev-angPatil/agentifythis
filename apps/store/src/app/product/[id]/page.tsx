import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { ProductArt } from "@/components/ProductCard";
import { getProduct, products } from "@/lib/store";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}
export const dynamic = "force-dynamic"; // live stock

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = getProduct((await params).id);
  if (!p) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    sku: p.id,
    name: p.name,
    description: p.description,
    color: p.color,
    category: p.category,
    aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: 40 },
    offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency, availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductArt p={p} big />
      <div>
        <p className="text-sm uppercase tracking-widest text-clay">{p.category}</p>
        <h1 className="mt-2 text-4xl font-bold">{p.name}</h1>
        <p className="mt-2 text-2xl">${p.price}</p>
        <p className="mt-1 text-sm text-stone-500">★ {p.rating} · {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</p>
        <p className="mt-6 text-stone-700">{p.description}</p>
        <dl className="mt-6 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-stone-500">Colour</dt><dd className="capitalize">{p.color}</dd>
          <dt className="text-stone-500">Dimensions</dt><dd>{p.dimensions}</dd>
          <dt className="text-stone-500">Product ID</dt><dd className="font-mono">{p.id}</dd>
        </dl>
        <div className="mt-8 max-w-xs"><AddToCart productId={p.id} disabled={p.stock === 0} /></div>
      </div>
    </div>
  );
}
