/**
 * 강화 비용 보정 시트의 브라우저 판. 장비 칸 · `API 금액` · `기댓값` 과 큰 숫자, 바닥의 `저장`(보정한 칸이면 `수정` · `삭제`)을 그린다.
 *
 * 앱은 기댓값 칸을 누르면 입력 카드를 열고 저장하면 합계 줄에 적는다. 브라우저 판은 받은 장비의 값으로 시작한 멈춘 장면이라 카드를 열지
 * 않고 적지 않는다. 폼 상태는 앱과 같은 core 훅이다
 */
import { enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import { useEnhancementCorrectionForm } from '@maple-routine/core/features/cashbook/enhancement-correction'
import type { EnhancedItem } from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf } from '@maple-routine/core/features/cashbook/row-icon'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { AmountFigure } from '../../parts/molecules/AmountFigure'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { SaveRow } from './income/form-shared'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow } from './sheet-fields'

function noop(): void {}

/**
 * 펼친 강화 장비 칸의 보정 시트
 * @example <EnhancementCorrectionSheet item={item} dateKey="2026-11-26" onClose={close} />
 */
export function EnhancementCorrectionSheet(props: { item: EnhancedItem; dateKey: string; onClose: () => void }): React.JSX.Element {
  const { item } = props
  const form = useEnhancementCorrectionForm(item)
  const facts = enhancedItemFactsOf(item)
  const icon = enhancedItemIconOf(item)
  return (
    <BottomSheet
      testId="enhancement-correction-sheet"
      label="강화 비용 보정"
      onClose={props.onClose}
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Text numberOfLines={1} className="shrink text-base font-bold text-text">
            강화 비용 보정
          </Text>
          <DateSelect dateKey={props.dateKey} label="강화한 날" readOnly />
        </View>
      }
      footer={<SaveRow editing={form.editing} canSave={form.canSave} saving={false} onSave={noop} onDelete={form.editing ? noop : undefined} />}
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <View className={FIELD_CELL_CLASS}>
            {icon !== null && <img src={imageUri(icon)} alt="" className="h-6 w-6 shrink-0" style={{ objectFit: 'contain' }} />}
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-sm font-semibold text-text">
                {item.targetItem}
              </Text>
              <View className="flex-row gap-2">
                {facts.stars !== null && (
                  <Text numberOfLines={1} className="text-11 text-text-muted" style={TABULAR_NUMS}>
                    {facts.stars}
                  </Text>
                )}
                <Text numberOfLines={1} className="text-11 text-text-disabled" style={TABULAR_NUMS}>
                  {facts.count}
                </Text>
              </View>
            </View>
          </View>

          <FieldRow label="API 금액">
            <Text className="text-right text-sm font-semibold text-text" style={TABULAR_NUMS}>
              {item.apiCostMeso.toLocaleString()}
            </Text>
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
          </FieldRow>

          <FieldRow label="기댓값">
            <AmountInput testID="enhancement-correction-expected" label="기댓값" optional value={form.typedText} onChange={noop} />
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
          </FieldRow>
        </FieldCard>

        <AmountFigure value={form.figureMeso} unit="메소" testID="enhancement-correction-amount" />
      </View>
    </BottomSheet>
  )
}
