/**
 * 사냥 직접 입력 폼의 브라우저 판. 캐릭터 · 소재 · 획득 메소 · 솔 에르다 조각 · 수수료 칸과 그 아래 합계를 그린다.
 *
 * 앱은 값을 core 폼 훅으로 들고, 조각 개수 · 가격 칸을 누르면 입력 카드를 연다. 브라우저 판은 고칠 기록의 값으로 시작해 캐릭터 · 소재 ·
 * 수수료만 바꾸고 카드를 열지 않는다. 합계와 조각 수수료는 앱과 같은 core 함수로 센다
 */
import { useState } from 'react'

import { useCountField } from '@maple-routine/core/features/cashbook/use-count-field'
import { mesoBoostIconOf, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { fragmentSaleFeeOf, huntTotalOf } from '@maple-routine/core/lib/cashbook/hunting-meso'
import { mesoTextOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import { characterDecorOf, requiredCharacterOptions } from '../../../../src/app/cashbook/character-options'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { imageUri } from '../../../image'
import { Pressable, View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { AmountFigure } from '../../../parts/molecules/AmountFigure'
import { FeeRow } from '../../../parts/organisms/FeeRow'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, QuantityStepper, SelectRow } from '../sheet-fields'
import { useSaleFee, type IncomeFormProps } from './form-shared'

function noop(): void {}

/**
 * 획득 메소를 사람이 친 사냥 기록의 폼
 * @example <HuntManualForm dateKey="2026-11-26" characters={characters} editing={record} mvpGrade="black" />
 */
export function HuntManualForm(props: IncomeFormProps): React.JSX.Element {
  const record = props.editing
  const detail = record.hunt?.mode === 'manual' ? record.hunt : null
  const [ocid, setOcid] = useState<string | null>(record.ocid)
  const sojae = useCountField(detail?.sojae)
  const typedMeso = detail?.typedMeso ?? record.mesoAmount ?? 0
  const fragments = detail?.fragments ?? 0
  const fragmentPrice = detail?.fragmentPrice ?? null
  const fee = useSaleFee(record, ocid, props.mvpGrade)
  const total = huntTotalOf(typedMeso, { fragments, fragmentPrice }) - fragmentSaleFeeOf({ fragments, fragmentPrice }, fee.percent)

  const fragmentIcon = solErdaFragmentIcon()
  const potionIcon = mesoBoostIconOf('potion')

  return (
    <>
      <FieldCard>
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder="캐릭터 선택"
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
              context="하나가 30분"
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

        <View className={FIELD_CELL_CLASS}>
          {fragmentIcon !== null && (
            <img
              src={imageUri(fragmentIcon)}
              alt=""
              aria-label="솔 에르다 조각"
              className="h-6 w-6 shrink-0"
              style={{ objectFit: 'contain' }}
            />
          )}
          <Pressable
            testID="income-sheet-fragments"
            role="button"
            aria-label="솔 에르다 조각"
            onPress={noop}
            className="shrink-0 flex-row items-baseline gap-1"
          >
            <Text
              className={`w-[52px] text-right text-sm ${fragments === 0 ? 'text-text-disabled' : 'font-semibold text-text'}`}
              style={TABULAR_NUMS}
            >
              {fragments.toLocaleString()}
            </Text>
            <Text className="text-xs text-text-muted">개</Text>
          </Pressable>
          <Pressable
            testID="income-sheet-fragment-price"
            role="button"
            aria-label="조각 가격"
            onPress={noop}
            className="ml-auto min-w-0 flex-1 flex-row items-baseline justify-end gap-1.5"
          >
            <Text
              numberOfLines={1}
              className={`shrink text-right text-sm ${fragmentPrice === null ? 'text-text-disabled' : 'font-semibold text-text'}`}
              style={TABULAR_NUMS}
            >
              {fragmentPrice === null ? '미입력 시 보관' : fragmentPrice.toLocaleString()}
            </Text>
            <Text className="shrink-0 text-xs text-text-muted">메소</Text>
          </Pressable>
        </View>

        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      <AmountFigure value={total} unit="메소" testID="income-sheet-amount" />
    </>
  )
}
