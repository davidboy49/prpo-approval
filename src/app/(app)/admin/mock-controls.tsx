'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { mockAction } from '@/app/actions'
import { Button } from '@/components/ui'

export function MockControls() {
  const [msg, setMsg] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()
  const run = (k: 'reset' | 'sapApprove' | 'newPR' | 'newPO') =>
    start(async () => {
      setMsg(await mockAction(k))
      setConfirmReset(false)
      router.refresh()
    })
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={pending} onClick={() => run('newPR')}>New PR in SAP</Button>
        <Button variant="outline" size="sm" disabled={pending} onClick={() => run('newPO')}>New PO in SAP</Button>
        <Button variant="outline" size="sm" disabled={pending} onClick={() => run('sapApprove')} title="Another approver on a shared step approves in the SAP client">
          Someone approves in SAP
        </Button>
        {confirmReset ? (
          <>
            <Button variant="destructiveSolid" size="sm" disabled={pending} onClick={() => run('reset')}>Yes, reset all mock data</Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Cancel</Button>
          </>
        ) : (
          <Button variant="destructive" size="sm" disabled={pending} onClick={() => setConfirmReset(true)}>Reset mock data</Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">“Someone approves in SAP” lets a colleague approve a PO step you share, so you can see the “already decided” message when you try.</p>
      {msg && <p className="text-sm" role="status">{msg}</p>}
    </div>
  )
}
