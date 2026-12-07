/** Minimal Server-Sent Events response helper. */
export function sse(start: (send: (data: unknown, event?: string) => void, close: () => void) => (() => void) | void, signal: AbortSignal) {
  const enc = new TextEncoder();
  let cleanup: (() => void) | void;
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        cleanup?.();
        try { controller.close(); } catch { /* already closed */ }
      };
      const send = (data: unknown, event?: string) => {
        if (closed) return;
        controller.enqueue(enc.encode(`${event ? `event: ${event}\n` : ""}data: ${JSON.stringify(data)}\n\n`));
      };
      cleanup = start(send, close);
      signal.addEventListener("abort", close);
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
