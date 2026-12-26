/**
 * 인벤토리 격자의 브라우저 판. 한 줄에 다섯 칸이고, 아이템이 없는 자리도 빈 칸으로 채워 하단 바 위까지 이어진다.
 *
 * 앱은 격자의 폭과 창에서의 위 끝을 재서 칸 크기와 줄 수를 정한다. 브라우저 판은 장면 상자를 창으로 보고 같은 값을 재며, 아래 끝은 앱과 같은
 * 계산에 디자인 기기 값을 넣는다. 재기 전과 재지 못하는 곳(HTML 로만 그리는 node)에서는 기기 콘텐츠 폭으로 칸을 그린다. 그래야 캔버스 빌드가
 * 격자에만 나오는 아이템 그림도 모은다
 */
import { useLayoutEffect, useState } from 'react'

import { inventoryCellKeyOf, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'

import { CELL_ICON_SIZE } from '../../../src/app/inventory/cell-menu-anchor'
import type { InventoryGrid as AppInventoryGrid } from '../../../src/app/inventory/InventoryGrid'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { resolveBottomBarSpace } from '../../../src/lib/bottom-bar-metrics'
import { DESIGN_BAR_EDGE, DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_SCREEN_LAYOUT } from '../../device'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { useThemeAppearance } from '../../theme'

const COLUMNS = 5
const GAP = 6
const PANEL_PADDING = 10
const FACE_SIZE = 18
/** 화면 좌우 여백(`px-4`) */
const SCREEN_PADDING = 16
/** 재기 전의 격자 폭. 기기 콘텐츠 폭에서 화면 좌우 여백을 뺀 값이다 */
const DEVICE_GRID_WIDTH = DESIGN_SCREEN_LAYOUT.contentWidthPx - SCREEN_PADDING * 2

/** 칸의 한 변(px) */
function cellSizeOf(gridWidth: number): number {
  return (gridWidth - PANEL_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS
}

/** 디자인 기기에서 칸의 한 변(px). 부품 칸이 화면의 칸과 같은 크기로 그린다 */
export const DEVICE_CELL_SIZE = cellSizeOf(DEVICE_GRID_WIDTH)

/** 판이 닿는 아래 끝. 앱처럼 창 높이에서 안전영역 · 하단 바가 먹는 높이 · 아래 여백을 뺀다 */
const GRID_BOTTOM_PX =
  DESIGN_SCREEN_LAYOUT.windowHeightPx -
  DESIGN_BOTTOM_SAFE_AREA_PX -
  resolveBottomBarSpace(DESIGN_SCREEN_LAYOUT, DESIGN_BAR_EDGE).spacePx -
  DESIGN_SCREEN_LAYOUT.edgeGapPx

function noop(): void {}

/** 숫자 둘레의 번짐. 바탕과 반대 밝기여야 그림 위에서도 숫자가 읽힌다 */
function useCountHalo(): string {
  const { definition } = useThemeAppearance()
  return definition.mode === 'dark' ? definition.bg : '#FFFFFF'
}

/**
 * 아이템 칸 하나. 그림 · 왼쪽 위 얼굴 · 오른쪽 위 경로 글자 · 오른쪽 아래 반지 레벨 · 왼쪽 아래 개수가 선다
 * @example <CellView cell={cell} size={62.8} face={face} index={0} onPress={noop} />
 */
export function CellView(props: {
  cell: InventoryCell
  size: number
  face: InventoryFace | null
  index: number
  onPress: (cell: InventoryCell) => void
}): React.JSX.Element {
  const { cell, size } = props
  const halo = useCountHalo()
  const icon = inventoryItemIconOf(cell.itemKey)
  const name = inventoryItemNameOf(cell.itemKey)
  const showsCount = cell.itemKindKey !== 'equipment'
  const count = String(cell.count)
  return (
    <Pressable
      testID={`inventory-cell-${props.index}`}
      role="button"
      aria-label={[name, cell.tag, cell.ringLevel === null ? null : `${cell.ringLevel}레벨`, showsCount ? `${cell.count}개` : null]
        .filter((part) => part !== null)
        .join(' ')}
      onPress={() => props.onPress(cell)}
      style={{ width: size, height: size }}
      className="items-center justify-center rounded-[10px] bg-card-inset"
    >
      {icon === null ? (
        <View style={{ width: CELL_ICON_SIZE, height: CELL_ICON_SIZE }} />
      ) : (
        <img src={imageUri(icon)} alt="" aria-hidden style={{ width: CELL_ICON_SIZE, height: CELL_ICON_SIZE, objectFit: 'contain' }} />
      )}
      {cell.tag !== null && (
        <Text className="absolute right-[5px] top-[3px] text-9 text-text-muted" aria-hidden>
          {cell.tag}
        </Text>
      )}
      {props.face !== null && (
        <View className="absolute left-[3px] top-[3px]" aria-hidden>
          <CharacterAvatar
            overFrame
            imageUrl={props.face.imageUrl}
            name={props.face.name}
            size={FACE_SIZE}
            unavailable={props.face.unavailable}
            mirrored
          />
        </View>
      )}
      {cell.ringLevel !== null && (
        <View className="absolute bottom-2 right-[5px] rounded-full bg-primary px-1 py-px" aria-hidden>
          <Text className="text-9 font-bold leading-none text-on-primary">lv{cell.ringLevel}</Text>
        </View>
      )}
      {showsCount && (
        // 숫자의 가운데를 칸 왼쪽에서 15 에 둔다. 한 자리만 2 더 왼쪽이다
        <Text
          aria-hidden
          className="absolute bottom-2 text-center text-xs font-bold leading-3 text-text"
          style={[
            TABULAR_NUMS,
            {
              left: -5,
              width: 40,
              letterSpacing: -0.5,
              transform: [{ translateX: count.length === 1 ? -2 : 0 }],
              textShadowColor: halo,
              textShadowRadius: 2,
              textShadowOffset: { width: 0, height: 0 },
            },
          ]}
        >
          {count}
        </Text>
      )}
    </Pressable>
  )
}

/**
 * 아이템이 없는 자리의 빈 칸
 * @example <EmptyCell size={62.8} />
 */
export function EmptyCell(props: { size: number }): React.JSX.Element {
  return <View style={{ width: props.size, height: props.size }} className="rounded-[10px] bg-card-inset" />
}

/** 격자의 폭과, 스크롤을 맨 위에 둔 장면 상자에서의 위 끝. 캔버스가 판을 키우고 줄여 그려도 앱의 px 로 돌린다. 위 끝은 재기 전에 `null` 이다 */
function useGridBox(node: HTMLDivElement | null): { width: number; top: number | null } {
  const [box, setBox] = useState<{ width: number; top: number | null }>({ width: DEVICE_GRID_WIDTH, top: null })
  useLayoutEffect(() => {
    if (node === null) return undefined
    const scene = node.closest<HTMLElement>('[data-testid="screen-Inventory"]')
    const scroller = node.closest<HTMLElement>('[data-testid="screen-scroll"]')
    const measure = (): void => {
      const width = node.offsetWidth === 0 ? DEVICE_GRID_WIDTH : node.offsetWidth
      let top: number | null = null
      if (scene !== null) {
        const outer = scene.getBoundingClientRect()
        const scale = scene.offsetWidth === 0 ? 1 : outer.width / scene.offsetWidth
        top = (node.getBoundingClientRect().top - outer.top) / scale + (scroller?.scrollTop ?? 0)
      }
      setBox((before) => (before.width === width && before.top === top ? before : { width, top }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    if (scene !== null) observer.observe(scene)
    return () => observer.disconnect()
  }, [node])
  return box
}

/**
 * 인벤토리 격자
 * @example <InventoryGrid cells={cells} faces={faces} onPressCell={noop} />
 */
export function InventoryGrid(props: Parameters<typeof AppInventoryGrid>[0]): React.JSX.Element {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const { width, top } = useGridBox(node)

  const size = cellSizeOf(width)
  const fitRows = top === null ? 0 : Math.floor((GRID_BOTTOM_PX - top - PANEL_PADDING * 2 + GAP) / (size + GAP))
  const rows = Math.max(Math.ceil(props.cells.length / COLUMNS), fitRows, 1)
  const empties = rows * COLUMNS - props.cells.length

  return (
    <div
      ref={setNode}
      data-testid="inventory-grid"
      className="rn-view flex-row flex-wrap rounded-b-[14px] bg-surface"
      style={{ padding: PANEL_PADDING, gap: GAP }}
    >
      {props.cells.map((cell, index) => (
        <CellView
          key={inventoryCellKeyOf(cell)}
          cell={cell}
          size={size}
          face={props.faces[cell.faceOcid] ?? null}
          index={index}
          onPress={noop}
        />
      ))}
      {Array.from({ length: empties }, (_unused, index) => <EmptyCell key={`empty-${index}`} size={size} />)}
    </div>
  )
}
