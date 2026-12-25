/**
 * 아이템 분배 계산기 화면. 파티가 먹은 아이템을 한 명이 팔아 나눠 줄 때 한 명에게 보낼 금액을 낸다.
 *
 * 수수료가 두 번 떼여서(판매 · 분배) 정산 대상 ÷ 인원을 그대로 보내면 받는 사람만 분배 수수료를
 * 물어 균등이 깨진다. 화면이 내놓는 것은 그 역산값 하나다.
 *
 * 폰은 카드 넷을 쌓고, 태블릿은 왼쪽에 입력 카드 셋, 오른쪽에 정산 금액이 선다.
 *
 * 입력 상태와 정산 금액은 웹 페이지와 같은 core `useItemSplit` 이 낸다. 여기에는 그 상태를 어느 칸에 그리는가만 있다.
 *
 * 자체 키패드를 두지 않는다. 시트 안이 아니라 스크롤되는 전체 화면이라 키보드가 밀 것이 없다.
 * 자릿수 문제는 단위 칩과 금액 단위 세그먼트(기본 · 만 · 억)로 받는다.
 */

import { useRef } from 'react'
import { Pressable, View } from 'react-native'

import { Badge, CopyIcon, PressableCell, Text, TextInput, type TextInputHandle } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { Stepper } from '../../components/molecules/Stepper/Stepper'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { MAX_PARTY_SIZE, type FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { copyTransfer, FEE_PERCENTS, SPLIT_MODES, useItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { Segment } from '../../components/molecules/Segment/Segment'
import { MESO_UNITS, MESO_UNIT_LABELS, shownUnitText } from '@maple-routine/core/lib/meso-input/meso-unit'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { TabletColumn } from './TabletColumn'
import { ITEM_SPLIT_TOOL_NAME } from './tool-names'

const UNIT_OPTIONS = MESO_UNITS.map((unit) => MESO_UNIT_LABELS[unit])

const FEE_OPTIONS = FEE_PERCENTS.map((percent) => `${percent}%` as const)

/** 수수료 한 줄. 두 줄이 같은 글자(`3%` · `5%`)라 줄째 `testID` 로 가른다. */
function FeeRow(props: {
  /** 판매 · 분배 */
  label: '판매' | '분배'
  value: FeePercent
  onChange: (next: FeePercent) => void
}): React.JSX.Element {
  return (
    <View testID={`item-split-fee-${props.label}`} className="flex-row items-center justify-between">
      <Text className="text-xs text-text">{props.label}</Text>
      <Segment
        options={FEE_OPTIONS}
        selected={`${props.value}%`}
        size="md"
        onSelect={(option) => props.onChange(Number.parseInt(option, 10) as FeePercent)}
      />
    </View>
  )
}

/** 16px 복사 아이콘의 누르는 영역을 권장 크기 44px 로 넓히는 값. */
const COPY_HIT_SLOP = 14

/** 테두리 없는 카드. 이 화면의 카드는 바탕색만으로 갈린다. */
const CARD_CLASS = 'rounded-[14px] bg-surface'

export function ItemSplitScreen(): React.JSX.Element {
  const faq = useFaqSheet('utility-item-split')
  const navigation = useScreenNavigation()
  const split = useItemSplit()
  const { unit, salePriceMeso, transfer } = split
  const saleInput = useRef<TextInputHandle>(null)
  const percentInput = useRef<TextInputHandle>(null)
  const tablet = isTabletLayout(useScreenLayout())

  return (
    <ScreenScroll
      hasTabBar={false}
      keyboardAware
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={() => navigation.goBack()} />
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
              {/* 단위는 값 상자 바로 위 오른쪽이다. 입력 카드의 단위 세그먼트와 같은 자리다. */}
              <View className="flex-row items-center gap-3">
                {salePriceMeso > 0 && (
                  <Pressable role="button" aria-label="금액 초기화" onPress={split.clearSale}>
                    <Text className="text-xs font-semibold text-text-muted">초기화</Text>
                  </Pressable>
                )}
                <Segment
                  options={UNIT_OPTIONS}
                  selected={MESO_UNIT_LABELS[unit]}
                  size="sm"
                  onSelect={(label) =>
                    split.selectUnit(MESO_UNITS.find((candidate) => MESO_UNIT_LABELS[candidate] === label) ?? 'base')
                  }
                />
              </View>
            </View>

            {/* 입력 카드의 값 상자와 같은 모양이다. 단위 읽기를 상자 안 위 오른쪽에 겹쳐 두어, 값을 치기
                시작해도 상자 높이가 안 바뀐다. 비어 있어도 공백 한 칸을 넣어 자리를 지킨다. */}
            <PressableCell
              onPress={() => saleInput.current?.focus()}
              className="relative min-h-14 flex-row items-center gap-2 rounded-xl bg-card-inset px-3.5 pb-1 pt-[18px]"
            >
              <Text
                testID="item-split-sale-price-units"
                numberOfLines={1}
                className="absolute right-3.5 top-1.5 text-11 text-text-muted"
                style={TABULAR_NUMS}
              >
                {salePriceMeso > 0 ? formatMesoUnits(salePriceMeso) : ' '}
              </Text>
              <TextInput
                ref={saleInput}
                aria-label="판매가"
                value={shownUnitText(split.saleText)}
                onChangeText={split.typeSale}
                keyboardType="decimal-pad"
                placeholder="0"
                className="h-9 flex-1 text-right font-semibold text-text"
                style={[TABULAR_NUMS, { fontSize: 18 }]}
              />
              <Text className="shrink-0 text-xs text-text-muted">
                {unit === 'base' ? '메소' : `${MESO_UNIT_LABELS[unit]} 메소`}
              </Text>
            </PressableCell>

            <View className="flex-row flex-wrap justify-end gap-1.5">
              {MESO_QUICK_ADDS.map((chip) => (
                <Pressable
                  key={chip.label}
                  role="button"
                  // 칩은 메소를 더한다. 억 단위에서 `+1억` 은 칸의 수를 1 올린다.
                  onPress={() => split.addSale(chip.value)}
                  className="h-6 justify-center rounded-full bg-card-inset px-2"
                >
                  <Text className="text-11 font-semibold text-text-muted" style={TABULAR_NUMS}>
                    {chip.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className={`${CARD_CLASS} gap-3 p-4`}>
            {/* 금액 단위 세그먼트에도 `기본` 이 있어 줄째 `testID` 로 가른다. */}
            <View testID="item-split-split" className="flex-row items-center justify-between gap-2.5">
              <Text className="text-xs font-bold text-text">분배 방식</Text>
              <Segment
                options={SPLIT_MODES}
                selected={split.mode}
                size="md"
                // 50% 로 시작한다. 아무것도 약속하지 않은 상태다. 파티원 수는 그대로 들고 있다.
                onSelect={split.selectMode}
              />
            </View>

            {/*
              값 줄은 바탕 칸 없이 카드 위에 바로 놓는다. 드롭 가격 카드의 줄과 같은 짜임이다. 높이 36 을 못박는다.
              두 줄의 높이가 다르면 세그먼트를 누를 때마다 아래 카드가 뛴다.
            */}
            {split.mode === '기본' ? (
              <View testID="item-split-split-body" className="h-9 flex-row items-center gap-2">
                <Text className="text-xs leading-[14px] tracking-[.04em] text-text-muted">파티 인원</Text>
                <Badge variant="primary" size="xs" style={TABULAR_NUMS}>
                  최대 {MAX_PARTY_SIZE}명
                </Badge>
                <View className="flex-1" />
                <Stepper
                  size="md"
                  label="분배 파티원 수"
                  value={split.partySize}
                  max={MAX_PARTY_SIZE}
                  onChange={split.setPartySize}
                />
              </View>
            ) : (
              // 받는 사람들의 비율은 나머지를 고르게 나눈 것으로 본다. 파는 사람이 아는 것은 자기 몫뿐이다.
              // 숫자는 25 높이라 줄 전체가 % 칸이다. `기본` 줄은 스테퍼가 서서 누를 값이 하나로 안 정해진다.
              <PressableCell
                testID="item-split-split-body"
                onPress={() => percentInput.current?.focus()}
                className="h-9 flex-row items-center gap-2"
              >
                <Text className="flex-1 text-xs tracking-[.04em] text-text-muted">분배 비율</Text>
                <TextInput
                  ref={percentInput}
                  aria-label="분배 비율 내 몫"
                  value={split.percentText}
                  onChangeText={split.typePercent}
                  keyboardType="decimal-pad"
                  className="h-[25px] min-w-[44px] text-right text-lg font-semibold text-text"
                  style={TABULAR_NUMS}
                />
                <Text className="text-xs text-text-muted">%</Text>
              </PressableCell>
            )}
          </View>

          <View className={`${CARD_CLASS} gap-3 p-4`}>
            <Text className="text-xs font-bold text-text">경매장 수수료</Text>
            {/* MVP 실버 등급 이상이면 5% → 3%(사용자 확인). 판매와 분배를
                각각 고르는 것이 결정이다. 세 대표 상황 밖의 조합도 나온다. */}
            <FeeRow label="판매" value={split.saleFeePercent} onChange={split.setSaleFeePercent} />
            <FeeRow label="분배" value={split.splitFeePercent} onChange={split.setSplitFeePercent} />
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
                  <Text
                    testID="item-split-transfer"
                    className="text-2xl font-bold text-text"
                    style={TABULAR_NUMS}
                  >
                    {transfer.toLocaleString()}
                  </Text>
                  <Text className="text-xs text-text-muted">메소</Text>
                  <Pressable
                    role="button"
                    aria-label="정산 금액 복사"
                    hitSlop={COPY_HIT_SLOP}
                    className="ml-1 self-center"
                    onPress={() => void copyTransfer(transfer)}
                  >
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
