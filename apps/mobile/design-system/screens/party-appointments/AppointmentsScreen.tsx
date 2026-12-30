/**
 * 파티 스케줄 화면의 브라우저 판. 헤더 오른쪽 세그먼트로 고른 목록 · 보드 보기와 위의 주 스테퍼, 오른쪽 아래 ＋ 를 그린 멈춘 장면이다.
 *
 * 앱은 약속 · 캐릭터 · 고른 보기를 저장소에서 읽는다. 브라우저 판은 그 값을 받고, 시간표를 펼친 장면 · ＋ 를 편 장면 · 보드를 다른 날로
 * 넘긴 장면을 받은 값으로 연다. 지금은 장면의 시각이다. 상세 · 추가 시트는 하단 바까지 덮는 창이라 부르는 쪽이 탭 셸 위에 그린다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { agendaDays, thisWeekJumpOf } from '@maple-routine/core/features/party-appointments/agenda'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { occurrenceKeyOf, weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { accentOccurrences } from '@maple-routine/core/features/party-appointments/upcoming'
import type { PartyScheduleView } from '@maple-routine/core/features/party-appointments/view-preference'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'

import type { OccurrenceCharacterInfo } from '../../../src/app/party-appointments/occurrence-characters'
import { FAB_SPACE_PX, FAB_STACK_PX } from '../../../src/lib/fab-metrics'
import { useSceneNow } from '../../clock'
import { View } from '../../native'
import { CalendarPlusIcon, RepeatIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { SpeedDial } from '../../parts/organisms/SpeedDial'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { AppointmentAgenda } from './AppointmentAgenda'
import { AppointmentBoard } from './AppointmentBoard'
import { PartyTimeFab } from './PartyTimeFab'
import { ScheduleTimeline } from './ScheduleTimeline'

const VIEWS: readonly PartyScheduleView[] = ['list', 'board']
const VIEW_LABELS: Record<PartyScheduleView, string> = { list: '목록', board: '보드' }

function noop(): void {}

/**
 * 파티 스케줄 화면. `weekStart` 를 주지 않으면 이번 주다
 * @example <AppointmentsScreen appointments={APPOINTMENTS} characters={CHARACTERS} view="board" boardScrollX={600} />
 */
export function AppointmentsScreen(props: {
  /** 저장된 약속 */
  appointments: readonly PartyAppointment[]
  /** 캐릭터 `ocid → 이름 · 얼굴 · 월드` */
  characters: ReadonlyMap<string, OccurrenceCharacterInfo>
  /** 고른 보기 */
  view: PartyScheduleView
  /** 보는 리셋 주의 목요일 */
  weekStart?: string
  /** 시간표를 요일 일곱 줄로 펼친 장면 */
  timelineExpanded?: boolean
  /** ＋ 를 펴 항목 둘이 선 장면 */
  dialOpen?: boolean
  /** 보드를 손으로 가로로 굴린 거리. 주지 않으면 앱처럼 오늘 열에서 연다 */
  boardScrollX?: number
  /** 그 주에 시간을 정하지 않은 파티 수. 주지 않으면 등록한 파티가 없어 파티 시간 정하기 버튼이 없는 장면이다 */
  undecidedParties?: number
}): React.JSX.Element {
  const faq = useFaqSheet('appointments')
  const nowMs = useSceneNow()
  const todayKey = getCurrentKstDateKey(new Date(nowMs))
  const thisWeek = resetWeekStartOf(todayKey)
  const weekStart = props.weekStart ?? thisWeek
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, new Date(nowMs))
  const jump = thisWeekJumpOf(weekStart, thisWeek)

  const occurrences = occurrencesInWeek(props.appointments, weekStart)
  const days = agendaDays(occurrences)
  const accentKeys = new Set(accentOccurrences(props.appointments, new Date(nowMs)).map(occurrenceKeyOf))
  const timeline = weekTimeline(occurrences, weekStart, nowMs, accentKeys)

  return (
    <View testID="screen-Appointments" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow
              trailing={<Segment size="lg" className="self-start" options={VIEWS} selected={props.view} onSelect={noop} labelOf={(value) => VIEW_LABELS[value]} />}
            >
              <Text className="text-lg font-bold text-text">파티 스케줄</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {/* 바닥 여백은 떠 있는 ＋ 와 그 위 파티 버튼의 몫이다. 하단바의 몫은 `ScreenScroll` 이 남긴다 */}
        <View className="gap-1" style={{ paddingBottom: FAB_SPACE_PX + (props.undecidedParties === undefined ? 0 : FAB_STACK_PX) }}>
          <View className="px-4">
            <PeriodStepper
              primary={periodLabel.primary}
              secondary={periodLabel.secondary}
              jumpBack={{ label: '이번 주로 이동', disabled: jump !== 'back', onPress: noop }}
              prev={{ label: '이전 주', onPress: noop }}
              next={{ label: '다음 주', onPress: noop }}
              jumpForward={{ label: '이번 주로 이동', disabled: jump !== 'forward', onPress: noop }}
            />
          </View>
          {props.view === 'list' && (
            <View className="gap-4 px-4">
              <ScheduleTimeline days={timeline} todayKey={todayKey} onPressSegment={noop} initialExpanded={props.timelineExpanded} />
              <AppointmentAgenda
                days={days}
                todayKey={todayKey}
                weekLabel={periodLabel.primary}
                nowMs={nowMs}
                characters={props.characters}
                onPressOccurrence={noop}
              />
            </View>
          )}
          {props.view === 'board' && (
            <AppointmentBoard
              days={timeline}
              todayKey={todayKey}
              weekLabel={periodLabel.primary}
              nowMs={nowMs}
              characters={props.characters}
              onPressOccurrence={noop}
              initialScrollX={props.boardScrollX}
            />
          )}
        </View>
      </ScreenScroll>
      {/* 매주 반복이 위, ＋ 에 가까운 아래가 한 번만이다 */}
      <SpeedDial
        label="스케줄 추가"
        tutorialAnchor="party-add"
        initialOpen={props.dialOpen}
        beneath={props.undecidedParties === undefined ? null : <PartyTimeFab undecided={props.undecidedParties} />}
        actions={[
          { key: 'weekly', label: '매주 반복', description: '고정 파티 등록', Icon: RepeatIcon, onSelect: noop, tutorialAnchor: 'party-repeat' },
          { key: 'once', label: '한 번만', description: '일회성 파티 등록', Icon: CalendarPlusIcon, onSelect: noop, tutorialAnchor: 'party-once' },
        ]}
      />
    </View>
  )
}
