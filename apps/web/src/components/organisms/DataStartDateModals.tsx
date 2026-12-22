'use client'

import type { DataStartChoiceRange } from '@maple-routine/core/features/cashbook/range'
import { useDataStartChoice } from '@maple-routine/core/features/data-start-date/choice'
import {
  DATA_START_DESCRIPTION,
  DATA_START_LABEL,
  DATA_START_SETTINGS_DESCRIPTION,
  DATA_START_TITLE,
  dataStartDateText,
} from '@maple-routine/core/features/data-start-date/copy'
import { Calendar } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'

import { DateSelect } from '../molecules/DateSelect'
import { ModalActions } from '../molecules/ModalActions'
import { ModalHeader } from '../molecules/ModalHeader'
import { CalendarPopover } from './CalendarPopover'
import { ModalFrame } from './ModalFrame'
import { WebModal } from './WebModal'

/**
 * 기록 시작일 날짜 줄. 오른쪽 알약을 누르면 달력이 열린다. 온보딩 창 · 업데이트 뒤 창 · 설정 창이 함께 쓴다.
 *
 * @example <DataStartDateRow dateKey={choice.selected} range={choice.range} onChange={choice.setSelected} />
 */
export function DataStartDateRow({
  dateKey,
  range,
  onChange,
}: {
  readonly dateKey: string
  /** 고를 수 있는 날. `null` 이면 아직 못 읽어 달력을 열지 않는다 */
  readonly range: DataStartChoiceRange | null
  readonly onChange: (dateKey: string) => void
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const close = useCallback(() => setRect(null), [])
  return (
    <div className="flex items-center justify-between gap-2 rounded-[10px] bg-field px-3 py-2.5">
      <span className="text-sm font-semibold text-text">{DATA_START_LABEL}</span>
      <DateSelect
        ref={anchor}
        dateKey={dateKey}
        text={dataStartDateText(dateKey)}
        label={DATA_START_LABEL}
        expanded={rect !== null}
        onClick={() => {
          if (range === null) return
          setRect(rect === null ? (anchor.current?.getBoundingClientRect() ?? null) : null)
        }}
      />
      {rect === null || range === null ? null : (
        <CalendarPopover
          anchor={anchor}
          anchorRect={rect}
          selected={dateKey}
          min={range.min}
          max={range.max}
          onConfirm={(next) => {
            onChange(next)
            close()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}

/**
 * 이미 로그인해 둔 브라우저에 업데이트 뒤 한 번 묻는 창(480). MVP 등급을 묻는 창과 같은 틀(배지 · 제목 · 설명 · 단추)이고 단추는 `확인`
 * 하나다. 그대로 누르면 기본값인 18개월 하한이 적혀 보이는 기록이 바뀌지 않는다.
 *
 * @example <DataStartAskModal busy={busy} onConfirm={(dateKey) => void confirm(dateKey)} />
 */
export function DataStartAskModal({ busy, onConfirm }: { readonly busy: boolean; readonly onConfirm: (dateKey: string) => void }) {
  const titleId = useId()
  const choice = useDataStartChoice(null)
  return (
    <ModalFrame width={480} labelledBy={titleId} className="gap-[19px] rounded-[28px] p-[22px]">
      <ModalHeader icon={Calendar} tone="accent" title={DATA_START_TITLE} description={DATA_START_DESCRIPTION} titleId={titleId} />
      <DataStartDateRow dateKey={choice.selected} range={choice.range} onChange={choice.setSelected} />
      <ModalActions action={{ label: '확인', onClick: () => onConfirm(choice.selected), disabled: choice.range === null, busy }} />
    </ModalFrame>
  )
}

/**
 * 설정의 `기록 시작일` 창(480). 스케줄 관리 방법 창과 같은 틀(제목 · 설명 · `적용` · `취소`)이다. 고른 날이 지금 시작일과 같으면 `적용` 이
 * 꺼지고, 누르면 `onApply` 가 끝날 때까지 돈다.
 *
 * @param current 지금 시작일. 값이 없는 브라우저는 18개월 하한부터 받으므로 하한이다
 * @example <DataStartSettingsModal current={current} onApply={apply} onClose={close} />
 */
export function DataStartSettingsModal({
  current,
  onApply,
  onClose,
}: {
  readonly current: string
  readonly onApply: (dateKey: string) => Promise<void>
  readonly onClose: () => void
}) {
  const choice = useDataStartChoice(current)
  const [busy, setBusy] = useState(false)
  const close = () => {
    if (!busy) onClose()
  }

  async function apply(): Promise<void> {
    setBusy(true)
    try {
      await onApply(choice.selected)
    } finally {
      setBusy(false)
    }
  }

  return (
    <WebModal
      title={DATA_START_LABEL}
      width={480}
      onClose={close}
      footer={
        <ModalActions
          action={{ label: '적용', onClick: () => void apply(), disabled: choice.selected === current || choice.range === null, busy }}
          secondary={{ label: '취소', onClick: close, disabled: busy }}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-text-muted">{DATA_START_SETTINGS_DESCRIPTION}</p>
        <DataStartDateRow dateKey={choice.selected} range={choice.range} onChange={choice.setSelected} />
      </div>
    </WebModal>
  )
}
