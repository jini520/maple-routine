/**
 * 몬스터파크 핸즈 폼. 쓴 시간만큼 앱이 메소를 센다.
 *
 * 핸즈는 필드 레벨이 캐릭터 레벨을 따르므로 사냥터를 고르지 않는다. 그래서 지역 · 사냥터 · 사냥 효율 · 소비 줄이 안 선다.
 * 소형 재물 획득의 비약과 유니온의 부는 핸즈에 걸리지 않는다. 메소 획득량 줄은 캐릭터 메획에 핸즈 혜택을 더한 값이고, 그 오른쪽에
 * 계산기의 소재 자리에 시간 스테퍼가 선다.
 *
 * 값과 저장할 기록은 웹의 창과 같은 core `features/cashbook/hunt-hands-form` 이 내고, 이 파일은 카드를 열고 줄을 그린다.
 */
import { View } from 'react-native'

import { CellButton, PressableCell, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import type { HuntFloorLoaders } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useHuntHandsForm } from '@maple-routine/core/features/cashbook/hunt-hands-form'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { closeInputCard, openInputCard } from '@maple-routine/core/features/input-card/store'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { FIELD_CELL_CLASS, FieldCard, QuantityStepper, SelectRow } from '../sheet-fields'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { HuntLootCells } from './hunt-loot-cells'

/** 메소 획득량 값 자리의 바닥 폭. 계산기 폼과 같다. `0%` 와 `258%` 의 글자 폭 차이가 스테퍼를 밀지 않게 */
const MESO_RATE_SLOT = { minWidth: 56 }

export function HuntHandsForm(
  props: IncomeFormProps & HuntFloorLoaders & {
    /** 캐릭터의 메소 획득량을 읽어 오는 함수. 폼은 `nexon/` 도 `storage/` 도 모른다. */
    loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
    /** 캐릭터별 친 메소 획득량. 계산기와 같은 값이다. 화면이 읽어서 넘긴다. */
    typedMesoRates: TypedMesoRates
    /** 칸 판 첫 줄. 시트의 `입력 방식` 줄이다 */
    top?: React.ReactNode
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useHuntHandsForm(props.editing, props)
  const { ocid, selectCharacter, mesoRate, appliedRate, fragment, huntMeso, total } = form
  const { text: hoursText, pristine: hoursPristine, set: setHoursText } = form.hours
  const { fee } = fragment
  const { saving, removing, submit, remove } = useSheetSubmit(props)
  const characterPlaceholder = useCharacterPlaceholder(props.characters.length)

  /** 캐릭터 메획을 카드로 받는다. 계산기 폼과 같은 카드다. 치는 값은 캐릭터 메획이고 줄에는 혜택을 더한 값이 선다 */
  function editMesoRate(): void {
    openInputCard({
      label: '메소 획득량',
      unit: '%',
      chips: COUNT_QUICK_ADDS,
      value: mesoRate.text,
      onConfirm: mesoRate.set,
      // 카드를 먼저 닫는다. 연 채로 수만 바꾸면 그다음 `입력` 이 그 수를 친 값으로 남긴다.
      headAction: {
        label: '인게임 데이터와 동기화',
        onPress: () => {
          closeInputCard()
          mesoRate.sync()
        },
      },
    })
  }

  useSaveSlot(props.setSave, {
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => void submit(form.draft, form.sheet),
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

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
          onSelect={selectCharacter}
          decorOf={characterDecorOf(props.characters, { level: true })}
        />

        {/* 계산기의 메소 획득량 · 소재 줄과 같은 자리 · 같은 모양이다. 소재 자리에 시간이 선다. */}
        <PressableCell testID="income-sheet-meso-line" className={`${FIELD_CELL_CLASS} justify-between`}>
          <Text className="shrink-0 text-xs text-text-muted">메소 획득량</Text>
          <View testID="income-sheet-meso-rate-slot" style={MESO_RATE_SLOT} className="flex-row items-center justify-end">
            {ocid !== null && !mesoRate.loading ? (
              <CellButton
                testID="income-sheet-meso-rate-input"
                role="button"
                aria-label="메소 획득량"
                onPress={editMesoRate}
                className="flex-row items-baseline"
              >
                <Text className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                  {appliedRate}
                </Text>
                <Text className="ml-1.5 shrink-0 text-xs text-text-muted">%</Text>
              </CellButton>
            ) : (
              <Text testID="income-sheet-meso-rate" className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
                {mesoRate.loading ? '…' : `${appliedRate}%`}
              </Text>
            )}
          </View>
          <View className="flex-row items-center">
            {/* 빈 칸은 메소가 0 이라 저장이 꺼진다. */}
            <QuantityStepper
              testID="income-sheet-hours"
              label="시간"
              value={hoursText}
              pristine={hoursPristine}
              onChange={setHoursText}
            />
            <Text className="ml-2 shrink-0 text-xs text-text-muted">시간</Text>
          </View>
        </PressableCell>

        {/* 지역을 고르지 않으므로 캐릭터가 들어갈 수 있는 지역의 코어가 모두 선다. */}
        <HuntLootCells cells={fragment.cells} />

        {/* 조각 · 코어 가격을 안 적어도 선다. 비면 판 것이 없어 떼는 돈이 0 이다. */}
        <FeeRow testID="income-sheet-fee" label="수수료" {...fee.row} />
      </FieldCard>

      {/* 계산기와 같다. 레벨 · 마릿수 · 시간으로 미리 세어 둔 값이라 `약` 을 붙인다. */}
      <View className="-mb-1.5 flex-row items-baseline justify-end gap-1.5">
        <Text className="text-11 text-text-muted">획득 메소</Text>
        <Text testID="income-sheet-hunt-meso" className="text-11 text-text-muted" style={TABULAR_NUMS}>
          {huntMeso === 0 ? '' : '약 '}
          {huntMeso.toLocaleString()}
        </Text>
      </View>

      <AmountFigure value={total} unit="메소" testID="income-sheet-amount" approximate />
    </>
  )
}
