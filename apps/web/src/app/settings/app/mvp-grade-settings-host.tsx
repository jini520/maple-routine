'use client'

import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { saveMvpGradeHistory } from '@maple-routine/core/features/mvp-grade/save-history'
import { useMvpGradeSettingsStore } from '@maple-routine/core/features/mvp-grade/settings-store'
import { editDateBounds, moveGradeEntry, removeGradeEntry, setGradeFrom, type MvpGradeEntry } from '@maple-routine/core/lib/mvp/history'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { useEffect, useState } from 'react'

import {
  MvpGradeDeleteConfirm,
  MvpGradeEditModal,
  MvpGradeHistoryModal,
  MvpGradeListModal,
} from '../../../components/organisms/MvpGradeSettingsModals'

/** 지금 선 창. 한 번에 하나만 서고, 닫으면 연 창으로 돌아간다 */
type MvpWindow =
  | { readonly kind: 'list' }
  | { readonly kind: 'history'; readonly accountId: string }
  | { readonly kind: 'change'; readonly accountId: string; readonly back: 'list' | 'history' }
  | { readonly kind: 'edit'; readonly accountId: string; readonly startDate: string }
  | { readonly kind: 'delete'; readonly accountId: string; readonly entry: MvpGradeEntry }

/**
 * 설정의 MVP 등급 창들과 저장. 앱의 MVP 등급 페이지 · ID 이력 페이지 · 두 시트 · 지우기 확인과 같은 core 스토어와 이력 함수를 쓴다.
 *
 * 창은 한 번에 하나다. 이력 · 등급 변경 · 기록 고치기 · 지우기 확인은 닫으면 연 창으로 돌아간다. 창을 겹쳐 세우면 어느 창의 닫기가
 * 무엇을 닫는지 읽히지 않는다. 저장하면 뒤의 창이 바뀐 이력을 보여 확인 단계가 없다.
 *
 * @example {open === 'mvpGrade' ? <MvpGradeSettingsHost onClose={close} /> : null}
 */
export function MvpGradeSettingsHost({ onClose }: { readonly onClose: () => void }) {
  const listFaq = useFaqSheet('settings-mvp-grade')
  const historyFaq = useFaqSheet('settings-mvp-grade-history')
  const status = useMvpGradeSettingsStore((state) => state.status)
  const accounts = useMvpGradeSettingsStore((state) => state.accounts)
  // 누른 값을 저장된 값 위에 덮는다. 스위치가 서버 답을 기다리지 않고 넘어간다.
  const weeklyOff = useMvpGradeSettingsStore((state) => state.weeklyOffPending ?? state.weeklyOff)
  const [removing, setRemoving] = useState(false)
  const [shown, setShown] = useState<MvpWindow>({ kind: 'list' })

  useEffect(() => {
    void useMvpGradeSettingsStore.getState().load()
  }, [])

  const today = getCurrentKstDateKey(new Date())
  const toList = () => setShown({ kind: 'list' })
  /** 이력을 저장하고 서버가 받은 뒤에 `then` 으로 창을 바꾸는 함수. 실패하면 창을 지키고, 다른 기기 때문에 거절된 저장만 바꾼다. */
  const save = async (accountId: string, history: MvpGradeEntry[], then: () => void) => {
    try {
      await saveMvpGradeHistory(accountId, history, new Date())
    } catch (error) {
      if (!isSaveRejected(error)) return
    }
    then()
  }

  const account = shown.kind === 'list' ? undefined : accounts.find((entry) => entry.accountId === shown.accountId)
  if (shown.kind === 'list' || account === undefined) {
    return (
      <MvpGradeListModal
        status={status}
        accounts={accounts}
        weeklyOff={weeklyOff}
        faq={listFaq}
        onRetry={() => void useMvpGradeSettingsStore.getState().load()}
        onChange={(accountId) => setShown({ kind: 'change', accountId, back: 'list' })}
        onOpenHistory={(accountId) => setShown({ kind: 'history', accountId })}
        onWeeklyCheck={(on) => void useMvpGradeSettingsStore.getState().setWeeklyCheck(on)}
        onClose={onClose}
      />
    )
  }

  const { accountId, history } = account
  const toHistory = () => setShown({ kind: 'history', accountId })

  if (shown.kind === 'history') {
    return (
      <MvpGradeHistoryModal
        account={account}
        faq={historyFaq}
        onChange={() => setShown({ kind: 'change', accountId, back: 'history' })}
        onEdit={(startDate) => setShown({ kind: 'edit', accountId, startDate })}
        onClose={toList}
      />
    )
  }

  if (shown.kind === 'change') {
    const back = shown.back === 'list' ? toList : toHistory
    return (
      <MvpGradeEditModal
        kind="change"
        date={today}
        min={historyFloorDateKey(today)}
        max={today}
        initialGrade={history[history.length - 1]?.grade ?? 'normal'}
        onSave={(date, grade) => save(accountId, setGradeFrom(history, date, grade), back)}
        onClose={back}
      />
    )
  }

  if (shown.kind === 'edit') {
    const { startDate } = shown
    const entry = history.find((one) => one.startDate === startDate)
    if (entry === undefined) return null
    const bounds = editDateBounds(history, startDate, historyFloorDateKey(today), today)
    return (
      <MvpGradeEditModal
        kind="edit"
        date={startDate}
        min={bounds.min}
        max={bounds.max}
        initialGrade={entry.grade}
        onSave={(date, grade) => save(accountId, moveGradeEntry(history, startDate, date, grade), toHistory)}
        // 고치기 창을 먼저 닫고 확인을 세운다. 두 창이 겹치면 되돌릴 수 없는 일을 묻는 자리가 가린다.
        onDelete={() => setShown({ kind: 'delete', accountId, entry })}
        onClose={toHistory}
      />
    )
  }

  return (
    <MvpGradeDeleteConfirm
      entry={shown.entry}
      busy={removing}
      onConfirm={() => {
        setRemoving(true)
        void save(accountId, removeGradeEntry(history, shown.entry.startDate), toHistory).finally(() => setRemoving(false))
      }}
      onClose={toHistory}
    />
  )
}
