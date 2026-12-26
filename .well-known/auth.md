# Agent & Bot Authentication Guide — Krisala × Hiranandani Township

- **Public Read-Only Access**: All public HTML pages, Markdown representations (`Accept: text/markdown`), `llms.txt`, `llms-full.txt`, `ai-facts.json`, OpenAPI (`/.well-known/openapi.json`), and MCP tools (`POST /mcp`) are **open and unauthenticated** (`auth: none`) for search engines, AI answer engines, and autonomous agents.
- **Web Bot Auth Verification**: Outbound agent signatures and public verification keys are published at `/.well-known/http-message-signatures-directory` (Ed25519 JWKS).
- **Content Signals**: `Content-Signal: ai-train=yes, search=yes, ai-input=yes`.
- **Lead Submission (`POST /api/lead`)**: Accepts structured JSON enquiry payloads with explicit user consent.
