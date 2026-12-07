# storecatalog

Search a published shoe and clothing catalogue, find stores, and check size availability. storecatalog is a local forwarding client for the hosted MCP service at mcp.kari.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`find_city`** — Find a city where kari operates by part of its name. Required: `country`, `query`.
- **`find_stores`** — List kari stores in a city with address, opening hours and coordinates. Required: `country`, `city_id`.
- **`search_products`** — Search the kari catalog (shoes, clothing, bags, accessories) with filters. Required: `country`, `query`.
- **`get_product`** — Product details by articul: price, images, color, composition, rating and sizes with availability in the city. Required: `country`, `articul`.
- **`check_availability`** — Which kari stores in the city can hand over this size and when (pickup). Required: `country`, `articul`, `city_id`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/storecatalog mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "storecatalog": {
      "command": "npx",
      "args": ["-y", "@reneturcios/storecatalog", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/storecatalog
docker run --rm ghcr.io/cloudcorprecords/storecatalog find_city '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
storecatalog find_city '{"country":"ru","query":"test query"}'
storecatalog find_stores '{"country":"ru","city_id":"test city id"}'
storecatalog --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `STORECATALOG_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://mcp.kari.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so storecatalog sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `storecatalog error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 5 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
