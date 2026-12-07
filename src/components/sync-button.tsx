'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { syncNow } from '@/app/actions'

export function SyncButton() {
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <button
      className="grid h-10 w-10 place-items-center rounded-full bg-muted text-primary hover:bg-accent disabled:opacity-60"
      title="Sync with SAP now"
      aria-label="Sync with SAP now"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await syncNow()
          router.refresh()
        })
      }
    >
      <RefreshCw className={`h-5 w-5 ${pending ? 'animate-spin' : ''}`} />
    </button>
  )
}
