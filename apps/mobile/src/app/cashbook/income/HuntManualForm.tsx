/**
 * 사냥 수동 입력 폼. 획득 메소를 사람이 친다.
 *
 * 계산기(`HuntCalculatorForm`)는 사냥터 하나에 머무는 것을 전제하고 그 사냥터가 참조표 408개
 * 안에 있어야 한다. 그 밖의 사냥은 앱이 셀 근거가 없어 여기서 받는다. 그래서 지역·사냥터·사냥
 * 효율·메소 획득량 네 줄이 안 선다. 소재는 계산기와 같은 스테퍼로 받는다. 하루 목록과 통계가 계산기 기록과
 * 같은 소재로 센다.
 *
 * 계산기 도입 전에 적힌 사냥 행도 이 폼으로 연다. 그 행은 조각이 없어 합계가 곧 획득 메소이므로
 * 지어내는 값이 하나도 없다.
 *
 * 어느 폼이 서는지는 `IncomeSheet` 가 정하고 수정 중에는 안 바뀐다.
 */
import { Image, Pressable, View } from 'react-native'

import { acceptMesoText, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { mesoBoostIconOf, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { FeeRow } from '../../../components/organisms/FeeRow/FeeRow'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { characterDecorOf, requiredCharacterOptions } from '../character-options'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow, QuantityStepper, SelectRow } from '../sheet-fields'
import { openInputCard } from '@maple-routine/core/features/input-card/store'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { type IncomeFormProps } from './form-shared'
import { useSaveSlot } from './form-slots'
import { fragmentCountContextOf, type LoadHuntFragmentFloor } from '@maple-routine/core/features/cashbook/hunt-fragments'
import { useHuntManualForm } from '@maple-routine/core/features/cashbook/hunt-manual-form'
import { useSheetSubmit } from '@maple-routine/core/features/cashbook/use-sheet-submit'

export function HuntManualForm(
  props: IncomeFormProps & {
    /** 수정으로 연 기록의 조각 최소 개수 조회. 조각 개수 카드가 쓴다 */
    loadHuntFragmentFloor: LoadHuntFragmentFloor
  },
): React.JSX.Element {
  const editing = props.editing !== undefined
  // 값 · 저장할 기록은 웹의 창과 같은 core 훅이 낸다.
  const form = useHuntManualForm(props.editing, { dateKey: props.dateKey, loadHuntFragmentFloor: props.loadHuntFragmentFloor })
  const { ocid, setOcid, typedMesoText, setTypedMesoText, fragment, total } = form
  const { text: sojaeText, pristine: sojaePristine, set: setSojaeText } = form.sojae
  const { fragmentsText, fragmentPriceText, floor: fragmentFloor, fee } = fragment
  const { saving, submit, remove } = useSheetSubmit(props)

  /** 조각 줄의 그림. 계산기와 같은 파일을 본다. */
  const fragmentIcon = solErdaFragmentIcon()
  /** 소재 줄의 그림. 1소재가 이 비약 하나를 쓴다. */
  const potionIcon = mesoBoostIconOf('potion')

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
        {/*
          계산에 안 들고 **기록을 누구에게 붙일지**만 정한다. 조각 보관이 캐릭터별이라 `선택 안함` 이
          없다. 고르는 자리의 모양은 계산기와 같다. 자리표시자가 이름을 말하고 고른 것은 알약이 된다.
          단계가 하나라 알약도 하나다.
        */}
        <SelectRow
          testID="income-sheet-chain"
          label="캐릭터"
          placeholder="캐릭터 선택"
          options={requiredCharacterOptions(props.characters)}
          selected={ocid}
          onSelect={setOcid}
          decorOf={characterDecorOf(props.characters, { level: true })}
        />

        {/*
          캐릭터 줄 바로 아래다(사용자 선택 2026-11-30). 조각 줄처럼 이름은 그림이 지고, 스테퍼와 단위는 계산기의 메소 획득량
          줄 오른쪽 그대로 줄 끝에 붙는다. 그림은 통계 사냥 수입 카드의 소재 줄과 같은 소형 재물 획득의 비약이다.
        */}
        <View className={FIELD_CELL_CLASS}>
          {potionIcon !== null && (
            // (`&& ( … )` 안은 JS 표현식 자리라 `{/* */}` 이 아니라 `//` 다.)
            <Image source={potionIcon} className="h-6 w-6 shrink-0" resizeMode="contain" aria-label="소재" />
          )}
          <View className="ml-auto flex-row items-center">
            {/* 빈 칸은 저장이 꺼진다. 0 소재를 돌았다는 말은 성립하지 않는다. */}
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

        {/* 계산기에서는 앱이 세어 못 치는 줄이다. 여기서는 그 줄이 치는 칸이 된다. 같은 자리·
            같은 라벨이라 두 폼을 오갈 때 눈이 안 미끄러진다. */}
        <FieldRow label="획득 메소">
          <AmountInput
            testID="income-sheet-hunt-meso"
            label="획득 메소"
            icon="meso"
            unit="메소"
            reading
            value={typedMesoText}
            onChange={setTypedMesoText}
          />
          <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
        </FieldRow>

        {/* 계산기와 같은 줄이다. 이름은 그림이 지고 개수와 가격이 한 줄에 선다. */}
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
          <Pressable
            testID="income-sheet-fragments"
            role="button"
            aria-label="솔 에르다 조각"
            onPress={() =>
              openInputCard({
                label: '조각 개수',
                context: fragmentCountContextOf(fragmentFloor),
                ...(fragmentFloor === undefined ? {} : { min: fragmentFloor }),
                icon: 'fragment',
                unit: '개',
                chips: COUNT_QUICK_ADDS,
                value: fragmentsText,
                onConfirm: (next) => fragment.setFragments(acceptMesoText(fragmentsText, next)),
              })
            }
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
            onPress={() =>
              openInputCard({
                label: '조각 가격',
                context: '솔 에르다 조각 · 개당',
                icon: 'meso',
                unit: '메소',
                reading: true,
                chips: FRAGMENT_PRICE_QUICK_ADDS,
                placeholder: '미입력 시 보관',
                value: fragmentPriceText,
                // 0 을 빈 칸으로 접지 않는다. 빈 칸은 보관이고 0 은 0 메소에 판 것이다.
                onConfirm: (next) => fragment.setFragmentPrice(acceptMesoText(fragmentPriceText, next)),
              })
            }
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

      <AmountFigure
        // 큰 숫자는 여기서도 합계다. 사람이 치는 것은 획득 메소이지 합계가 아니라, 앱이 센
        // 값을 사람이 덮어쓰지 않는다는 규칙이 그대로 산다.
        value={total}
        unit="메소"
        testID="income-sheet-amount"
        // `≈` 를 안 붙인다. 그 표식은 미리 세어 둔 값이라는 뜻인데 이 메소는 사용자가 실제로
        // 본 값이다. 양쪽에 다 붙이면 표식이 아무것도 안 가른다.
      />

    </>
  )
}
