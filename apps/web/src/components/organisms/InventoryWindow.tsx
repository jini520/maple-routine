'use client'

import { ChevronDown, ChevronUp, CircleQuestionMark, GripVertical, X, type LucideIcon } from 'lucide-react'
import { useRef, type PointerEvent } from 'react'

import type { WindowPoint } from '../../features/inventory/window-place'
import { InventoryAddButton, InventoryBoard, type InventoryBoardProps } from './InventoryBoard'

/** 머리의 28 단추. 접기 · 닫기다 */
function HeadButton({ label, icon: Icon, onClick, expanded }: { readonly label: string; readonly icon: LucideIcon; readonly onClick: () => void; readonly expanded?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      onClick={onClick}
      className="flex size-7 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-field hover:text-text"
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

/**
 * 떠 있는 인벤토리 창. 폭 312 이고, 머리 · 종류 탭 · 다섯 칸 판 · 바닥의 `＋ 아이템 넣기` 다. 접으면 머리 한 줄만 남는다. 가로로 돌린
 * 폰처럼 화면이 창보다 낮으면 화면 높이로 줄고, 판만 줄어 안에서 구른다.
 *
 * 모달이 아니어서 뒤 페이지를 막지 않고 Esc 로 닫지 않는다. 모달(z-50) 아래, 가계부의 떠 있는 ＋(z-40) 위에 선다. 머리를 끌면 옮겨진다. 끌
 * 자리를 화면 안에 가두는 것은 부르는 쪽이다.
 *
 * 중간 · 넓은 폭의 모양이다. 좁은 폭은 `InventoryPage` 다.
 *
 * @example <InventoryWindow cells={cells} faces={faces} tab={tab} … position={place} onMove={moveTo} onClose={close} />
 */
export function InventoryWindow(props: InventoryBoardProps & {
  readonly collapsed: boolean
  readonly onCollapse: (collapsed: boolean) => void
  /** 창의 왼쪽 위. 화면 좌표다 */
  readonly position: WindowPoint
  /** 머리를 끈 자리. 화면 안에 가두기 전의 값이다 */
  readonly onMove: (point: WindowPoint) => void
  readonly onAdd: () => void
  /** FAQ 를 연다. FAQ 가 없으면 물음표가 없다 */
  readonly onFaq?: () => void
  readonly onClose: () => void
}) {
  /** 끄는 동안 누른 자리와 그때의 창 자리 */
  const drag = useRef<{ readonly pointerX: number; readonly pointerY: number; readonly from: WindowPoint } | null>(null)

  function startDrag(event: PointerEvent<HTMLDivElement>): void {
    // 머리의 단추는 누름이라 끌지 않는다.
    if (event.button !== 0 || (event.target as HTMLElement).closest('button') !== null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointerX: event.clientX, pointerY: event.clientY, from: props.position }
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>): void {
    const start = drag.current
    if (start === null) return
    props.onMove({ x: start.from.x + event.clientX - start.pointerX, y: start.from.y + event.clientY - start.pointerY })
  }

  function endDrag(): void {
    drag.current = null
  }

  return (
    <div
      role="dialog"
      aria-label="인벤토리"
      className="fixed z-[45] flex max-h-dvh w-[312px] flex-col rounded-2xl bg-popover shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      style={{ left: props.position.x, top: props.position.y }}
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="flex h-10 shrink-0 cursor-maple-move touch-none items-center gap-1 pr-1.5 pl-2 select-none"
      >
        <GripVertical size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-text-subtle" />
        <h2 className="text-sm font-bold text-text">
          인벤토리
        </h2>
        {props.onFaq === undefined ? null : (
          <button type="button" aria-label="자주 묻는 질문" onClick={props.onFaq} className="shrink-0 text-text-muted opacity-70 hover:opacity-100">
            <CircleQuestionMark size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        <span className="flex-1" />
        <HeadButton
          label={props.collapsed ? '펼치기' : '접기'}
          icon={props.collapsed ? ChevronDown : ChevronUp}
          expanded={!props.collapsed}
          onClick={() => props.onCollapse(!props.collapsed)}
        />
        <HeadButton label="닫기" icon={X} onClick={props.onClose} />
      </div>
      {props.collapsed ? null : (
        <>
          <div className="flex min-h-0 flex-col px-2">
            <InventoryBoard
              cells={props.cells}
              faces={props.faces}
              tab={props.tab}
              onSelectTab={props.onSelectTab}
              menuCellKey={props.menuCellKey}
              onPressCell={props.onPressCell}
              placeholder={props.placeholder}
            />
          </div>
          <div className="flex h-[51px] shrink-0 items-start justify-end pt-2 pr-2 pb-2.5 pl-3">
            {props.placeholder === undefined ? <InventoryAddButton onPress={props.onAdd} /> : null}
          </div>
        </>
      )}
    </div>
  )
}
