import type { ScanEvent } from "@agentify/core";
import { getModel, type LlmSettings } from "./llm";
import { saveDraft, upsertSite } from "./repo";

interface Job { id: string; siteId: string; events: ScanEvent[]; done: boolean; listeners: Set<(e: ScanEvent) => void> }

const g = globalThis as unknown as { __scanJobs?: Map<string, Job> };
const jobs = (g.__scanJobs ??= new Map());

export function getJob(id: string) {
  return jobs.get(id);
}

/** Scan → heuristic manifest → LLM enrichment → save as draft. Streams events. */
export function startScan(siteId: string, origin: string, llm: LlmSettings): string {
  const id = crypto.randomUUID();
  const job: Job = { id, siteId, events: [], done: false, listeners: new Set() };
  jobs.set(id, job);
  const emit = (e: ScanEvent) => {
    job.events.push(e);
    for (const l of job.listeners) l(e);
  };

  void (async () => {
    try {
      // Heavy deps (Playwright) are loaded only when a scan actually runs.
      const { scanSite } = await import("@agentify/core/scanner");
      const { heuristicManifest, enrichWithLlm } = await import("@agentify/core/generator");
      const scan = await scanSite(origin, { onEvent: emit });
      if (!scan.pages.length) throw new Error(`Could not load any pages from ${origin}`);
      upsertSite(siteId, scan.siteName, scan.origin);

      emit({ type: "status", message: "Generating tools from discovered endpoints and forms…" });
      let manifest = heuristicManifest(scan, siteId);
      const model = getModel(llm);
      if (model) {
        emit({ type: "status", message: `Writing tool names and descriptions with ${llm.provider} (${llm.model})…` });
        try {
          manifest = await enrichWithLlm(manifest, scan, model);
        } catch (e) {
          emit({ type: "status", warning: true, message: `Your LLM key didn't work (${e instanceof Error ? e.message.slice(0, 140) : e}). Check the key on the start page. These tools use the built-in rules instead.` });
        }
      }
      for (const t of manifest.tools) emit({ type: "tool", name: t.name, safety: t.safety });
      saveDraft(siteId, manifest);
      emit({ type: "done", manifest });
    } catch (e) {
      emit({ type: "error", message: e instanceof Error ? e.message : String(e) });
    } finally {
      job.done = true;
      setTimeout(() => jobs.delete(id), 10 * 60_000);
    }
  })();
  return id;
}
