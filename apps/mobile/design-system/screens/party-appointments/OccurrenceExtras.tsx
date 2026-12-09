/**
 * 회차의 알림 · 반복 줄의 브라우저 판. 파티 스케줄의 회차 카드와 today 의 다음 파티 스케줄 위젯이 시각 줄에 이어 쓰는 부품
 */
import { formatLead } from '@maple-routine/core/features/party-appointments/draft'

import { View } from '../../native'
import { BellIcon, RepeatIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'

/** 알림 · 반복. 둘 다 없으면 아무것도 안 그린다 */
export function OccurrenceExtras(props: { leadMinutes: number | null; repeats: boolean }): React.JSX.Element | null {
  const hasAlarm = props.leadMinutes !== null
  if (!hasAlarm && !props.repeats) return null
  return (
    <View className="flex-row gap-2.5">
      {hasAlarm && (
        <View className="flex-row items-center gap-1">
          <BellIcon className="h-3 w-3 text-primary-ink" strokeWidth={2.2} aria-hidden />
          <Text className="text-11 text-primary-ink">{formatLead(props.leadMinutes ?? 0)}</Text>
        </View>
      )}
      {props.repeats && (
        <View className="flex-row items-center gap-1">
          <RepeatIcon className="h-3 w-3 text-text-muted" strokeWidth={2.2} aria-hidden />
          <Text className="text-11 text-text-muted">매주</Text>
        </View>
      )}
    </View>
  )
}
