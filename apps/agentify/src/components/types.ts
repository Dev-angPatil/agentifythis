import type { Manifest } from "@agentify/core";

export interface SiteData { id: string; name: string; origin: string; publishedAt: string | null; draft: Manifest | null; published: Manifest | null }
export interface AuditRow { id: number; ts: string; agent_name: string; on_behalf_of: string; tool: string; args: string; decision: string; reason: string; status: number | null; ok: number | null; latency_ms: number | null; summary: string | null }
export interface Approval { id: string; agent_name: string; on_behalf_of: string; tool: string; args: string; amount: number | null; reason: string; created_at: string }
export interface KeyRow { id: string; token: string; agent_name: string; on_behalf_of: string; scopes: string[]; spend_limit: number; created_at: string }
