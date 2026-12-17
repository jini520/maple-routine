'use client'

import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { ChevronDown } from 'lucide-react'

import { imageSrc } from '../../lib/image-ref'
import { usePopoverAnchor } from '../../lib/use-popover-anchor'
import { AnchoredPopover } from './AnchoredPopover'

/** 목록 줄의 높이. 위아래 9 · 글자 20 이다 */
const OPTION_HEIGHT = 38
/** 목록의 최대 높이. 여섯 줄 반과 위 여백 6 이다. 반 줄이 잘려 보여야 아래에 더 있다는 것이 드러난다 */
const LIST_MAX_HEIGHT = 6 + OPTION_HEIGHT * 6.5

export interface WidgetSelectOption {
  readonly value: string
  readonly label: string
  /** 이름 앞의 그림. MASPI 월드 고르개의 월드 엠블럼이다 */
  readonly icon?: ImageAssetRef | null
}

/** 그림 16 과 이름. 닫힌 칸과 목록 줄의 모양이 갈리면 고른 것과 고를 것이 다른 종류로 보인다 */
function OptionIcon({ icon }: { readonly icon: ImageAssetRef | null | undefined }) {
  return icon == null ? null : <img src={imageSrc(icon)} alt="" className="size-4 shrink-0 rounded object-contain" />
}

/**
 * 제목 줄 오른쪽의 드롭다운. 앱의 `WidgetSelect` 와 같이 고른 보기의 그림 · 이름과 ▾ 이고, 누르면 칸 아래에 오른쪽 끝을 맞춰 목록이
 * 뜬다. 칸은 고른 이름만큼만 넓어서 목록의 폭은 가장 긴 보기에 맞춘다.
 *
 * @example <WidgetSelect label="월드" options={options} selected={world} onSelect={selectWorld} />
 */
export function WidgetSelect({
  label,
  options,
  selected,
  onSelect,
}: {
  /** 읽어 주는 이름 */
  readonly label: string
  readonly options: readonly WidgetSelectOption[]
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
        aria-haspopup="listbox"
        aria-expanded={rect !== null}
        onClick={toggle}
        className="flex min-w-0 items-center gap-0.5 rounded-lg py-1 pr-1.5 pl-2 hover:bg-hover"
      >
        <span className="flex min-w-0 items-center gap-1">
          <OptionIcon icon={current?.icon} />
          <span className="truncate text-xs font-bold text-text">{current?.label ?? ''}</span>
        </span>
        <ChevronDown
          size={16}
          strokeWidth={1.33}
          aria-hidden="true"
          className={`shrink-0 text-text-muted transition-transform ${rect !== null ? 'rotate-180' : ''}`}
        />
      </button>
      {rect === null ? null : (
        <AnchoredPopover anchor={ref} anchorRect={rect} align="end" label={label} onClose={close} className="rounded-[16px] p-1.5">
          <div role="listbox" aria-label={label} className="flex flex-col overflow-y-auto" style={{ maxHeight: LIST_MAX_HEIGHT }}>
            {options.map((option) => {
              const on = option.value === selected
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    onSelect(option.value)
                    close()
                  }}
                  className={`flex shrink-0 items-center gap-1 rounded-[10px] px-2.5 py-[9px] text-left hover:bg-hover ${on ? 'bg-field' : ''}`}
                >
                  <OptionIcon icon={option.icon} />
                  <span className={`text-sm font-semibold whitespace-nowrap ${on ? 'text-accent-ink' : 'text-text'}`}>{option.label}</span>
                </button>
              )
            })}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}
