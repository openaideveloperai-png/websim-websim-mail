/*
Serverless endpoint: POST /api/send
Expects JSON: { to, subject, body, from }
Uses SENDGRID (recommended) - set SENDGRID_API_KEY in environment variables.
This file is written in a generic Node.js serverless style (Vercel / Netlify / Cloudflare Workers - small adaptions may be needed).

Behavior:
- Validate payload
- Call SendGrid's send API
- Persist a "sent" record by calling the Websim record REST endpoint (or rely on frontend polling to record it).
  To persist server-side into Websim's record store, set WEBSIM_SERVER_KEY and uncomment the server-side persistence block below.

REQUIRED ENV:
- SENDGRID_API_KEY
- SENDER_DOMAIN (optional) - used as default from address
- WEBSIM_SERVER_KEY (optional) - if you want the server to create persistent records via Websim's server REST API
*/

export async function post(req, res) {
  try {
    const body = await (req.json ? req.json() : new Promise(r=>{ let d=''; req.on('data',c=>d+=c); req.on('end',()=>r(JSON.parse(d)))}));
    const { to, subject, body: textBody, from } = body || {};
    if (!to || !subject || !textBody) {
      res.writeHead(400, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ error: 'to, subject and body required' }));
      return;
    }
    const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
    if (!SENDGRID_API_KEY) {
      // No SendGrid key — simulate a successful send to avoid HTML/404 responses during development.
      // Optionally persist a "sent" record to Websim server if WEBSIM_SERVER_KEY is configured.
      const simulatedId = Date.now().toString();
      try {
        if (process.env.WEBSIM_SERVER_KEY) {
          await fetch(`https://${process.env.WEBSIM_HOST || req.headers.host}/api/records/create`, {
            method: 'POST',
            headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${process.env.WEBSIM_SERVER_KEY}` },
            body: JSON.stringify({
              type: 'email',
              folder: 'sent',
              to, subject, body: textBody, ts: new Date().toISOString()
            })
          });
        }
      } catch (e) {
        console.error('Failed to persist simulated sent record', e);
      }

      res.writeHead(200, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ ok: true, id: simulatedId, simulated: true }));
      return;
    }
    const sender = from || ('no-reply@' + (process.env.SENDER_DOMAIN || (req.headers && req.headers.host) || 'localhost'));

    // Send via SendGrid v3
    const sgRes = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        personalizations: [{ to:[{ email: to }], subject }],
        from: { email: sender },
        content: [{ type: 'text/plain', value: textBody }]
      })
    });

    if (!sgRes.ok) {
      // Read response body and propagate useful debugging info.
      const contentType = sgRes.headers.get('content-type') || '';
      const raw = await sgRes.text().catch(()=>'<no body>');
      // Keep a safe, limited snippet for responses that may be large or HTML.
      const snippet = raw.length > 400 ? raw.slice(0,400) + '... (truncated)' : raw;
      console.error('SendGrid failure', { status: sgRes.status, contentType, snippet });
      res.writeHead(502, {'Content-Type':'application/json'});
      res.end(JSON.stringify({
        error: 'SendGrid error',
        status: sgRes.status,
        content_type: contentType,
        detail_snippet: snippet
      }));
      return;
    }

    // OPTIONAL: persist sent message so that /api/messages can return it
    // If you want server-side persistence in Websim, create a server key and set WEBSIM_SERVER_KEY.
    // Then uncomment the block below and adapt the URL if required by your deployment.

    /*
    if (process.env.WEBSIM_SERVER_KEY) {
      await fetch(`https://${process.env.WEBSIM_HOST || req.headers.host}/api/records/create`, {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${process.env.WEBSIM_SERVER_KEY}` },
        body: JSON.stringify({
          type: 'email',
          folder: 'sent',
          to, subject, body: textBody, ts: new Date().toISOString()
        })
      });
    }
    */

    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ ok: true, id: Date.now().toString() }));
  } catch (err) {
    console.error(err);
    res.writeHead(500, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ error: err.message }));
  }
}