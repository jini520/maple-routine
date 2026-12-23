/**
 * 파티 시간 정하기 화면. 매주 시간을 정하는 파티를 한 줄씩 늘어놓고, 누르면 그 주의 요일과 시각을 정하는 시트를 연다.
 *
 * 파티 스케줄에서 보던 주로 열리고, 지난 주의 시간은 고칠 수 없어 이번 주보다 앞으로는 가지 않는다. 등록한 파티가 모두 사라지면 이
 * 화면을 여는 버튼도 없으므로 파티 스케줄로 돌아간다.
 */
import { useRoute, type RouteProp } from '@react-navigation/native'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'

import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import {
  partyBossNames,
  partyCharacterNames,
  partyRowsInWeek,
  partyTimeLabel,
  partyWeekStartOf,
  type PartyRow,
} from '@maple-routine/core/features/party-appointments/parties'
import { useParties, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossDifficulty } from '@maple-routine/core/types'

import { PlusIcon, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { PeriodStepper } from '../../components/molecules/PeriodStepper/PeriodStepper'
import { BossRingPortrait } from '../../components/organisms/BossRingPortrait/BossRingPortrait'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import type { RootStackParamList } from '../../navigation/routes'
import { AppointmentSheet, type AppointmentSheetParty } from './AppointmentSheet'

/** 이번 주를 다시 세는 간격 */
const NOW_TICK_MS = 60_000

/** 줄 오른쪽 끝. 정한 시간은 색 칸, 시간 미정은 누를 것을 적은 글자다 */
function TimePill(props: { occurrence: PartyRow['occurrence'] }): React.JSX.Element {
  if (props.occurrence === null) {
    return (
      <View className="h-[26px] shrink-0 flex-row items-center gap-0.5 pl-2 pr-1">
        <PlusIcon className="h-[13px] w-[13px] text-primary-ink" strokeWidth={2.5} aria-hidden />
        <Text className="text-xs font-semibold text-primary-ink">시간 정하기</Text>
      </View>
    )
  }
  return (
    <View className="h-[26px] shrink-0 justify-center rounded-full bg-primary-tint px-2.5">
      <Text className="text-xs font-bold text-primary-ink" style={TABULAR_NUMS}>
        {partyTimeLabel(props.occurrence)}
      </Text>
    </View>
  )
}

function PartyTimeRow(props: { row: PartyRow; nameOf: (ocid: string) => string; onPress: () => void }): React.JSX.Element {
  const { party, occurrence } = props.row
  const first = party.bosses[0]!
  const bosses = partyBossNames(party)
  return (
    <Pressable
      testID="party-time-row"
      role="button"
      onPress={props.onPress}
      className="flex-row items-center gap-2.5 rounded-[10px] bg-surface px-3 py-2"
    >
      <BossRingPortrait
        portraitAssetId={bossPortraitAssetIdOf(first.bossKey)}
        label={bosses}
        difficulty={first.difficulty as BossDifficulty}
        portraitSize={36}
      />
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="text-sm font-semibold text-text">
          {bosses}
        </Text>
        <Text numberOfLines={1} className="text-11 text-text-muted">
          {partyCharacterNames(party, props.nameOf)}
        </Text>
      </View>
      <TimePill occurrence={occurrence} />
    </Pressable>
  )
}

export function PartyTimeScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const { params } = useRoute<RouteProp<RootStackParamList, 'PartyTime'>>()
  const { parties } = useParties()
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
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, now)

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

  // 읽기 전의 빈 목록에 돌아가지 않도록 파티를 한 번 본 뒤에만 돌아간다.
  const hadParties = useRef(false)
  useEffect(() => {
    if (parties.length > 0) hadParties.current = true
    else if (hadParties.current) {
      hadParties.current = false
      navigation.goBack()
    }
  }, [navigation, parties.length])

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={() => navigation.goBack()} />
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
              disabled: weekStart <= resetWeekStartOf(todayKey),
              onPress: () => setViewed(shiftDateKey(weekStart, -7)),
            }}
            next={{ label: '다음 주', onPress: () => setViewed(shiftDateKey(weekStart, 7)) }}
          />
          <View className="gap-1.5">
            {rows.map((row) => (
              <PartyTimeRow
                key={row.party.id}
                row={row}
                nameOf={nameOf}
                onPress={() => setSheet({ ...row, weekStart })}
              />
            ))}
          </View>
        </View>
      </ScreenScroll>
      {sheet !== null && (
        <AppointmentSheet party={sheet} names={names} faces={faces} onClose={() => setSheet(null)} />
      )}
    </>
  )
}
