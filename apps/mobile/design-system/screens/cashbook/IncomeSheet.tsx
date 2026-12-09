/**
 * 수입 기록 시트의 브라우저 판. 고칠 기록이 없으면 분류 고르기 단계를, 있으면 그 분류의 폼과 머리의 날짜 · 바닥의 `수정` · `삭제` 줄을
 * 그린다.
 *
 * 앱은 분류를 고르면 그 분류의 새 기록 폼을 열고, 저장 · 삭제를 화면에 넘긴다. 브라우저 판은 연 단계를 고칠 기록(`editing`)이 정하는 멈춘
 * 장면이라 분류를 눌러도 단계가 바뀌지 않고, 바닥 줄은 눌러도 아무것도 안 한다. 폼은 사냥 직접 입력과 아이템 판매 둘만 그리고, 다른 분류의
 * 기록이면 본문이 빈다. 수수료 `자동` 의 등급은 앱이 저장소에서 읽는 값을 `mvpGrade` 로 받는다
 */
import {
  INCOME_CATEGORY_KEYS,
  incomeCategoryNameOf,
  incomePickerCategories,
} from '@maple-routine/core/lib/cashbook/categories'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { CategoryPicker } from './CategoryPicker'
import { HuntManualForm } from './income/HuntManualForm'
import { ItemSaleForm } from './income/ItemSaleForm'
import { SaveRow, type IncomeFormProps, type SheetCharacter } from './income/form-shared'
import { SheetDateField } from './sheet-fields'

export type { IncomeDraft } from './income/form-shared'

/** 수입 기록 시트가 받는 값 */
export interface IncomeSheetProps {
  /** 시트를 연 날. 머리의 날짜다 */
  readonly dateKey: string
  /** 고를 수 있는 캐릭터. 앱은 화면이 저장소에서 읽어 넘긴다 */
  readonly characters: readonly SheetCharacter[]
  /** 고칠 기록. 없으면 분류 고르기 단계가 열린다 */
  readonly editing?: IncomeRecord
  /** 캐릭터가 속한 메이플 ID 의 MVP 등급. 수수료 `자동` 이 이 등급의 요율을 세운다 */
  readonly mvpGrade: MvpGradeKey | null
  readonly onClose: () => void
}

function noop(): void {}

/**
 * 수입 기록 시트
 * @example <IncomeSheet dateKey="2026-11-26" characters={characters} editing={HUNT_INCOME} mvpGrade="black" onClose={close} />
 */
export function IncomeSheet(props: IncomeSheetProps): React.JSX.Element {
  const { editing } = props
  return (
    <BottomSheet
      testId="income-sheet"
      onClose={props.onClose}
      label="수입 기록"
      header={
        editing === undefined ? (
          <Text className="text-base font-bold text-text">수입 추가</Text>
        ) : (
          <View className="flex-row items-center justify-between gap-2">
            <Text testID="income-sheet-title" numberOfLines={1} className="shrink text-base font-bold text-text">
              {incomeCategoryNameOf(editing.category)}
            </Text>
            <SheetDateField dateKey={props.dateKey} testID="income-sheet-date" />
          </View>
        )
      }
      footer={editing === undefined ? undefined : <SaveRow editing canSave saving={false} onSave={noop} onDelete={noop} />}
    >
      {editing === undefined ? (
        <CategoryPicker categories={incomePickerCategories()} knownKeys={INCOME_CATEGORY_KEYS} testIdPrefix="income-sheet" onSelect={noop} />
      ) : (
        <View className="gap-3 px-4">
          <IncomeForm dateKey={props.dateKey} characters={props.characters} editing={editing} mvpGrade={props.mvpGrade} />
        </View>
      )}
    </BottomSheet>
  )
}

/** 고칠 기록의 분류에 맞는 폼. 계산기로 적은 사냥과 사냥 · 아이템 판매 밖의 분류는 그리지 않는다 */
function IncomeForm(props: IncomeFormProps): React.JSX.Element | null {
  const { editing } = props
  if (editing.category === 'item_sale') return <ItemSaleForm {...props} />
  if (editing.category === 'hunting' && editing.hunt?.mode !== 'calculator') return <HuntManualForm {...props} />
  return null
}
