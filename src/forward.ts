/**
 * storecatalog core: a forwarding client for the hosted
 * MCP server at https://mcp.kari.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://mcp.kari.com/mcp
 * and may be replaced with the STORECATALOG_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `storecatalog error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.kari.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/storecatalog-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "find_city",
    "title": "Find city",
    "description": "Find a city where kari operates by part of its name. Returns up to 10 cities with city_id.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "country": {
          "type": "string",
          "enum": [
            "ru",
            "kz",
            "by"
          ],
          "description": "Country: ru — Russia, kz — Kazakhstan, by — Belarus"
        },
        "query": {
          "type": "string",
          "minLength": 1,
          "maxLength": 100,
          "description": "Part of the city name, e.g. \"алм\""
        }
      },
      "required": [
        "country",
        "query"
      ],
      "additionalProperties": false,
      "$schema": "http://json-schema.org/draft-07/schema#"
    }
  },
  {
    "name": "find_stores",
    "title": "Find stores",
    "description": "List kari stores in a city with address, opening hours and coordinates. Filter by part of the name, address, mall or metro station. 10 stores per page.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "country": {
          "type": "string",
          "enum": [
            "ru",
            "kz",
            "by"
          ],
          "description": "Country: ru — Russia, kz — Kazakhstan, by — Belarus"
        },
        "city_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "city_id returned by find_city"
        },
        "query": {
          "type": "string",
          "maxLength": 100,
          "description": "Part of the store name, address, mall or metro station"
        },
        "page": {
          "type": "integer",
          "minimum": 1,
          "maximum": 100,
          "description": "Page number, from 1"
        }
      },
      "required": [
        "country",
        "city_id"
      ],
      "additionalProperties": false,
      "$schema": "http://json-schema.org/draft-07/schema#"
    }
  },
  {
    "name": "search_products",
    "title": "Search products",
    "description": "Search the kari catalog (shoes, clothing, bags, accessories) with filters. Returns products with price, size range and a link to the website. sizes is the size range of the model, not stock: check stock with get_product or check_availability.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "country": {
          "type": "string",
          "enum": [
            "ru",
            "kz",
            "by"
          ],
          "description": "Country: ru — Russia, kz — Kazakhstan, by — Belarus"
        },
        "query": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200,
          "description": "What to look for, in the user language, e.g. \"белые кроссовки\""
        },
        "city_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "city_id from find_city; prices and stock depend on the city. Default: capital"
        },
        "price_min": {
          "type": "number",
          "minimum": 0
        },
        "price_max": {
          "type": "number",
          "minimum": 0
        },
        "size": {
          "type": "string",
          "maxLength": 10,
          "description": "Size as on the website, e.g. \"38\""
        },
        "brand": {
          "type": "string",
          "maxLength": 100
        },
        "sort": {
          "type": "string",
          "enum": [
            "relevance",
            "price_asc",
            "price_desc",
            "rating",
            "discount"
          ]
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 20,
          "description": "Products per page, 1–20, default 10"
        },
        "page": {
          "type": "integer",
          "minimum": 1,
          "maximum": 100,
          "description": "Page number, from 1"
        }
      },
      "required": [
        "country",
        "query"
      ],
      "additionalProperties": false,
      "$schema": "http://json-schema.org/draft-07/schema#"
    }
  },
  {
    "name": "get_product",
    "title": "Get product",
    "description": "Product details by articul: price, images, color, composition, rating and sizes with availability in the city. Items without sizes have an empty sizes list.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "country": {
          "type": "string",
          "enum": [
            "ru",
            "kz",
            "by"
          ],
          "description": "Country: ru — Russia, kz — Kazakhstan, by — Belarus"
        },
        "articul": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "Product articul (kari SKU) from search_products"
        },
        "city_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "city_id from find_city. Default: capital"
        }
      },
      "required": [
        "country",
        "articul"
      ],
      "additionalProperties": false,
      "$schema": "http://json-schema.org/draft-07/schema#"
    }
  },
  {
    "name": "check_availability",
    "title": "Check availability in stores",
    "description": "Which kari stores in the city can hand over this size and when (pickup). Up to 10 stores; quantities are not disclosed. Omit size for items without sizes.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "country": {
          "type": "string",
          "enum": [
            "ru",
            "kz",
            "by"
          ],
          "description": "Country: ru — Russia, kz — Kazakhstan, by — Belarus"
        },
        "articul": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "Product articul (kari SKU) from search_products"
        },
        "size": {
          "type": "string",
          "minLength": 1,
          "maxLength": 10,
          "description": "Size from get_product; omit for items without sizes"
        },
        "city_id": {
          "type": "string",
          "minLength": 1,
          "maxLength": 32,
          "description": "city_id returned by find_city"
        }
      },
      "required": [
        "country",
        "articul",
        "city_id"
      ],
      "additionalProperties": false,
      "$schema": "http://json-schema.org/draft-07/schema#"
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `storecatalog error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class StorecatalogClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).STORECATALOG_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "storecatalog", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): StorecatalogClient {
  return new StorecatalogClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new StorecatalogClient(deps).callTool(name, args);
}
