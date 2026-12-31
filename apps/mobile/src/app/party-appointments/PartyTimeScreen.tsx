/**
 * 파티 시간 정하기 화면. 매주 시간을 정하는 파티를 한 줄씩 늘어놓고, 누르면 그 주의 요일과 시각을 정하는 시트를 연다.
 *
 * 파티 스케줄에서 보던 주로 열리고, 지난 주의 시간은 고칠 수 없어 이번 주보다 앞으로는 가지 않는다. 등록한 파티가
 * 없으면 빈 상태를 보인다.
 *
 * today 위젯의 파티 줄은 파티를 들고 이 화면을 연다(`partyId`). 그때는 그 파티의 시트를 바로 띄우고, 닫으면 이 화면에 남는다.
 */
import { useRoute, type RouteProp } from '@react-navigation/native'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'

import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { partyCharacterNames, partyRowsInWeek, partyWeekStartOf, type PartyRow } from '@maple-routine/core/features/party-appointments/parties'
import { useParties, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

import { Text, UsersIcon } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import type { RootStackParamList } from '../../navigation/routes'
import { AppointmentSheet, type AppointmentSheetParty } from './AppointmentSheet'
import { PartyTimeRow } from './PartyTimeRow'

/** 이번 주를 다시 세는 간격 */
const NOW_TICK_MS = 60_000

export function PartyTimeScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const { params } = useRoute<RouteProp<RootStackParamList, 'PartyTime'>>()
  const { parties, loaded } = useParties()
  const { stored } = usePartyAppointments()
  const { characters } = useBossSchedule()
  const [now, setNow] = useState(() => new Date())
  const [viewed, setViewed] = useState(params?.weekStart ?? '')
  const [sheet, setSheet] = useState<AppointmentSheetParty | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const todayKey = getCurrentKstDateKey(now)
  // 켜 둔 채 목요일을 넘기면 보던 주가 지난 주가 된다. 그때도 이번 주로 옮긴다.
  const weekStart = partyWeekStartOf(viewed, todayKey)

  const names = useMemo(
    () => new Map(characters.map((character) => [character.ocid, character.characterName])),
    [characters],
  )
  const faces = useMemo(
    () => new Map(characters.map((character) => [character.ocid, character.imageUrl ?? null])),
    [characters],
  )
  const nameOf = (ocid: string): string => names.get(ocid) ?? ''
  const rows = partyRowsInWeek(parties, stored, weekStart, nameOf)

  // 들고 온 파티의 시트는 한 번만 띄운다. 파티를 읽기 전이면 읽은 뒤에 띄운다.
  const [pendingPartyId, setPendingPartyId] = useState(params?.partyId)
  const pendingRow = rows.find((one) => one.party.id === pendingPartyId)
  if (pendingRow !== undefined) {
    setPendingPartyId(undefined)
    setSheet({ ...pendingRow, weekStart })
  }

  return (
    <>
      <PartyTimeView
        rows={loaded ? rows : null}
        nameOf={nameOf}
        weekStart={weekStart}
        now={now}
        onBack={() => navigation.goBack()}
        onMoveWeek={setViewed}
        onPressRow={(row) => setSheet({ ...row, weekStart })}
      />
      {sheet !== null && (
        <AppointmentSheet party={sheet} names={names} faces={faces} onClose={() => setSheet(null)} />
      )}
    </>
  )
}

/** 값을 받아 그리기만 하는 파티 시간 정하기 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function PartyTimeView(props: {
  /** 읽기 전이면 `null`. 빈 목록으로 그리면 파티가 있는 사람에게 빈 상태가 잠깐 보인다 */
  rows: readonly PartyRow[] | null
  nameOf: (ocid: string) => string
  weekStart: string
  now: Date
  onBack: () => void
  onMoveWeek: (weekStart: string) => void
  onPressRow: (row: PartyRow) => void
}): React.JSX.Element {
  const { weekStart, now, nameOf } = props
  const isTablet = isTabletLayout(useScreenLayout())
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, now)
  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={props.onBack} />
            <Text className="text-lg font-bold text-text">파티 시간 정하기</Text>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View testID="screen-PartyTime" className="px-4 pb-6">
        <PeriodStepper
          primary={periodLabel.primary}
          secondary={periodLabel.secondary}
          prev={{
            label: '이전 주',
            disabled: weekStart <= resetWeekStartOf(getCurrentKstDateKey(now)),
            onPress: () => props.onMoveWeek(shiftDateKey(weekStart, -7)),
          }}
          next={{ label: '다음 주', onPress: () => props.onMoveWeek(shiftDateKey(weekStart, 7)) }}
        />
        {props.rows?.length === 0 ? (
          <EmptyState
            icon={UsersIcon}
            title="매주 시간을 정하는 파티가 없어요"
            description="매주 반복에서 ‘매주 시간 정하기’를 켜 보세요"
          />
        ) : (
          <View className="gap-1.5">
            <ColumnGrid testID="party-time-columns" columns={isTablet ? 2 : 1}>
              {(props.rows ?? []).map((row) => (
                <TutorialAnchor key={row.party.id} name="party-time-row">
                  <PartyTimeRow
                    party={row.party}
                    characterNames={partyCharacterNames(row.party, nameOf)}
                    occurrence={row.occurrence}
                    onPress={() => props.onPressRow(row)}
                  />
                </TutorialAnchor>
              ))}
            </ColumnGrid>
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
