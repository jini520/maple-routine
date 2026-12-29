/**
 * 판매 분배금 계산기의 브라우저 판. 판매가 · 분배 방식 · 경매장 수수료 카드와 정산 금액이다.
 *
 * 앱은 입력 상태를 core `useItemSplit` 이 든다. 브라우저 판은 그 입력을 장면 값으로 받고, 정산 금액은 앱과 같은 core `transferPerMember` 로 낸다
 */
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { ITEM_SPLIT_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { FEE_PERCENTS, SPLIT_MODES, type SplitMode } from '@maple-routine/core/features/item-split/use-item-split'
import { sharesFromPercentText } from '@maple-routine/core/lib/boss/party-shares'
import { MAX_PARTY_SIZE, transferPerMember, type FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { mesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { MESO_UNIT_LABELS, MESO_UNITS, shownUnitText, unitTextOf } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { MesoUnit } from '@maple-routine/core/types/meso-unit'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { CopyIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { TextInput } from '../../parts/atoms/TextInput'
import { BackButton } from '../../parts/molecules/BackButton'
import { Segment } from '../../parts/molecules/Segment'
import { Stepper } from '../../parts/molecules/Stepper'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { TabletColumn } from './TabletColumn'

/** 판매 분배금 계산기 장면 하나의 값. 앱의 `useItemSplit` 이 드는 입력이다 */
export interface ItemSplitScene {
  readonly unit: MesoUnit
  readonly salePriceMeso: number
  readonly mode: SplitMode
  /** `기본` 일 때의 파티원 수 */
  readonly partySize: number
  /** `비율` 일 때 내 몫 칸의 글자 */
  readonly percentText: string
  readonly saleFeePercent: FeePercent
  readonly splitFeePercent: FeePercent
}

const UNIT_OPTIONS = MESO_UNITS.map((unit) => MESO_UNIT_LABELS[unit])

const FEE_OPTIONS = FEE_PERCENTS.map((percent) => `${percent}%` as const)

/** 테두리 없는 카드. 이 화면의 카드는 바탕색만으로 갈린다 */
const CARD_CLASS = 'rounded-[14px] bg-surface'

function noop(): void {}

/** 수수료 한 줄. 두 줄이 같은 글자(`3%` · `5%`)라 줄째 `testID` 로 가른다 */
function FeeRow(props: { label: '판매' | '분배'; value: FeePercent }): React.JSX.Element {
  return (
    <View testID={`item-split-fee-${props.label}`} className="flex-row items-center justify-between">
      <Text className="text-xs text-text">{props.label}</Text>
      <Segment options={FEE_OPTIONS} selected={`${props.value}%`} size="md" onSelect={noop} />
    </View>
  )
}

/**
 * 판매 분배금 계산기 화면
 * @example <ItemSplitScreen scene={scene} />
 */
export function ItemSplitScreen(props: { readonly scene: ItemSplitScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('utility-item-split')
  const tablet = isTabletLayout(useDesignLayout())
  const { unit, salePriceMeso } = scene
  const shares = scene.mode === '비율' ? sharesFromPercentText(scene.percentText) : null
  const transfer = transferPerMember({
    salePriceMeso,
    partySize: scene.partySize,
    saleFeePercent: scene.saleFeePercent,
    splitFeePercent: scene.splitFeePercent,
    myShare: shares?.myShare ?? null,
    sharesTotal: shares?.sharesTotal ?? null,
  })
  const saleText = salePriceMeso === 0 ? '' : unitTextOf(mesoTextOf(salePriceMeso), unit)

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">{ITEM_SPLIT_TOOL_NAME}</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className={tablet ? 'flex-row items-start gap-4 px-4 pb-4' : 'gap-4 px-4 pb-4'} testID="screen-UtilityItemSplit">
        <TabletColumn testID="item-split-inputs" className="min-w-0 flex-1 gap-4">
          <View className={`${CARD_CLASS} gap-3 p-4`}>
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-text">판매가</Text>
              <View className="flex-row items-center gap-3">
                {salePriceMeso > 0 && (
                  <Pressable role="button" aria-label="금액 초기화" onPress={noop}>
                    <Text className="text-xs font-semibold text-text-muted">초기화</Text>
                  </Pressable>
                )}
                <Segment options={UNIT_OPTIONS} selected={MESO_UNIT_LABELS[unit]} size="sm" onSelect={noop} />
              </View>
            </View>

            {/* 단위 읽기를 상자 안 위 오른쪽에 겹쳐 두어, 값을 치기 시작해도 상자 높이가 안 바뀐다. 비어 있어도 공백 한 칸을 넣어 자리를 지킨다 */}
            <View className="relative min-h-14 flex-row items-center gap-2 rounded-xl bg-card-inset px-3.5 pb-1 pt-[18px]">
              <Text
                testID="item-split-sale-price-units"
                numberOfLines={1}
                className="absolute right-3.5 top-1.5 text-11 text-text-muted"
                style={TABULAR_NUMS}
              >
                {salePriceMeso > 0 ? formatMesoUnits(salePriceMeso) : ' '}
              </Text>
              <TextInput
                aria-label="판매가"
                value={shownUnitText(saleText)}
                onChangeText={noop}
                keyboardType="decimal-pad"
                placeholder="0"
                className="h-9 flex-1 text-right font-semibold text-text"
                style={[TABULAR_NUMS, { fontSize: 18 }]}
              />
              <Text className="shrink-0 text-xs text-text-muted">{unit === 'base' ? '메소' : `${MESO_UNIT_LABELS[unit]} 메소`}</Text>
            </View>

            <View className="flex-row flex-wrap justify-end gap-1.5">
              {MESO_QUICK_ADDS.map((chip) => (
                <Pressable key={chip.label} role="button" onPress={noop} className="h-6 justify-center rounded-full bg-card-inset px-2">
                  <Text className="text-11 font-semibold text-text-muted" style={TABULAR_NUMS}>
                    {chip.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className={`${CARD_CLASS} gap-3 p-4`}>
            {/* 금액 단위 세그먼트에도 `기본` 이 있어 줄째 `testID` 로 가른다 */}
            <View testID="item-split-split" className="flex-row items-center justify-between gap-2.5">
              <Text className="text-xs font-bold text-text">분배 방식</Text>
              <Segment options={SPLIT_MODES} selected={scene.mode} size="md" onSelect={noop} />
            </View>

            {/* 두 줄의 높이가 다르면 세그먼트를 누를 때마다 아래 카드가 뛰어 높이 36 을 못박는다 */}
            <View testID="item-split-split-body" className="h-9 flex-row items-center gap-2">
              {scene.mode === '기본' ? (
                <>
                  <Text className="text-xs leading-[14px] tracking-[.04em] text-text-muted">파티 인원</Text>
                  <Badge variant="primary" size="xs" style={TABULAR_NUMS}>
                    최대 {MAX_PARTY_SIZE}명
                  </Badge>
                  <View className="flex-1" />
                  <Stepper size="md" label="분배 파티원 수" value={scene.partySize} max={MAX_PARTY_SIZE} onChange={noop} />
                </>
              ) : (
                <>
                  <Text className="flex-1 text-xs tracking-[.04em] text-text-muted">분배 비율</Text>
                  <TextInput
                    aria-label="분배 비율 내 몫"
                    value={scene.percentText}
                    onChangeText={noop}
                    keyboardType="decimal-pad"
                    className="h-[25px] min-w-[44px] text-right text-lg font-semibold text-text"
                    style={TABULAR_NUMS}
                  />
                  <Text className="text-xs text-text-muted">%</Text>
                </>
              )}
            </View>
          </View>

          <View className={`${CARD_CLASS} gap-3 p-4`}>
            <Text className="text-xs font-bold text-text">경매장 수수료</Text>
            <FeeRow label="판매" value={scene.saleFeePercent} />
            <FeeRow label="분배" value={scene.splitFeePercent} />
          </View>
        </TabletColumn>

        <TabletColumn testID="item-split-result" className="min-w-0 flex-1">
          <View className={`${CARD_CLASS} items-center gap-1 px-4 py-5`}>
            <Text className="text-xs text-text-muted">정산 금액</Text>
            {salePriceMeso === 0 ? (
              <Text className="pt-1 text-sm text-text-muted">판매가를 입력하세요</Text>
            ) : transfer === null ? (
              <Text className="pt-1 text-sm text-text-muted">혼자서는 나눌 것이 없습니다</Text>
            ) : (
              <>
                <View className="flex-row items-baseline gap-1">
                  <Text testID="item-split-transfer" className="text-2xl font-bold text-text" style={TABULAR_NUMS}>
                    {transfer.toLocaleString()}
                  </Text>
                  <Text className="text-xs text-text-muted">메소</Text>
                  <Pressable role="button" aria-label="정산 금액 복사" className="ml-1 self-center" onPress={noop}>
                    <CopyIcon className="h-4 w-4 text-text-muted" aria-hidden />
                  </Pressable>
                </View>
                <Text className="text-xs text-text-muted">{formatMesoUnits(transfer)}</Text>
              </>
            )}
          </View>
        </TabletColumn>
      </View>
    </ScreenScroll>
  )
}
