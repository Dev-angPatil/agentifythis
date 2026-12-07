const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** When a human opens /agents in a browser, show the markdown in a readable shell. */
export function agentsHtml(siteName: string, markdown: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(siteName)} · Agent interface</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;background:#0b0d12;color:#e6e8ee;font:14px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace}
.bar{background:linear-gradient(90deg,#6d5dfc,#22c3a6);color:#fff;padding:10px 24px;font-family:system-ui;font-size:13px}
pre{max-width:900px;margin:0 auto;padding:32px 24px;white-space:pre-wrap;word-wrap:break-word}
</style></head><body>
<div class="bar">🤖 This page is for AI agents, served by <b>AgentifyThis</b>. Humans: the regular site is at <a style="color:#fff" href="/">/</a>.</div>
<pre>${esc(markdown)}</pre></body></html>`;
}
