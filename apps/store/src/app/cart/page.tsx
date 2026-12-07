"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Cart } from "@/lib/store";

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const load = () => fetch("/api/cart").then((r) => r.json()).then(setCart);
  useEffect(() => { load(); }, []);
  if (!cart) return <p>Loading…</p>;
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-4xl font-bold">Your cart</h1>
      {cart.items.length === 0 ? <p>Your cart is empty. <Link href="/" className="underline">Keep shopping</Link></p> : (
        <>
          <ul className="divide-y divide-stone-200 rounded-2xl bg-white">
            {cart.items.map((i) => (
              <li key={i.productId} className="flex items-center justify-between p-4">
                <span>{i.name} × {i.quantity}</span>
                <span className="flex items-center gap-4">${i.price * i.quantity}
                  <button className="text-sm text-stone-500 underline" onClick={async () => { await fetch(`/api/cart?productId=${i.productId}`, { method: "DELETE" }); load(); window.dispatchEvent(new Event("cart-changed")); }}>Remove</button>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between"><p className="text-xl font-semibold">Total ${cart.total}</p><Link href="/checkout" className="btn">Checkout</Link></div>
        </>
      )}
    </div>
  );
}
