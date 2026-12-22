'use client'

import { ChevronDown } from 'lucide-react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { AnchoredPopover } from './AnchoredPopover'

/**
 * 위젯 제목 줄 오른쪽의 작은 드롭다운. 앱의 `WidgetSelect` 와 같이 고른 이름과 아래 화살표의 알약이고, 누르면 칸 아래에 목록이 열린다.
 * 고르거나 바깥을 누르면 닫힌다.
 *
 * @example <WidgetSelect label="공유 컨텐츠를 볼 메이플 ID" options={options} selected={selected} onSelect={select} />
 */
export function WidgetSelect({
  label,
  options,
  selected,
  onSelect,
}: {
  /** 칸과 목록을 읽는 이름 */
  readonly label: string
  readonly options: readonly { readonly value: string; readonly label: string }[]
  readonly selected: string
  readonly onSelect: (value: string) => void
}) {
  const { ref, rect, toggle, close } = usePopoverAnchor<HTMLButtonElement>()
  const current = options.find((option) => option.value === selected)
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-expanded={rect !== null}
        onClick={toggle}
        className="flex min-w-0 shrink-0 items-center gap-1 rounded-full bg-field py-1.5 pr-2.5 pl-3 text-xs font-bold text-text hover:bg-hover"
      >
        <span className="truncate">{current?.label ?? ''}</span>
        <ChevronDown
          size={14}
          strokeWidth={2.5}
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform ${rect !== null ? 'rotate-180' : ''}`}
        />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" caret={false} label={label} onClose={close} className="rounded-[16px] p-1.5">
          <div role="listbox" aria-label={label} className="flex max-h-[320px] min-w-[140px] flex-col gap-0.5 overflow-y-auto">
            {options.map((option) => {
              const chosen = option.value === selected
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={chosen}
                  onClick={() => {
                    onSelect(option.value)
                    close()
                  }}
                  className={`truncate rounded-[10px] px-3 py-2 text-left text-xs font-bold hover:bg-hover ${chosen ? 'bg-field text-accent-ink' : 'text-text'}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
