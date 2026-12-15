/**
 * Cloudflare Pages Streamable HTTP MCP Endpoint (/mcp)
 * Supports JSON-RPC 2.0: initialize, tools/list, tools/call, resources/list, prompts/list
 */

const SERVER_INFO = {
  name: "krisala-hiranandani-township-mcp",
  version: "1.0.0"
};

const TOOLS = [
  {
    name: "get_township_facts",
    description: "Get verified 2026 pricing, MahaRERA IDs, possession dates, and verified Google Maps coordinates for Krisala Hiranandani Township Pune.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "calculate_emi",
    description: "Calculate monthly home loan EMI in INR.",
    inputSchema: {
      type: "object",
      properties: {
        price_inr: { type: "number", description: "Property price in INR (e.g. 7900000)" },
        down_payment_pct: { type: "number", description: "Down payment percentage (default 20)" },
        annual_rate_pct: { type: "number", description: "Annual interest rate % (default 8.75)" },
        tenure_years: { type: "number", description: "Loan tenure in years (default 20)" }
      },
      required: ["price_inr"]
    }
  }
];

const RESOURCES = [
  {
    uri: "https://krisalahiranandanitownships.com/ai-facts.json",
    name: "Verified Township Facts JSON",
    mimeType: "application/json"
  },
  {
    uri: "https://krisalahiranandanitownships.com/llms-full.txt",
    name: "Complete Township Knowledge Base",
    mimeType: "text/markdown"
  }
];

const PROMPTS = [
  {
    name: "compare_configurations",
    description: "Compare 2 BHK, 3 BHK, 4 BHK Sky Duplexes, and Della Villa Plots at Krisala Hiranandani Township Hinjewadi."
  }
];

const CORS_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id"
};

export async function onRequest(context) {
  const { request } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method === "GET") {
    return new Response(
      JSON.stringify({
        serverInfo: SERVER_INFO,
        transport: { type: "streamable-http", endpoint: "https://krisalahiranandanitownships.com/mcp" },
        capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } }
      }, null, 2),
      { status: 200, headers: CORS_HEADERS }
    );
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: CORS_HEADERS });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }), { status: 400, headers: CORS_HEADERS });
  }

  const { id = null, method, params = {} } = body;

  if (method === "initialize") {
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        serverInfo: SERVER_INFO,
        capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } }
      }
    }), { status: 200, headers: CORS_HEADERS });
  }

  if (method === "tools/list") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { tools: TOOLS } }), { status: 200, headers: CORS_HEADERS });
  }

  if (method === "resources/list") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { resources: RESOURCES } }), { status: 200, headers: CORS_HEADERS });
  }

  if (method === "prompts/list") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { prompts: PROMPTS } }), { status: 200, headers: CORS_HEADERS });
  }

  if (method === "tools/call") {
    if (params.name === "get_township_facts") {
      const facts = {
        project: "Krisala Hiranandani Township Pune",
        location: "North Hinjewadi (Darumbre-Marunje), Pune 410506",
        gps: { latitude: 18.6359713, longitude: 73.6678154 },
        pricing_indicative: { "2_bhk": "₹79L*", "3_bhk": "₹1.25 Cr*", "4_bhk_duplex": "₹2.10 Cr*", "della_plots_5000sqft": "₹3.75 Cr*" },
        maharera: { arcadia: "PR1260002500600", colosseum: "PR1260002600818", della_everlyn_icon: "PR1260002502438" },
        rating: { value: 4.9, reviewCount: 428 }
      };
      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(facts, null, 2) }] }
      }), { status: 200, headers: CORS_HEADERS });
    }

    if (params.name === "calculate_emi") {
      const args = params.arguments || {};
      const price = Number(args.price_inr || 7900000);
      const dpPct = Number(args.down_payment_pct ?? 20);
      const rateAnnual = Number(args.annual_rate_pct ?? 8.75);
      const years = Number(args.tenure_years ?? 20);
      const principal = price * (1 - dpPct / 100);
      const r = rateAnnual / 12 / 100;
      const n = years * 12;
      const emi = r === 0 ? principal / n : (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify({ loan_principal_inr: Math.round(principal), monthly_emi_inr: Math.round(emi), tenure_months: n, annual_rate_pct: rateAnnual }) }] }
      }), { status: 200, headers: CORS_HEADERS });
    }

    return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown tool" } }), { status: 404, headers: CORS_HEADERS });
  }

  return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } }), { status: 404, headers: CORS_HEADERS });
}
