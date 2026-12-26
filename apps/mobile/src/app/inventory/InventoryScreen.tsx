/**
 * 인벤토리. 팔지 않고 가진 아이템(미입력 보스 드롭 · 솔 에르다 조각 · 다른 경로로 넣은 아이템)을 게임 인벤토리처럼 칸으로
 * 모은다. 칸을 누르면 그 칸을 가리키는 팝오버에 할 수 있는 일의 글자만 선다.
 */
import { useState, type ComponentProps } from 'react'
import { Image, Pressable, View } from 'react-native'

import { Text } from '../../components/atoms'
import { InventoryTabs } from './InventoryTabs'
import { ErrorState } from '../../components/molecules/ErrorState/ErrorState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { AnchoredPopover } from '../../components/molecules/Popover/Popover'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { closeInputCard, openInputCard } from '@maple-routine/core/features/input-card/store'
import { loadDropForSale, removeInventoryRemaining, sellDrop, skipDrop } from '@maple-routine/core/features/inventory/actions'
import {
  INVENTORY_TABS,
  cellsOfInventoryTab,
  inventoryMenuOf,
  inventoryTabLabelOf,
  type InventoryCell,
  type InventoryTab,
} from '@maple-routine/core/features/inventory/cells'
import { INVENTORY_DELETE_TITLE, INVENTORY_FAILURES } from '@maple-routine/core/features/inventory/copy'
import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'
import type { HuntOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import { useInventory } from '@maple-routine/core/features/inventory/query'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { SINGLE_DROP_LABELS, dropPriceCardRequest } from '@maple-routine/core/features/boss-profit/drop-price-card'
import { CELL_MENU_GAP, cellMenuAnchorOf } from './cell-menu-anchor'
import { HuntSaleSheet } from './HuntSaleSheet'
import { InventoryAddFab } from './InventoryAddFab'
import { InventoryAddSheet } from './InventoryAddSheet'
import { InventoryEditSheet } from './InventoryEditSheet'
import { InventoryGrid, type CellRect } from './InventoryGrid'
import { InventorySaleSheet } from './InventorySaleSheet'

type Sheet = { kind: 'huntSale'; itemKey: string; owner: HuntOwner } | { kind: 'itemSale'; cell: InventoryItemCell } | { kind: 'edit'; cell: InventoryItemCell } | { kind: 'add' }

export function InventoryScreen(): React.JSX.Element {
  const [now] = useState(() => new Date())
  const { data, records } = useInventory(now)
  const gradeContext = useMvpGradeContext()
  const [tab, setTab] = useState<InventoryTab>('all')
  const [menu, setMenu] = useState<{ cell: InventoryCell; rect: CellRect | null } | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [deleting, setDeleting] = useState<InventoryItemCell | null>(null)

  function fail(message: string): void {
    useToastStore.getState().showError(message)
  }

  async function openDropPriceCard(cell: Extract<InventoryCell, { kind: 'drop' }>): Promise<void> {
    const target = await loadDropForSale(cell.drop).catch(() => null)
    if (target === null) {
      fail(INVENTORY_FAILURES.dropLoad)
      return
    }
    openInputCard(
      dropPriceCardRequest({
        target,
        // 칸 얼굴과 같은 캐릭터다. 캐릭터 관리에서 뺀 캐릭터의 드롭은 대표 캐릭터로 보인다.
        characterName: data?.faces[cell.faceOcid]?.name ?? '',
        edit: undefined,
        gradeContext,
        labels: SINGLE_DROP_LABELS,
        onExclude: () => {
          closeInputCard()
          void skipDrop(cell.drop).catch(() => fail(INVENTORY_FAILURES.dropPrice))
        },
        onConfirm: (next, share, fees) => {
          // 빈 칸이나 0 이면 쓰지 않는다. 0메소는 매긴 것이 아니다.
          if (next === '' || mesoValueOf(next) === 0) return
          void sellDrop(cell.drop, mesoValueOf(next), share ?? target.defaultShare, fees).catch(() =>
            fail(INVENTORY_FAILURES.dropPrice),
          )
        },
      }),
    )
  }

  function choose(cell: InventoryCell, label: string): void {
    setMenu(null)
    if (cell.kind === 'drop') {
      if (label === '판매') void openDropPriceCard(cell)
      // 확인을 묻지 않는다. 드롭 기록 시트의 `가격 수정` 에서 되돌릴 수 있다.
      else void skipDrop(cell.drop).catch(() => fail(INVENTORY_FAILURES.dropPrice))
      return
    }
    if (cell.kind === 'hunt') {
      setSheet({ kind: 'huntSale', itemKey: cell.itemKey, owner: cell.owner })
      return
    }
    if (label === '판매') setSheet({ kind: 'itemSale', cell })
    else if (label === '수정') setSheet({ kind: 'edit', cell })
    else setDeleting(cell)
  }

  return (
    <>
      <InventoryView
        cells={data?.cells ?? []}
        faces={data?.faces ?? {}}
        tab={tab}
        state={records.state}
        onSelectTab={setTab}
        onPressCell={(cell, rect) => setMenu({ cell, rect })}
        onRetry={records.state === 'failed' ? records.retry : undefined}
        onAdd={() => setSheet({ kind: 'add' })}
      />

      {menu !== null && (
        <InventoryCellMenu
          cell={menu.cell}
          anchor={menu.rect}
          onChoose={(label) => choose(menu.cell, label)}
          onClose={() => setMenu(null)}
        />
      )}

      {deleting !== null && (
        <NoticeModal
          testId="inventory-delete"
          tone="error"
          title={INVENTORY_DELETE_TITLE}
          content={<DeletingItem cell={deleting} owner={data?.owners[deleting.item.id] ?? ''} />}
          action={{ label: '취소', onPress: () => setDeleting(null) }}
          secondaryAction={{
            label: '삭제',
            danger: true,
            onPress: () => {
              const id = deleting.item.id
              setDeleting(null)
              void removeInventoryRemaining(id).catch(() => fail(INVENTORY_FAILURES.remove))
            },
          }}
          onClose={() => setDeleting(null)}
        />
      )}

      {sheet?.kind === 'huntSale' && <HuntSaleSheet itemKey={sheet.itemKey} owner={sheet.owner} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'itemSale' && (
        <InventorySaleSheet cell={sheet.cell} owner={data?.owners[sheet.cell.item.id] ?? ''} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'edit' && (
        <InventoryEditSheet cell={sheet.cell} owner={data?.owners[sheet.cell.item.id] ?? ''} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === 'add' && (
        // 보고 있던 탭의 종류로 연다. 넣은 뒤 그 탭에 바로 선다. 전체 탭이면 첫 종류(장비)다.
        <InventoryAddSheet onClose={() => setSheet(null)} />
      )}
    </>
  )
}

/** 값을 받아 그리기만 하는 인벤토리 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function InventoryView(props: {
  cells: readonly InventoryCell[]
  faces: ComponentProps<typeof InventoryGrid>['faces']
  tab: InventoryTab
  state: 'loading' | 'failed' | 'ready'
  onSelectTab: (tab: InventoryTab) => void
  onPressCell: (cell: InventoryCell, rect: CellRect | null) => void
  onRetry?: () => void
  onAdd: () => void
}): React.JSX.Element {
  const faq = useFaqSheet('inventory')
  return (
    <View testID="screen-Inventory" className="flex-1">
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
          <InventoryTabs
            testID="inventory-tabs"
            options={INVENTORY_TABS}
            selected={props.tab}
            onSelect={props.onSelectTab}
            labelOf={inventoryTabLabelOf}
          />
          {props.state === 'ready' ? (
            <InventoryGrid cells={cellsOfInventoryTab(props.cells, props.tab)} faces={props.faces} onPressCell={props.onPressCell} />
          ) : (
            <View className="rounded-b-[14px] bg-surface py-6">
              {props.state === 'loading' ? (
                <LoadingState size="page" message="불러오고 있어요" />
              ) : (
                <ErrorState
                  title="인벤토리를 불러오지 못했습니다"
                  description="네트워크 상태를 확인해주세요"
                  action={props.onRetry && { label: '다시 시도', onClick: props.onRetry }}
                />
              )}
            </View>
          )}
        </View>
      </ScreenScroll>

      {props.state === 'ready' && <InventoryAddFab onPress={props.onAdd} />}
    </View>
  )
}

/** 누른 칸을 가리키는 메뉴. `anchor` 는 칸의 자리이고 꼬리 끝이 그 칸의 아이템 그림에 닿는다 */
export function InventoryCellMenu(props: {
  cell: InventoryCell
  anchor: CellRect | null
  onChoose: (label: string) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <AnchoredPopover
      testID="inventory-cell-menu"
      ariaLabel={`${inventoryItemNameOf(props.cell.itemKey)} 메뉴`}
      closeLabel="메뉴 닫기"
      anchor={props.anchor === null ? null : cellMenuAnchorOf(props.anchor)}
      gap={CELL_MENU_GAP}
      onClose={props.onClose}
      width={120}
      className="p-1.5"
    >
      {inventoryMenuOf(props.cell).map((label) => (
        <TutorialAnchor key={label} name={label === '판매' ? 'inventory-sell' : null}>
          <Pressable
            role="menuitem"
            aria-label={label}
            onPress={() => props.onChoose(label)}
            className="h-10 justify-center rounded-[10px] px-3 active:bg-bg"
          >
            <Text className={`text-xs font-semibold ${label === '삭제' ? 'text-error-ink' : 'text-text'}`}>{label}</Text>
          </Pressable>
        </TutorialAnchor>
      ))}
    </AnchoredPopover>
  )
}

/** 삭제 확인의 아이템 블록. 지울 아이템 · 주인 · 남은 개수를 보여 다른 칸을 눌렀으면 지우기 전에 알 수 있다. */
function DeletingItem(props: { cell: InventoryItemCell; owner: string }): React.JSX.Element {
  const icon = inventoryItemIconOf(props.cell.itemKey)
  return (
    <View className="flex-row items-center gap-2.5 rounded-[10px] bg-card-inset px-3 py-2.5">
      {icon === null ? (
        <View style={{ width: 28, height: 28 }} />
      ) : (
        <Image source={icon} style={{ width: 28, height: 28 }} resizeMode="contain" aria-hidden />
      )}
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-text">{inventoryItemNameOf(props.cell.itemKey)}</Text>
        <Text className="text-xs text-text-muted" numberOfLines={1}>
          {props.owner}
        </Text>
      </View>
      {/* 장비는 늘 하나라 수량을 적지 않는다. */}
      {props.cell.itemKindKey !== 'equipment' && (
        <Text className="shrink-0 text-sm font-semibold text-text" style={TABULAR_NUMS}>
          {`${props.cell.count.toLocaleString('ko-KR')}개`}
        </Text>
      )}
    </View>
  )
}
