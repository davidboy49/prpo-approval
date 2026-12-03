import { redirect } from 'next/navigation'
import { currentUser } from '@/server/auth'
import { LoginForm } from './login-form'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  if (await currentUser()) redirect('/')
  return (
    <main className="grid min-h-dvh place-items-center bg-primary px-4">
      <div className="w-full max-w-sm">
        <img src="/logo-light.svg" alt="Hanuman" className="mx-auto mb-6 h-10" />
        <div className="rounded-xl bg-card p-6 shadow-xl">
          <h1 className="text-lg font-semibold">PR/PO Approval</h1>
          <p className="mb-5 text-sm text-muted-foreground">Sign in to approve purchase requests and orders from SAP.</p>
          <LoginForm />
        </div>
        <p className="mt-4 text-center text-xs text-white/70">Prototype with mock SAP data</p>
      </div>
    </main>
  )
}
