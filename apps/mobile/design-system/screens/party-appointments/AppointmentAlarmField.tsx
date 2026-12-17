/**
 * 등록 시트 알림 칸의 브라우저 판. `알림` 체크 상자와 몇 분 전인지 고르는 알약 줄이고, 끄면 알약은 흐리게 막힌다. `직접` 의 휠
 * 팝오버는 열린 장면을 그리지 않아 옮기지 않는다
 */
import { LEAD_PRESETS, formatLead } from '@maple-routine/core/features/party-appointments/draft'

import type { AppointmentAlarmFieldProps } from '../../../src/app/party-appointments/AppointmentAlarmField'
import { Pressable, View } from '../../native'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { Text } from '../../parts/atoms/Text'

export type { AppointmentAlarmFieldProps } from '../../../src/app/party-appointments/AppointmentAlarmField'

function Pill(props: { label: string; selected: boolean; disabled: boolean; onPress: () => void }): React.JSX.Element {
  const on = props.selected && !props.disabled
  return (
    <Pressable
      role="button"
      aria-label={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      className={`rounded-full px-2.5 py-1 ${on ? 'bg-primary' : 'bg-surface-2'}${props.disabled ? ' opacity-50' : ''}`}
    >
      <Text className={`text-xs font-semibold ${on ? 'text-on-primary' : 'text-text-disabled'}`}>{props.label}</Text>
    </Pressable>
  )
}

export function AppointmentAlarmField(props: AppointmentAlarmFieldProps): React.JSX.Element {
  const isCustom = !LEAD_PRESETS.includes(props.leadMinutes)
  return (
    <View className="gap-2 px-4">
      <Pressable
        role="checkbox"
        aria-label="알림"
        onPress={() => props.onToggle(!props.alarmOn)}
        className="flex-row items-center gap-2 self-start py-1"
      >
        <CheckBox checked={props.alarmOn} />
        <Text className="text-sm font-semibold text-text">알림</Text>
      </Pressable>
      <View className="flex-row flex-wrap gap-1.5">
        {LEAD_PRESETS.map((lead) => (
          <Pill
            key={lead}
            label={formatLead(lead)}
            selected={props.leadMinutes === lead}
            disabled={!props.alarmOn}
            onPress={() => props.onChangeLead(lead)}
          />
        ))}
        <Pill
          label={isCustom ? `직접 · ${formatLead(props.leadMinutes)}` : '직접'}
          selected={isCustom}
          disabled={!props.alarmOn}
          onPress={() => undefined}
        />
      </View>
    </View>
  )
}
