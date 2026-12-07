'use client'
import { useActionState, startTransition } from 'react'
import { changePassword } from '@/app/actions'
import { Button, Input, Label } from '@/components/ui'

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, {})
  return (
    <form
          // Submitting manually keeps typed values when the server returns an error (a form action would reset them)
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            startTransition(() => action(fd))
          }}
          className="grid gap-3">
      <Label htmlFor="current">
        Current password
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Label>
      <Label htmlFor="next">
        New password (8 characters or more)
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
      </Label>
      {state?.error && <p className="text-sm text-bad">{state.error}</p>}
      {state?.ok && <p className="text-sm text-ok">{state.ok}</p>}
      <Button disabled={pending}>{pending ? 'Saving…' : 'Change password'}</Button>
    </form>
  )
}
