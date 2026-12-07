"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export function CartBadge() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => fetch("/api/cart").then((r) => r.json()).then((c) => setN(c.items.reduce((s: number, i: { quantity: number }) => s + i.quantity, 0)));
    load();
    window.addEventListener("cart-changed", load);
    return () => window.removeEventListener("cart-changed", load);
  }, []);
  return (
    <Link href="/cart" className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:border-ink">
      Cart ({n})
    </Link>
  );
}
