'use client'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { DecisionDialog } from './decision-dialog'

export function DecisionButtons({ canAnswer, ...p }: { canAnswer: boolean; draftKey: number; docNum: string; title: string; total: number }) {
  const [answer, setAnswer] = useState<'Approve' | 'Reject' | null>(null)
  return (
    <div className="flex gap-2">
      {canAnswer && (
        <>
          <Button variant="destructive" onClick={() => setAnswer('Reject')}>
            Reject
          </Button>
          <Button variant="approve" onClick={() => setAnswer('Approve')}>
            Approve
          </Button>
        </>
      )}
      {answer && <DecisionDialog docs={[p]} answer={answer} onClose={() => setAnswer(null)} />}
    </div>
  )
}
