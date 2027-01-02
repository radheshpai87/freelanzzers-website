# FreeLanZZers

One Next.js app with four faces:

| Address | For | On your computer |
| --- | --- | --- |
| freelanzzers.in | Clients | http://localhost:3000 |
| scout.freelanzzers.in | Scouts: log leads, get quotes, earn commission | http://scout.localhost:3000 |
| dev.freelanzzers.in | Developers: take work, hand it in, get paid | http://dev.localhost:3000 |
| hq.freelanzzers.in | Founders: approve what the agents prepared | http://hq.localhost:3000 |

## Run it

```sh
pnpm install
pnpm seed     # optional: made-up people and shops, only into an empty database
pnpm dev
pnpm test
npm run demo  # the made-up company, kept apart in data/demo
```

Data is one SQLite file in `data/`. Delete that folder to start again.

## Put it live

1. Point `freelanzzers.in`, `scout.`, `dev.` and `hq.` at the server, with https.
2. Copy `.env.example` to `.env` and set `NEXT_PUBLIC_ROOT_DOMAIN=freelanzzers.in`.
   To use one address without subdomains, set `NEXT_PUBLIC_SITE_URL=https://…` instead. The portals are then at `/scout`, `/dev` and `/hq`.
3. `docker compose up -d --build`. To update later: `git pull && docker compose up -d --build`.
4. Open `hq.freelanzzers.in`. The setup code is in `docker compose exec web cat /app/data/setup-code.txt`.

It needs a server with a disk that stays, so not Vercel. The proxy in front must pass on the `Host` header and set
`X-Forwarded-Proto` and `X-Forwarded-For`. Put `hq.` behind Cloudflare Access or a VPN as well: a password is its only lock.

**Back up** the `portal_data` volume: it holds what everyone is owed.
A copy is saved every day in its `backups` folder and the last 14 are kept.
They sit on the same disk, so once a week use HQ → Settings → **Download everything**: the database and the resumes in one file.

**Restore:** stop the site, empty the volume, unpack the file into it (`freelanzzers.db` and `resumes/`), make it belong to user 1001, and start again.
WhatsApp has to be linked again. HQ → Settings also lists what is still needed before real clients.

## Signing in

Scouts use Google, GitHub or a password, and can start at once. Developers can only join with GitHub: their public projects are read,
they pick up to three as their best work and add a resume, and they are in once HQ approves them. HQ uses passwords only.

1. **GitHub:** Settings → Developer settings → OAuth Apps → New. Callback address `https://freelanzzers.in/api/auth`. GitHub accepts
   the subdomains below it. Put the ID and secret in `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
2. **Google:** Cloud console → Google Auth Platform → Clients → Web application. Add both redirect addresses:
   `https://scout.freelanzzers.in/api/auth/google/callback` and `https://dev.freelanzzers.in/api/auth/google/callback`.
   The consent screen needs the privacy page: `https://freelanzzers.in/privacy`.
3. On your own computer use `http://localhost:3000/scout` and `/dev`, with `http://localhost:3000/api/auth/google/callback` for Google
   and a second GitHub app with the callback `http://localhost:3000/api/auth`.

With one address and no subdomains, there is a single Google redirect: `https://your-address/api/auth/google/callback`.

`sh scripts/signin-keys.sh` shows the right addresses, asks for the four keys, saves them in `.env` and restarts the Docker site.

Resumes are in `data/resumes`, readable only by HQ and their owner. The daily backup copies only the database. "Download everything" has both.
Declining someone deletes their resume and GitHub details.

## Mail

With `SMTP_URL` and `MAIL_FROM` set, these go out by themselves: application received, approved, declined, welcome, password links and news.
HQ → Mail writes to one person, all developers or all scouts. Without email, they wait in HQ → Inbox.

## Money rules

They are in `lib/rules.ts`, with prices in `lib/catalog.ts`. AI never decides an amount.

- Scouts earn 8, 10 or 12% of the start-up amount by deals in the quarter, fixed on the day the deal closes. Half comes with
  the client's advance, half after handover and full payment. Then 2, 3 or 4% of the monthly bill for six months.
- The first scout to log a business keeps it for 90 days.
- A refund before handover, or within 30 days after it, takes the commission back.
- 40% of the start-up amount is set aside for developers. Work cannot be planned above that.
- Payouts start at ₹500 and need a UPI ID and a PAN check. HQ sends the money by hand and records the reference.

## How a client moves through

1. An enquiry or a scout's lead arrives. Agents check it and write the quote.
2. The client gets a private page, `freelanzzers.in/c/…`. There they accept, pay, follow the work and ask questions.
3. The first payment opens the work to developers. When every piece is approved, the project is handed over.
4. The second half and the monthly bills go out by themselves, with reminders 1, 4 and 10 days after the due date.

Whoever has the private link can act as the client, so it only goes to the client and their scout.

**Payments.** With Razorpay the bill is marked paid by itself. Without it, the page shows a UPI code for the ID under
HQ → Settings, the client enters the reference, and HQ confirms the money arrived.

**Messages.** With nothing connected they wait in HQ → Inbox, ready to send with one tap. For WhatsApp, get this utility
template approved in Meta's WhatsApp Manager and put its name in `WHATSAPP_TEMPLATE`:

> Hello {{1}}, {{2}}
>
> Open your FreeLanZZers page: {{3}}
>
> You can ask us anything there.

Replies to that official number do not reach this app. Replies to a linked phone do.

## Agents

They run after every change and every ten minutes (`lib/server/agents.ts`). The HQ dashboard shows all of them by department, with one switch:
**Autopilot**, **Ask me first** or **Pause all**. Each agent can also be set by itself. Applications, Quality check, Payouts, Client care and Win-loss reader
always ask, and so does a UPI payment that a client reports. Support desk also asks about prices, complaints and questions in Malayalam or Kannada.

**AI** is in `lib/server/think.ts`. Groq (free) is tried first, then Claude (paid) if its key is set, then fixed rules. Gemini's free service may be read by Google, so it
only writes our own posts. Nemotron (`NVIDIA_API_KEY`) works in the demo; NVIDIA's terms say testing only, so for real clients it stays off until HQ turns it on in Settings. They receive business names, notes and briefs, never phone numbers or email addresses. `npm run compare-ai` gives the same
30 invented jobs to each free AI and writes a score in `data/ai-test`.

## WhatsApp without the paid API

HQ → WhatsApp links a phone like WhatsApp Web does, using Baileys. It is free but **not official, and WhatsApp can block the number**: use a spare one.
It writes only to people already in HQ, five at a time and 40 a day, and stops when someone replies STOP. Replies from clients become questions for the Support desk.
The login is in `data/wa-login`: whoever has that folder can use the number. Once the `WHATSAPP_` keys are set, messages go through the official API instead.

## Demos

- `/work` shows our products. Add or change one in `lib/work.ts`, with a 1280 px wide picture at `public/work/<slug>.webp` and an 800 px one at `<slug>-800.webp`. Browsers keep pictures for a year, so give a changed one a new name.
- `/scout/demo` and `/dev/demo` let anyone try the portals without an account. They run in the browser only and never touch the database.
