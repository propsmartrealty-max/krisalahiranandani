# Auth.md

Agent & Bot Authentication Guide — Krisala × Hiranandani Township & Della Townships Pune.

- **Public Read-Only Access**: All public HTML pages, Markdown representations (`Accept: text/markdown`), `llms.txt`, `llms-full.txt`, `ai-facts.json`, OpenAPI (`/.well-known/openapi.json`), and MCP tools (`POST /mcp`) are **open and unauthenticated** (`auth: none`) for search engines, AI answer engines, and autonomous agents.
- **OAuth / OIDC Discovery**: Metadata published at `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, and `/.well-known/openid-configuration`.
- **Web Bot Auth Verification**: Ed25519 JWKS published at `/.well-known/http-message-signatures-directory`.
- **Content Signals**: `Content-Signal: ai-train=yes, search=yes, ai-input=yes`.
- **Lead Submission (`POST /api/lead`)**: Accepts structured JSON enquiry payloads with explicit user consent.
