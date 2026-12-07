import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { categories, searchProducts } from "@/lib/store";

export function generateStaticParams() {
  return categories.map((slug) => ({ slug }));
}

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!categories.includes(slug)) notFound();
  const list = searchProducts({ category: slug });
  return (
    <div>
      <h1 className="mb-2 text-4xl font-bold capitalize">{slug}</h1>
      <p className="mb-8 text-stone-500">{list.length} products</p>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </div>
  );
}
