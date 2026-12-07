import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { categories, products } from "@/lib/store";

export default function Home() {
  const featured = [...products].sort((a, b) => b.rating - a.rating).slice(0, 8);
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-10 rounded-3xl bg-white p-10 md:grid-cols-2">
        <div>
          <p className="text-sm uppercase tracking-widest text-clay">Winter collection</p>
          <h1 className="mt-3 text-5xl font-bold leading-tight">Quiet furniture for loud lives.</h1>
          <p className="mt-4 text-stone-600">Chairs, tables, sofas and lighting designed in Oslo, built to last decades, delivered in a week.</p>
          <div className="mt-6 flex gap-3"><Link href="/category/chairs" className="btn">Shop chairs</Link><Link href="/book" className="btn bg-white text-ink ring-1 ring-ink hover:text-white">Book a consult</Link></div>
        </div>
        <div className="h-72 rounded-2xl bg-gradient-to-br from-[#efe9df] to-clay/40" aria-hidden />
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-semibold">Shop by category</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {categories.map((c) => (
            <Link key={c} href={`/category/${c}`} className="rounded-2xl bg-white p-6 text-center capitalize hover:ring-1 hover:ring-ink">{c}</Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-semibold">Top rated</h2>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>
    </div>
  );
}
