/**
 * 위젯 10 의 브라우저 판. 진행 중이거나 오늘 시작할 파티 스케줄 회차를 모두 그리고, 없으면 시작 전인 가장 가까운 회차 하나를 그리는 타일.
 *
 * 회차마다 맨 위에 D-day 줄(`D-n` 과 남은 시간 · 요일과 날짜 · `진행 중`)을 두고, 그 아래는 파티 스케줄 회차 카드와 같은
 * 시각 줄 · 캐릭터 칸 · 메모다. 남은 시간은 D-day 줄에 있어서 시각 줄에 다시 붙이지 않는다. 이번 주 시간을 정하지 않은 파티가
 * 있으면 회차나 등록 칸 아래에 파티 시간 정하기 화면과 같은 줄로 늘어놓는다.
 *
 * 캔버스는 한 장면이라 실제 시계 대신 장면의 시각(`useSceneNow`)으로 남은 시간을 센다. 회차 · 등록 칸 · 파티 줄 · `파티 스케줄 ›`
 * 을 눌러도 파티 스케줄로 가지 않는다
 */
import type { PartyAppointmentCreateKind } from '@maple-routine/core/features/party-appointments/open-request'
import { dDayLabelOf, shownOccurrences, whenLabelOf } from '@maple-routine/core/features/today/next-party'
import type { NextPartyView, UndecidedPartyView } from '@maple-routine/core/features/today/view-model'

import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import { useSceneNow } from '../../../clock'
import { Pressable, View } from '../../../native'
import { CalendarPlusIcon, ChevronRightIcon, RepeatIcon } from '../../../parts/atoms/Icon'
import { IconBadge } from '../../../parts/atoms/IconBadge'
import { Text } from '../../../parts/atoms/Text'
import { OccurrenceMemo, OccurrenceTimeRow } from '../../party-appointments/OccurrenceCard'
import { OccurrenceCharacterCells } from '../../party-appointments/OccurrenceCharacterCells'
import { PartyTimeRow } from '../../party-appointments/PartyTimeRow'

const TITLE = '다음 파티 스케줄'

/** 등록 칸 둘. 파티 스케줄 탭 ＋ 메뉴와 같은 이름 · 설명 · 아이콘이다 */
const CREATE_KINDS = [
  { kind: 'weekly', label: '매주 반복', description: '고정 파티 등록', Icon: RepeatIcon },
  { kind: 'once', label: '한 번만', description: '일회성 파티 등록', Icon: CalendarPlusIcon },
] as const satisfies readonly { kind: PartyAppointmentCreateKind; label: string; description: string; Icon: unknown }[]

function noop(): void {}

/** 이번 주 시간을 정하지 않은 파티의 줄 */
function UndecidedParties(props: { parties: readonly UndecidedPartyView[] }): React.JSX.Element | null {
  if (props.parties.length === 0) return null
  return (
    <View className="gap-1.5">
      <Text className="text-11 font-bold text-text-muted">시간 미정</Text>
      {props.parties.map(({ party, characterNames }) => (
        <PartyTimeRow key={party.id} party={party} characterNames={characterNames} occurrence={null} inset onPress={noop} />
      ))}
    </View>
  )
}

/** 보여 줄 회차가 없을 때. 시간 미정인 파티도 없으면 격자가 맨 아래 줄로 내리고, 새 스케줄의 종류를 고르는 칸 둘을 그린다 */
function CreateCells(props: { undecided: readonly UndecidedPartyView[] }): React.JSX.Element {
  return (
    <View testID="widget-next-party-schedule" className="gap-2 p-3">
      <View className="flex-row items-baseline justify-between">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        <Text className="text-11 text-text-muted">예정된 파티가 없습니다</Text>
      </View>
      <View className="flex-row gap-2">
        {CREATE_KINDS.map(({ kind, label, description, Icon }) => (
          <Pressable
            key={kind}
            role="button"
            aria-label={`${label} 파티 스케줄 등록`}
            className="min-w-0 flex-1 flex-row items-center gap-2 rounded-[10px] bg-card-inset p-2.5"
          >
            <IconBadge icon={Icon} size={32} className="shrink-0" />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-xs font-semibold text-text">
                {label}
              </Text>
              <Text numberOfLines={1} className="text-11 text-text-muted">
                {description}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
      <UndecidedParties parties={props.undecided} />
    </View>
  )
}

/** 회차 하나. D-day 줄 · 시각 줄 · 캐릭터 칸 · 메모 */
function OccurrenceBlock(props: { occurrence: NextPartyView; nowMs: number }): React.JSX.Element {
  const { occurrence } = props
  return (
    <Pressable
      testID="next-party-occurrence"
      role="button"
      aria-label={`${occurrence.timeKst} 파티 스케줄 상세`}
      className="gap-2"
    >
      <View className="flex-row items-baseline gap-1.5">
        <Text className="text-base font-bold text-text" style={TABULAR_NUMS}>
          {dDayLabelOf(occurrence, props.nowMs)}
        </Text>
        <Text className="text-11 font-bold text-primary-ink" style={TABULAR_NUMS}>
          {whenLabelOf(occurrence, props.nowMs)}
        </Text>
      </View>
      <OccurrenceTimeRow
        testID="next-party-time-row"
        timeKst={occurrence.timeKst}
        endClock={occurrence.endClock}
        leadMinutes={occurrence.leadMinutes}
        repeats={occurrence.repeats}
      />
      <OccurrenceCharacterCells characters={occurrence.groups} />
      {occurrence.memo !== undefined && <OccurrenceMemo memo={occurrence.memo} />}
    </Pressable>
  )
}

export function NextPartyScheduleWidget({ data }: WidgetProps): React.JSX.Element {
  const nowMs = useSceneNow()
  const shown = shownOccurrences(data.nextParty, nowMs)
  if (shown.length === 0) return <CreateCells undecided={data.undecidedParties} />

  return (
    <View testID="widget-next-party-schedule" className="gap-2 p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        <Pressable role="button" aria-label="파티 스케줄 열기" className="flex-row items-center">
          <Text className="text-11 text-text-muted">파티 스케줄</Text>
          <ChevronRightIcon className="h-3 w-3 text-text-muted" strokeWidth={2} aria-hidden />
        </Pressable>
      </View>
      <View className="gap-4">
        {shown.map((occurrence) => (
          <OccurrenceBlock key={`${occurrence.appointmentId}:${occurrence.dateKey}`} occurrence={occurrence} nowMs={nowMs} />
        ))}
      </View>
      <UndecidedParties parties={data.undecidedParties} />
    </View>
  )
}
