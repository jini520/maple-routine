'use client'

import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'

import { imageSrc } from '../../lib/image-ref'
import { CharacterFace } from './CharacterFace'

/** 개수 둘레의 번짐. 그림 위에 겹쳐도 숫자가 읽히게 바탕색으로 두른다 */
const COUNT_HALO = '0 0 2px var(--color-bg), 0 0 1px var(--color-bg)'

/** 칸이 읽어 주는 이름. 그림만 크게 서고 글자는 작게 붙어서, 이름이 칸의 모든 것을 말한다 */
export function cellLabelOf(cell: InventoryCell): string {
  return [
    inventoryItemNameOf(cell.itemKey),
    cell.tag,
    cell.ringLevel === null ? null : `${cell.ringLevel}레벨`,
    cell.itemKindKey === 'equipment' ? null : `${cell.count.toLocaleString('ko-KR')}개`,
  ]
    .filter((part) => part !== null)
    .join(' ')
}

/**
 * 칸 메뉴가 붙을 자리. 아랫변은 아이템 그림의 아랫변이다. 칸 안의 그림 아래에 여백이 있어서 칸에 붙이면 메뉴가 누른 아이템에서 멀어 보인다.
 * 윗변은 칸 그대로다. 그림에 맞추면 위로 열린 메뉴가 칸 위쪽의 얼굴과 경로 글자를 덮는다.
 *
 * @param cell `InventoryCellButton` 이 `onPress` 로 준 칸 요소. 첫 자식이 그림이다
 * @example setMenu({ cell, rect: cellMenuAnchorOf(element) })
 */
export function cellMenuAnchorOf(cell: HTMLElement): Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'> {
  const { left, right, top, bottom } = cell.getBoundingClientRect()
  return { left, right, top, bottom: cell.firstElementChild?.getBoundingClientRect().bottom ?? bottom }
}

/**
 * 인벤토리 판의 칸 하나. 판의 열 폭을 채우는 네모라 창에서 52, 1024 미만의 페이지에서 화면 폭을 나눈 값(폭 390 에서 64)이다. 가운데 아이템
 * 그림은 창에서 36, 페이지에서 40 이고, 왼쪽 위 얼굴 · 오른쪽 위 경로 글자(`사냥` · `기타`) · 오른쪽 아래 반지 레벨
 * 배지 · 왼쪽 아래 개수가 붙는다. 장비는 늘 하나라 개수가 없다. 누르면 메뉴가 붙는다.
 *
 * 얼굴은 원 안에만 그린다. 판이 굴러서, 원 밖으로 그린 머리는 위 줄에서 잘린다.
 *
 * @example <InventoryCellButton cell={cell} face={faces[cell.faceOcid]} expanded={open} onPress={openMenu} />
 */
export function InventoryCellButton({
  cell,
  face,
  expanded,
  onPress,
}: {
  readonly cell: InventoryCell
  readonly face: InventoryFace | null
  /** 이 칸의 메뉴가 열려 있다 */
  readonly expanded: boolean
  /** 메뉴를 붙일 칸 요소를 함께 받는다 */
  readonly onPress: (cell: InventoryCell, element: HTMLElement) => void
}) {
  const icon = inventoryItemIconOf(cell.itemKey)
  const count = cell.itemKindKey === 'equipment' ? null : cell.count.toLocaleString('ko-KR')
  return (
    <button
      type="button"
      aria-label={cellLabelOf(cell)}
      aria-haspopup="menu"
      aria-expanded={expanded}
      onClick={(event) => onPress(cell, event.currentTarget)}
      className={`relative flex aspect-square w-full items-center justify-center rounded-lg hover:bg-hover ${expanded ? 'bg-hover' : 'bg-field'}`}
    >
      {icon === null ? <span className="size-9" /> : <img src={imageSrc(icon)} alt="" className="size-9 object-contain mid:size-10 phone:size-10" />}
      {cell.tag === null ? null : (
        <span aria-hidden="true" className="absolute top-0.5 right-1 text-9 text-text-muted">
          {cell.tag}
        </span>
      )}
      {face === null ? null : (
        <span aria-hidden="true" className="absolute top-0.5 left-0.5">
          <CharacterFace imageUrl={face.imageUrl} name={face.name} size={18} mirrored unavailable={face.unavailable} />
        </span>
      )}
      {cell.ringLevel === null ? null : (
        // 개수와 마주 보는 오른쪽 아래라 얼굴 · 경로 글자와 겹치지 않는다.
        <span aria-hidden="true" className="absolute right-1 bottom-1.5 rounded-full bg-accent px-1 py-px text-9 leading-none font-bold text-on-accent">
          {`lv${cell.ringLevel}`}
        </span>
      )}
      {count === null ? null : (
        // 숫자의 가운데를 칸 왼쪽에서 13 에 둔다. 한 자리만 2 더 왼쪽이다. 가운데에 두면 그림에 너무 붙는다.
        <span
          aria-hidden="true"
          className="absolute bottom-1.5 w-10 text-center text-xs leading-3 font-bold tracking-[-0.5px] text-text tabular-nums"
          style={{ left: count.length === 1 ? -9 : -7, textShadow: COUNT_HALO }}
        >
          {count}
        </span>
      )}
    </button>
  )
}

/** 판의 빈 자리. 게임 인벤토리처럼 판 전체가 칸으로 보여야 가방으로 읽힌다 */
export function InventoryEmptyCell() {
  return <span className="block aspect-square w-full rounded-lg bg-field" />
}
