'use client'

import { ChevronDown } from 'lucide-react'

import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { AnchoredPopover } from './AnchoredPopover'

/** 목록 줄의 이름 글자. 버튼이 이 글자로 폭을 재므로 갈리면 버튼과 목록의 폭이 갈린다 */
const OPTION_LABEL_CLASS = 'text-sm font-semibold'

/** 버튼이 이보다 줄지 않는 폭. 위젯 판이 제목을 잘라서라도 이 폭을 남긴다 */
export const WIDGET_SELECT_MIN_WIDTH = 120

/**
 * 위젯 제목 줄 오른쪽의 작은 드롭다운. 앱의 `WidgetSelect` 와 같은 모양으로, 고른 이름과 아래 화살표를 `field` 칸(반경 8)에 담고 누르면 칸
 * 아래에 목록이 열린다. 고르거나 바깥을 누르면 닫힌다.
 *
 * 버튼과 목록은 폭이 같다. 버튼은 모든 보기의 이름을 목록 줄과 같은 글자로 높이 0 에 품어 가장 긴 이름의 목록 줄 폭으로 서고, 그 폭이
 * `WIDGET_SELECT_MIN_WIDTH` 보다 좁으면 그 폭이다. 목록은 연 순간의 버튼 폭보다 좁아지지 않는다.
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
        className="flex shrink items-center gap-0.5 rounded-lg bg-field py-1 pr-1.5 pl-2 text-left text-text hover:bg-hover"
        style={{ minWidth: WIDGET_SELECT_MIN_WIDTH }}
      >
        <span className="flex min-w-0 grow flex-col">
          <span className="truncate text-xs font-semibold">{current?.label ?? ''}</span>
          <span aria-hidden="true" className="flex h-0 flex-col overflow-hidden">
            {options.map((option) => (
              <span key={option.value} className={`whitespace-nowrap ${OPTION_LABEL_CLASS}`}>
                {option.label}
              </span>
            ))}
          </span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform ${rect !== null ? 'rotate-180' : ''}`}
        />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" caret={false} label={label} onClose={close} className="rounded-[14px]">
          <div
            role="listbox"
            aria-label={label}
            className="box-border flex max-h-[320px] flex-col overflow-y-auto p-1.5"
            style={{ minWidth: rect.width }}
          >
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
                  className={`truncate rounded-[10px] px-2.5 py-[9px] text-left ${OPTION_LABEL_CLASS} ${chosen ? 'bg-accent-soft text-accent-ink' : 'text-text hover:bg-hover'}`}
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
