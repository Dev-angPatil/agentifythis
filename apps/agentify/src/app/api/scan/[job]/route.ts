import type { ScanEvent } from "@agentify/core";
import { getJob } from "@/lib/scanJobs";
import { sse } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ job: string }> }) {
  const job = getJob((await ctx.params).job);
  if (!job) return new Response("Unknown job", { status: 404 });
  return sse((send, close) => {
    for (const e of job.events) send(e);
    if (job.done) return close();
    const l = (e: ScanEvent) => {
      send(e);
      if (e.type === "done" || e.type === "error") setTimeout(close, 50);
    };
    job.listeners.add(l);
    return () => job.listeners.delete(l);
  }, req.signal);
}
