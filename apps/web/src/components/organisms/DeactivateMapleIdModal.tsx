'use client'

import { DEACTIVATE_MAPLE_ID_COPY } from '@maple-routine/core/features/character-manage/copy'
import type { AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import { EyeOff } from 'lucide-react'

import { AccountRow } from '../molecules/CharacterRow'
import { NoticeModal } from './NoticeModal'

/**
 * 저장하면 비활성화되는 메이플 ID 를 보이고 확인받는 창. 앱의 `DeactivateMapleIdModal` 과 같은 글 · 같은 줄이다.
 *
 * @example {confirming ? <DeactivateMapleIdModal accounts={accounts} portraitByAccountId={faces} onSave={save} onClose={close} /> : null}
 */
export function DeactivateMapleIdModal({
  accounts,
  portraitByAccountId,
  onSave,
  onClose,
}: {
  readonly accounts: readonly AccountSummaryView[]
  readonly portraitByAccountId: Readonly<Record<string, string | null>>
  readonly onSave: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      icon={EyeOff}
      tone="accent"
      title={DEACTIVATE_MAPLE_ID_COPY.title}
      description={DEACTIVATE_MAPLE_ID_COPY.description}
      content={
        <div className="mt-2 flex flex-col gap-1.5">
          {accounts.map((account) => (
            <div key={account.accountId} className="flex rounded-[10px] bg-field px-3 py-2.5">
              <AccountRow summary={account} portraitUrl={portraitByAccountId[account.accountId] ?? null} />
            </div>
          ))}
        </div>
      }
      action={{ label: DEACTIVATE_MAPLE_ID_COPY.action, onClick: onSave }}
      onClose={onClose}
    />
  )
}
