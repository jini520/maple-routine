/**
 * 사냥 계산기 폼의 브라우저 판. 새 사냥 시트의 `간편 입력` 장면만 그린다. 캐릭터 · 지역 · 사냥터 · 사냥 효율 · 소비 · 메소 획득량과 소재 ·
 * 조각 · 코어 · 수수료 칸과 그 아래 획득 메소 · 합계다. 사냥터 · 소비는 정해 둔 값이고 메소는 앱과 같은 core 함수로 센다
 */
import { useState } from 'react'

import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { FORCE_LABELS, forceIconOf, getHuntingRegionIconUrl, mesoBoostIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { findHuntingGround, findHuntingRegion } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import {
  MESO_BOOSTS,
  MISSED_MOB_OPTIONS,
  UNION_TIERS,
  appliedMesoRatePercent,
  boostMultiplierOf,
  boostPercentOf,
  efficiencyPercentOf,
  huntingMesoOf,
  huntSaleFeeOf,
  huntTotalOf,
  killedMobsOf,
} from '@maple-routine/core/lib/cashbook/hunting-meso'
import { SOJAE_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { mesoTextOf, mesoValueOf, optionalMesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import { characterDecorOf, requiredCharacterOptions } from '../../../../src/app/cashbook/character-options'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { imageUri } from '../../../image'
import { View } from '../../../native'
import { CheckBox } from '../../../parts/atoms/CheckBox'
import { Text } from '../../../parts/atoms/Text'
import { AmountFigure } from '../../../parts/molecules/AmountFigure'
import { Segment } from '../../../parts/molecules/Segment'
import { FeeRow } from '../../../parts/organisms/FeeRow'
import { FIELD_CELL_CLASS, FieldCard, FieldRow, QuantityStepper, SelectRow } from '../sheet-fields'
import { useSaleFee, type IncomeFormProps } from './form-shared'
import { HuntLootCells } from './hunt-loot-cells'

function noop(): void {}

const STILL = { setCount: noop, setPrice: noop, floor: undefined } as const
const MESO_RATE_SLOT = { minWidth: 56 }

/** 장면이 고른 사냥터. 299레벨 강은호가 가장 가까운 레벨의 사냥터다 */
const GROUND_KEY = 'geardrak_gobs_workshop_1'

/**
 * 사냥 계산기 폼
 * @example <HuntCalculatorForm dateKey="2026-11-26" characters={characters} editing={record} mvpGrade="black" />
 */
export function HuntCalculatorForm(props: IncomeFormProps & { readonly mesoRate: number; readonly top?: React.ReactNode }): React.JSX.Element {
  const record = props.editing
  const [ocid, setOcid] = useState<string | null>(record.ocid)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)
  const sojae = useCountField(2)
  const found = findHuntingGround(GROUND_KEY)
  const region = found === null ? null : findHuntingRegion(found.region.key)
  const ground = found?.ground ?? null
  const level = props.characters.find((character) => character.ocid === ocid)?.level ?? null
  const boosts = ['potion']
  const boostPercent = boostPercentOf(boosts, 3) + props.mesoRate
  const boostMultiplier = boostMultiplierOf(boosts)
  const meso =
    ground === null
      ? 0
      : huntingMesoOf({ ground, characterLevel: level, missedMobs: 0, boostPercent, boostMultiplier, sojae: mesoValueOf(sojae.text), earnedOn: props.dateKey })
  const loot = { fragments: 52, fragmentPrice: null, cores: [] }
  const fee = useSaleFee(record, ocid, props.mvpGrade)
  const total = huntTotalOf(meso, loot) - huntSaleFeeOf(loot, fee.percent)
  const cells: HuntLootCell[] = [
    {
      id: FRAGMENT_CELL_ID,
      name: '솔 에르다 조각',
      iconAssetId: findHuntLoot('sol_erda_fragment')?.iconAssetId ?? null,
      countText: mesoTextOf(loot.fragments),
      priceText: optionalMesoTextOf(loot.fragmentPrice),
      ...STILL,
    },
  ]
  const forceIcon = region === null ? null : forceIconOf(region.forceType)

  return (
    <>
      <FieldCard>
        {props.top}
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder={characterPlaceholder}
          options={requiredCharacterOptions(props.characters)}
          selected={ocid}
          onSelect={setOcid}
          decorOf={characterDecorOf(props.characters, { level: true })}
        />
        <SelectRow
          testID="income-sheet-region"
          label="지역"
          placeholder="지역 선택"
          options={region === null ? [] : [{ value: region.key, label: region.name }]}
          selected={region?.key ?? null}
          onSelect={noop}
          decorOf={() => ({ icon: getHuntingRegionIconUrl(region?.iconAssetId ?? null), iconSize: 20 })}
        />
        <SelectRow
          testID="income-sheet-ground"
          label="사냥터"
          placeholder="사냥터 선택"
          options={ground === null ? [] : [{ value: ground.key, label: ground.name }]}
          selected={ground?.key ?? null}
          onSelect={noop}
          below={
            region === null || ground === null ? undefined : (
              <View className="shrink-0 flex-row items-center self-end rounded-full bg-surface-2 px-1 py-0.5">
                <View className="flex-row items-center gap-1.5 px-1.5">
                  {forceIcon === null ? null : <img src={imageUri(forceIcon)} alt="" aria-label={FORCE_LABELS[region.forceType]} className="h-3.5 w-3.5" style={{ objectFit: 'contain' }} />}
                  <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
                    {ground.force}
                  </Text>
                </View>
                <View aria-hidden className="h-1.5 w-px bg-border" />
                <View className="px-1.5">
                  <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>{`lv.${ground.levels.join('-')}`}</Text>
                </View>
                <View aria-hidden className="h-1.5 w-px bg-border" />
                <View className="px-1.5">
                  <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>{`${killedMobsOf(ground.mobs, 0)}마리`}</Text>
                </View>
              </View>
            )
          }
        />
        <FieldRow label="사냥 효율" testID="income-sheet-efficiency">
          <Segment
            size="sm"
            options={MISSED_MOB_OPTIONS.map((missed) => `${efficiencyPercentOf(ground?.mobs ?? 40, missed)}%`)}
            selected={`${efficiencyPercentOf(ground?.mobs ?? 40, 0)}%`}
            onSelect={noop}
          />
        </FieldRow>
        <View className={`${FIELD_CELL_CLASS} justify-between`}>
          <Text className="shrink-0 text-xs text-text-muted">소비</Text>
          <View className="flex-row items-center gap-3.5">
            {MESO_BOOSTS.map((boost) => {
              const icon = mesoBoostIconOf(boost.id)
              const on = boosts.includes(boost.id)
              return (
                <View key={boost.id} className="flex-row items-center gap-2">
                  <CheckBox checked={on} />
                  {icon === null ? (
                    <View className="h-6 w-6" />
                  ) : (
                    <img src={imageUri(icon)} alt="" className={`h-6 w-6${on ? '' : ' opacity-50'}`} style={{ objectFit: 'contain' }} />
                  )}
                </View>
              )
            })}
            <Segment size="sm" options={UNION_TIERS.map((tier) => `${tier}단계`)} selected="3단계" disabled onSelect={noop} />
          </View>
        </View>
        <View className={`${FIELD_CELL_CLASS} justify-between`}>
          <Text className="shrink-0 text-xs text-text-muted">메소 획득량</Text>
          <View style={MESO_RATE_SLOT} className="flex-row items-center justify-end">
            {ocid !== null ? (
              // 캐릭터를 고르면 늘 치는 칸이다. 앱처럼 수 뒤에 흐린 `%` 가 선다.
              <View testID="income-sheet-meso-rate-input" className="flex-row items-baseline">
                <Text className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                  {appliedMesoRatePercent(boostPercent, boostMultiplier)}
                </Text>
                <Text className="ml-1.5 shrink-0 text-xs text-text-muted">%</Text>
              </View>
            ) : (
              <Text testID="income-sheet-meso-rate" className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                {`${appliedMesoRatePercent(boostPercent, boostMultiplier)}%`}
              </Text>
            )}
          </View>
          <View className="flex-row items-center">
            <QuantityStepper testID="income-sheet-sojae" label="소재" chips={SOJAE_QUICK_ADDS} value={sojae.text} pristine={sojae.pristine} onChange={sojae.set} />
            <Text className="ml-2 shrink-0 text-xs text-text-muted">소재</Text>
          </View>
        </View>

        <HuntLootCells cells={cells} />

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <View className="-mb-1.5 flex-row items-baseline justify-end gap-1.5">
        <Text className="text-11 text-text-muted">획득 메소</Text>
        <Text className="text-11 text-text-muted" style={TABULAR_NUMS}>
          {meso === 0 ? '' : '약 '}
          {meso.toLocaleString()}
        </Text>
      </View>

      <AmountFigure value={total} unit="메소" testID="income-sheet-amount" approximate />
    </>
  )
}
