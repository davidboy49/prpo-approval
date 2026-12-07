# PR/PO Approval

Unofficial prototype: approve SAP Business One Purchase Requests / Purchase Orders on the web through the vendor's "Anajak Mobile Approval API (V2)". Built for Hanuman Estate / Hanuman Beverages (Cambodia). Brand navy #003F6B, white logo in `public/logo-light.svg`.

## Stack
Next.js 15 App Router with server actions, PostgreSQL + Prisma 7 (`prisma-client` generator to `src/generated/prisma`, `@prisma/adapter-pg`), Tailwind 4, hand-written shadcn-style components in `src/components/ui`, Vitest.

## Layout
- `src/lib/rules.ts`, `src/lib/mapping.ts`: pure logic, unit tested. Keep them free of DB/network.
- `src/server/`: server-only code (`anajak.ts` API client, `sync.ts`, `decide.ts`, `auth.ts`).
- `src/app/actions.ts`: all server actions. `src/app/(app)/`: signed-in pages. `src/middleware.ts`: cookie check.
- `src/app/mock-anajak/Api/[endpoint]`: mock of the 8 GET endpoints + POST ApprovalAnswer, data in the `MockDraft` table, sample data in `src/mock/data.ts` (all invented).
- `prisma/seed.ts` WIPES app tables and loads demo users (password demo1234) + mock drafts. Never run against production.

## Rules of thumb
- Anajak credentials stay server-side. The browser never calls the API.
- Before every answer: lock the draft (pg advisory lock), re-read approval lines, check the user is pending at the current step, then POST.
- Assumptions about the API (auth method, "Reject" value, 1 approval per step) are listed in README; don't present them as confirmed.
- Times shown in Asia/Phnom_Penh. `answerDate` is sent as Cambodia local time without zone, like the manual.

## Checks
`npx tsc --noEmit`, `npm test`, `npm run build`. Local Postgres: `DATABASE_URL=postgresql://prpo:prpo@localhost:5432/prpo`.
