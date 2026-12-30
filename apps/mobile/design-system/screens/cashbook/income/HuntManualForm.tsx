/**
 * 사냥 직접 입력 폼의 브라우저 판. 캐릭터 · 소재 · 획득 메소 · 솔 에르다 조각 · 어센틱코어 · 수수료 칸과 그 아래 합계를 그린다.
 *
 * 앱은 값을 core 폼 훅으로 들고, 조각 · 코어의 개수 · 가격 칸을 누르면 입력 카드를 연다. 브라우저 판은 고칠 기록의 값으로 시작해 캐릭터 · 소재 ·
 * 수수료만 바꾸고 카드를 열지 않는다. 코어 칸은 고른 캐릭터가 들어갈 수 있는 지역의 코어이고, 합계와 수수료는 앱과 같은 core 함수로 센다
 */
import { useState } from 'react'

import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { FRAGMENT_CELL_ID, type HuntLootCell } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { mesoBoostIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { huntCoresForLevel } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import { SOJAE_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { huntSaleFeeOf, huntTotalOf } from '@maple-routine/core/lib/cashbook/hunting-meso'
import { mesoTextOf, optionalMesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import { characterDecorOf, requiredCharacterOptions } from '../../../../src/app/cashbook/character-options'
import { imageUri } from '../../../image'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { AmountFigure } from '../../../parts/molecules/AmountFigure'
import { FeeRow } from '../../../parts/organisms/FeeRow'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, QuantityStepper, SelectRow } from '../sheet-fields'
import { useSaleFee, type IncomeFormProps } from './form-shared'
import { HuntLootCells } from './hunt-loot-cells'

function noop(): void {}

/** 브라우저 판이 안 쓰는 칸의 값. 치는 카드가 없고 최소 개수도 안 읽는다 */
const STILL = { setCount: noop, setPrice: noop, floor: undefined } as const

/**
 * 획득 메소를 사람이 친 사냥 기록의 폼
 * @example <HuntManualForm dateKey="2026-11-26" characters={characters} editing={record} mvpGrade="black" />
 */
export function HuntManualForm(props: IncomeFormProps & { readonly top?: React.ReactNode }): React.JSX.Element {
  const record = props.editing
  const detail = record.hunt?.mode === 'manual' ? record.hunt : null
  const [ocid, setOcid] = useState<string | null>(record.ocid)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)
  const sojae = useCountField(detail?.sojae)
  const typedMeso = detail?.typedMeso ?? record.mesoAmount ?? 0
  const loot = { fragments: detail?.fragments ?? 0, fragmentPrice: detail?.fragmentPrice ?? null, cores: detail?.cores ?? [] }
  const fee = useSaleFee(record, ocid, props.mvpGrade)
  const total = huntTotalOf(typedMeso, loot) - huntSaleFeeOf(loot, fee.percent)
  const level = props.characters.find((character) => character.ocid === ocid)?.level ?? null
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

  const potionIcon = mesoBoostIconOf('potion')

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

        <View className={FIELD_CELL_CLASS}>
          {potionIcon !== null && (
            <img src={imageUri(potionIcon)} alt="" aria-label="소재" className="h-6 w-6 shrink-0" style={{ objectFit: 'contain' }} />
          )}
          <View className="ml-auto flex-row items-center">
            <QuantityStepper
              testID="income-sheet-sojae"
              label="소재"
              chips={SOJAE_QUICK_ADDS}
              value={sojae.text}
              pristine={sojae.pristine}
              onChange={sojae.set}
            />
            <Text className="ml-2 shrink-0 text-xs text-text-muted">소재</Text>
          </View>
        </View>

        <FieldRow label="획득 메소">
          <AmountInput
            testID="income-sheet-hunt-meso"
            label="획득 메소"
            icon="meso"
            unit="메소"
            reading
            value={mesoTextOf(typedMeso)}
            onChange={noop}
          />
          <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
        </FieldRow>

        <HuntLootCells cells={cells} />

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <AmountFigure value={total} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
