'use client'

import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import type { MvpAsk } from '@maple-routine/core/features/mvp-grade/ask'
import {
  MVP_BULK_APPLY_CHECK,
  mvpAskCopyOf,
  mvpAskStartLabelOf,
  type MvpAskScreen,
} from '@maple-routine/core/features/mvp-grade/ask-copy'
import type { MvpAskAccount, MvpAskResult } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { Crown } from 'lucide-react'
import { useId, useState } from 'react'

import { ModalActions } from '../molecules/ModalActions'
import { ModalHeader } from '../molecules/ModalHeader'
import { ModalFrame } from './ModalFrame'
import { MvpCheckRow, MvpConfirmCard, MvpPickCard, MvpWeeklyOffRow } from './MvpGradeCards'

function initialGradeOf(account: MvpAskAccount): MvpGradeKey {
  return account.currentGrade ?? 'normal'
}

/**
 * MVP 등급을 묻는 480 창. 앱의 `MvpGradeModal` 과 같은 흐름이고, 온보딩의 MVP 단계 · 설정의 MVP 등급 창과 같은 폭이다. 카드는 한 열이고
 * 높이는 내용을 따른다. 고르기와 확인을 오가고, 주간 확인은 확인 화면부터 선다. 주간 확인은 바꾼 ID 만 시작일을 받는다.
 *
 * 답을 받아야 끝나는 흐름이라 X 가 없고 창 밖을 눌러도 닫히지 않는다. 고르지 않은 ID 는 지금 등급(없으면 일반)으로 이미 서 있다.
 *
 * @example <MvpAskModal ask={ask} accounts={accounts} weeklyOff={weeklyOff} today={today} busy={busy} onDone={done} />
 */
export function MvpAskModal({
  ask,
  accounts,
  weeklyOff: savedWeeklyOff,
  today,
  busy,
  onDone,
}: {
  readonly ask: MvpAsk
  readonly accounts: readonly MvpAskAccount[]
  /** 저장된 `앞으로 등급은 직접 바꿀게요`. 새 ID 흐름이 켜 둔 값을 끄지 않게 그 값으로 선다 */
  readonly weeklyOff: boolean
  /** 오늘(KST `YYYY-MM-DD`) */
  readonly today: string
  /** 답을 적는 중. `맞아요` 가 대기로 선다 */
  readonly busy: boolean
  readonly onDone: (result: MvpAskResult) => void
}) {
  const titleId = useId()
  const weekly = ask.kind === 'weekly'
  const [screen, setScreen] = useState<MvpAskScreen>(weekly ? 'confirm' : 'pick')
  const [grades, setGrades] = useState<Record<string, MvpGradeKey>>({})
  const [starts, setStarts] = useState<Record<string, string>>({})
  const [weeklyOff, setWeeklyOff] = useState(savedWeeklyOff)
  const [bulkApply, setBulkApply] = useState(false)

  const gradeOf = (account: MvpAskAccount): MvpGradeKey => grades[account.accountId] ?? initialGradeOf(account)
  const startOf = (account: MvpAskAccount): string => starts[account.accountId] ?? today
  // 처음 고르는 흐름은 모든 ID 가 새 기록이다.
  const changedOf = (account: MvpAskAccount): boolean => !weekly || gradeOf(account) !== initialGradeOf(account)
  const startLabel = mvpAskStartLabelOf(ask.kind)
  const copy = mvpAskCopyOf(ask.kind, screen)

  const done = () =>
    onDone({
      choices: accounts.map((account) => ({
        accountId: account.accountId,
        grade: gradeOf(account),
        startDate: startOf(account),
        changed: changedOf(account),
      })),
      weeklyOff,
      bulkApply,
    })

  return (
    <ModalFrame width={480} labelledBy={titleId} className="gap-[19px] rounded-[28px] p-[22px]">
      <ModalHeader icon={Crown} tone="accent" title={copy.title} description={copy.description} titleId={titleId} />
      <div className="-mr-4 flex min-h-0 flex-col gap-4 overflow-y-auto pr-4">
        {screen === 'pick' ? (
          <div className="flex flex-col gap-4">
            {accounts.map((account) => (
              <MvpPickCard
                key={account.accountId}
                account={account}
                grade={gradeOf(account)}
                onGrade={(grade) => setGrades({ ...grades, [account.accountId]: grade })}
                start={changedOf(account) ? startOf(account) : null}
                startLabel={startLabel}
                floorDate={historyFloorDateKey(today)}
                today={today}
                onStart={(dateKey) => setStarts({ ...starts, [account.accountId]: dateKey })}
              />
            ))}
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {accounts.map((account) => (
                <MvpConfirmCard
                  key={account.accountId}
                  account={account}
                  grade={gradeOf(account)}
                  start={changedOf(account) ? startOf(account) : null}
                  startLabel={startLabel}
                />
              ))}
            </div>
            <div className="flex flex-col gap-3">
              <MvpWeeklyOffRow checked={weeklyOff} onChange={setWeeklyOff} />
              {ask.kind !== 'weekly' && ask.bulk ? (
                <MvpCheckRow
                  label={MVP_BULK_APPLY_CHECK.label}
                  hint={MVP_BULK_APPLY_CHECK.hint}
                  checked={bulkApply}
                  onChange={setBulkApply}
                />
              ) : null}
            </div>
          </>
        )}
      </div>
      {screen === 'pick' ? (
        <ModalActions action={{ label: '다음', onClick: () => setScreen('confirm') }} />
      ) : (
        <ModalActions
          action={{ label: '맞아요', onClick: done, busy }}
          secondary={{ label: '수정', onClick: () => setScreen('pick'), disabled: busy }}
        />
      )}
    </ModalFrame>
  )
}
