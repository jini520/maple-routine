/**
 * 수입 시트의 분류별 폼이 함께 쓰는 것.
 *
 * 분류마다 폼이 따로 서지만 캐릭터를 고르는 줄과 저장·삭제 줄은 전부 똑같다. 여러 벌로 갈리면
 * 한쪽만 고쳐지는 자리가 생기므로 한 벌만 둔다. 조각 두 줄도 사냥 폼 둘이 나눠 쓴다.
 */
import { SheetActionButton } from '../../../components/organisms/BottomSheet/SheetActionButton'
import { Pressable } from 'react-native'

import { Text } from '../../../components/atoms'
import { AmountInput, FieldRow } from '../sheet-fields'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import type { IncomeDraft } from '@maple-routine/core/features/cashbook/records'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

export type { IncomeDraft }

/** 고를 수 있는 캐릭터. `level` 은 사냥 계산기와 사냥 캐릭터 드롭다운이, `worldKey` 는 드롭다운의 월드 엠블럼이 쓴다. */
export interface SheetCharacter {
  ocid: string
  name: string
  level: number | null
  worldKey: string | null
}

/** 저장 줄이 그리는 값과 누를 때 부를 것. 시트가 이것을 받아 바닥에 세운다. */
export interface SaveSlot {
  editing: boolean
  canSave: boolean
  saving: boolean
  onSave: () => void
  onDelete?: () => void
}

/** 분류별 폼이 **전부 받는 것**. 한 분류에만 필요한 것은 각 폼이 따로 받는다. */
export interface IncomeFormProps {
  /** 저장 줄을 시트 바닥으로 올리는 손잡이. 폼이 값을 정하고 자리는 시트가 준다. */
  setSave: (slot: SaveSlot) => void
  dateKey: string
  characters: readonly SheetCharacter[]
  /** 캐릭터 뒤에 서는 메이플 ID 보기. 메이플 ID 를 고를 수 없는 분류는 시트가 빈 배열을 준다. */
  accounts: readonly SheetAccount[]
  /** 있으면 **수정 모드**다. */
  editing?: IncomeRecord
  onDelete?: () => void | Promise<void>
  /** 던지면 **안 닫는다**. 친 것을 잃지 않는다. */
  onSave: (draft: IncomeDraft) => void | Promise<void>
  onClose: () => void
}

/**
 * 솔 에르다 조각 두 줄. 사냥 폼 둘이 함께 쓴다.
 *
 * 계산기든 수동이든 조각은 사용자가 직접 넣는 값이라 갈릴 이유가 없다. 스테퍼가 아니라 치는
 * 칸인 것은 30분에 10개 내외라 8소재면 80개가 넘어서다.
 */
export function FragmentFields(props: {
  fragments: string
  fragmentPrice: string
  onChangeFragments: (next: string) => void
  onChangeFragmentPrice: (next: string) => void
}): React.JSX.Element {
  return (
    <>
      <FieldRow label="솔 에르다 조각">
        <AmountInput
          testID="income-sheet-fragments"
          label="조각 개수"
          context="솔 에르다 조각"
          icon="fragment"
          unit="개"
          chips={COUNT_QUICK_ADDS}
          value={props.fragments}
          onChange={props.onChangeFragments}
        />
        <Text className="ml-1.5 shrink-0 text-xs text-text-muted">개</Text>
      </FieldRow>

      <FieldRow label="조각 가격">
        {/*
          빈 칸과 0 이 뜻이 다른 칸이다. 빈 칸은 안 판 조각이라 보관에 들고 0 은 0 메소에 판
          것이다. 그래서 정리를 부품에 안 맡기고 여기서 한다.
        */}
        <AmountInput
          testID="income-sheet-fragment-price"
          label="조각 가격"
          context="솔 에르다 조각 · 개당"
          icon="meso"
          unit="메소"
          reading
          chips={FRAGMENT_PRICE_QUICK_ADDS}
          placeholder="미입력 시 보관"
          value={props.fragmentPrice}
          onChange={props.onChangeFragmentPrice}
        />
        <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
      </FieldRow>
    </>
  )
}

/**
 * 저장 · 삭제 줄. 큰 숫자 **바로 아래**다.
 *
 * 삭제는 **버튼처럼 안 생겼다**. 이미 두 번 눌러야 여기까지 온다.
 */
export function SaveRow(props: {
  editing: boolean
  canSave: boolean
  saving: boolean
  onSave: () => void
  onDelete?: () => void
}): React.JSX.Element {
  return (
    <>
      <SheetActionButton
        label={props.editing ? '수정' : '저장'}
        disabled={!props.canSave || props.saving}
        onPress={props.onSave}
      />

      {props.editing && props.onDelete !== undefined && (
        // (`&& ( … )` 안은 JS 표현식 자리라 `{/* */}` 이 아니라 `//` 다.)
        <Pressable
          role="button"
          aria-label="삭제"
          testID="income-sheet-delete"
          disabled={props.saving}
          onPress={props.onDelete}
          className="items-center py-2"
        >
          <Text className="text-xs font-semibold text-error-ink">삭제</Text>
        </Pressable>
      )}
    </>
  )
}
