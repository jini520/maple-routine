/**
 * 몬스터파크 핸즈 폼의 브라우저 판. 캐릭터 · 메소 획득량과 시간 · 솔 에르다 조각 · 어센틱코어 · 수수료 칸과 그 아래 획득 메소 · 합계를 그린다.
 *
 * 앱은 값을 core 폼 훅으로 들고, 조각 · 코어 칸을 누르면 입력 카드를 연다. 브라우저 판은 고칠 기록의 값으로 시작해 캐릭터 · 시간 · 수수료만
 * 바꾸고 카드를 열지 않는다. 코어 칸은 고른 캐릭터가 들어갈 수 있는 지역의 코어이고, 메소 · 합계 · 수수료는 앱과 같은 core 함수로 센다
 */
import { useState } from 'react'

import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { huntCoresForLevel } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import { HANDS_MESO_RATE_PERCENT, handsMesoOf, huntSaleFeeOf, huntTotalOf } from '@maple-routine/core/lib/cashbook/hunting-meso'
import { mesoTextOf, mesoValueOf, optionalMesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import { characterDecorOf, requiredCharacterOptions } from '../../../../src/app/cashbook/character-options'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { AmountFigure } from '../../../parts/molecules/AmountFigure'
import { FeeRow } from '../../../parts/organisms/FeeRow'
import { FIELD_CELL_CLASS, FieldCard, QuantityStepper, SelectRow } from '../sheet-fields'
import { useSaleFee, type IncomeFormProps } from './form-shared'
import { HuntLootCells } from './hunt-loot-cells'

function noop(): void {}

/** 브라우저 판이 안 쓰는 칸의 값. 치는 카드가 없고 최소 개수도 안 읽는다 */
const STILL = { setCount: noop, setPrice: noop, floor: undefined } as const

/** 메소 획득량 값 자리의 바닥 폭. 계산기 폼과 같다 */
const MESO_RATE_SLOT = { minWidth: 56 }

/**
 * 몬스터파크 핸즈로 적은 사냥 기록의 폼
 * @example <HuntHandsForm dateKey="2026-11-26" characters={characters} editing={record} mvpGrade="black" />
 */
export function HuntHandsForm(props: IncomeFormProps & { readonly top?: React.ReactNode }): React.JSX.Element {
  const record = props.editing
  const detail = record.hunt?.mode === 'hands' ? record.hunt : null
  const [ocid, setOcid] = useState<string | null>(record.ocid)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)
  const hours = useCountField(detail?.hours)
  const level = props.characters.find((character) => character.ocid === ocid)?.level ?? null
  const mesoRate = detail?.mesoRate ?? 0
  const loot = { fragments: detail?.fragments ?? 0, fragmentPrice: detail?.fragmentPrice ?? null, cores: detail?.cores ?? [] }
  const fee = useSaleFee(record, ocid, props.mvpGrade)
  const meso = handsMesoOf({ characterLevel: level, hours: mesoValueOf(hours.text), mesoRatePercent: mesoRate, earnedOn: props.dateKey })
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
    ...huntCoresForLevel(level).map((core) => {
      const typed = loot.cores.find((each) => each.itemId === core.itemId)
      return {
        id: core.itemId,
        name: core.name,
        iconAssetId: core.iconAssetId,
        countText: mesoTextOf(typed?.quantity ?? 0),
        priceText: optionalMesoTextOf(typed?.price ?? null),
        ...STILL,
      }
    }),
  ]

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

        <View className={`${FIELD_CELL_CLASS} justify-between`}>
          <Text className="shrink-0 text-xs text-text-muted">메소 획득량</Text>
          <View style={MESO_RATE_SLOT} className="flex-row items-center justify-end">
            {ocid !== null ? (
              // 캐릭터를 고르면 늘 치는 칸이다. 앱처럼 수 뒤에 흐린 `%` 가 선다.
              <View testID="income-sheet-meso-rate-input" className="flex-row items-baseline">
                <Text className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                  {mesoRate + HANDS_MESO_RATE_PERCENT}
                </Text>
                <Text className="ml-1.5 shrink-0 text-xs text-text-muted">%</Text>
              </View>
            ) : (
              <Text testID="income-sheet-meso-rate" className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                {`${mesoRate + HANDS_MESO_RATE_PERCENT}%`}
              </Text>
            )}
          </View>
          <View className="flex-row items-center">
            <QuantityStepper
              testID="income-sheet-hours"
              label="시간"
              value={hours.text}
              pristine={hours.pristine}
              onChange={hours.set}
            />
            <Text className="ml-2 shrink-0 text-xs text-text-muted">시간</Text>
          </View>
        </View>

        <HuntLootCells cells={cells} />

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <View className="-mb-1.5 flex-row items-baseline justify-end gap-1.5">
        <Text className="text-11 text-text-muted">획득 메소</Text>
        <Text testID="income-sheet-hunt-meso" className="text-11 text-text-muted" style={TABULAR_NUMS}>
          {meso === 0 ? '' : '약 '}
          {meso.toLocaleString()}
        </Text>
      </View>

      <AmountFigure value={total} unit="메소" testID="income-sheet-amount" approximate />
    </>
  )
}
