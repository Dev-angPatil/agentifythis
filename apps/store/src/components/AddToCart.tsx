"use client";
import { useState } from "react";

export function AddToCart({ productId, disabled }: { productId: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  return (
    <form
      action="/api/cart"
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        await fetch("/api/cart", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId, quantity: 1 }) });
        setState("added");
        window.dispatchEvent(new Event("cart-changed"));
      }}
    >
      <input type="hidden" name="productId" value={productId} />
      <button className="btn w-full" disabled={disabled || state === "busy"} data-action="add-to-cart">
        {disabled ? "Out of stock" : state === "added" ? "Added ✓ Add another" : "Add to cart"}
      </button>
    </form>
  );
}
