import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { useEffect, useRef } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { PopoverCaret } from './AnchoredPopover'

/** 목록의 한 줄 */
export interface ItemSuggestRow {
  readonly key: string
  readonly name: string
  readonly icon: ImageAssetRef | null
}

/** 꼬리가 판 왼쪽 끝에서 떨어진 자리. `AmountPopover` 와 같다 */
const CARET_X = 28

/**
 * 아이템 이름 칸 바로 아래에 뜨는 목록. 앱의 입력 카드 안 목록(`suggestions`) 자리다. 맞는 아이템 줄이 서고 위아래 키로 고른 줄이 `field`
 * 바탕이다. 더 맞는 줄이 있으면 바닥에 그 수를 적는다. 키 안내는 손가락으로 누르는 기기에서 숨긴다. 맞는 줄이 없으면 친 이름을 그대로 쓰는 줄
 * 하나다. 자리가 모자라면(`maxHeight`) 판이 그 높이로 줄고 줄이 안에서 구른다.
 *
 * 줄을 눌러도 칸의 초점을 빼앗지 않는다. 초점이 빠지면 칸이 친 이름을 넣고 닫혀, 누른 줄이 고른 것이 되기 전에 판이 사라진다.
 *
 * @example <ItemSuggest typed={draft} rows={rows} more={more} active={active} onPick={pick} onTypeOwn={commitTyped} />
 */
export function ItemSuggest({
  typed,
  rows,
  more,
  active,
  onPick,
  onTypeOwn,
  above = false,
  maxHeight,
}: {
  /** 칸에 친 글자 */
  readonly typed: string
  readonly rows: readonly ItemSuggestRow[]
  /** 줄 밖에 더 맞는 아이템의 수 */
  readonly more: number
  /** 고른 줄의 차례. 맞는 줄이 없으면 직접 입력 줄이 늘 고른 줄이다 */
  readonly active: number
  readonly onPick: (key: string) => void
  /** 친 이름을 그대로 쓴다 */
  readonly onTypeOwn: () => void
  /** 판이 칸 위에 섰는가. 꼬리가 아래를 가리킨다 */
  readonly above?: boolean
  /** 판이 쓸 수 있는 높이 */
  readonly maxHeight?: number
}) {
  const list = useRef<HTMLDivElement>(null)
  // 줄어든 판에서 위아래 키로 고른 줄이 접힌 곳에 있으면 보이지 않는 줄을 Enter 로 고르게 된다.
  useEffect(() => {
    const box = list.current
    const row = box?.children[active]
    if (box === null || !(row instanceof HTMLElement)) return
    box.scrollTop = Math.min(row.offsetTop, Math.max(box.scrollTop, row.offsetTop + row.offsetHeight - box.clientHeight))
  }, [active])
  const rowClass = 'flex h-[42px] w-full shrink-0 items-center gap-2.5 rounded-[10px] px-3 text-left text-sm text-text'
  return (
    <div
      role="listbox"
      aria-label="아이템"
      onMouseDown={(event) => event.preventDefault()}
      className="relative flex flex-col rounded-[14px] bg-panel p-1 drop-shadow-[0_8px_14px_rgba(0,0,0,0.16)]"
      style={{ maxHeight }}
    >
      <PopoverCaret x={CARET_X} fill="fill-panel" above={above} />
      {rows.length === 0 ? (
        <button type="button" role="option" aria-selected tabIndex={-1} onClick={onTypeOwn} className={`${rowClass} bg-field`}>
          <span className="truncate">{`‘${typed}’ 직접 입력`}</span>
        </button>
      ) : (
        <>
          <div ref={list} data-panel-scroll className="relative flex min-h-0 flex-col overflow-y-auto overscroll-contain">
            {rows.map((row, index) => (
              <button
                key={row.key}
                type="button"
                role="option"
                aria-selected={index === active}
                tabIndex={-1}
                onClick={() => onPick(row.key)}
                className={`${rowClass} ${index === active ? 'bg-field' : 'hover:bg-field'}`}
              >
                {row.icon === null ? <span aria-hidden="true" className="size-6 shrink-0" /> : <img src={imageSrc(row.icon)} alt="" className="size-6 shrink-0 object-contain" />}
                <span className="truncate">{row.name}</span>
              </button>
            ))}
          </div>
          {more === 0 ? null : (
            <p className="shrink-0 pt-1.5 pb-1 pl-3 text-11 text-text-subtle">
              {`${more}개 더 있어요`}
              <span className="pointer-coarse:hidden"> · 위아래 키로 고르고 Enter</span>
            </p>
          )}
        </>
      )}
    </div>
  )
}
