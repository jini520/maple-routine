'use client'

import { inventoryCellKeyOf, type InventoryCell, type InventoryTab } from '@maple-routine/core/features/inventory/cells'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'
import { ChevronDown, ChevronUp, CircleQuestionMark, GripVertical, Plus, X, type LucideIcon } from 'lucide-react'
import { useRef, type PointerEvent, type ReactNode } from 'react'

import type { WindowPoint } from '../../features/inventory/window-place'
import { InventoryCellButton, InventoryEmptyCell } from '../molecules/InventoryCell'
import { InventoryKindTabs } from '../molecules/InventoryKindTabs'

/** 한 줄의 칸 수 */
const COLUMNS = 5
/** 판이 늘 보이는 줄 수. 시안의 판 높이다 */
const ROWS = 6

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
 * 떠 있는 인벤토리 창. 폭 312 이고, 머리 · 종류 탭 · 다섯 칸 판 · 바닥의 `＋ 아이템 넣기` 다. 접으면 머리 한 줄만 남는다.
 *
 * 모달이 아니어서 뒤 페이지를 막지 않고 Esc 로 닫지 않는다. 모달(z-50) 아래, 가계부의 떠 있는 ＋(z-40) 위에 선다. 머리를 끌면 옮겨진다. 끌
 * 자리를 화면 안에 가두는 것은 부르는 쪽이다.
 *
 * 판은 여섯 줄 높이로 정해 두고 빈 자리를 빈 칸으로 채운다. 칸이 서른을 넘으면 판 안에서 굴리고 스크롤 막대는 숨긴다. 막대가 폭을 먹으면
 * 다섯째 칸이 잘린다.
 *
 * @example <InventoryWindow cells={cells} faces={faces} tab={tab} … position={place} onMove={moveTo} onClose={close} />
 */
export function InventoryWindow(props: {
  /** 고른 탭의 칸 */
  readonly cells: readonly InventoryCell[]
  readonly faces: Readonly<Record<string, InventoryFace>>
  readonly tab: InventoryTab
  readonly onSelectTab: (tab: InventoryTab) => void
  readonly collapsed: boolean
  readonly onCollapse: (collapsed: boolean) => void
  /** 창의 왼쪽 위. 화면 좌표다 */
  readonly position: WindowPoint
  /** 머리를 끈 자리. 화면 안에 가두기 전의 값이다 */
  readonly onMove: (point: WindowPoint) => void
  /** 메뉴가 열린 칸의 key */
  readonly menuCellKey: string | null
  readonly onPressCell: (cell: InventoryCell, element: HTMLElement) => void
  readonly onAdd: () => void
  /** FAQ 를 연다. FAQ 가 없으면 물음표가 없다 */
  readonly onFaq?: () => void
  readonly onClose: () => void
  /** 기록을 받는 중이거나 받지 못했을 때 칸 자리에 대신 서는 것. 그동안은 `추가` 도 숨는다 */
  readonly placeholder?: ReactNode
}) {
  /** 끄는 동안 누른 자리와 그때의 창 자리 */
  const drag = useRef<{ readonly pointerX: number; readonly pointerY: number; readonly from: WindowPoint } | null>(null)
  const rows = Math.max(ROWS, Math.ceil(props.cells.length / COLUMNS))
  const empties = rows * COLUMNS - props.cells.length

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
      className="fixed z-[45] flex w-[312px] flex-col rounded-2xl bg-popover shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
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
          <div className="flex flex-col px-2">
            <InventoryKindTabs selected={props.tab} onSelect={props.onSelectTab} />
            {props.placeholder === undefined ? (
              <ul
                aria-label="칸"
                className="grid h-[353px] grid-cols-[repeat(5,52px)] content-start gap-[5px] overflow-y-auto overscroll-contain rounded-b-xl bg-panel p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {props.cells.map((cell) => {
                  const key = inventoryCellKeyOf(cell)
                  return (
                    <li key={key}>
                      <InventoryCellButton
                        cell={cell}
                        face={props.faces[cell.faceOcid] ?? null}
                        expanded={key === props.menuCellKey}
                        onPress={props.onPressCell}
                      />
                    </li>
                  )
                })}
                {Array.from({ length: empties }, (_unused, index) => (
                  <li key={`empty-${index}`} aria-hidden="true">
                    <InventoryEmptyCell />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex h-[353px] flex-col justify-center rounded-b-xl bg-panel p-2">{props.placeholder}</div>
            )}
          </div>
          <div className="flex h-[51px] shrink-0 items-start justify-end pt-2 pr-2 pb-2.5 pl-3">
            {props.placeholder === undefined ? (
              <button
                type="button"
                onClick={props.onAdd}
                className="flex h-[30px] items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-bold text-on-accent hover:brightness-105"
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                아이템 넣기
              </button>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
