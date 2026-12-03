'use client'
import { useActionState } from 'react'
import { login } from '@/app/actions'
import { Button, Input, Label } from '@/components/ui'

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {})
  return (
    <form action={action} className="grid gap-3">
      <Label htmlFor="username">
        Username
        <Input id="username" name="username" autoComplete="username" required autoFocus={!state?.username} defaultValue={state?.username} />
      </Label>
      <Label htmlFor="password">
        Password
        <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus={!!state?.username} />
      </Label>
      {state?.error && <p className="text-sm text-bad" role="alert">{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  )
}
