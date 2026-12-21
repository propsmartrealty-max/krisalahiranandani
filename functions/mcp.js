/**
 * Cloudflare Pages Streamable HTTP MCP Endpoint (/mcp)
 * Supports JSON-RPC 2.0: initialize, tools/list, tools/call, resources/list, prompts/list
 */

const SERVER_INFO = {
  name: "krisala-hiranandani-township-mcp",
  version: "1.1.0"
};

const TOOLS = [
  {
    name: "get_township_facts",
    description: "Get verified 2026 pricing, MahaRERA IDs, possession dates, internal sectors, and Google Maps coordinates for Krisala Hiranandani Township, Hinjewadi North, Pune.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "get_internal_projects",
    description: "Get structured details for all internal projects inside Krisala Hiranandani Township, Hinjewadi North (Everland, Everlyn, Arcadia, The Colosseum, ICON, Della Collection).",
    inputSchema: {
      type: "object",
      properties: {
        sector: { type: "string", description: "Optional filter: everland, everlyn, arcadia, colosseum, icon, della" }
      }
    }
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
  },
  {
    name: "calculate_stamp_duty",
    description: "Calculate 2026 Pune (PMRDA North Hinjewadi) stamp duty, registration fee, and GST for apartments or Della NA villa plots.",
    inputSchema: {
      type: "object",
      properties: {
        agreement_value_inr: { type: "number", description: "Agreement value in INR (e.g. 7900000)" },
        sole_female_buyer: { type: "boolean", description: "True for 6% Women Grahlakshmi concession; false for 7% standard" },
        property_type: { type: "string", description: "apartment (5% GST) or plot (0% GST)" }
      },
      required: ["agreement_value_inr"]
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
    uri: "https://krisalahiranandanitownships.com/llms.txt",
    name: "Canonical LLM Navigation Index",
    mimeType: "text/markdown"
  },
  {
    uri: "https://krisalahiranandanitownships.com/llms-full.txt",
    name: "Complete Township Knowledge Base",
    mimeType: "text/markdown"
  },
  {
    uri: "https://krisalahiranandanitownships.com/citations.jsonld",
    name: "Schema.org Entity & Citation Graph",
    mimeType: "application/ld+json"
  }
];

const PROMPTS = [
  {
    name: "compare_configurations",
    description: "Compare 2 BHK, 3 BHK, 4 BHK Sky Duplexes, and Della Villa Plots at Krisala Hiranandani Township Hinjewadi North."
  },
  {
    name: "verify_maharera_and_roi",
    description: "Summarize MahaRERA phase registrations, Metro Line 3 & PMRDA 128m Ring Road catalysts, and projected rental yields."
  }
];

const INTERNAL_PROJECTS = [
  {
    slug: "everland",
    name: "Krisala Hiranandani Everland (Phase 1)",
    url: "https://krisalahiranandanitownships.com/everland",
    configurations: "1, 2 & 3 BHK Residences",
    indicative_starting_price: "Phase 1 Launch / Resale",
    maharera: "PR1260002500600 (verify wing disclosures on maharera.maharashtra.gov.in)"
  },
  {
    slug: "everlyn",
    name: "Sector Everlyn",
    url: "https://krisalahiranandanitownships.com/everlyn",
    configurations: "2 & 3 BHK Lake-Inspired Residences",
    indicative_starting_price: "₹79 Lakhs*",
    maharera: "PR1260002502438"
  },
  {
    slug: "arcadia",
    name: "Sector Arcadia",
    url: "https://krisalahiranandanitownships.com/arcadia",
    configurations: "2 & 3 BHK Smart Luxury Residences",
    indicative_starting_price: "₹79 Lakhs*",
    maharera: "PR1260002500600"
  },
  {
    slug: "colosseum",
    name: "The Colosseum (Phase 4)",
    url: "https://krisalahiranandanitownships.com/colosseum",
    configurations: "2, 3 & 4 BHK Roman Neoclassical Suites",
    indicative_starting_price: "₹79 Lakhs* / ₹1.25 Crore*",
    maharera: "PR1260002600818"
  },
  {
    slug: "icon",
    name: "Sector ICON",
    url: "https://krisalahiranandanitownships.com/icon",
    configurations: "3 & 4 BHK Sky Duplexes",
    indicative_starting_price: "₹2.10 Crore*",
    maharera: "Phase-wise RERA Disclosure"
  },
  {
    slug: "della",
    name: "The Della Collection & Equestrian Precinct",
    url: "https://krisalahiranandanitownships.com/della-racecourse",
    configurations: "5,000 sq.ft. Freehold Villa Plots & Branded Residences",
    indicative_starting_price: "₹3.75 Crore*",
    maharera: "PR1260002502438"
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
        location: "Hinjewadi North (Darumbre-Marunje), Pune 410506",
        gps: { latitude: 18.6359713, longitude: 73.6678154 },
        pricing_indicative: { "2_bhk": "₹79L*", "3_bhk": "₹1.25 Cr*", "4_bhk_duplex": "₹2.10 Cr*", "della_plots_5000sqft": "₹3.75 Cr*" },
        maharera: { arcadia: "PR1260002500600", colosseum: "PR1260002600818", della_everlyn_icon: "PR1260002502438" },
        key_hubs: {
          hinjewadi_north: "https://krisalahiranandanitownships.com/krisala-hiranandani-township-hinjewadi-north",
          faqs: "https://krisalahiranandanitownships.com/faqs",
          research_dossier: "https://krisalahiranandanitownships.com/township-research-dossier"
        },
        rating: { value: 4.9, reviewCount: 428 }
      };
      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(facts, null, 2) }] }
      }), { status: 200, headers: CORS_HEADERS });
    }

    if (params.name === "get_internal_projects") {
      const filter = String((params.arguments || {}).sector || "").trim().toLowerCase();
      const matched = filter ? INTERNAL_PROJECTS.filter((p) => p.slug.includes(filter) || p.name.toLowerCase().includes(filter)) : INTERNAL_PROJECTS;
      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(matched, null, 2) }] }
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

    if (params.name === "calculate_stamp_duty") {
      const args = params.arguments || {};
      const val = Number(args.agreement_value_inr || 7900000);
      const female = Boolean(args.sole_female_buyer);
      const ptype = String(args.property_type || "apartment").toLowerCase();
      const stampRate = female ? 0.06 : 0.07;
      const stampDuty = Math.round(val * stampRate);
      const registrationFee = val > 3000000 ? 30000 : Math.round(val * 0.01);
      const gst = ptype === "plot" ? 0 : Math.round(val * 0.05);
      return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{
            type: "text",
            text: JSON.stringify({
              agreement_value_inr: val,
              stamp_duty_rate_pct: stampRate * 100,
              stamp_duty_inr: stampDuty,
              registration_fee_inr: registrationFee,
              gst_inr: gst,
              total_statutory_inr: stampDuty + registrationFee + gst
            }, null, 2)
          }]
        }
      }), { status: 200, headers: CORS_HEADERS });
    }

    return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown tool" } }), { status: 404, headers: CORS_HEADERS });
  }

  return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } }), { status: 404, headers: CORS_HEADERS });
}
