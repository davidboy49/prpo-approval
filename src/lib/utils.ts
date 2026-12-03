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
