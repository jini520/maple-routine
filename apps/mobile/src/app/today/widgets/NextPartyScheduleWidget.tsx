/**
 * 위젯 10. 진행 중이거나 오늘 시작할 파티 스케줄 회차를 모두 그린다. 없으면 시작 전인 가장 가까운 회차 하나다.
 *
 * 회차마다 맨 위에 D-day 줄(`D-n` 과 남은 시간 · 요일과 날짜 · `진행 중`)을 두고, 그 아래는 파티 스케줄 회차 카드와 같은
 * 시각 줄 · 캐릭터 칸 · 메모다. 남은 시간은 D-day 줄에 있어서 시각 줄에 다시 붙이지 않는다.
 *
 * 분마다 스스로 시계를 읽는다. 남은 시간이 갈리고, 끝난 회차는 빠져야 해서다. 회차를 누르면 파티 스케줄 탭으로 가서 그 회차의
 * 상세 시트를 연다(알림을 눌렀을 때와 같은 길). 회차가 여럿이어도 누른 회차를 열어야 해서 회차마다 누르는 영역이 따로 있다.
 * 제목 줄의 `파티 스케줄 ›` 은 상세 없이 탭만 연다.
 *
 * 이번 주 시간을 정하지 않은 파티가 있으면 회차나 등록 칸 아래에 파티 시간 정하기 화면과 같은 줄로 늘어놓는다. 파티는 요일과 시각이
 * 없어 회차로 서지 않으므로, 이 줄이 없으면 정할 파티가 있다는 것이 보이지 않는다.
 *
 * @see docs/features/today.md 10. 다음 파티 스케줄
 */
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'

import { CalendarPlusIcon, ChevronRightIcon, IconBadge, RepeatIcon, Text } from '../../../components/atoms'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { usePartyAppointmentOpenStore, type PartyAppointmentCreateKind } from '@maple-routine/core/features/party-appointments/open-request'
import { useOpenTab } from '../../../hooks/useOpenTab'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { useDemoNowMs } from '../../../lib/demo-stage'
import { OccurrenceMemo, OccurrenceTimeRow } from '../../party-appointments/OccurrenceCard'
import { OccurrenceCharacterCells } from '../../party-appointments/OccurrenceCharacterCells'
import { PartyTimeRow } from '../../party-appointments/PartyTimeRow'
import type { NextPartyView, UndecidedPartyView } from '@maple-routine/core/features/today/view-model'
import { dDayLabelOf, shownOccurrences, whenLabelOf } from '@maple-routine/core/features/today/next-party'
import type { WidgetProps } from './types'

const TITLE = '다음 파티 스케줄'
const MINUTE_MS = 60_000

/** 등록 칸 둘. 파티 스케줄 탭 ＋ 메뉴와 같은 이름 · 설명 · 아이콘이다 */
const CREATE_KINDS = [
  { kind: 'weekly', label: '매주 반복', description: '고정 파티 등록', Icon: RepeatIcon },
  { kind: 'once', label: '한 번만', description: '일회성 파티 등록', Icon: CalendarPlusIcon },
] as const satisfies readonly { kind: PartyAppointmentCreateKind; label: string; description: string; Icon: unknown }[]

/** 이번 주 시간을 정하지 않은 파티의 줄. 누르면 파티 시간 정하기 화면이 그 파티의 시트를 띄운 채 열린다 */
function UndecidedParties(props: { parties: readonly UndecidedPartyView[] }): React.JSX.Element | null {
  const navigation = useScreenNavigation()
  if (props.parties.length === 0) return null
  return (
    <View className="gap-1.5">
      <Text className="text-11 font-bold text-text-muted">시간 미정</Text>
      {props.parties.map(({ party, characterNames, weekStart }) => (
        <PartyTimeRow
          key={party.id}
          party={party}
          characterNames={characterNames}
          occurrence={null}
          inset
          // 파티 스케줄 탭에 시트만 띄우면 남은 파티를 정하러 버튼을 다시 눌러야 한다. 이 화면은 시트를 닫아도 남는다.
          onPress={() => navigation.navigate('PartyTime', { weekStart, partyId: party.id })}
        />
      ))}
    </View>
  )
}

/**
 * 보여 줄 회차가 없을 때. 이번 주 시간 미정인 파티도 없으면 격자가 맨 아래 줄로 내린다. 여기서 새 스케줄의 종류를 바로 고르게
 * 한다. 메뉴를 한 번 더 거치지 않도록 칸을 누르면 파티 스케줄 탭에서 그 종류의 새 스케줄 시트가 열린다.
 */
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
            onPress={() => usePartyAppointmentOpenStore.getState().openCreate(kind)}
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
      onPress={() =>
        usePartyAppointmentOpenStore.getState().open({ appointmentId: occurrence.appointmentId, dateKey: occurrence.dateKey })
      }
      // 누르는 동안 흐리게 하지 않는다. 위젯 안의 한 덩어리만 흐려지면 다른 타일과 따로 논다.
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
  const demoNowMs = useDemoNowMs()
  const [clockMs, setClockMs] = useState(() => Date.now())
  const nowMs = demoNowMs ?? clockMs
  const openTab = useOpenTab()
  useEffect(() => {
    const timer = setInterval(() => setClockMs(Date.now()), MINUTE_MS)
    return () => clearInterval(timer)
  }, [])

  const shown = shownOccurrences(data.nextParty, nowMs)
  // 회차가 없거나, 마지막 회차가 화면을 띄워 둔 사이 끝났다. 시간 미정인 파티도 없으면 다음 렌더에서 격자가 맨 아래 줄로 내린다.
  if (shown.length === 0) return <CreateCells undecided={data.undecidedParties} />

  return (
    <View testID="widget-next-party-schedule" className="gap-2 p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-11 font-bold text-text-muted">{TITLE}</Text>
        <Pressable
          role="button"
          aria-label="파티 스케줄 열기"
          onPress={() => openTab('Appointments')}
          hitSlop={8}
          className="flex-row items-center"
        >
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
