const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** When a human opens /agents in a browser, show the markdown in a readable shell. */
export function agentsHtml(siteName: string, markdown: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(siteName)}: agent interface</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;background:#fff;color:#1f2328;font:14px/1.65 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.bar{border-bottom:1px solid #d1d9e0;background:#f6f8fa;padding:12px 24px;font:14px/1.5 system-ui,sans-serif;color:#59636e}
.bar b{color:#1f2328;font-weight:600}.bar a{color:#1f2328}
pre{max-width:880px;margin:0 auto;padding:32px 24px 64px;white-space:pre-wrap;word-wrap:break-word}
</style></head><body>
<div class="bar"><b>This page is for AI agents.</b> It describes the tools ${esc(siteName)} offers them, served by AgentifyThis. People can use the regular site at <a href="/">/</a>.</div>
<pre>${esc(markdown)}</pre></body></html>`;
}
