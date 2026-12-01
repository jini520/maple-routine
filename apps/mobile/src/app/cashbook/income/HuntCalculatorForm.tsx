/**
 * 사냥 계산기 폼. 적는 것이 아니라 계산되는 것이다.
 *
 * 나머지 분류는 얼마 벌었나를 사람이 알지만 사냥 메소는 맵이 정해지면 셀 수 있는 값이라 앱이
 * 낸다. 그래서 이 폼에만 줄이 여럿 서고(지역 · 사냥터 · 효율 · 메획 · 소재 · 조각) 큰 숫자가
 * 못 치는 합계가 된다.
 *
 * 사냥의 다른 한 모양은 `HuntManualForm` 이다. 그쪽은 계산기가 못 세는 사냥에 쓰고, 어느 폼이
 * 서는지는 기록에 박힌 값이 정한다.
 *
 * 계산은 한 자리에 있다(`lib/cashbook/hunting-meso`). 폼의 값과 저장할 기록은 웹의 창과 같은 core
 * `features/cashbook/hunt-calculator-form` 이 내고, 이 파일은 카드를 열고 받은 숫자를 그린다.
 */
import { Image, Pressable, View } from 'react-native'

import { CheckBox, CrownIcon, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Segment } from '../../../components/molecules/Segment/Segment'
import type { SelectOption } from '../../../components/organisms/SelectField/SelectField'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import {
  FORCE_LABELS,
  forceIconOf,
  getHuntingRegionIconUrl,
  mesoBoostIconOf,
  solErdaFragmentIcon,
} from '@maple-routine/core/lib/assets/asset-lookup'
import { findHuntingRegion } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import {
  MESO_BOOSTS,
  MISSED_MOB_OPTIONS,
  UNION_TIERS,
  efficiencyPercentOf,
  killedMobsOf,
} from '@maple-routine/core/lib/cashbook/hunting-meso'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { HuntingGround, HuntingRegion } from '@maple-routine/core/types/hunting-grounds'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import { FIELD_CELL_CLASS, FieldCard, FieldRow, QuantityStepper, SelectRow } from '../sheet-fields'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { fragmentCountContextOf, type LoadHuntFragmentFloor } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useHuntCalculatorForm } from '@maple-routine/core/features/cashbook/hunt-calculator-form'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import type { InputCardProps } from '../../../components/organisms/InputCard/InputCard'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'

/** 입력 카드가 받는 칸 셋. 소재는 스테퍼가 카드를 따로 연다. 나머지 줄은 누르는 칸이라 카드가 안 선다. */
type EditingField = 'mesoRate' | 'fragments' | 'fragmentPrice'

/**
 * 칸마다 카드에 넘기는 것. 값과 확인 뒤 처리는 폼이 따로 준다.
 *
 * 메소 획득량은 표식이 없다. 메소를 받는 칸이 아니라 배수라 주머니를 달면 틀린 말이 되고,
 * 읽기(`1200만`)도 세 자리에는 읽어 줄 것이 없다.
 */
const CARD_FIELDS: Record<EditingField, Omit<InputCardProps, 'value' | 'onConfirm' | 'onCancel' | 'panelStyle'>> = {
  mesoRate: {
    label: '메소 획득량',
    context: '캐릭터에서 못 읽어 직접 입력',
    unit: '%',
    chips: COUNT_QUICK_ADDS,
  },
  fragments: {
    label: '조각 개수',
    context: '솔 에르다 조각',
    icon: 'fragment',
    unit: '개',
    chips: COUNT_QUICK_ADDS,
  },
  fragmentPrice: {
    label: '조각 가격',
    context: '솔 에르다 조각 · 개당',
    icon: 'meso',
    unit: '메소',
    reading: true,
    chips: FRAGMENT_PRICE_QUICK_ADDS,
    placeholder: '미입력 시 보관',
  },
}

/** 조각 개수 카드에 더하는 설명 줄과 최소 개수. 정산 · 헥사 강화가 가져간 몫 아래로는 못 줄인다. */
function fragmentCardOf(floor: number | undefined): Pick<InputCardProps, 'context' | 'min'> {
  return { context: fragmentCountContextOf(floor), ...(floor === undefined ? {} : { min: floor }) }
}

/** lv.294·lv.200-201. 원 자료의 표기를 그대로 되돌린다. */
function levelLabelOf(ground: HuntingGround): string {
  return `lv.${ground.levels.join('-')}`
}

/**
 * 포스 그림 + 수치.
 *
 * 그림이 없으면 글자만으로 선다(`아케인 700`). 비슷한 그림을 갖다 붙이면 틀린 것을 그리는
 * 셈이다. 읽어 주는 이름은 언제나 온전한 말이라 그림이 있든 없든 어센틱 포스 700 으로 들린다.
 */
function ForceMark(props: { region: HuntingRegion; force: number }): React.JSX.Element {
  const icon = forceIconOf(props.region.forceType)
  const label = FORCE_LABELS[props.region.forceType]
  return (
    <View aria-label={`${label} ${props.force}`} className="flex-row items-center gap-1.5">
      {icon === null ? (
        <Text className="text-11 text-text-muted">{label.split(' ')[0]}</Text>
      ) : (
        <Image source={icon} className="h-3.5 w-3.5" resizeMode="contain" aria-hidden />
      )}
      <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
        {props.force}
      </Text>
    </View>
  )
}

/** 포스 배지. 사냥터 목록의 한 줄에 선다. */
function ForceBadge(props: { region: HuntingRegion; force: number }): React.JSX.Element {
  return (
    <View testID="force-badge" className="rounded-full bg-surface-2 px-2 py-0.5">
      <ForceMark region={props.region} force={props.force} />
    </View>
  )
}

/**
 * 고른 사냥터의 포스 · 레벨 · 마릿수. 사냥터 칸의 둘째 줄 오른쪽에 서는 캡슐 하나다.
 *
 * 칸을 세로 선으로 나눈다. 셋이 한 사냥터의 정보라는 것을 모양이 말한다. 마릿수는 **잡는**
 * 마릿수라 사냥 효율에서 놓친 만큼 준다. 사냥터를 안 골랐으면 세 값이 `-` 로 선다. 캡슐을 걷으면
 * 고르는 순간 칸이 높아져 아래 줄이 밀린다.
 */
function GroundSummary(props: {
  chosen: { region: HuntingRegion; ground: HuntingGround; killedMobs: number } | null
}): React.JSX.Element {
  const { chosen } = props
  return (
    <View
      testID="income-sheet-ground-summary"
      className="shrink-0 flex-row items-center self-end rounded-full bg-surface-2 px-1 py-0.5"
    >
      <View className="px-1.5">
        {chosen === null ? (
          <Text className="text-11 text-text-disabled">-</Text>
        ) : (
          <ForceMark region={chosen.region} force={chosen.ground.force} />
        )}
      </View>
      {/* 칸 사이는 6 × 1 짧은 막대로 가른다. 전체 높이 선은 무거웠고 간격만으로는 칸이 이어져 읽혔다. */}
      <View aria-hidden className="h-1.5 w-px bg-border" />
      <View className="px-1.5">
        <Text className={`text-11 ${chosen === null ? 'text-text-disabled' : 'text-text-muted'}`} style={TABULAR_NUMS}>
          {chosen === null ? 'lv.-' : levelLabelOf(chosen.ground)}
        </Text>
      </View>
      <View aria-hidden className="h-1.5 w-px bg-border" />
      <View className="px-1.5">
        <Text className={`text-11 ${chosen === null ? 'text-text-disabled' : 'text-text-muted'}`} style={TABULAR_NUMS}>
          <Text testID="income-sheet-killed-mobs">{chosen === null ? '-' : chosen.killedMobs}</Text>마리
        </Text>
      </View>
    </View>
  )
}

/** 지역 드롭다운의 지역 아이콘 크기. 닫힌 줄과 목록 줄이 같다. */
const REGION_ICON_SIZE = 20

/**
 * 사냥터 목록 줄 앞의 왕관 칸. 인기 사냥터면 원 바탕 왕관이 서고 아니면 빈다.
 *
 * 칸은 늘 둔다. 왕관을 따라 생기고 사라지면 줄마다 이름이 서는 가로 자리가 달라진다. 원 바탕 아이콘은
 * `Badge` 에 없는 모양이라 이 목록에만 둔다.
 */
function CrownSlot(props: { popular: boolean }): React.JSX.Element {
  return (
    <View className="h-5 w-5">
      {props.popular ? (
        <View testID="popular-mark" className="h-5 w-5 items-center justify-center rounded-full bg-secondary-tint">
          <CrownIcon className="h-3 w-3 text-secondary-ink" strokeWidth={2} aria-hidden />
        </View>
      ) : null}
    </View>
  )
}

/** 사냥터 목록의 글자 한 줄. 사냥터 이름과 `선택 안함` 이 같은 모양이다. */
function GroundOptionLabel(props: { label: string; isSelected: boolean }): React.JSX.Element {
  return (
    <Text className={`text-sm ${props.isSelected ? 'font-semibold text-primary-ink' : 'text-text'}`}>
      {props.label}
    </Text>
  )
}

/**
 * 사냥터 목록의 한 줄. 왕관 칸 옆에 이름, 그 아래에 포스 배지 · 레벨 · 마릿수다.
 *
 * 이름은 잘리면 안 된다. 세 값을 이름과 한 줄에 두면 폭 375 에서 이름이 잘려서 아랫줄로 내렸다.
 */
function GroundOptionRow(props: {
  region: HuntingRegion
  ground: HuntingGround
  isSelected: boolean
}): React.JSX.Element {
  return (
    <View className="flex-row items-start gap-2">
      <CrownSlot popular={props.ground.popular} />
      <View className="shrink gap-1">
        <GroundOptionLabel label={props.ground.name} isSelected={props.isSelected} />
        <View className="flex-row items-center gap-2">
          <ForceBadge region={props.region} force={props.ground.force} />
          <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
            {levelLabelOf(props.ground)}
          </Text>
          <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
            {props.ground.mobs}마리
          </Text>
        </View>
      </View>
    </View>
  )
}

/**
 * 메소 획득률 아이템. 체크박스 + 그림이다.
 *
 * 켜고 끄는 것이라 하나를 고르는 세그먼트와 성질이 다르고 그 사실을 체크박스가 말한다. 알약 테두리는 고르는
 * 하나로 읽혀 여럿이 동시에 켜지는 것과 안 맞는다. 그래서 그림의 원형 테두리를 걷고 그 자리를
 * 체크박스가 든다.
 *
 * 증가율(`+50%`·`×1.2`)은 안 적는다. 이미 아는 값이다. 이름도 안 적고 읽어 주는 라벨로만
 * 남긴다. 그림만 남기고 이름을 지우면 낭독기에서 버튼 둘이 된다.
 */
function BoostToggle(props: {
  label: string
  icon: ImageAssetRef | null
  testID: string
  selected: boolean
  onPress: () => void
}): React.JSX.Element {
  return (
    <Pressable
      role="checkbox"
      aria-label={props.label}
      aria-checked={props.selected}
      onPress={props.onPress}
      hitSlop={8}
      className="flex-row items-center gap-2"
    >
      <CheckBox checked={props.selected} />
      {/* 그림이 없으면 빈 자리로 둔다. 비슷한 것을 갖다 붙이면 틀린 것을 그리는 셈이다.
          파일명이 실제로 풀리는지는 `hunting-meso.test` 가 지킨다.

          끈 것은 흐리다. 체크박스가 상태를 말하지만 그림까지 같이 옅어지면 줄을 훑을 때
          켜진 것이 먼저 눈에 든다. 걷어내지 않는 것은 무엇을 켤 수 있나 도 함께 보여야
          해서다. */}
      {props.icon === null ? (
        <View className="h-6 w-6" />
      ) : (
        <Image
          testID={props.testID}
          source={props.icon}
          className={`h-6 w-6${props.selected ? '' : ' opacity-50'}`}
          resizeMode="contain"
          aria-hidden
        />
      )}
    </Pressable>
  )
}

/** 메소 획득량 값 자리의 바닥 폭. `0%` 와 `258%` 의 글자 폭 차이가 줄을 밀지 않게. */
const MESO_RATE_SLOT = { minWidth: 56 }

export function HuntCalculatorForm(
  props: IncomeFormProps & {
  /** 캐릭터의 메소 획득량을 읽어 오는 함수. 폼은 `nexon/` 도 `storage/` 도 모른다. */
    loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
    /** 캐릭터별 마지막 사냥. 캐릭터를 고르면 그 몫이 선다. 화면이 읽어서 넘긴다. */
    lastHunts: LastHunts
    /** 수정으로 연 기록의 조각 최소 개수 조회. 조각 개수 카드가 쓴다 */
    loadHuntFragmentFloor: LoadHuntFragmentFloor
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  // 값 · 계산 · 저장할 기록은 웹의 창과 같은 core 훅이 낸다. 이 파일은 카드를 열고 줄을 그린다.
  const form = useHuntCalculatorForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    lastHunts: props.lastHunts,
    loadMesoRate: props.loadMesoRate,
    loadHuntFragmentFloor: props.loadHuntFragmentFloor,
  })
  const {
    ocid,
    selectCharacter,
    regions: huntRegions,
    regionKey,
    region: huntRegion,
    selectRegion,
    grounds: huntGrounds,
    groundKey,
    ground: huntGround,
    setGroundKey,
    missedMobs,
    setMissedMobs,
    efficiencyMobs,
    boosts,
    toggleBoost,
    unionTier,
    setUnionTier,
    mesoRate,
    mesoRateText,
    setMesoRateText,
    appliedRate,
    fragment,
    huntMeso,
    total: huntTotal,
  } = form
  const { text: sojaeText, pristine: sojaePristine, set: setSojaeText } = form.sojae
  const { fragmentsText, fragmentPriceText, floor: fragmentFloor, fee } = fragment
  const { saving, submit, remove } = useSheetSubmit(props)

  /** 카드에 넘길 씨앗. 칸마다 폼이 든 글자가 다르다. */
  function cardValueOf(field: EditingField): string {
    if (field === 'mesoRate') return mesoRateText
    return field === 'fragments' ? fragmentsText : fragmentPriceText
  }

  /**
   * 그 칸을 카드에 맡긴다. 카드는 앱 셸이 시트 뒤에 세운 자리에 선다.
   *
   * 차례를 안 든다. 카드가 칸 하나를 받고 닫히기 때문이다. 다음 칸은 그 줄을 다시 누른다.
   */
  function editField(field: EditingField): void {
    openInputCard({
      ...CARD_FIELDS[field],
      ...(field === 'fragments' ? fragmentCardOf(fragmentFloor) : {}),
      value: cardValueOf(field),
      onConfirm: (next) => confirmCard(field, next),
    })
  }

  /**
   * 확인을 누른 값을 폼에 넣는다. **정리 규칙이 칸마다 다르다.**
   *
   * 조각 가격만 빈 칸과 0 을 가른다. 빈 칸은 안 판 조각이라 보관에 들고 0 은 0 메소에 판 것이다.
   */
  function confirmCard(field: EditingField, next: string): void {
    if (field === 'mesoRate') {
      setMesoRateText(next)
      return
    }
    if (field === 'fragments') {
      fragment.setFragments(next)
      return
    }
    fragment.setFragmentPrice(next)
  }

  /** 조각 줄의 그림. 이름을 그림이 지므로 못 찾으면 그 자리를 비운다. */
  const fragmentIcon = solErdaFragmentIcon()

  useSaveSlot(props.setSave, {
    editing,
    canSave: form.canSave,
    saving,
    onSave: () => void submit(form.draft),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  return (
    <>
      <FieldCard>
        {/* 캐릭터 · 지역 · 사냥터가 한 칸씩이다. 앞을 골라야 뒤의 목록이 선다. */}
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder="캐릭터 선택"
          options={requiredCharacterOptions(props.characters)}
          selected={ocid}
          onSelect={selectCharacter}
          decorOf={characterDecorOf(props.characters, { level: true })}
        />
        <SelectRow
          testID="income-sheet-region"
          label="지역"
          placeholder="지역 선택"
          // 캐릭터가 없으면 고를 지역을 안 준다. 캐릭터 없이 적힌 옛 기록의 지역만 값으로 남긴다.
          options={
            ocid === null
              ? [
                  { value: null, label: '캐릭터를 먼저 고르세요' },
                  ...(huntRegion === null ? [] : [{ value: huntRegion.key, label: huntRegion.name }]),
                ]
              : [
                  { value: null, label: '선택 안함' },
                  ...huntRegions.map((region) => ({ value: region.key, label: region.name })),
                ]
          }
          selected={regionKey}
          onSelect={selectRegion}
          decorOf={(key) => {
            const iconAssetId = findHuntingRegion(key)?.iconAssetId ?? null
            return { icon: getHuntingRegionIconUrl(iconAssetId), iconSize: REGION_ICON_SIZE }
          }}
        />
        <SelectRow
          testID="income-sheet-ground"
          label="사냥터"
          placeholder="사냥터 선택"
          options={
            huntRegion === null
              ? [{ value: null, label: '지역을 먼저 고르세요' }]
              : [
                  { value: null, label: '선택 안함' },
                  ...huntGrounds.map((ground) => ({ value: ground.key, label: ground.name })),
                ]
          }
          selected={groundKey}
          onSelect={setGroundKey}
          // `선택 안함` 도 왕관 칸을 비워 사냥터 이름과 같은 열에 선다. `지역을 먼저 고르세요` 는 맞출 이름이 없다.
          renderOption={(option: SelectOption, isSelected: boolean) => {
            if (huntRegion === null) return <GroundOptionLabel label={option.label} isSelected={isSelected} />
            const ground =
              option.value === null ? null : (huntRegion.grounds.find((each) => each.key === option.value) ?? null)
            return ground === null ? (
              <View className="flex-row items-start gap-2">
                <CrownSlot popular={false} />
                <GroundOptionLabel label={option.label} isSelected={isSelected} />
              </View>
            ) : (
              <GroundOptionRow region={huntRegion} ground={ground} isSelected={isSelected} />
            )
          }}
          below={
            <GroundSummary
              chosen={
                huntRegion === null || huntGround === null
                  ? null
                  : { region: huntRegion, ground: huntGround, killedMobs: killedMobsOf(huntGround.mobs, missedMobs) }
              }
            />
          }
        />

        {/*
          효율 조각은 맵이 정한다. 40마리의 −1 은 98%, 22마리의 −1 은 95% 다. 줄은 늘 선다. 사냥터를
          고를 때 생기면 아래가 밀린다. 사냥터 전에는 40마리 기준 글자를 흐리게 적고 못 누른다.
        */}
        <FieldRow label="사냥 효율" testID="income-sheet-efficiency">
          <Segment size="sm"
            options={MISSED_MOB_OPTIONS.map((missed) => `${efficiencyPercentOf(efficiencyMobs, missed)}%`)}
            selected={`${efficiencyPercentOf(efficiencyMobs, missedMobs)}%`}
            disabled={huntGround === null}
            onSelect={(option) => {
              const picked = MISSED_MOB_OPTIONS.find(
                (missed) => `${efficiencyPercentOf(efficiencyMobs, missed)}%` === option,
              )
              if (picked !== undefined) setMissedMobs(picked)
            }}
          />
        </FieldRow>

        {/* 켜는 아이템. 켜면 아래 줄의 메소 획득량이 오른다. */}
        <View
          testID="income-sheet-boost-line"
          className={`${FIELD_CELL_CLASS} justify-between`}
        >
          <Text className="shrink-0 text-xs text-text-muted">소비</Text>
          <View testID="income-sheet-boosts" className="flex-row items-center gap-3.5">
            {MESO_BOOSTS.map((boost) => (
              <BoostToggle
                key={boost.id}
                label={boost.label}
                icon={mesoBoostIconOf(boost.id)}
                testID={`income-sheet-boost-icon-${boost.id}`}
                selected={boosts.includes(boost.id)}
                onPress={() => toggleBoost(boost.id)}
              />
            ))}
            {/* 유니온의 부가 배열 끝이라 이 자리가 곧 그 체크박스 옆이다. 안 켜면 흐리고 못 누른다. */}
            <View testID="income-sheet-union-tier">
              <Segment size="sm"
                options={UNION_TIERS.map((tier) => `${tier}단계`)}
                selected={`${unionTier}단계`}
                disabled={!boosts.includes('union')}
                onSelect={(option) => {
                  const picked = UNION_TIERS.find((tier) => `${tier}단계` === option)
                  if (picked !== undefined) setUnionTier(picked)
                }}
              />
            </View>
          </View>
        </View>

        {/*
          메소 획득량과 소재가 한 줄이다(사용자 지정). 라벨 · 값 · 스테퍼가 `space-between` 으로 벌어진다.
          `소재`는 사용자가 실제로 세는 단위다. 하나가 30분.
        */}
        <View
          testID="income-sheet-meso-line"
          className={`${FIELD_CELL_CLASS} justify-between`}
        >
          <Text className="shrink-0 text-xs text-text-muted">메소 획득량</Text>
          {/* 값 자리의 폭을 못박는다. `0%` 와 `258%` 의 글자 폭이 달라 안 박으면 캐릭터를 고르는 순간 스테퍼가 밀린다. */}
          <View
            testID="income-sheet-meso-rate-slot"
            style={MESO_RATE_SLOT}
            className="flex-row items-center justify-end"
          >
              {ocid !== null && mesoRate.kind === 'fallback' ? (
                /*
                  누르면 입력 카드가 캐릭터 메획을 받는다. 줄에 보이는 것은 결과(`appliedRate`)다.
                  치는 값은 캐릭터 메획이라 결과를 고치게 두면 친 수에 아이템이 한 번 더 붙는다.
                */
                <Pressable
                  testID="income-sheet-meso-rate-input"
                  role="button"
                  aria-label="메소 획득량"
                  onPress={() => editField('mesoRate')}
                  className="flex-row items-baseline"
                >
                  <Text className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                    {appliedRate}
                  </Text>
                  <Text className="ml-1.5 shrink-0 text-xs text-text-muted">%</Text>
                </Pressable>
              ) : (
                <Text
                  testID="income-sheet-meso-rate"
                  className="text-sm font-semibold text-text"
                  style={TABULAR_NUMS}
                >
                  {mesoRate.kind === 'loading' ? '…' : `${appliedRate}%`}
                </Text>
              )}
          </View>
          <View className="flex-row items-center">
            {/* 0 · 빈 칸은 메소가 0 이라 저장이 꺼진다. 0 소재를 돌았다는 말은 성립하지 않는다. */}
            <QuantityStepper
              testID="income-sheet-sojae"
              label="소재"
              context="하나가 30분"
              value={sojaeText}
              pristine={sojaePristine}
              onChange={setSojaeText}
            />
            <Text className="ml-2 shrink-0 text-xs text-text-muted">소재</Text>
          </View>
        </View>

        {/*
          조각은 개수와 가격을 한 줄에서 받는다. 이름은 그림이 진다. `솔 에르다 조각` 여섯 글자가
          빠지고 그 폭이 두 칸에 간다. 치는 칸에 자기 테두리를 안 준다. 밑줄 하나가 줄의 경계다.
        */}
        <View className={FIELD_CELL_CLASS}>
          {fragmentIcon !== null && (
            // (`&& ( … )` 안은 JS 표현식 자리라 `{/* */}` 이 아니라 `//` 다.)
            <Image
              source={fragmentIcon}
              className="h-6 w-6 shrink-0"
              resizeMode="contain"
              aria-label="솔 에르다 조각"
            />
          )}
          {/*
            누르면 입력 카드가 그 칸 하나를 받는다. 값이 비면 자리표시자가 그 자리에 선다.
            폭을 못박는 것은 자릿수가 늘어도 줄이 안 움직이게 하기 위해서다.
          */}
          <Pressable
            testID="income-sheet-fragments"
            role="button"
            aria-label="솔 에르다 조각"
            onPress={() => editField('fragments')}
            className="shrink-0 flex-row items-baseline gap-1"
          >
            <Text
              className={`w-[52px] text-right text-sm ${
                fragmentsText === '' ? 'text-text-disabled' : 'font-semibold text-text'
              }`}
              style={TABULAR_NUMS}
            >
              {fragmentsText === '' ? '0' : mesoValueOf(fragmentsText).toLocaleString()}
            </Text>
            <Text className="text-xs text-text-muted">개</Text>
          </Pressable>
          <Pressable
            testID="income-sheet-fragment-price"
            role="button"
            aria-label="조각 가격"
            onPress={() => editField('fragmentPrice')}
            className="ml-auto min-w-0 flex-1 flex-row items-baseline justify-end gap-1.5"
          >
            <Text
              numberOfLines={1}
              className={`shrink text-right text-sm ${
                fragmentPriceText === '' ? 'text-text-disabled' : 'font-semibold text-text'
              }`}
              style={TABULAR_NUMS}
            >
              {fragmentPriceText === '' ? '미입력 시 보관' : mesoValueOf(fragmentPriceText).toLocaleString()}
            </Text>
            <Text className="shrink-0 text-xs text-text-muted">메소</Text>
          </Pressable>
        </View>

        {/* 조각 가격을 안 적어도 선다. 비면 판 것이 없어 떼는 돈이 0 이다. */}
        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      {/*
        못 치는 값이 총액 덩어리로 들어왔다. 자기 줄을 쓰면 줄 28 에 갭 12 를 지는데 여기서는
        16 이다. 총액의 근거라 총액 바로 위가 제자리다.

        `≈` 를 붙인다. 젠 주기·마릿수·레벨로 미리 세어 둔 값이지 실제로 받은 액수가 아니다.
      */}
      <View className="-mb-1.5 flex-row items-baseline justify-end gap-1.5">
        <Text className="text-11 text-text-muted">획득 메소</Text>
        <Text
          testID="income-sheet-hunt-meso"
          className="text-11 text-text-muted"
          style={TABULAR_NUMS}
        >
          {huntMeso === 0 ? '' : '≈ '}
          {huntMeso.toLocaleString()}
        </Text>
      </View>

      <AmountFigure
        // **사냥의 큰 숫자는 합계**다. 획득 메소 + 조각 × 가격. 앱이 세므로 못 친다.
        value={huntTotal}
        unit="메소"
        testID="income-sheet-amount"
        // **합계도 어림이다**. 조각 값만 실제로 받은 값이고 메소 쪽은 센 값이다.
        approximate
      />
    </>
  )
}
