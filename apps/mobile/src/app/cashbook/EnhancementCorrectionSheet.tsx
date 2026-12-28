/**
 * 펼친 강화 장비 칸의 보정 시트. 대리강화로 낸 금액(기댓값)을 치면 그 장비의 지출이 그 금액이 된다. 0 은 가계부에서 뺀 것이다.
 *
 * 칸 셋은 무엇을 고치는지(장비) · 앱이 매긴 금액 · 칠 값이다. 날짜는 강화한 날이라 바꿀 수 없다.
 */
import { useState } from 'react'
import { Image, View } from 'react-native'

import { Text } from '../../components/atoms'
import { AmountFigure } from '../../components/molecules/AmountFigure/AmountFigure'
import { DateSelect } from '../../components/molecules/DateSelect/DateSelect'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { enhancedItemFactsOf } from '@maple-routine/core/features/cashbook/day-rows'
import {
  saveEnhancedItemCorrection,
  useEnhancementCorrectionForm,
} from '@maple-routine/core/features/cashbook/enhancement-correction'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import type { EnhancedItem } from '@maple-routine/core/features/cashbook/records'
import { enhancedItemIconOf } from '@maple-routine/core/features/cashbook/row-icon'
import { AmountInput, FIELD_CELL_CLASS, FieldCard, FieldRow } from './sheet-fields'
import { SaveRow } from './spend/form-shared'

/**
 * @example <EnhancementCorrectionSheet item={item} dateKey={selectedDateKey} onClose={close} />
 */
export function EnhancementCorrectionSheet(props: {
  item: EnhancedItem
  /** 강화한 날 */
  dateKey: string
  onClose: () => void
}): React.JSX.Element {
  const { item } = props
  const form = useEnhancementCorrectionForm(item)
  /** 서버 답을 기다리는 조작. `remove` 는 보정을 지우는 `삭제` */
  const [waiting, setWaiting] = useState<'save' | 'remove' | null>(null)
  const facts = enhancedItemFactsOf(item)
  const icon = enhancedItemIconOf(item)

  // 실패하면 토스트는 저장 함수가 띄우고, 시트는 친 값을 든 채 남는다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다.
  async function save(correctedCostMeso: number | null): Promise<void> {
    if (waiting !== null) return
    setWaiting(correctedCostMeso === null ? 'remove' : 'save')
    try {
      await saveEnhancedItemCorrection(item, correctedCostMeso)
    } catch (error) {
      if (!isSaveRejected(error)) {
        setWaiting(null)
        return
      }
    }
    props.onClose()
  }

  return (
    <BottomSheet
      testId="enhancement-correction-sheet"
      label="강화 비용 보정"
      onClose={props.onClose}
      closeDisabled={waiting !== null}
      header={
        <View className="flex-row items-center justify-between gap-2">
          <Text numberOfLines={1} className="shrink text-base font-bold text-text">
            강화 비용 보정
          </Text>
          <DateSelect dateKey={props.dateKey} label="강화한 날" readOnly />
        </View>
      }
      footer={
        <SaveRow
          editing={form.editing}
          canSave={form.canSave}
          saving={waiting !== null}
          removing={waiting === 'remove'}
          onSave={() => void save(form.correctedCostMeso)}
          onDelete={form.editing ? () => void save(null) : undefined}
        />
      }
    >
      <View className="gap-3 px-4">
        <FieldCard>
          <View testID="enhancement-correction-item" className={FIELD_CELL_CLASS}>
            {icon !== null && <Image source={icon} className="h-6 w-6 shrink-0" resizeMode="contain" aria-hidden />}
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

          <FieldRow label="API 금액" testID="enhancement-correction-api">
            <Text className="text-right text-sm font-semibold text-text" style={TABULAR_NUMS}>
              {item.apiCostMeso.toLocaleString()}
            </Text>
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
          </FieldRow>

          <FieldRow label="기댓값">
            <AmountInput
              testID="enhancement-correction-expected"
              label="기댓값"
              context={item.targetItem}
              icon="meso"
              unit="메소"
              reading
              optional
              value={form.typedText}
              onChange={form.setTypedText}
            />
            <Text className="ml-1.5 shrink-0 text-xs text-text-muted">메소</Text>
          </FieldRow>
        </FieldCard>

        <AmountFigure value={form.figureMeso} unit="메소" testID="enhancement-correction-amount" />
      </View>
    </BottomSheet>
  )
}
