/**
 * 사냥 폼의 솔 에르다 조각 · 어센틱코어 칸의 브라우저 판. 칸이 둘이면 반 폭씩 나란히, 하나거나 셋 이상이면 하나에 한 줄씩 그린다.
 *
 * 앱은 개수 · 가격을 누르면 입력 카드를 연다. 브라우저 판은 카드를 열지 않는다
 */
import { FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import type { HuntLootCells as AppHuntLootCells } from '../../../../src/app/cashbook/income/hunt-loot-cells'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { imageUri } from '../../../image'
import { Pressable, View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { TutorialAnchor } from '../../../tutorial-anchor'

/** 아이템 그림의 한 변 */
const ICON_SIZE = 26

function noop(): void {}

/**
 * 조각 · 코어 칸 묶음
 * @example <HuntLootCells cells={cells} />
 */
export function HuntLootCells(props: Parameters<typeof AppHuntLootCells>[0]): React.JSX.Element {
  if (props.cells.length === 2) {
    return (
      <View className="flex-row gap-1">
        {props.cells.map((cell) => (
          <HalfCell key={cell.id} cell={cell} />
        ))}
      </View>
    )
  }
  return (
    <>
      {props.cells.map((cell) => (
        <View key={cell.id} className="gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
          <View className="min-h-[30px] flex-row items-center gap-2.5">
            <LootIcon cell={cell} />
            <Text className="shrink text-sm font-semibold text-text">{cell.name}</Text>
            <View className="ml-auto shrink-0 flex-row items-baseline gap-1">
              <CountField cell={cell} />
            </View>
          </View>
          <TutorialAnchor name="hunt-fragment-price">
            <View className="min-h-7 flex-row items-center gap-3">
              <Text className="shrink-0 text-xs text-text-muted">개당 가격</Text>
              <PriceField cell={cell} />
              <Text className="-ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
            </View>
          </TutorialAnchor>
        </View>
      ))}
    </>
  )
}

/** 반 폭 칸. 이름이 안 들어가서 그림이 이름을 진다 */
function HalfCell(props: { cell: HuntLootCell }): React.JSX.Element {
  return (
    <View className="min-w-0 flex-1 gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
      <View className="min-h-[30px] flex-row items-center justify-between">
        <LootIcon cell={props.cell} label={props.cell.name} />
        <CountField cell={props.cell} className="w-[52px]" />
      </View>
      <TutorialAnchor name="hunt-fragment-price">
        <View className="min-h-7 flex-row items-center gap-1.5">
          <PriceField cell={props.cell} />
          <Text className="shrink-0 text-xs text-text-muted">메소</Text>
        </View>
      </TutorialAnchor>
    </View>
  )
}

function LootIcon(props: { cell: HuntLootCell; label?: string }): React.JSX.Element {
  const icon = getAssetImage(props.cell.iconAssetId)
  const size = { width: ICON_SIZE, height: ICON_SIZE }
  if (icon === null) return <View style={size} />
  return <img src={imageUri(icon)} alt={props.label ?? ''} className="shrink-0" style={{ ...size, objectFit: 'contain' }} />
}

function CountField(props: { cell: HuntLootCell; className?: string }): React.JSX.Element {
  const { cell } = props
  const empty = cell.countText === ''
  return (
    <Pressable
      testID={cell.id === FRAGMENT_CELL_ID ? 'income-sheet-fragments' : `income-sheet-cores-${cell.id}`}
      role="button"
      aria-label={cell.name}
      onPress={noop}
      className="shrink-0 flex-row items-baseline gap-1"
    >
      <Text
        className={`${props.className ?? ''} text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}
        style={TABULAR_NUMS}
      >
        {empty ? '0' : mesoValueOf(cell.countText).toLocaleString()}
      </Text>
      <Text className="text-xs text-text-muted">개</Text>
    </Pressable>
  )
}

function PriceField(props: { cell: HuntLootCell }): React.JSX.Element {
  const { cell } = props
  const empty = cell.priceText === ''
  const isFragment = cell.id === FRAGMENT_CELL_ID
  return (
    <Pressable
      testID={isFragment ? 'income-sheet-fragment-price' : `income-sheet-core-price-${cell.id}`}
      role="button"
      aria-label={isFragment ? '조각 가격' : `${cell.name} 가격`}
      onPress={noop}
      className="min-w-0 flex-1"
    >
      <Text
        numberOfLines={1}
        className={`text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}
        style={TABULAR_NUMS}
      >
        {empty ? '미입력 시 보관' : mesoValueOf(cell.priceText).toLocaleString()}
      </Text>
    </Pressable>
  )
}
