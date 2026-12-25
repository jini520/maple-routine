/**
 * 사냥 폼 둘이 함께 쓰는 솔 에르다 조각 · 어센틱코어 칸. 개수와 가격은 누르면 입력 카드가 받는다.
 *
 * 칸이 둘이면 반 폭씩 나란히 서고, 하나거나 셋 이상이면 하나에 한 줄씩 폭을 다 쓴다. 두 모양의 줄 높이가 같아서 코어가 나오는 지역으로
 * 바꿔도 아래의 수수료 줄과 저장 버튼이 움직이지 않는다.
 */
import { View } from 'react-native'

import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { countContextOf, FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { CellButton, PressableCell, Text } from '../../../components/atoms'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import { LootBlock, LootIcon, LootLine } from './loot-block'

/**
 * 조각 · 코어 칸 묶음.
 *
 * @example <HuntLootCells cells={form.fragment.cells} />
 */
export function HuntLootCells(props: { cells: readonly HuntLootCell[] }): React.JSX.Element {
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
        <LootBlock key={cell.id} iconAssetId={cell.iconAssetId} name={cell.name} right={<CountField cell={cell} />}>
          <TutorialAnchor name={priceAnchorOf(cell)}>
            <LootLine label="개당 가격" unit="메소">
              <PriceField cell={cell} />
            </LootLine>
          </TutorialAnchor>
        </LootBlock>
      ))}
    </>
  )
}

/** 반 폭 칸. 이름이 안 들어가서 그림이 이름을 진다 */
function HalfCell(props: { cell: HuntLootCell }): React.JSX.Element {
  return (
    <View className="min-w-0 flex-1 gap-0.5 rounded-[10px] bg-card-inset px-3 py-2">
      <PressableCell testID={`${countTestIDOf(props.cell)}-row`} className="min-h-[30px] flex-row items-center justify-between">
        <LootIcon iconAssetId={props.cell.iconAssetId} label={props.cell.name} />
        {/* 폭을 못박는 것은 자릿수가 늘어도 그림과 개수 사이가 안 움직이게 하기 위해서다. */}
        <CountField cell={props.cell} className="w-[52px]" />
      </PressableCell>
      <TutorialAnchor name={priceAnchorOf(props.cell)}>
        <PressableCell testID={`${priceTestIDOf(props.cell)}-row`} className="min-h-7 flex-row items-center gap-1.5">
          <PriceField cell={props.cell} />
          <Text className="shrink-0 text-xs text-text-muted">메소</Text>
        </PressableCell>
      </TutorialAnchor>
    </View>
  )
}

function countTestIDOf(cell: HuntLootCell): string {
  return cell.id === FRAGMENT_CELL_ID ? 'income-sheet-fragments' : `income-sheet-cores-${cell.id}`
}

function priceTestIDOf(cell: HuntLootCell): string {
  return cell.id === FRAGMENT_CELL_ID ? 'income-sheet-fragment-price' : `income-sheet-core-price-${cell.id}`
}

function priceAnchorOf(cell: HuntLootCell): 'hunt-fragment-price' | null {
  return cell.id === FRAGMENT_CELL_ID ? 'hunt-fragment-price' : null
}

/** 입력 카드의 머리 글자에 쓰는 짧은 이름. 온전한 이름은 설명 줄이 말한다 */
function shortNameOf(cell: HuntLootCell): string {
  return cell.id === FRAGMENT_CELL_ID ? '조각' : '코어'
}

function CountField(props: { cell: HuntLootCell; className?: string }): React.JSX.Element {
  const { cell } = props
  const empty = cell.countText === ''
  return (
    <CellButton
      testID={countTestIDOf(cell)}
      role="button"
      aria-label={cell.name}
      onPress={() =>
        openInputCard({
          label: `${shortNameOf(cell)} 개수`,
          context: countContextOf(cell),
          ...(cell.floor === undefined ? {} : { min: cell.floor }),
          icon: getAssetImage(cell.iconAssetId) ?? undefined,
          unit: '개',
          chips: COUNT_QUICK_ADDS,
          value: cell.countText,
          onConfirm: cell.setCount,
        })
      }
      className="shrink-0 flex-row items-baseline gap-1"
    >
      <Text
        className={`${props.className ?? ''} text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}
        style={TABULAR_NUMS}
      >
        {empty ? '0' : mesoValueOf(cell.countText).toLocaleString()}
      </Text>
      <Text className="text-xs text-text-muted">개</Text>
    </CellButton>
  )
}

/** 가격 칸. 빈 칸은 안 판 것이라 보관에 들고 0 은 0 메소에 판 것이다. 둘을 가르는 정리는 core 훅이 한다 */
function PriceField(props: { cell: HuntLootCell }): React.JSX.Element {
  const { cell } = props
  const empty = cell.priceText === ''
  const isFragment = cell.id === FRAGMENT_CELL_ID
  return (
    <CellButton
      testID={priceTestIDOf(cell)}
      role="button"
      aria-label={isFragment ? '조각 가격' : `${cell.name} 가격`}
      onPress={() =>
        openInputCard({
          label: `${shortNameOf(cell)} 가격`,
          context: `${cell.name} · 개당`,
          icon: 'meso',
          unit: '메소',
          reading: true,
          chips: FRAGMENT_PRICE_QUICK_ADDS,
          placeholder: '미입력 시 보관',
          value: cell.priceText,
          onConfirm: cell.setPrice,
        })
      }
      className="min-w-0 flex-1"
    >
      <Text
        numberOfLines={1}
        className={`text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}
        style={TABULAR_NUMS}
      >
        {empty ? '미입력 시 보관' : mesoValueOf(cell.priceText).toLocaleString()}
      </Text>
    </CellButton>
  )
}
