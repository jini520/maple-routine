/**
 * 수입 시트의 분류별 폼이 함께 쓰는 것의 브라우저 판. 조각 두 줄 · 저장과 삭제 줄 · 판매 수수료 상태를 둔다.
 *
 * 앱의 수수료 `자동` 은 등급 기록을 저장소에서 읽어 요율을 정한다. 브라우저 판은 그 등급을 `mvpGrade` 로 받고, 요율은 앱과 같은
 * core 등급 표에서 찾는다
 */
import { useState } from 'react'

import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import type { AutoFee } from '@maple-routine/core/features/mvp-grade/store'
import type { FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { auctionFeePercentOf, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

import type { FragmentFields as AppFragmentFields, SaveRow as AppSaveRow, SheetCharacter } from '../../../../src/app/cashbook/income/form-shared'
import { Pressable } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { SheetActionButton } from '../../../parts/organisms/BottomSheet'
import { AmountInput, FieldRow } from '../sheet-fields'

export type { IncomeDraft, SaveSlot, SheetCharacter } from '../../../../src/app/cashbook/income/form-shared'

/** 분류별 폼이 받는 것. 고칠 기록과, 앱이 저장소에서 읽는 수수료 등급이다 */
export interface IncomeFormProps {
  dateKey: string
  characters: readonly SheetCharacter[]
  /** 고칠 기록. 폼의 처음 값이 모두 여기서 온다 */
  editing: IncomeRecord
  /** 캐릭터가 속한 메이플 ID 의 MVP 등급. 수수료 `자동` 이 이 등급의 요율을 세운다. 모르면 `null` 이고 일반으로 센다 */
  mvpGrade: MvpGradeKey | null
}

/** `자동` 을 끄면 서는 수수료 조각 셋. 앱의 수수료 상태가 쓰는 보기와 같다 */
const FEE_OPTIONS = ['없음', '3%', '5%'] as const

type FeeOption = (typeof FEE_OPTIONS)[number]

function feeOptionOf(percent: FeePercent | null): FeeOption {
  return percent === null ? '없음' : (`${percent}%` as FeeOption)
}

function feePercentOf(option: FeeOption): FeePercent | null {
  return option === '없음' ? null : (Number(option.replace('%', '')) as FeePercent)
}

/**
 * 판매 수수료를 고르는 폼의 상태. 고칠 기록의 `자동` 여부와 요율로 시작한다
 * @returns `percent` 지금 뗄 요율 · `row` 수수료 줄에 그대로 넘기는 값
 * @example const fee = useSaleFee(props.editing, ocid, props.mvpGrade)
 */
export function useSaleFee(record: Pick<IncomeRecord, 'saleFeeAuto' | 'saleFeePercent'>, ocid: string | null, mvpGrade: MvpGradeKey | null) {
  const [auto, setAuto] = useState(record.saleFeeAuto)
  const [manual, setManual] = useState<FeePercent | null>(record.saleFeePercent)
  const autoFee: AutoFee | null = ocid === null ? null : { grade: mvpGrade ?? 'normal', percent: auctionFeePercentOf(mvpGrade) as FeePercent }
  return {
    percent: auto ? (autoFee?.percent ?? null) : manual,
    row: {
      auto,
      onAutoChange: (next: boolean) => {
        if (!next && autoFee !== null) setManual(autoFee.percent)
        setAuto(next)
      },
      autoFee,
      autoPlaceholder: ocid === null ? '캐릭터를 선택해 주세요' : undefined,
      options: FEE_OPTIONS,
      selected: feeOptionOf(manual),
      onSelect: (option: FeeOption) => setManual(feePercentOf(option)),
    },
  }
}

/**
 * 솔 에르다 조각 개수와 조각 가격 두 줄
 * @example <FragmentFields fragments="309" fragmentPrice="" onChangeFragments={setFragments} onChangeFragmentPrice={setPrice} />
 */
export function FragmentFields(props: Parameters<typeof AppFragmentFields>[0]): React.JSX.Element {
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
 * 저장 · 삭제 줄. 고치는 기록이면 주 버튼이 `수정` 이고 그 아래 버튼처럼 안 생긴 `삭제` 가 선다
 * @example <SaveRow editing canSave saving={false} onSave={save} onDelete={remove} />
 */
export function SaveRow(props: Parameters<typeof AppSaveRow>[0]): React.JSX.Element {
  return (
    <>
      <SheetActionButton label={props.editing ? '수정' : '저장'} disabled={!props.canSave || props.saving} onPress={props.onSave} />

      {props.editing && props.onDelete !== undefined && (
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
