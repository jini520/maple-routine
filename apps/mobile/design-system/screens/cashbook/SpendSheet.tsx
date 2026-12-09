/**
 * 지출 기록 시트의 브라우저 판. `지출 추가` 제목과 분류 고르기 단계를 그린다.
 *
 * 앱은 분류를 고르면 그 분류의 폼을 같은 시트에 연다. 브라우저 판은 분류 고르기 단계의 멈춘 장면이라 분류를 눌러도 단계가 바뀌지 않는다.
 * 고르기 단계에는 바닥 줄이 없다
 */
import { SPEND_CATEGORY_KEYS, spendCategories } from '@maple-routine/core/lib/cashbook/categories'

import { Text } from '../../parts/atoms/Text'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { CategoryPicker } from './CategoryPicker'

export type { SpendDraft } from '../../../src/app/cashbook/SpendSheet'

/** 지출 기록 시트가 받는 값 */
export interface SpendSheetProps {
  readonly onClose: () => void
}

function noop(): void {}

/**
 * 지출 기록 시트의 분류 고르기 단계
 * @example <SpendSheet onClose={close} />
 */
export function SpendSheet(props: SpendSheetProps): React.JSX.Element {
  return (
    <BottomSheet
      testId="spend-sheet"
      label="지출 기록"
      onClose={props.onClose}
      header={<Text className="text-base font-bold text-text">지출 추가</Text>}
    >
      <CategoryPicker categories={spendCategories()} knownKeys={SPEND_CATEGORY_KEYS} testIdPrefix="spend-sheet" onSelect={noop} />
    </BottomSheet>
  )
}
