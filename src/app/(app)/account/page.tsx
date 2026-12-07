import { requireUser } from '@/server/auth'
import { Card } from '@/components/ui'
import { PasswordForm } from './password-form'

export default async function AccountPage() {
  const me = await requireUser()
  return (
    <div className="mx-auto grid max-w-md gap-4 px-4 py-6">
      <Card>
        <h1 className="text-lg font-semibold">{me.name}</h1>
        <p className="text-sm text-muted-foreground">
          Username {me.username} · {me.sapUserCode ? `SAP user ${me.sapUserCode}, approver ${me.sapApproverId}` : 'not linked to an SAP approver'}
        </p>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Change password</h2>
        <PasswordForm />
      </Card>
    </div>
  )
}
