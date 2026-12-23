/**
 * 상세(읽기 모드)의 알림 · 반복 타일 둘의 브라우저 판. 켜져 있으면 주황 원 안 아이콘과 굵은 값, 꺼져 있으면 회색 원과 흐린 `없음` · `한 번만`
 */
import { formatLead } from '@maple-routine/core/features/party-appointments/draft'

import type { AppointmentSummaryTilesProps } from '../../../src/app/party-appointments/AppointmentSummaryTiles'
import { View } from '../../native'
import { BellIcon, RepeatIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'

export type { AppointmentSummaryTilesProps } from '../../../src/app/party-appointments/AppointmentSummaryTiles'

function Tile(props: { icon: typeof BellIcon; label: string; value: string; on: boolean }): React.JSX.Element {
  return (
    <View className="flex-1 flex-row items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5">
      <IconBadge icon={props.icon} size={32} tone={props.on ? 'primary' : 'muted'} />
      <View className="shrink">
        <Text className="text-xs text-text-muted">{props.label}</Text>
        <Text className={`text-sm ${props.on ? 'font-semibold text-text' : 'text-text-disabled'}`} numberOfLines={1}>
          {props.value}
        </Text>
      </View>
    </View>
  )
}

export function AppointmentSummaryTiles(props: AppointmentSummaryTilesProps): React.JSX.Element {
  return (
    <View className="flex-row gap-2 px-4">
      <Tile icon={BellIcon} label="알림" value={props.leadMinutes === null ? '없음' : formatLead(props.leadMinutes)} on={props.leadMinutes !== null} />
      <Tile
        icon={RepeatIcon}
        label="반복"
        value={props.timeEachWeek === true ? '매주 시간 정하기' : props.repeats ? `매주 ${props.weekday}요일` : '한 번만'}
        on={props.repeats || props.timeEachWeek === true}
      />
    </View>
  )
}
