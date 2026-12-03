// Hand-written shadcn-style primitives (same API shape as shadcn/ui, no CLI needed).
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:opacity-90',
        approve: 'bg-ok text-white hover:opacity-90 dark:text-background',
        destructive: 'border border-bad text-bad bg-card hover:bg-bad-soft',
        destructiveSolid: 'bg-bad text-white hover:opacity-90',
        outline: 'border bg-card hover:bg-muted',
        ghost: 'hover:bg-muted',
        onPrimary: 'border border-white/35 text-white hover:bg-white/10',
      },
      size: { default: 'h-9 px-4', sm: 'h-8 px-3 text-xs', lg: 'h-10 px-6' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, ...props }: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap', {
  variants: {
    variant: {
      pr: 'bg-accent text-accent-foreground',
      po: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
      W: 'bg-warn-soft text-warn',
      Y: 'bg-ok-soft text-ok',
      N: 'bg-bad-soft text-bad',
      urgent: 'bg-bad-soft text-bad',
      muted: 'bg-muted text-muted-foreground border',
    },
  },
  defaultVariants: { variant: 'muted' },
})

export function Badge({ className, variant, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('rounded-lg border bg-card p-4 min-w-0', className)} {...props} />
}

export function CardTitle({ className, ...props }: React.ComponentProps<'h3'>) {
  return <h3 className={cn('mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground', className)} {...props} />
}

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn('h-9 w-full rounded-md border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring', className)} {...props} />
}

export function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select className={cn('h-9 rounded-md border bg-card px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring', className)} {...props} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn('min-h-20 w-full rounded-md border bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring', className)} {...props} />
}

export function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return <label className={cn('grid gap-1 text-xs font-medium text-muted-foreground', className)} {...props} />
}

export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}
export const Th = ({ className, ...p }: React.ComponentProps<'th'>) => <th className={cn('border-b px-2 py-1.5 text-left text-xs font-semibold whitespace-nowrap text-muted-foreground', className)} {...p} />
export const Td = ({ className, ...p }: React.ComponentProps<'td'>) => <td className={cn('border-b px-2 py-2 align-top', className)} {...p} />
