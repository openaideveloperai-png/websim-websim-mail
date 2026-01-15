/*
Serverless endpoint: POST /api/incoming
This is the webhook target for inbound email parsing (SendGrid Inbound Parse / Mailgun Routes / SES + SNS).
Configure the external email provider to POST incoming mail to:
https://<your-websim-subdomain>/api/incoming

The endpoint will:
- Parse the minimal incoming payload (subject, from, to, text/html)
- Persist an "inbox" email record so the frontend can list it.

REQUIRED: To persist server-side into Websim records, set WEBSIM_SERVER_KEY (a server API key) and WEBSIM_HOST if different.
If you don't have server-side persistence, you can forward this webhook data to a custom REST API that stores messages.

Note: The exact shape of the provider's webhook varies. This endpoint handles common fields:
- 'from'
- 'to'
- 'subject'
- 'text' or 'html'
*/

export async function post(req, res) {
  try {
    // Accept JSON or form data. Providers may send MIME multipart; adapting that parser is left to the deployer.
    const contentType = (req.headers['content-type'] || req.headers['Content-Type'] || '').toLowerCase();
    let payload = {};
    if (contentType.includes('application/json')) {
      payload = await req.json();
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const t = await new Promise(r=>{ let d=''; req.on('data',c=>d+=c); req.on('end',()=>r(d))});
      payload = Object.fromEntries(new URLSearchParams(t));
    } else {
      // Try to parse as JSON fallback
      try { payload = await req.json(); } catch(e){ payload = {}; }
    }

    const from = payload.from || payload.sender || payload.mail && payload.mail.source || '';
    const to = payload.to || (payload.envelope && payload.envelope.to) || '';
    const subject = payload.subject || '(no subject)';
    const text = payload.text || payload.plain || payload.content || (payload.html ? '(html content)' : '');
    const ts = new Date().toISOString();

    // Persist: call Websim server record creator endpoint (recommendation).
    if (process.env.WEBSIM_SERVER_KEY) {
      const host = process.env.WEBSIM_HOST || req.headers.host;
      await fetch(`https://${host}/api/records/create`, {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${process.env.WEBSIM_SERVER_KEY}` },
        body: JSON.stringify({
          type: 'email',
          folder: 'inbox',
          from, to, subject, body: text, ts
        })
      });
    } else {
      // If no server key available: log the message (and the frontend should poll /api/messages which can read from a provider-specific store)
      console.log('Incoming email (not persisted):', { from, to, subject, ts });
    }

    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ ok:true }));
  } catch (err) {
    console.error(err);
    res.writeHead(500, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ error: err.message }));
  }
}