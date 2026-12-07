import { requireAdmin } from '@/server/auth'
import { prisma } from '@/server/db'
import { Badge, Card, Table, Td, Th } from '@/components/ui'
import { fmtDateTime } from '@/lib/utils'
import { UserForm } from './user-form'
import { MockControls } from './mock-controls'

export default async function AdminPage() {
  const me = await requireAdmin()
  const [users, runs, problems, approvers] = await Promise.all([
    prisma.user.findMany({ orderBy: { username: 'asc' } }),
    prisma.syncRun.findMany({ orderBy: { startedAt: 'desc' }, take: 8 }),
    prisma.answer.findMany({ where: { status: { in: ['FAILED', 'CONFLICT'] } }, include: { user: { select: { name: true } }, document: { select: { docNum: true } } }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.document.findMany({ select: { steps: true } }),
  ])
  // SAP approvers seen in synced approval routes, to help link users
  const seen = new Map<number, string>()
  for (const d of approvers) for (const s of d.steps as { approvers: { approverId: number; name: string }[] }[]) for (const a of s.approvers) seen.set(a.approverId, a.name)
  const linked = new Set(users.map((u) => u.sapApproverId))
  const unlinked = [...seen].filter(([id]) => !linked.has(id))
  const usingMock = (process.env.ANAJAK_BASE_URL ?? '').includes('/mock-anajak') || !process.env.ANAJAK_BASE_URL

  return (
    <div className="mx-auto grid max-w-[1500px] gap-4 px-4 py-6 md:px-8">
      <Card className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <div>
            <h1 className="text-lg font-semibold">Users</h1>
            <p className="text-sm text-muted-foreground">Link each person to their SAP user code (sent as approvalID) and approver ID (from the approval lines).</p>
          </div>
          <UserForm mode="create" />
        </div>
        <Table>
          <thead>
            <tr>
              <Th className="pl-4">Username</Th>
              <Th>Name</Th>
              <Th>Role</Th>
              <Th>SAP user code</Th>
              <Th>SAP approver ID</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <Td className="pl-4 font-mono">{u.username}</Td>
                <Td>{u.name}</Td>
                <Td>{u.role === 'ADMIN' ? <Badge variant="pr">Admin</Badge> : 'Approver'}</Td>
                <Td className="font-mono">{u.sapUserCode ?? <span className="text-muted-foreground">-</span>}</Td>
                <Td className="font-mono">{u.sapApproverId ?? <span className="text-muted-foreground">-</span>}</Td>
                <Td>{u.active ? 'Active' : <Badge variant="N">Disabled</Badge>}</Td>
                <Td className="text-right">
                  <UserForm mode="edit" self={u.id === me.id} user={{ id: u.id, username: u.username, name: u.name, role: u.role, sapUserCode: u.sapUserCode ?? '', sapApproverId: u.sapApproverId?.toString() ?? '', active: u.active }} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {unlinked.length > 0 && (
          <p className="border-t p-4 text-sm text-warn">
            SAP approvers with no user here: {unlinked.map(([id, n]) => `${n} (${id})`).join(', ')}. Documents waiting for them can’t be approved in this app.
          </p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-semibold">SAP connection</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            {usingMock ? 'Using the built-in mock Anajak API with sample data.' : 'Using the Anajak API at the configured server.'} The background worker and page views sync every {process.env.SYNC_INTERVAL_MINUTES ?? 2} minutes.
          </p>
          <ul className="grid gap-1 text-sm">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-2">
                <span className="tabular text-muted-foreground">{fmtDateTime(r.startedAt)}</span>
                {r.finishedAt == null ? <Badge variant="W">running</Badge> : r.ok ? <Badge variant="Y">ok</Badge> : <Badge variant="N">failed</Badge>}
                <span>{r.ok ? `${r.documents} documents` : r.error}</span>
              </li>
            ))}
            {!runs.length && <li className="text-muted-foreground">No syncs yet.</li>}
          </ul>
        </Card>
        {usingMock && (
          <Card>
            <h2 className="mb-1 font-semibold">Mock SAP</h2>
            <p className="mb-3 text-sm text-muted-foreground">Simulate what happens in SAP, to test the app without the real API.</p>
            <MockControls />
          </Card>
        )}
      </div>

      <Card className="p-0">
        <h2 className="p-4 pb-2 font-semibold">Answers that did not go through</h2>
        {problems.length ? (
          <Table>
            <thead>
              <tr>
                <Th className="pl-4">When</Th>
                <Th>Who</Th>
                <Th>Document</Th>
                <Th>Answer</Th>
                <Th>Result</Th>
              </tr>
            </thead>
            <tbody>
              {problems.map((a) => (
                <tr key={a.id}>
                  <Td className="tabular pl-4 whitespace-nowrap text-muted-foreground">{fmtDateTime(a.createdAt)}</Td>
                  <Td>{a.user.name}</Td>
                  <Td className="font-mono text-xs">{a.document.docNum ?? a.draftKey}</Td>
                  <Td>{a.answer}</Td>
                  <Td className="text-sm">
                    <Badge variant={a.status === 'CONFLICT' ? 'W' : 'N'}>{a.status === 'CONFLICT' ? 'already decided' : 'failed'}</Badge> {a.error}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="px-4 pb-4 text-sm text-muted-foreground">None. Every answer reached SAP.</p>
        )}
      </Card>
    </div>
  )
}
