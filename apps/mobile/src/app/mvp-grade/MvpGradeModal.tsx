/**
 * MVP 등급을 묻는 모달. 고르기와 확인 두 화면을 오가고, 주간 확인은 확인 화면부터 선다.
 *
 * 머리는 `NoticeModal` 과 같은 규격(배지 40 · 제목 · 설명)이고 폭도 같은 `max-w-sm` 이다.
 *
 * @see docs/features/mvp-grade.md 묻는 때와 화면
 */
import { useState } from 'react'
import { View } from 'react-native'

import { Button, CrownIcon } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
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
import { MvpCheckRow, MvpConfirmCard, MvpPickCard, MvpWeeklyOffRow } from './MvpGradeCards'

export interface MvpGradeModalProps {
  ask: MvpAsk
  accounts: MvpAskAccount[]
  /** 저장된 `앞으로 등급은 직접 바꿀게요`. 새 ID 흐름이 켜 둔 값을 끄지 않게 그 값으로 선다 */
  weeklyOff: boolean
  /** 오늘(KST `YYYY-MM-DD`) */
  todayDateKey: string
  /** 답을 적는 중. `맞아요` 가 대기로 선다 */
  busy: boolean
  onDone: (result: MvpAskResult) => void
}

function initialGradeOf(account: MvpAskAccount): MvpGradeKey {
  return account.currentGrade ?? 'normal'
}

export function MvpGradeModal(props: MvpGradeModalProps): React.JSX.Element {
  const { ask, accounts } = props
  const weekly = ask.kind === 'weekly'
  const today = props.todayDateKey
  const floorDate = historyFloorDateKey(today)

  const [screen, setScreen] = useState<MvpAskScreen>(weekly ? 'confirm' : 'pick')
  const [grades, setGrades] = useState<Record<string, MvpGradeKey>>(() =>
    Object.fromEntries(accounts.map((account) => [account.accountId, initialGradeOf(account)])),
  )
  const [starts, setStarts] = useState<Record<string, string>>(() =>
    Object.fromEntries(accounts.map((account) => [account.accountId, today])),
  )
  const [weeklyOff, setWeeklyOff] = useState(props.weeklyOff)
  const [bulkApply, setBulkApply] = useState(false)

  const gradeOf = (account: MvpAskAccount): MvpGradeKey => grades[account.accountId] ?? initialGradeOf(account)
  const startOf = (account: MvpAskAccount): string => starts[account.accountId] ?? today
  // 주간 확인은 바꾼 ID 만 시작일을 받는다. 처음 고르는 흐름은 모든 ID 가 새 기록이다.
  const changedOf = (account: MvpAskAccount): boolean => !weekly || gradeOf(account) !== initialGradeOf(account)
  const startLabel = mvpAskStartLabelOf(ask.kind)
  const copy = mvpAskCopyOf(ask.kind, screen)

  function done(): void {
    props.onDone({
      choices: accounts.map((account) => ({
        accountId: account.accountId,
        grade: gradeOf(account),
        startDate: startOf(account),
        changed: changedOf(account),
      })),
      weeklyOff,
      bulkApply,
    })
  }

  return (
    // 답을 받아야 끝나는 흐름이라 바깥 탭 · 뒤로가기로 안 닫힌다. 고르지 않은 ID 는 `일반` 으로 이미 서 있다.
    <Modal onClose={() => {}} testId="mvp-grade" align="center">
      <Modal.Card
        footer={
          // 버튼은 스크롤 밖에 고정한다. 짧은 화면에서도 답할 길이 늘 보인다.
          <View className="mt-4 gap-1">
            <Button
              variant="primary"
              onPress={screen === 'pick' ? () => setScreen('confirm') : done}
              busy={screen === 'confirm' && props.busy}
              className="w-full items-center"
            >
              {screen === 'pick' ? '다음' : '맞아요'}
            </Button>
            {screen === 'confirm' && (
              <Button
                variant="text"
                size="sm"
                onPress={() => setScreen('pick')}
                disabled={props.busy}
                className="self-center"
              >
                수정
              </Button>
            )}
          </View>
        }
      >
        <View className="gap-4">
          <ModalHeader icon={CrownIcon} tone="primary" title={copy.title} description={copy.description} />

          <View className="gap-2">
            {accounts.map((account) =>
              screen === 'pick' ? (
                <MvpPickCard
                  key={account.accountId}
                  account={account}
                  grade={gradeOf(account)}
                  onGrade={(grade) => setGrades({ ...grades, [account.accountId]: grade })}
                  start={changedOf(account) ? startOf(account) : null}
                  startLabel={startLabel}
                  floorDate={floorDate}
                  today={today}
                  onStart={(dateKey) => setStarts({ ...starts, [account.accountId]: dateKey })}
                  inModal
                />
              ) : (
                <MvpConfirmCard
                  key={account.accountId}
                  account={account}
                  grade={gradeOf(account)}
                  start={changedOf(account) ? startOf(account) : null}
                  startLabel={startLabel}
                  inModal
                />
              ),
            )}
          </View>

          {screen === 'confirm' && (
            <View className="gap-3">
              <MvpWeeklyOffRow checked={weeklyOff} onChange={setWeeklyOff} />
              {ask.kind !== 'weekly' && ask.bulk && (
                <MvpCheckRow
                  label={MVP_BULK_APPLY_CHECK.label}
                  hint={MVP_BULK_APPLY_CHECK.hint}
                  checked={bulkApply}
                  onChange={setBulkApply}
                />
              )}
            </View>
          )}
        </View>
      </Modal.Card>
    </Modal>
  )
}
