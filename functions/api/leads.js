/**
 * Cloudflare Pages API Endpoint: /api/leads
 * Token-protected lead retrieval & CSV export from Cloudflare D1 (LEADS_DB).
 */
export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryToken = url.searchParams.get('token') || '';
  const expectedToken = env?.LEADS_ADMIN_TOKEN || '';

  if (!expectedToken || (bearerToken !== expectedToken && queryToken !== expectedToken)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store'
      }
    });
  }

  if (!env?.LEADS_DB) {
    return new Response(JSON.stringify({ error: 'LEADS_DB binding not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '200', 10) || 200, 1), 1000);
  const { results } = await env.LEADS_DB.prepare(
    `SELECT id, created_at, time_ist, name, phone, email, interest, timezone, callback_window, source_url, location, ip
     FROM leads ORDER BY id DESC LIMIT ?`
  ).bind(limit).all();

  const format = (url.searchParams.get('format') || 'json').toLowerCase();
  if (format === 'csv') {
    const cols = ['id', 'created_at', 'time_ist', 'name', 'phone', 'email', 'interest', 'timezone', 'callback_window', 'source_url', 'location', 'ip'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [cols.join(','), ...(results || []).map(r => cols.map(c => esc(r[c])).join(','))];
    return new Response(rows.join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="krisala-hiranandani-leads.csv"',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store'
      }
    });
  }

  return new Response(JSON.stringify({ count: (results || []).length, leads: results || [] }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-store'
    }
  });
}
