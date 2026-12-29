'use client'

import { TRACKING_MODE_OPTIONS } from '@maple-routine/core/features/tracking-mode/copy'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import { Gamepad2, Info, ListChecks } from 'lucide-react'
import { useState } from 'react'

import { RadioMark } from '../atoms/RadioMark'
import { ModalActions } from '../molecules/ModalActions'
import { WebModal } from './WebModal'

const OPTION_ICONS = { auto: Gamepad2, manual: ListChecks } as const

/**
 * 설정의 `스케줄 관리 방법` 창(480). 앱 모달과 같은 문구의 자동 · 수동 칸 둘, `적용` · `취소` 다.
 *
 * 칸을 누르는 것은 고르기만 한다. 누르는 대로 바뀌면 잘못 누른 것을 되돌릴 자리가 없다. `적용` 은 바뀐 것이 없으면 꺼지고, 누르면
 * `onApply` 가 끝날 때까지 돈다. 수동으로 바꾸면 추적 캐릭터의 컨텐츠를 채우는 동안이라 그 사이에는 닫히지 않는다.
 *
 * @example <TrackingModeModal mode={mode} onApply={applyMode} onClose={close} />
 */
export function TrackingModeModal({
  mode,
  onApply,
  onClose,
}: {
  readonly mode: TrackingMode
  readonly onApply: (mode: TrackingMode) => Promise<void>
  readonly onClose: () => void
}) {
  const [selected, setSelected] = useState(mode)
  const [busy, setBusy] = useState(false)
  const close = () => {
    if (!busy) onClose()
  }

  async function apply(): Promise<void> {
    setBusy(true)
    try {
      await onApply(selected)
    } finally {
      // 서버가 받지 않으면 창이 남는다. 다시 누를 수 있게 푼다.
      setBusy(false)
    }
  }

  return (
    <WebModal
      title="스케줄 관리 방법"
      width={480}
      onClose={close}
      footer={
        <ModalActions
          action={{ label: '적용', onClick: () => void apply(), disabled: selected === mode, busy }}
          secondary={{ label: '취소', onClick: close, disabled: busy }}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-text-muted">진행 상황을 어떻게 관리할지 선택해주세요.</p>
        <div role="radiogroup" aria-label="스케줄 관리 방법" className="flex flex-col gap-1.5">
          {TRACKING_MODE_OPTIONS.map((option) => {
            const Icon = OPTION_ICONS[option.mode]
            const checked = selected === option.mode
            return (
              <button
                key={option.mode}
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={busy}
                onClick={() => setSelected(option.mode)}
                className={`flex flex-col gap-1.5 rounded-[10px] px-3 py-2.5 text-left ${
                  checked ? 'bg-accent-soft' : 'bg-field enabled:hover:bg-hover'
                }`}
              >
                <span className="flex w-full items-center gap-2.5">
                  <Icon
                    size={20}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={`shrink-0 ${checked ? 'text-accent-ink' : 'text-text-muted'}`}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-px">
                    <span className="text-sm font-bold text-text">{option.title}</span>
                    <span className="text-xs text-text-muted">{option.description}</span>
                  </span>
                  <RadioMark checked={checked} />
                </span>
                <span className="flex items-start gap-1.5 pl-[30px] text-xs text-text-muted">
                  <Info size={14} strokeWidth={2} aria-hidden="true" className="mt-px shrink-0" />
                  {option.caution}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </WebModal>
  )
}
