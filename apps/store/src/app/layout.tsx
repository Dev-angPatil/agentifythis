import type { Metadata } from "next";
import Link from "next/link";
import { CartBadge } from "@/components/CartBadge";
import { categories } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Arch Store: Scandinavian furniture",
  description: "Arch Store sells Scandinavian-inspired chairs, tables, sofas, lighting and storage, with free design consultations.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="bg-ink py-2 text-center text-xs text-white">Free delivery on orders over $500 · 30-day returns · <Link href="/book" className="underline">Book a free design consult</Link></div>
        <header className="sticky top-0 z-10 border-b border-stone-200 bg-sand/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-4">
            <Link href="/" className="text-xl font-bold tracking-tight">arch<span className="text-clay">.</span></Link>
            <nav className="hidden gap-5 text-sm capitalize md:flex">
              {categories.map((c) => <Link key={c} href={`/category/${c}`} className="hover:text-clay">{c}</Link>)}
            </nav>
            <form action="/search" className="ml-auto w-64"><input name="q" type="search" placeholder="Search furniture…" className="input" /></form>
            <CartBadge />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
        <footer className="mt-20 border-t border-stone-200 bg-white/50">
          <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 text-sm md:grid-cols-4">
            <div><p className="font-bold">arch.</p><p className="mt-2 text-stone-500">Furniture made to last, designed in Oslo.</p></div>
            <div><p className="font-medium">Shop</p>{categories.map((c) => <Link key={c} href={`/category/${c}`} className="block capitalize text-stone-500">{c}</Link>)}</div>
            <div><p className="font-medium">Help</p>{["Delivery", "Returns", "Warranty", "Care guides", "Contact"].map((x) => <p key={x} className="text-stone-500">{x}</p>)}</div>
            <div>
              <p className="font-medium">Newsletter</p>
              <p className="text-stone-500">10% off your first order.</p>
              <div className="mt-2 flex gap-2"><input className="input" placeholder="you@example.com" aria-label="email" /><button className="btn" type="button">Join</button></div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
