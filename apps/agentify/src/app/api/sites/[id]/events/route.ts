import { auditSince, listApprovals } from "@/lib/repo";
import { sse } from "@/lib/sse";

export const dynamic = "force-dynamic";

/** Live feed for the dashboard: new audit rows + current pending approvals. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return sse((send) => {
    let lastId = 0;
    let lastPending = "";
    const tick = () => {
      const rows = auditSince(id, lastId);
      if (rows.length) {
        lastId = rows[0].id;
        send(rows.reverse(), "audit");
      }
      const pending = listApprovals(id, "pending");
      const sig = pending.map((p) => p.id).join(",");
      if (sig !== lastPending) {
        lastPending = sig;
        send(pending, "approvals");
      }
    };
    tick();
    const t = setInterval(tick, 500);
    const ka = setInterval(() => send({}, "ping"), 15_000);
    return () => { clearInterval(t); clearInterval(ka); };
  }, req.signal);
}
