'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { syncNow } from '@/app/actions'
import { Button } from '@/components/ui'

export function SyncButton() {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <Button
      variant="onPrimary"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await syncNow()
          router.refresh()
        })
      }
    >
      <RefreshCw className={`h-3.5 w-3.5 ${pending ? 'animate-spin' : ''}`} />
      {pending ? 'Syncing' : 'Sync'}
    </Button>
  )
}
