"use client";
import { useState } from "react";

export default function Book() {
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="max-w-xl">
      <h1 className="mb-2 text-4xl font-bold">Book a free design consultation</h1>
      <p className="mb-6 text-stone-600">A 30-minute video call with an Arch interior designer.</p>
      {done ? <p className="rounded-2xl bg-white p-8">Booked! Reference <span className="font-mono">{done}</span></p> : (
        <form
          id="booking" action="/api/bookings" method="post" className="space-y-4 rounded-2xl bg-white p-8"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) });
            if (res.ok) setDone((await res.json()).bookingId);
          }}
        >
          <label className="block text-sm">Name<input name="name" required className="input mt-1" /></label>
          <label className="block text-sm">Email<input name="email" type="email" required className="input mt-1" /></label>
          <label className="block text-sm">Preferred date<input name="date" type="date" required className="input mt-1" /></label>
          <label className="block text-sm">Topic
            <select name="topic" className="input mt-1"><option>Living room</option><option>Home office</option><option>Dining</option><option>Bedroom</option></select>
          </label>
          <button className="btn w-full">Book consultation</button>
        </form>
      )}
    </div>
  );
}
