Websim Mail — Setup & Deployment

Goal
- Build a functional email web app on your Websim subdomain (e.g. https://qww05x33ykd5_p011elg.c.websim.com)
- Send real emails via an external transactional provider (SendGrid recommended)
- Receive real emails via provider inbound/webhook and show them in the app

Files included
- index.html                — Frontend UI
- api/send.js               — Serverless endpoint to send outgoing email via SendGrid
- api/incoming.js           — Webhook endpoint for inbound email
- api/messages.js           — Endpoint returning persisted messages (inbox/sent)
- README.md                 — This file

Required environment variables (set in your Websim project environment):
- SENDGRID_API_KEY         — (required) API key for SendGrid. If using another provider, adapt api/send.js accordingly.
- SENDER_DOMAIN            — (optional) domain used for default From addresses (e.g., qww05x33ykd5_p011elg.c.websim.com)
- WEBSIM_SERVER_KEY        — (optional but recommended) server API key to allow server endpoints to create/read persistent records in Websim's database. If you want server-side persistence (recommended), create a server token and set it here.
- WEBSIM_HOST              — (optional) default host for server-side calls. Defaults to the request host.

Steps to configure email provider (SendGrid example)

1) Outbound (sending)
- In SendGrid UI create an API Key with "Mail Send" permissions.
- Paste into SENDGRID_API_KEY in Websim environment.
- (Optional but recommended) Verify the sending domain: set SENDER_DOMAIN to qww05x33ykd5_p011elg.c.websim.com and follow SendGrid's domain verification. This typically requires adding DNS TXT / DKIM records. If you cannot modify DNS on the subdomain, SendGrid also supports single sender verification (use that flow).

2) Inbound (receiving)
- Configure SendGrid Inbound Parse (or Mailgun routes) to forward incoming email POSTs to:
  https://qww05x33ykd5_p011elg.c.websim.com/api/incoming
- Choose POST method with content-type application/json or application/x-www-form-urlencoded.
- Save.

3) Persistence (important for inbox/sent view)
Option A (recommended): Use Websim server-side record creation
- Create a server API key/token in Websim (project settings).
- Set WEBSIM_SERVER_KEY to that server token in environment variables.
- The server endpoints (api/incoming.js and api/send.js) include code to call a sample records/create endpoint on your Websim host. Adjust the endpoints if your Websim deployment uses a different admin REST path.
- With server persistence enabled, incoming mail will appear in the app inbox and sent messages will appear in Sent.

Option B: If you cannot create a server key, you can:
- Implement persistence in an external DB (Supabase / Firebase / Mongo) and modify api/* to read/write there.
- Or rely on a provider-specific message store (less ideal).

4) DNS and Domain verification
- For a custom subdomain like qww05x33ykd5_p011elg.c.websim.com you may need to verify sending domain in your email provider.
- If you have control of DNS for the domain, add the required MX/SPF/DKIM/TXT records per your provider.
- If DNS cannot be changed, use single-sender verification or provider instructions for sending from subdomains.

5) Testing
- Start your Websim app and open it in the browser.
- Sign in (simple magic link stub in UI) — for now email is stored in localStorage.
- Compose an email and send to an external address (Gmail). Confirm it arrives.
- Reply from the external mailbox to anything@qww05x33ykd5_p011elg.c.websim.com (or the address you configured). Confirm SendGrid / Mailgun forwards inbound POST to /api/incoming and that the message appears in the app inbox (requires WEBSIM_SERVER_KEY persistence).

Notes / Adaptations
- The serverless JS files are generic. Depending on your Websim serverless environment you may need to adapt exports (e.g., module.exports, exports.handler, or Cloudflare Worker signature).
- For high-quality production: add authentication, input sanitization, HTML rendering safety, attachments support (multipart parsing), and webhooks signature verification (SendGrid provides a signed webhook header).
- For real-time updates, replace polling with a WebSocket or server-sent events. Websim supports realtime collections; if you enable server-side persistence into Websim's record store, the frontend can subscribe to the collection directly.

Security
- Never commit SENDGRID_API_KEY or WEBSIM_SERVER_KEY to source control.
- Use environment variables in Websim project settings.
- Validate webhook origins using provider signatures.

If you want, I can:
- Provide adapted versions of api/* for Cloudflare Workers, Vercel, or Netlify functions.
- Add attachments support for inbound email (multipart parsing).
- Produce a deployment checklist for SendGrid / Mailgun inbound parse with screenshots.