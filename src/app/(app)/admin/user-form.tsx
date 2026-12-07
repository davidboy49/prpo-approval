'use client'
import { useActionState, useEffect, useRef, startTransition } from 'react'
import { saveUser } from '@/app/actions'
import { Button, Input, Label, Select } from '@/components/ui'

type U = { id: string; username: string; name: string; role: string; sapUserCode: string; sapApproverId: string; active: boolean }

export function UserForm({ mode, user, self }: { mode: 'create' | 'edit'; user?: U; self?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [state, action, pending] = useActionState(saveUser, {})
  useEffect(() => {
    if (state?.ok) ref.current?.close()
  }, [state])
  return (
    <>
      <Button variant={mode === 'create' ? 'default' : 'outline'} size="sm" onClick={() => ref.current?.showModal()}>
        {mode === 'create' ? 'Add user' : 'Edit'}
      </Button>
      <dialog ref={ref} className="m-auto w-[min(480px,calc(100vw-32px))] rounded-xl bg-card p-0 text-left text-foreground shadow-2xl">
        <form
          // Submitting manually keeps typed values when the server returns an error (a form action would reset them)
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            startTransition(() => action(fd))
          }}
          className="grid gap-3 p-5">
          <h2 className="text-lg font-semibold">{mode === 'create' ? 'Add user' : `Edit ${user?.username}`}</h2>
          {user && <input type="hidden" name="id" value={user.id} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <Label>
              Username
              <Input name="username" defaultValue={user?.username} required />
            </Label>
            <Label>
              Name
              <Input name="name" defaultValue={user?.name} required />
            </Label>
            <Label>
              SAP user code
              <Input name="sapUserCode" defaultValue={user?.sapUserCode} placeholder="e.g. manager" />
            </Label>
            <Label>
              SAP approver ID
              <Input name="sapApproverId" defaultValue={user?.sapApproverId} inputMode="numeric" placeholder="e.g. 1" />
            </Label>
            <Label>
              Role
              <Select name="role" defaultValue={user?.role ?? 'APPROVER'} disabled={self}>
                <option value="APPROVER">Approver</option>
                <option value="ADMIN">Admin</option>
              </Select>
              {self && <input type="hidden" name="role" value="ADMIN" />}
            </Label>
            {mode === 'edit' && (
              <Label>
                Status
                <Select name="active" defaultValue={String(user?.active ?? true)} disabled={self}>
                  <option value="true">Active</option>
                  <option value="false">Disabled</option>
                </Select>
              </Label>
            )}
          </div>
          <Label>
            {mode === 'create' ? 'Starting password (8+ characters)' : 'New password (leave empty to keep)'}
            <Input name="password" type="password" autoComplete="new-password" required={mode === 'create'} minLength={mode === 'create' ? 8 : undefined} />
          </Label>
          {state?.error && <p className="text-sm text-bad">{state.error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => ref.current?.close()}>
              Cancel
            </Button>
            <Button disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </dialog>
    </>
  )
}
