/**
 * 고르는 분류의 폼. 컨텐츠 · 이벤트·BM · 버프 · 주문서. 값과 저장할 기록은 웹 창과 같은 core `useCatalogSpendForm` 이 낸다.
 *
 * 두 단계다. ① 묶음별 대표를 고른다(하이마운틴 · 몬스터 파크 …). ② 대표가 여럿을 품으면 그 안에서 고른다. 대표를 고르기 전에는
 * 항목 격자가 서고, 고르면 칸 줄이 선다.
 */
import { Image, Pressable, View } from 'react-native'

import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { appImage, getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { spendFormOf, SPEND_REWARD_COIN } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { rowsOfGroups } from '@maple-routine/core/lib/cashbook/tile-rows'
import { catalogTilePrice, useCatalogSpendForm } from '@maple-routine/core/features/cashbook/catalog-spend-form'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, OwnerField, QuantityStepper } from '../sheet-fields'
import { RateRow, type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'

/** 타일 그림의 한 변. 1차 분류 카드와 같은 수다. */
const TILE_ICON_SIZE = 28

/** 주화 줄의 그림. 부를 때 찾는다. 모듈 최상위에서 찾으면 그림 목록을 받기 전의 빈 값으로 굳는다. */
function coinIcon(): ImageAssetRef | null {
  return appImage('selazar_coin')
}

/**
 * 주화 개수 자리의 바닥 폭. 개수는 이 자리의 **오른쪽 끝**에 붙는다.
 *
 * `4` 와 `12` 의 글자 폭 차이가 뒤의 `주화 판매` 를 밀지 않는다. 왼쪽으로 붙이면 그 차이가
 * 그대로 뒤로 전해진다.
 */
const COIN_COUNT_SLOT = { minWidth: 72 }

function ItemTile(props: {
  /** 타일 key. 그림의 `testID` 가 쓴다. */
  tileKey: string
  label: string
  iconAssetId?: string
  /** 값이 하나로 정해지는 칸만 가격을 적는다. 단계가 여럿이면 단계마다 값이 달라 못 적는다. */
  price: string | null
  selected: boolean
  onPress: () => void
}): React.JSX.Element {
  const icon = getAssetImage(props.iconAssetId)
  return (
    <Pressable
      role="button"
      aria-label={props.label}
      aria-selected={props.selected}
      className="w-1/2 p-0.5"
      onPress={props.onPress}
    >
      {/*
        1차 분류 칸과 **같은 상자**다(사용자 지정 2026-09-21 · 2026-10-28). 이름이 제목이고 가격이 그
        아래 설명 줄이라, 두 단계가 같은 격자로 읽힌다. 치수는 `CategoryPicker` 를 따른다.

        그림 자리가 둘이던 것(타일 왼쪽 끝 · 이름 바로 옆)이 여기서 하나가 됐다. 가로 상자에서는
        그 둘이 같은 자리다.
      */}
      <View
        testID={`spend-tile-box-${props.tileKey}`}
        className={`h-[52px] flex-row items-center gap-2 rounded-[10px] px-2.5 ${
          props.selected ? 'bg-primary-tint' : 'bg-card-inset'
        }`}
      >
        {icon !== null && (
          // 아이템 아이콘은 **원본 비율 그대로** 둔다. 상자에 맞춰 늘리면 도트가 뭉갠다.
          <Image
            testID={`spend-tile-icon-${props.tileKey}`}
            source={icon}
            resizeMode="contain"
            style={{ width: TILE_ICON_SIZE, height: TILE_ICON_SIZE }}
          />
        )}
        {/* 글자가 남은 폭을 갖는다. `min-w-0` 이 없으면 긴 이름이 그림을 밀어낸다. */}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-xs font-semibold leading-tight text-text">
            {props.label}
          </Text>
          {props.price !== null && (
            // 좁으면 글자를 줄여 맞춘다. 말줄임표가 붙으면 숫자가 잘려 값이 거짓이 된다.
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className={`mt-0.5 text-10 leading-tight ${
                props.selected ? 'text-primary-ink' : 'text-text-muted'
              }`}
              style={TABULAR_NUMS}
            >
              {props.price}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  )
}

export function CatalogForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useCatalogSpendForm(props.category, props.editing, {
    dateKey: props.dateKey,
    lastPointRate: props.lastPointRate,
    lastEpicDungeonRewards: props.lastEpicDungeonRewards,
    characters: props.characters,
    accounts: props.accounts,
  })
  const { choice, forms, axes, scope, coins } = form
  const { saving, removing, submit, remove } = useSpendSubmit(props)

  /** ① 대표를 고르는 단계. 시트가 그 대표의 자리로 굴린다 */
  function selectChoice(next: Parameters<typeof form.selectChoice>[0]): void {
    form.selectChoice(next)
    props.onScrollKeyChange(next.key)
  }

  /** 목록으로 돌아가는 초기화 */
  function clearChoice(): void {
    form.clearChoice()
    props.onScrollKeyChange('')
  }

  // 타일 격자에만 저장이 없다. 거기엔 셀 자리 자체가 없어 시트가 바닥 줄을 안 세운다.
  useSaveSlot(props.setSave, {
    showSave: choice !== null || editing,
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => void submit(form.draft),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  // 한 걸음씩 되돌아간다. 항목을 골랐으면 격자로, 격자에서는 1차로. 수정 모드에는 되돌아갈 곳이 없다.
  useHeaderSlot(props.setHeader, {
    title: form.title,
    dateKey: props.dateKey,
    todayDateKey: props.todayDateKey,
    earliestDateKey: props.earliestDateKey,
    onDateChange: props.onDateChange,
    onBack: editing ? undefined : choice === null ? props.onBack : clearChoice,
  })

  return (
    <>
      {choice === null && !editing ? (
        // 여기에 스크롤을 두지 않는다. 시트 껍데기가 이미 `BottomSheetScrollView` 이고 높이도
        // 내용만큼이고 82% 가 상한이다. 안쪽에 또 두면 중첩 스크롤이 되어 손가락이 어느 쪽을
        // 미는지 갈리고, 무엇보다 목록이 상한선에서 잘려 더 있는지가 안 보인다.
        // 묶음 사이 간격은 **부모가 낸다**. 묶음마다 아래 여백을 달면 마지막 묶음 뒤에도 붙어
        // 격자 바닥에 빈 띠가 남는다. 타일 줄의 `-mb-1` 이 빠지는 4 를 메운다.
        <View className="gap-4">
          {rowsOfGroups(form.groups).map((row) => (
            <View key={row[0]!.key} className="gap-1">
              {/*
                이름과 타일이 **같은 칸 폭**을 쓴다. 짝지은 줄에서는 이름 둘이 타일 둘 바로
                위에 각각 서고, 타일은 2열 격자의 1열·2열 자리 그대로다(폭도 간격도 같다).
                이름 줄의 여백(4 + 2)은 아래 카드의 안쪽 여백과 타일 패딩의 합이다.
              */}
              <View className="flex-row px-1">
                {row.map((group) => (
                  <View key={group.key} className={row.length === 2 ? 'w-1/2 px-0.5' : 'px-0.5'}>
                    <Text className="text-11 font-bold text-text-disabled">{group.group}</Text>
                  </View>
                ))}
              </View>
              {/* 퍼센트 폭과 `gap` 을 섞으면 마지막 칸이 밀린다. 간격은 자식 패딩(2)이 만들고,
                  카드 안쪽 여백 4 와 더해 가장자리 6 · 칸 사이 4 다(분류 카드와 같다). */}
              <View className="flex-row flex-wrap rounded-[14px] bg-surface p-1">
                {row.flatMap((group) =>
                  group.choices.map((each) => (
                    <ItemTile
                      key={each.key}
                      tileKey={each.key}
                      label={each.label}
                      iconAssetId={each.iconAssetId}
                      // 단계가 여럿이면 **나란히** 적는다. `7,500 | 30,000 메포`.
                      price={catalogTilePrice(each.items)}
                      selected={false}
                      onPress={() => selectChoice(each)}
                    />
                  )),
                )}
              </View>
            </View>
          ))}
        </View>
      ) : (
        // 고른 뒤. 라벨–값 줄들이 서고 **합계가 저장 바로 위**에 선다.
        <>
          <FieldCard>
            <OwnerField
              characters={props.characters}
              accounts={props.accounts}
              selected={form.owner}
              onSelect={form.selectOwner}
              testID="spend-sheet-chain"
            />

            {/*
              형태마다 한 줄이고 단계는 0단계에서 시작한다. 0단계는 클리어하면 그냥 받는 기본
              보상이라 안 산 상태이고, 그래서 전부 0단계면 저장이 막힌다.
            */}
            {forms.map((each) => (
              <FieldRow key={each} label={spendFormOf(each)?.name ?? each} testID={`spend-sheet-form-${each}`}>
                <Segment size="sm"
                  options={form.tierOptions}
                  selected={form.tierOf(each)}
                  onSelect={(tier) => form.setTier(each, tier)}
                />
              </FieldRow>
            ))}

            {form.givesCoins && (
              /*
               * 주화 줄. 개수와 **그 개수를 판 메소**를 적는다(사용자 지정). 판매가가 있어야
               * 합계가 왜 줄었는지가 이 줄에서 읽힌다. 개수만 적으면 40,000,000 곱셈을 사람이 한다.
               *
               * 이름 자리를 그림이 진다. 수입 시트의 솔 에르다 조각 줄과 같은 방식이고, 글자 여섯
               * 자 폭이 값으로 간다. 0단계뿐이어도 `0개` 로 서 있다. 단계를 고를 때 줄이 새로
               * 끼어들면 그 아래가 통째로 밀린다.
               */
              <View
                testID="spend-sheet-coins"
                className={FIELD_CELL_CLASS}
              >
                {coinIcon() !== null && (
                  <Image
                    source={coinIcon() ?? undefined}
                    className="h-6 w-6 shrink-0"
                    resizeMode="contain"
                    aria-label={SPEND_REWARD_COIN.name}
                  />
                )}
                <View className="flex-row items-baseline justify-end gap-1" style={COIN_COUNT_SLOT}>
                  <Text
                    className={`text-sm ${coins === 0 ? 'text-text-disabled' : 'font-semibold text-text'}`}
                    style={TABULAR_NUMS}
                  >
                    {coins}
                  </Text>
                  <Text className="text-xs text-text-muted">개</Text>
                </View>
                <Text className="shrink-0 text-xs text-text-muted">주화 판매</Text>
                <View className="ml-auto flex-row items-baseline gap-1">
                  <Text
                    className={`text-sm ${coins === 0 ? 'text-text-disabled' : 'font-semibold text-text'}`}
                    style={TABULAR_NUMS}
                  >
                    {formatMesoUnits(form.coinMeso)}
                  </Text>
                  <Text className="text-xs text-text-muted">메소</Text>
                </View>
              </View>
            )}

            {/* 축마다 한 줄이고 처음에는 아무것도 안 골랐다. 남은 항목이 그 축을 안 가지면 잠긴다. */}
            {choice !== null &&
              axes.map((each) => (
                <FieldRow key={each.axis} label={each.axis} testID={`spend-sheet-option-${each.axis}`}>
                  <Segment size="sm"
                    options={each.values}
                    selected={form.optionOf(each.axis)}
                    disabled={!form.isAxisOpen(each.axis)}
                    onSelect={(value) => form.selectOption(each.axis, value)}
                  />
                </FieldRow>
              ))}

            {form.tierNames.length > 0 && (
              <FieldRow label="단계">
                <Segment size="sm"
                  options={form.tierNames}
                  selected={form.tierName}
                  onSelect={form.selectTier}
                />
              </FieldRow>
            )}

            {form.typesPrice && (
              <FieldRow label="개당 가격">
                <AmountInput
                  testID="spend-sheet-unit-price"
                  label="개당 가격"
                  context={form.context}
                  icon="meso"
                  unit="메소"
                  reading
                  unitKey="catalogUnitPrice"
                  value={form.priceText}
                  onChange={form.setPriceText}
                />
                <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
              </FieldRow>
            )}

            {scope !== null && scope.maxQuantity !== 1 && (
              /*
               * 단위·상한은 대표가 안다. 단계를 고르기 전에도 선다. 상한이 1 이면 안 세운다.
               * 1 밖에 못 치는 칸은 고칠 수 있다 는 거짓말이다.
               *
               * 상한이 있으면 스테퍼, 없으면 치는 칸이다. 상한이 없는 수량은 클 수 있어 스테퍼가 안 맞는다.
               */
              <FieldRow label="수량">
                {scope.maxQuantity !== undefined ? (
                  <QuantityStepper
                    testID="spend-sheet-quantity"
                    label="수량"
                    context={form.context}
                    max={scope.maxQuantity}
                    value={form.quantity.text}
                    pristine={form.quantity.pristine}
                    onChange={form.quantity.set}
                  />
                ) : (
                  <AmountInput
                    testID="spend-sheet-quantity"
                    label="수량"
                    context={form.context}
                    chips={form.quantityChips}
                    value={form.quantity.text}
                    pristine={form.quantity.pristine}
                    onChange={form.quantity.set}
                  />
                )}
              </FieldRow>
            )}

            {form.usesPoint && <RateRow value={form.rateText} onChange={form.setRateText} valid={form.rate !== null} />}
          </FieldCard>

          {scope !== null && (
            /*
             * 목록 분류의 큰 숫자는 못 친다. 단가 × 수량이라 앱이 센다. 단계를 고르기 전에도
             * 0 으로 선다. 단가를 아직 모를 뿐 셀 자리는 이미 있다.
             *
             * 합계는 언제나 메소다. 메포로 사는 항목이어도 그렇다. 실제로 내는 메포는 밑의
             * 힌트가 든다.
             */
            <AmountFigure
              value={form.totalMeso}
              unit="메소"
              testID="spend-sheet-amount"
            />
          )}
        </>
      )}
    </>
  )
}
