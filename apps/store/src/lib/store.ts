import productsJson from "./products.json";

export interface Product {
  id: string;
  name: string;
  category: string;
  color: string;
  price: number;
  currency: string;
  rating: number;
  stock: number;
  description: string;
  dimensions: string;
}
export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}
export interface Cart {
  cartId: string;
  items: CartItem[];
  total: number;
}
export interface Order {
  orderId: string;
  cartId: string;
  items: CartItem[];
  total: number;
  name: string;
  email: string;
  address: string;
  status: "confirmed";
  createdAt: string;
  placedBy: string;
}
export interface Booking {
  bookingId: string;
  name: string;
  email: string;
  date: string;
  topic: string;
  createdAt: string;
}

export const products: Product[] = productsJson as Product[];
export const categories = [...new Set(products.map((p) => p.category))];

// In-memory state, kept on globalThis so it survives dev hot reloads.
const g = globalThis as unknown as { __arch?: { carts: Map<string, Cart>; orders: Order[]; bookings: Booking[] } };
const db = (g.__arch ??= { carts: new Map<string, Cart>(), orders: [] as Order[], bookings: [] as Booking[] });

const id = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

export function searchProducts(opts: { q?: string; category?: string; color?: string; maxPrice?: number; sort?: string }) {
  // Every word must match (plural-insensitive): "black chairs" → black AND chair.
  const words = (opts.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).map((w) => w.replace(/s$/, ""));
  let list = products.filter(
    (p) =>
      words.every((w) => `${p.name} ${p.category} ${p.color}`.toLowerCase().includes(w)) &&
      (!opts.category || p.category === opts.category) &&
      (!opts.color || p.color === opts.color.toLowerCase()) &&
      (opts.maxPrice === undefined || p.price <= opts.maxPrice),
  );
  if (opts.sort === "price_asc") list = [...list].sort((a, b) => a.price - b.price);
  if (opts.sort === "price_desc") list = [...list].sort((a, b) => b.price - a.price);
  if (opts.sort === "rating") list = [...list].sort((a, b) => b.rating - a.rating);
  return list;
}

export const getProduct = (pid: string) => products.find((p) => p.id === pid);

function recalc(cart: Cart) {
  cart.total = Math.round(cart.items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
  return cart;
}

export function getCart(cartId?: string | null): Cart {
  if (cartId && db.carts.has(cartId)) return db.carts.get(cartId)!;
  const cart: Cart = { cartId: id("cart"), items: [], total: 0 };
  db.carts.set(cart.cartId, cart);
  return cart;
}

export function addToCart(cartId: string | undefined, productId: string, quantity = 1): Cart {
  const p = getProduct(productId);
  if (!p) throw new StoreError(404, `No product with id "${productId}"`);
  if (p.stock < quantity) throw new StoreError(409, `${p.name} has only ${p.stock} in stock`);
  const cart = getCart(cartId);
  const line = cart.items.find((i) => i.productId === productId);
  if (line) line.quantity += quantity;
  else cart.items.push({ productId, name: p.name, price: p.price, quantity });
  return recalc(cart);
}

export function removeFromCart(cartId: string, productId: string): Cart {
  const cart = getCart(cartId);
  cart.items = cart.items.filter((i) => i.productId !== productId);
  return recalc(cart);
}

export function checkout(input: { cartId: string; name: string; email: string; address: string; placedBy: string }): Order {
  const cart = db.carts.get(input.cartId);
  if (!cart || cart.items.length === 0) throw new StoreError(400, "Cart is empty");
  for (const f of ["name", "email", "address"] as const)
    if (!input[f]?.trim()) throw new StoreError(400, `Missing ${f}`);
  for (const i of cart.items) getProduct(i.productId)!.stock -= i.quantity;
  const order: Order = {
    orderId: id("ord"),
    cartId: cart.cartId,
    items: cart.items,
    total: cart.total,
    name: input.name,
    email: input.email,
    address: input.address,
    status: "confirmed",
    createdAt: new Date().toISOString(),
    placedBy: input.placedBy,
  };
  db.orders.unshift(order);
  db.carts.delete(cart.cartId);
  return order;
}

export function book(input: { name: string; email: string; date: string; topic?: string }): Booking {
  for (const f of ["name", "email", "date"] as const) if (!input[f]?.trim()) throw new StoreError(400, `Missing ${f}`);
  const b: Booking = { bookingId: id("bk"), ...input, topic: input.topic ?? "General", createdAt: new Date().toISOString() };
  db.bookings.unshift(b);
  return b;
}

export const listOrders = () => db.orders;

export class StoreError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
