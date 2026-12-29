/**
 * 등록 시트 맨 위 날짜 · 시작 · 종료 타일 셋의 브라우저 판. 종료가 시작보다 이르면 다음 날이라 날짜 칸이 이틀을 적고, 반복 약속을 요일로
 * 고를 때는 날짜 타일 대신 요일 타일이 선다. 추가 · 수정은 바꿀 수 있는 값을 주황과 `⌄` 로 쓰고, 읽기 모드는 검은 값에 `⌄` 가 없다.
 * 태블릿은 시작 · 종료가 날짜 타일 오른쪽에 나란히, 요일 타일 오른쪽에는 위아래로 선다. 달력 · 시각 팝오버는 열린 장면을 그리지 않아
 * 옮기지 않는다
 */
import { formatClock, weekdayOf } from '@maple-routine/core/features/party-appointments/draft'
import { WEEKDAY_LABELS, shiftDateKey } from '@maple-routine/core/lib/calendar'

import type { AppointmentTimeBandProps } from '../../../src/app/party-appointments/AppointmentTimeBand'
import { timeColumnWidthPx } from '../../../src/app/party-appointments/time-band-layout'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { CalendarIcon, ClockIcon, FlagIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'
import { SelectChevron } from '../../parts/organisms/SelectField'
import { AppointmentWeekdayTile } from './AppointmentWeekdayTile'

export type { AppointmentTimeBandProps } from '../../../src/app/party-appointments/AppointmentTimeBand'

interface ValueTone {
  invalid: boolean
  muted: boolean
  readOnly: boolean
}

/** 값 글자색. 틀린 종료의 빨강과 지난 주의 흐림이 바꿀 수 있음의 주황보다 앞선다 */
function valueColor(tone: ValueTone): string {
  if (tone.invalid) return 'text-error-ink'
  if (tone.muted) return 'text-text-disabled'
  return tone.readOnly ? 'text-text' : 'text-primary-ink'
}

/** 날짜 하나. `toDateKey` 가 있으면 `~ 그 날` 까지 같은 색으로 이어 적는다 */
function DateText(props: { dateKey: string; toDateKey?: string } & ValueTone): React.JSX.Element {
  const weekdayColor = props.invalid || props.muted || !props.readOnly ? valueColor(props) : 'text-text-muted'
  const day = (dateKey: string): React.JSX.Element => {
    const date = new Date(`${dateKey}T00:00:00Z`)
    return (
      <>
        {date.getUTCMonth() + 1}/{date.getUTCDate()}
        <Text className={`text-xs font-normal ${weekdayColor}`}> ({WEEKDAY_LABELS[date.getUTCDay()]})</Text>
      </>
    )
  }
  return (
    <Text className={`text-sm font-semibold ${valueColor(props)}`} style={TABULAR_NUMS}>
      {day(props.dateKey)}
      {props.toDateKey !== undefined && (
        <>
          {' ~ '}
          {day(props.toDateKey)}
        </>
      )}
    </Text>
  )
}

function Tile(
  props: ValueTone & {
    label: string
    name: string
    icon: typeof CalendarIcon
    disabled: boolean
    iconMuted: boolean
    /** 세로로 쌓는 타일. `flex-1` 이면 높이가 0 으로 접혀 남는 높이만 나눠 갖는다 */
    stacked?: boolean
    children: React.ReactNode
  },
): React.JSX.Element {
  return (
    <Pressable
      role="button"
      aria-label={props.name}
      disabled={props.readOnly || props.disabled}
      onPress={() => undefined}
      className={`${props.stacked === true ? 'grow' : 'flex-1'} flex-row items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5`}
    >
      <IconBadge icon={props.icon} size={32} tone={props.iconMuted ? 'muted' : 'primary'} />
      <View className="shrink">
        <Text className="text-xs text-text-muted">{props.label}</Text>
        <View className="flex-row items-center gap-0.5">
          {props.children}
          {!props.readOnly && <SelectChevron open={false} className={valueColor(props)} />}
        </View>
      </View>
    </Pressable>
  )
}

export function AppointmentTimeBand(props: AppointmentTimeBandProps): React.JSX.Element {
  const nextDateKey = shiftDateKey(props.startDateKey, 1)
  const endsNextDay = props.endMinutes < props.startMinutes
  const readOnly = props.readOnly === true
  const muted = props.muted === true
  const disabled = props.disabled === true
  const startUndecided = props.undecided?.start === true
  const dateTone: ValueTone = { invalid: false, muted, readOnly }
  const startTone: ValueTone = { ...dateTone, muted: muted || startUndecided }
  const endTone: ValueTone = { ...startTone, invalid: props.endInvalid && !startUndecided }
  const byWeekday = props.onChangeWeekday !== undefined
  const isTablet = isTabletLayout(useDesignLayout())
  const stacked = isTablet && byWeekday

  return (
    <View
      testID="time-band"
      pointerEvents={disabled ? 'none' : undefined}
      className={`${isTablet ? 'flex-row ' : ''}gap-2 px-4 ${disabled ? 'opacity-40' : ''}`}
    >
      <View className={isTablet ? 'min-w-0 flex-1 flex-row' : 'flex-row'}>
        {props.onChangeWeekday !== undefined ? (
          <AppointmentWeekdayTile
            weekday={weekdayOf(props.startDateKey)}
            endsNextDay={endsNextDay && !startUndecided}
            undecided={props.undecided?.day}
            weekStart={props.weekStart}
            todayKey={props.todayKey}
            disabled={disabled}
            onChange={props.onChangeWeekday}
          />
        ) : (
          <Tile {...dateTone} iconMuted={muted} disabled={disabled} label="날짜" name="날짜 고르기" icon={CalendarIcon}>
            <DateText dateKey={props.startDateKey} toDateKey={endsNextDay ? nextDateKey : undefined} {...dateTone} />
          </Tile>
        )}
      </View>
      <View
        testID="time-band-times"
        className={stacked ? 'gap-2' : 'flex-row gap-2'}
        style={isTablet ? { width: timeColumnWidthPx(byWeekday) } : undefined}
      >
        <Tile {...startTone} stacked={stacked} iconMuted={muted} disabled={disabled} label="시작" name="시작 시각 고르기" icon={ClockIcon}>
          <Text className={`text-sm font-semibold ${valueColor(startTone)}`} style={TABULAR_NUMS}>
            {startUndecided ? '미정' : formatClock(props.startMinutes)}
          </Text>
        </Tile>
        <Tile {...endTone} stacked={stacked} iconMuted={muted} disabled={disabled || startUndecided} label="종료" name="종료 시각 고르기" icon={FlagIcon}>
          <Text className={`text-sm font-semibold ${valueColor(endTone)}`} style={TABULAR_NUMS}>
            {startUndecided ? '미정' : formatClock(props.endMinutes)}
          </Text>
        </Tile>
      </View>
    </View>
  )
}
