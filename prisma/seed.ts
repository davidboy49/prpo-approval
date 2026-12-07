// Demo data: app users, and the mock SAP drafts. WIPES the app tables. Never run against production.
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { hashPassword } from '../src/lib/password'
import { initialDrafts } from '../src/mock/data'

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'demo1234'

async function main() {
  await prisma.answer.deleteMany()
  await prisma.auditLog.deleteMany()
  await prisma.document.deleteMany()
  await prisma.syncRun.deleteMany()
  await prisma.user.deleteMany()
  await prisma.mockDraft.deleteMany()

  const hash = await hashPassword(DEMO_PASSWORD)
  const users = [
    { username: 'admin', name: 'System Admin', role: 'ADMIN', sapUserCode: null, sapApproverId: null },
    { username: 'finance', name: 'Accounting & Finance Manager', role: 'ADMIN', sapUserCode: 'manager', sapApproverId: 1 },
    { username: 'manager01', name: 'manager 01', role: 'APPROVER', sapUserCode: 'manager01', sapApproverId: 30 },
    { username: 'chanpiseth', name: 'Chanpiseth RETH', role: 'APPROVER', sapUserCode: 'chanpiseth', sapApproverId: 31 },
    { username: 'procurement', name: 'Procurement Manager', role: 'APPROVER', sapUserCode: 'procmgr', sapApproverId: 22 },
    { username: 'site', name: 'Site Manager', role: 'APPROVER', sapUserCode: 'sitemgr', sapApproverId: 45 },
  ]
  for (const u of users) await prisma.user.create({ data: { ...u, passwordHash: hash } })

  for (const d of initialDrafts()) {
    await prisma.mockDraft.create({
      data: { draftKey: d.draftKey, type: d.type, header: d.header as never, lines: d.lines as never, apprHeader: d.apprHeader as never, apprLines: d.apprLines as never },
    })
  }
  console.log(`Seeded ${users.length} users (password "${DEMO_PASSWORD}") and ${initialDrafts().length} mock SAP drafts.`)
  console.log('Documents appear in the app after the first sync (automatic on first page view).')
}

main().finally(() => prisma.$disconnect())
