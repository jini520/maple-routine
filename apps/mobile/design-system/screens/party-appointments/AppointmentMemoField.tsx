/**
 * 파티 스케줄 시트 메모 칸의 브라우저 판. 추가 · 수정에서는 공용 메모 칸이고, 상세에서는 메모 타일이며 메모가 없으면 칸째 없다
 */
import type { AppointmentMemoFieldProps } from '../../../src/app/party-appointments/AppointmentMemoField'
import { View } from '../../native'
import { StickyNoteIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { MemoField } from '../../parts/molecules/MemoField'

export type { AppointmentMemoFieldProps } from '../../../src/app/party-appointments/AppointmentMemoField'

export function AppointmentMemoField(props: AppointmentMemoFieldProps): React.JSX.Element | null {
  if (props.readOnly !== true) {
    return (
      <View className="px-4">
        <MemoField memo={props.memo} onPress={props.onPress} testID="appointment-memo" />
      </View>
    )
  }
  if (props.memo.trim() === '') return null
  return (
    <View className="px-4">
      <View className="gap-1 rounded-xl bg-surface px-3 pb-3 pt-2.5">
        <View className="flex-row items-center gap-1">
          <StickyNoteIcon className="h-3 w-3 text-text-muted" strokeWidth={2.2} aria-hidden />
          <Text className="text-xs text-text-muted">메모</Text>
        </View>
        <Text testID="appointment-memo-body" className="text-sm text-text">
          {props.memo}
        </Text>
      </View>
    </View>
  )
}
