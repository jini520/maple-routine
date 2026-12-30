/**
 * 인벤토리의 브라우저 판. 탭 · 칸 격자 · 떠 있는 ＋ 와, 칸을 누르면 그 칸을 가리키는 메뉴 팝오버를 그린 멈춘 장면이다.
 *
 * 앱은 칸 · 얼굴 · 주인을 기기 DB 에서 읽는다. 브라우저 판은 그 값(`InventoryView`)을 장면 값으로 받는다. 탭에 서는 칸과 메뉴 글자는 앱과 같은
 * core 함수로 낸다. 앱이 화면 안에서 여는 시트와 삭제 확인 창은 하단 바까지 덮어서, 장면은 탭 화면의 `overlay` 로 그린다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import {
  INVENTORY_TABS,
  cellsOfInventoryTab,
  inventoryMenuOf,
  inventoryTabLabelOf,
  type InventoryCell,
  type InventoryTab,
} from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_DELETE_TITLE } from '@maple-routine/core/features/inventory/copy'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { InventoryView } from '@maple-routine/core/features/inventory/load'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'

import { CELL_MENU_GAP, cellMenuAnchorOf } from '../../../src/app/inventory/cell-menu-anchor'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Spinner } from '../../parts/atoms/Spinner'
import { Text } from '../../parts/atoms/Text'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { AnchoredPopover } from '../../parts/molecules/Popover'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { InventoryAddFab } from './InventoryAddFab'
import { InventoryGrid } from './InventoryGrid'
import { InventoryTabs } from './InventoryTabs'

/** 인벤토리 장면 하나의 값. 앱이 기기 DB 에서 읽는 것을 장면이 준다 */
export interface InventoryScene {
  /** 기록을 받는 중이거나 받지 못한 장면. 칸 대신 그 상태를 보이고 ＋ 가 없다 */
  readonly records?: 'loading' | 'failed'
  readonly data: InventoryView
  readonly tab: InventoryTab
  /** 메뉴를 연 칸의 자리. 고른 탭에 서는 칸 가운데 몇째인지다 */
  readonly menuIndex?: number
  /** 메뉴의 `기록 안함` 이 서버 답을 기다리는 채로 그릴지 */
  readonly menuWaiting?: boolean
}

/** 삭제 확인 그림의 한 변(px) */
const DELETING_ICON_PX = 28

function noop(): void {}

/**
 * 메뉴를 연 칸의 자리. 화면 상자 왼쪽 위 끝에서 잰 앱 px 이다. 격자가 바뀌거나 스크롤 셸이 굴러도 다시 잰다. 연 칸이 없으면 `null` 이다
 * @returns 화면 상자를 받을 ref 와 앵커
 */
function useCellAnchor(index: number | undefined): { root: React.RefObject<HTMLDivElement | null>; anchor: PopoverAnchorRect | null } {
  const root = useRef<HTMLDivElement | null>(null)
  const [anchor, setAnchor] = useState<PopoverAnchorRect | null>(null)
  useLayoutEffect(() => {
    const box = root.current
    const grid = box?.querySelector<HTMLElement>('[data-testid="inventory-grid"]')
    if (index === undefined || box === null || box === undefined || grid === null || grid === undefined) return undefined
    const measure = (): void => {
      const cell = grid.querySelector<HTMLElement>(`[data-testid="inventory-cell-${index}"]`)
      if (cell === null) return
      const outer = box.getBoundingClientRect()
      const inner = cell.getBoundingClientRect()
      // 캔버스는 판을 키우고 줄여 그리므로, 화면에서 잰 값을 판의 배수로 나눠 앱의 px 로 돌린다
      const scale = box.offsetWidth === 0 ? 1 : outer.width / box.offsetWidth
      setAnchor({
        left: (inner.left - outer.left) / scale,
        top: (inner.top - outer.top) / scale,
        width: inner.width / scale,
        height: inner.height / scale,
      })
    }
    measure()
    // 격자는 위 끝을 잰 뒤에 빈 칸 줄을 채운다. 그때 격자 높이가 바뀌어 다시 잰다
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    box.addEventListener('scroll', measure, true)
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', measure, true)
    }
  }, [index])
  return { root, anchor }
}

/**
 * 칸을 가리키는 메뉴. 칸에 따라 `판매` · `수정` · `삭제` 나 `기록 안함` 글자가 선다
 * @example <InventoryCellMenu cell={cell} anchor={cellMenuAnchorOf(anchor)} />
 */
export function InventoryCellMenu(props: {
  cell: InventoryCell
  anchor: PopoverAnchorRect | null
  edgeGap?: number
  /** `기록 안함` 이 서버 답을 기다리는 중. 그 줄에 스피너가 서고 모든 줄이 눌리지 않는다 */
  waiting?: boolean
}): React.JSX.Element {
  return (
    <AnchoredPopover
      testID="inventory-cell-menu"
      ariaLabel={`${inventoryItemNameOf(props.cell.itemKey)} 메뉴`}
      closeLabel="메뉴 닫기"
      anchor={props.anchor}
      onClose={noop}
      width={120}
      edgeGap={props.edgeGap}
      gap={CELL_MENU_GAP}
      className="p-1.5"
    >
      {inventoryMenuOf(props.cell).map((label) => {
        const busy = props.waiting === true && label === '기록 안함'
        return (
          <Pressable
            key={label}
            role="menuitem"
            aria-label={label}
            aria-busy={busy}
            disabled={props.waiting === true}
            onPress={noop}
            className="h-10 justify-center rounded-[10px] px-3 active:bg-bg"
          >
            <Text className={`text-xs font-semibold ${label === '삭제' ? 'text-error-ink' : 'text-text'} ${busy ? 'opacity-0' : ''}`}>{label}</Text>
            {busy && (
              <View testID="inventory-cell-menu-busy" className="absolute inset-0 items-center justify-center">
                <Spinner size={16} className="text-text" inButton />
              </View>
            )}
          </Pressable>
        )
      })}
    </AnchoredPopover>
  )
}

/** 삭제 확인의 아이템 블록. 지울 아이템 · 주인 · 남은 개수를 보여 다른 칸을 눌렀으면 지우기 전에 알 수 있다 */
function DeletingItem(props: { cell: InventoryItemCell; owner: string }): React.JSX.Element {
  const icon = inventoryItemIconOf(props.cell.itemKey)
  const box = { width: DELETING_ICON_PX, height: DELETING_ICON_PX, flexShrink: 0 }
  return (
    <View className="flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-3 py-2.5">
      {icon === null ? <View style={box} /> : <img src={imageUri(icon)} alt="" aria-hidden style={{ ...box, objectFit: 'contain' }} />}
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-text">{inventoryItemNameOf(props.cell.itemKey)}</Text>
        <Text className="text-xs text-text-muted" numberOfLines={1}>
          {props.owner}
        </Text>
      </View>
      {/* 장비는 늘 하나라 수량을 적지 않는다 */}
      {props.cell.itemKindKey !== 'equipment' && (
        <Text className="shrink-0 text-sm font-semibold text-text" style={TABULAR_NUMS}>
          {`${props.cell.count.toLocaleString('ko-KR')}개`}
        </Text>
      )}
    </View>
  )
}

/**
 * 메뉴의 `삭제` 를 누르면 뜨는 확인 창. `removing` 이면 `삭제` 가 서버 답을 기다리는 장면이다
 * @example <InventoryDeleteModal cell={cell} owner="주계정 · 스카니아" />
 */
export function InventoryDeleteModal(props: { cell: InventoryItemCell; owner: string; removing?: boolean }): React.JSX.Element {
  const removing = props.removing === true
  return (
    <NoticeModal
      testId="inventory-delete"
      tone="error"
      title={INVENTORY_DELETE_TITLE}
      content={<DeletingItem cell={props.cell} owner={props.owner} />}
      action={{ label: '취소', onPress: noop, disabled: removing }}
      secondaryAction={{ label: '삭제', danger: true, busy: removing, disabled: removing, onPress: noop }}
      closeDisabled={removing}
      onClose={noop}
    />
  )
}

/**
 * 인벤토리 화면
 * @example <InventoryScreen scene={{ data, tab: 'all', menuIndex: 2 }} />
 */
export function InventoryScreen(props: { readonly scene: InventoryScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('inventory')
  const cells = cellsOfInventoryTab(scene.data.cells, scene.tab)
  const menuCell = scene.menuIndex === undefined ? null : (cells[scene.menuIndex] ?? null)
  const { root, anchor } = useCellAnchor(menuCell === null ? undefined : scene.menuIndex)

  return (
    <div ref={root} data-testid="screen-Inventory" className="rn-view flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow>
              <Text className="text-lg font-bold text-text">인벤토리</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="px-4 pb-4">
          <InventoryTabs testID="inventory-tabs" options={INVENTORY_TABS} selected={scene.tab} onSelect={noop} labelOf={inventoryTabLabelOf} />
          {scene.records === undefined ? (
            <InventoryGrid cells={cells} faces={scene.data.faces} onPressCell={noop} />
          ) : (
            <View className="rounded-b-[14px] bg-surface py-6">
              {scene.records === 'loading' ? (
                <LoadingState size="page" message="불러오고 있어요" />
              ) : (
                <ErrorState title="인벤토리를 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: noop }} />
              )}
            </View>
          )}
        </View>
      </ScreenScroll>

      {menuCell !== null && <InventoryCellMenu cell={menuCell} anchor={anchor === null ? null : cellMenuAnchorOf(anchor)} waiting={scene.menuWaiting} />}

      {scene.records === undefined && <InventoryAddFab onPress={noop} />}
    </div>
  )
}
