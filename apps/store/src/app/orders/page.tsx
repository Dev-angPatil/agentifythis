import { listOrders } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Store admin view: shows which orders were placed by agents. */
export default function Orders() {
  const orders = listOrders();
  return (
    <div>
      <h1 className="mb-6 text-4xl font-bold">Orders (admin)</h1>
      {orders.length === 0 ? <p>No orders yet.</p> : (
        <table className="w-full rounded-2xl bg-white text-sm">
          <thead><tr className="text-left text-stone-500"><th className="p-3">Order</th><th>Items</th><th>Total</th><th>Placed by</th><th>Time</th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.orderId} className="border-t border-stone-100">
              <td className="p-3 font-mono">{o.orderId}</td><td>{o.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}</td><td>${o.total}</td>
              <td>{o.placedBy === "human" ? "👤 human" : `🤖 ${o.placedBy}`}</td><td>{new Date(o.createdAt).toLocaleTimeString()}</td>
            </tr>))}</tbody>
        </table>
      )}
    </div>
  );
}
