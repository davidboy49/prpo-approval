# PR/PO Approval (prototype)

A web app for approving SAP Business One **Purchase Requests and Purchase Orders**, built on the vendor's *Anajak Mobile Approval API (V2)*. Documents are read from SAP, shown in an inbox, and approved or rejected on the web. Each answer is posted back to SAP.

> **Unofficial prototype.** It ships with a built-in **mock** of the Anajak API and invented sample data, so it runs with no access to SAP.

## Stack

Next.js 15 (App Router, server actions) · PostgreSQL + Prisma 7 (`@prisma/adapter-pg`) · Tailwind 4 with hand-written shadcn-style components · username/password login (scrypt hashes, signed HTTP-only cookie) · Vitest.

## Run it locally

Needs Node 22 and PostgreSQL 16.

```bash
cp .env.example .env            # set DATABASE_URL and SESSION_SECRET
npm install
npx prisma db push              # create tables
npm run db:seed                 # demo users + 30 mock SAP drafts (WIPES app data)
npm run dev                     # http://localhost:3000
npm run worker                  # optional: background sync every 2 minutes
```

Demo users (password `demo1234`):

| Username | Who | SAP user / approver ID | Role |
|---|---|---|---|
| `finance` | Accounting & Finance Manager | `manager` / 1 | Admin + approver |
| `manager01` | manager 01 | `manager01` / 30 | Approver |
| `chanpiseth` | Chanpiseth RETH | `chanpiseth` / 31 | Approver |
| `procurement` | Procurement Manager | `procmgr` / 22 | Approver |
| `site` | Site Manager | `sitemgr` / 45 | Approver |
| `admin` | System Admin | not linked | Admin |

Things to try:

- Sign in as `finance`, then approve, reject (a remark is required) or tick several documents and approve them together.
- Sign in as `procurement` to approve the first step of a large PR, then as `finance` to approve the second step.
- Go to **Admin**, then **Mock SAP**, then **Someone approves in SAP**. This simulates a colleague answering in the SAP client.
- Under **Activity**, see who did what and from which IP.

## Docker

To host it on the VPS next to Fuel Allowance, see `DEPLOY-VPS.md`.

```bash
cp .env.example .env               # set SESSION_SECRET (32+ chars) and POSTGRES_PASSWORD
docker compose up -d --build       # db, app, worker
docker compose run --rm setup      # tables + demo data
```

Put Caddy or another reverse proxy with HTTPS in front, and set `COOKIE_SECURE=true`. Host it on a server that can reach the Anajak API, which is most likely inside the company network.

## Connecting to the real Anajak API

Set `ANAJAK_BASE_URL`, `ANAJAK_USERNAME` and `ANAJAK_PASSWORD`. Then link every app user to their **SAP user code** and **approver ID** under **Admin**. The **Mock SAP** panel is hidden once the URL no longer points at `/mock-anajak`.

## Screens

The look follows the HE Portal: white header with the navy logo, a collapsible icon sidebar (bottom tabs on phones), and a dashboard with three cards (Requires Action, Answered by You, Needed Within 3 Days), category chips and document tiles.

- `/` dashboard. `/inbox` is the list plus reading pane: `?box=outbox|all`, `?cat=PR|PO|b:<branch>`, `?q=` search, `?due=1`, `?d=<draftKey>` opens a document, `?tab=overview|lines|workflow|history` picks its tab.
- `/log` activity, `/admin` users and mock controls, `/account` password.

## How it works

```mermaid
sequenceDiagram
  actor A as Approver
  participant App as Next.js app
  participant DB as PostgreSQL
  participant API as Anajak API
  participant SAP as SAP Business One
  App->>API: GET PR/PO header, lines, approval header, approval lines (every 2 min)
  API->>SAP: read drafts + approval procedures
  App->>DB: upsert documents
  A->>App: Approve draft 4692
  App->>DB: lock draft (pg advisory lock)
  App->>API: re-read approval lines
  alt still waiting for this approver
    App->>API: POST ApprovalAnswer [ {draftkey, approvalID, answer, remark, answerDate} ]
    App->>DB: record answer SENT + audit log
  else someone already decided
    App->>DB: record CONFLICT, nothing sent
  end
```

- `src/lib/rules.ts` holds the pure approval rules: the current step, who can answer, and the state after an answer. `src/lib/mapping.ts` joins the 8 API responses by draft key and wddCode. Both are unit tested.
- `src/server/anajak.ts` is the API client, used on the server only. Credentials never reach the browser.
- `src/server/sync.ts` handles sync. `src/server/decide.ts` handles the approve and reject flow.
- `src/app/mock-anajak/Api/[endpoint]` is the mock API, backed by the `MockDraft` table. `src/mock/data.ts` holds the sample data and the mock approval templates.

## Assumptions to confirm with the API vendor

1. **Sign-in:** the manual's section 01 is missing. The client sends Basic auth and `username`/`password` headers.
2. **Reject value:** the client uses `"Reject"`, but only `"Approve"` is documented.
3. **Approvals per step:** one approval completes a step, and one rejection rejects the document. The API doesn't return the template's required counts.
4. **No per-document or per-approver filter:** every sync, and every check before an answer, reads the full lists.
5. **Duplicate or late answers:** what the real API returns isn't documented. The mock returns HTTP 400 with an error per item.
6. **Missing data:** there are no attachments, stage names, currency or vendor names on PR lines.

## Not production-ready yet

- Login is username/password. Office 365 (Entra ID) sign-in is the obvious next step.
- There are no email or Teams alerts, no delegation, and no reports.
- Money is stored as floats.
- The login throttle and the sync lock only work with one app instance.
