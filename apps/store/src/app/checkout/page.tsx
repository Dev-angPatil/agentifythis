"use client";
import { useState } from "react";
import type { Order } from "@/lib/store";

export default function Checkout() {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  if (order) return (
    <div className="max-w-xl rounded-2xl bg-white p-8">
      <h1 className="text-3xl font-bold">Order confirmed 🎉</h1>
      <p className="mt-2">Order <span className="font-mono">{order.orderId}</span> · total ${order.total}</p>
    </div>
  );
  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-4xl font-bold">Checkout</h1>
      <form
        id="checkout" action="/api/checkout" method="post" className="space-y-4 rounded-2xl bg-white p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
          const data = await res.json();
          if (res.ok) { setOrder(data); window.dispatchEvent(new Event("cart-changed")); } else setError(data.error);
        }}
      >
        <h2 className="font-semibold">Shipping details</h2>
        <label className="block text-sm">Full name<input name="name" required className="input mt-1" /></label>
        <label className="block text-sm">Email<input name="email" type="email" required className="input mt-1" /></label>
        <label className="block text-sm">Delivery address<textarea name="address" required className="input mt-1" rows={3} /></label>
        <h2 className="pt-2 font-semibold">Payment</h2>
        <p className="text-sm text-stone-500">Pay on delivery (demo store, no card needed).</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn w-full">Place order</button>
      </form>
    </div>
  );
}
