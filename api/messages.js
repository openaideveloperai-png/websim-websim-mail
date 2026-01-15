/*
GET /api/messages
Returns { inbox: [...], sent: [...] }
Implementation notes:
- If you set up server persistence via Websim's records REST API (WEBSIM_SERVER_KEY), this endpoint will proxy queries to fetch email records.
- Otherwise it returns an empty list (frontend relies on polling or client-side store).

ENV:
- WEBSIM_SERVER_KEY (optional) - server-side key to read/create records
- WEBSIM_HOST (optional) - host where the Websim app is reachable (defaults to request host)
*/

export async function get(req, res) {
  try {
    const host = process.env.WEBSIM_HOST || req.headers.host;
    if (!process.env.WEBSIM_SERVER_KEY) {
      // No server persistence set up - return empty lists
      res.writeHead(200, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ inbox: [], sent: [] }));
      return;
    }

    // Query Websim record list endpoint - this is an example. Adjust to match your Websim server API.
    const resp = await fetch(`https://${host}/api/records/list?type=email`, {
      headers: { 'Authorization': `Bearer ${process.env.WEBSIM_SERVER_KEY}` }
    });
    if (!resp.ok) throw new Error('Failed to fetch records from Websim server');
    const records = await resp.json();
    // normalize into inbox/sent
    const inbox = (records || []).filter(r => r.folder === 'inbox').sort((a,b)=>new Date(b.ts)-new Date(a.ts));
    const sent = (records || []).filter(r => r.folder === 'sent').sort((a,b)=>new Date(b.ts)-new Date(a.ts));
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ inbox, sent }));
  } catch (err) {
    console.error(err);
    res.writeHead(500, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ error: err.message }));
  }
}