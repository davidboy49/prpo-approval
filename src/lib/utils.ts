import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const money = (n: number | null | undefined) =>
  '$' + Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const TZ = 'Asia/Phnom_Penh'

export const fmtDate = (d: Date | string | null | undefined) => {
  if (!d) return '-'
  const x = typeof d === 'string' ? new Date(d.length === 19 ? d + '+07:00' : d) : d
  return isNaN(x.getTime()) ? String(d) : x.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ })
}

export const fmtDateTime = (d: Date | string | null | undefined) => {
  if (!d) return '-'
  const x = typeof d === 'string' ? new Date(d.length === 19 ? d + '+07:00' : d) : d
  return isNaN(x.getTime()) ? String(d) : x.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ })
}

export const STATUS_LABEL: Record<string, string> = { W: 'Pending', Y: 'Approved', N: 'Rejected' }

/** "3 months", "2 days", "just now" — like the HE Portal inbox. */
export const relTime = (d: Date | string | null | undefined) => {
  if (!d) return ''
  const ms = Date.now() - new Date(d).getTime()
  const m = Math.round(ms / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'}`
  const days = Math.round(h / 24)
  if (days < 31) return `${days} day${days === 1 ? '' : 's'}`
  const mo = Math.round(days / 30)
  return `${mo} month${mo === 1 ? '' : 's'}`
}

export const initials = (name: string | null | undefined) =>
  (name ?? '?')
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'
