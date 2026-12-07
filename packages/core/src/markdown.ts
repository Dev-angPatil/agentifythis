import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
import { encode } from "gpt-tokenizer";

export function countTokens(text: string): number {
  return encode(text).length;
}

const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
turndown.remove(["script", "style", "noscript", "svg", "iframe"] as never);

/**
 * Convert a human HTML page to clean markdown an agent can read.
 * Uses Readability for article-like pages, falls back to <main>/<body> for listings.
 */
export function htmlToMarkdown(html: string, url: string): { title: string; markdown: string } {
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;
  const title = doc.title || "";

  // Make links absolute-path so agents can follow them.
  for (const a of Array.from(doc.querySelectorAll("a[href]"))) {
    try {
      const u = new URL(a.getAttribute("href")!, url);
      if (u.origin === new URL(url).origin) a.setAttribute("href", u.pathname + u.search);
    } catch {
      /* ignore bad hrefs */
    }
  }
  for (const el of Array.from(doc.querySelectorAll("nav, footer, header, form, button, [aria-hidden=true]"))) el.remove();

  const main = doc.querySelector("main") ?? doc.body;
  const article = new Readability(doc.cloneNode(true) as Document, { charThreshold: 200 }).parse();
  // Listing pages (grids of products) are poorly served by Readability — prefer <main>.
  const useArticle = article && article.content && (article.textContent?.length ?? 0) > (main.textContent?.length ?? 0) * 0.6;
  const markdown = turndown
    .turndown(useArticle ? article!.content! : main.innerHTML)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { title, markdown };
}
