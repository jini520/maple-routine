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

import { Pressable, View } from '../../native'
import { ChevronLeftIcon } from '../../parts/atoms/Icon'
import { Segment } from '../../parts/molecules/Segment'
import { Text } from '../../parts/atoms/Text'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { CategoryPicker } from './CategoryPicker'
import { HuntCalculatorForm } from './income/HuntCalculatorForm'
import { HuntHandsForm } from './income/HuntHandsForm'
import { HuntManualForm } from './income/HuntManualForm'
import { ItemSaleForm } from './income/ItemSaleForm'
import { SaveRow, type IncomeFormProps, type SheetCharacter } from './income/form-shared'
import { FieldRow, SheetDateField } from './sheet-fields'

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
  /** 새 사냥 기록. `입력 방식` 줄이 고른 칸과 폼의 처음 값을 줄 기록, 계산기가 읽은 캐릭터 메획이다 */
  readonly newHunt?: { readonly mode: HuntMode; readonly record: IncomeRecord; readonly mesoRate: number }
  /** 서버 답을 기다리는 채로 그릴 조작. `save` 면 `수정` 에, `remove` 면 `삭제` 글자 자리에 스피너가 선다 */
  readonly waiting?: 'save' | 'remove'
  readonly onClose: () => void
}

/** `입력 방식` 줄의 칸. 앞에서부터 간편 입력 · 핸즈 · 직접 입력이다 */
const HUNT_MODES = ['간편 입력', '핸즈', '직접 입력'] as const
type HuntMode = (typeof HUNT_MODES)[number]

function noop(): void {}

/**
 * 수입 기록 시트
 * @example <IncomeSheet dateKey="2026-11-26" characters={characters} editing={HUNT_INCOME} mvpGrade="black" onClose={close} />
 */
export function IncomeSheet(props: IncomeSheetProps): React.JSX.Element {
  if (props.newHunt !== undefined) return <NewHuntSheet {...props} newHunt={props.newHunt} />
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
      footer={
        editing === undefined ? undefined : (
          <SaveRow editing canSave saving={props.waiting !== undefined} removing={props.waiting === 'remove'} onSave={noop} onDelete={noop} />
        )
      }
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
  if (editing.category === 'hunting' && editing.hunt?.mode === 'hands') return <HuntHandsForm {...props} />
  if (editing.category === 'hunting' && editing.hunt?.mode !== 'calculator') return <HuntManualForm {...props} />
  return null
}

/** 새 사냥 기록 시트. 머리의 되돌아가는 제목 · 날짜, 칸 판 첫 줄의 `입력 방식`, 고른 칸의 폼, 바닥의 `저장` 이다 */
function NewHuntSheet(props: IncomeSheetProps & { readonly newHunt: NonNullable<IncomeSheetProps['newHunt']> }): React.JSX.Element {
  const { mode, record, mesoRate } = props.newHunt
  const top = (
    <FieldRow label="입력 방식" testID="income-sheet-hunt-mode">
      <Segment size="sm" options={HUNT_MODES} selected={mode} onSelect={noop} />
    </FieldRow>
  )
  const form = { dateKey: props.dateKey, characters: props.characters, editing: record, mvpGrade: props.mvpGrade, top }
  return (
    <BottomSheet
      testId="income-sheet"
      onClose={props.onClose}
      label="수입 기록"
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Pressable role="button" aria-label="분류 다시 고르기" onPress={noop} className="-ml-1 shrink flex-row items-center gap-1">
            <ChevronLeftIcon className="h-5 w-5 shrink-0 text-text" strokeWidth={2} aria-hidden />
            <Text numberOfLines={1} className="shrink text-base font-bold text-text">
              사냥
            </Text>
          </Pressable>
          <SheetDateField dateKey={props.dateKey} testID="income-sheet-date" />
        </View>
      }
      footer={<SaveRow editing={false} canSave saving={false} onSave={noop} />}
    >
      <View className="gap-3 px-4">
        {mode === '간편 입력' ? (
          <HuntCalculatorForm {...form} mesoRate={mesoRate} />
        ) : mode === '핸즈' ? (
          <HuntHandsForm {...form} />
        ) : (
          <HuntManualForm {...form} />
        )}
      </View>
    </BottomSheet>
  )
}
