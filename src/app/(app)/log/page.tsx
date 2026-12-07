import Link from 'next/link'
import { requireUser } from '@/server/auth'
import { prisma } from '@/server/db'
import { Card, Table, Td, Th } from '@/components/ui'
import { fmtDateTime } from '@/lib/utils'

export default async function LogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requireUser()
  const page = Math.max(1, Number((await searchParams).page ?? 1))
  const take = 50
  // Approvers see their own activity; admins see everyone's
  const where = me.role === 'ADMIN' ? {} : { userId: me.id }
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, include: { user: { select: { name: true, username: true } } }, orderBy: { at: 'desc' }, take, skip: (page - 1) * take }),
    prisma.auditLog.count({ where }),
  ])
  return (
    <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8">
    <Card className="p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 p-4">
        <h1 className="text-lg font-semibold">Activity</h1>
        <p className="text-sm text-muted-foreground">{me.role === 'ADMIN' ? 'Everything done in this app, newest first.' : 'Your own activity, newest first.'}</p>
      </div>
      <Table>
        <thead>
          <tr>
            <Th className="pl-4">When</Th>
            <Th>Who</Th>
            <Th>What</Th>
            <Th>Document</Th>
            <Th>Detail</Th>
            <Th>IP</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td className="tabular pl-4 whitespace-nowrap text-muted-foreground">{fmtDateTime(r.at)}</Td>
              <Td className="whitespace-nowrap">{r.user?.name ?? 'System'}</Td>
              <Td className="whitespace-nowrap">{r.action}</Td>
              <Td className="font-mono text-xs whitespace-nowrap">{r.draftKey ? <Link className="text-accent-foreground hover:underline" href={`/inbox?box=all&d=${r.draftKey}`}>{r.docNum ?? r.draftKey}</Link> : ''}</Td>
              <Td className="max-w-md text-muted-foreground">{r.detail}</Td>
              <Td className="font-mono text-xs text-muted-foreground">{r.ip}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {!rows.length && <p className="p-4 text-sm text-muted-foreground">No activity yet.</p>}
      <div className="flex justify-between p-4 text-sm">
        {page > 1 ? <Link href={`/log?page=${page - 1}`} className="text-accent-foreground">‹ Newer</Link> : <span />}
        {page * take < total ? <Link href={`/log?page=${page + 1}`} className="text-accent-foreground">Older ›</Link> : <span />}
      </div>
    </Card>
    </div>
  )
}
