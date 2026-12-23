/**
 * 파티 시간 정하기 화면의 브라우저 판. 매주 시간을 정하는 파티가 한 줄씩 서고, 시간 미정이 위, 정한 파티가 아래다.
 *
 * 앱은 파티 · 스케줄 · 캐릭터를 저장소에서 읽는다. 브라우저 판은 그 값과 보는 주를 받고, 지금은 장면의 시각이다. 시간 정하기 시트는
 * 부르는 쪽이 이 화면 위에 그린다
 */
import {
  partyBossNames,
  partyCharacterNames,
  partyRowsInWeek,
  partyTimeLabel,
  partyWeekStartOf,
  type PartyRow,
} from '@maple-routine/core/features/party-appointments/parties'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { Pressable, View } from '../../native'
import { PlusIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

function noop(): void {}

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

/**
 * 파티 시간 정하기 화면. `weekStart` 를 주지 않으면 이번 주다
 * @example <PartyTimeScreen parties={PARTIES} stored={APPOINTMENTS} names={NAMES} />
 */
export function PartyTimeScreen(props: {
  readonly parties: readonly Party[]
  /** 저장된 스케줄 */
  readonly stored: readonly PartyAppointment[]
  /** 캐릭터 `ocid → 이름` */
  readonly names: ReadonlyMap<string, string>
  readonly weekStart?: string
}): React.JSX.Element {
  const now = new Date(useSceneNow())
  const todayKey = getCurrentKstDateKey(now)
  const weekStart = partyWeekStartOf(props.weekStart ?? '', todayKey)
  const periodLabel = formatBossProfitPeriodLabel('weekly', weekStart, now)
  const nameOf = (ocid: string): string => props.names.get(ocid) ?? ''

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <Text className="text-lg font-bold text-text">파티 시간 정하기</Text>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View testID="screen-PartyTime" className="px-4 pb-6">
        <PeriodStepper
          primary={periodLabel.primary}
          secondary={periodLabel.secondary}
          prev={{ label: '이전 주', disabled: weekStart <= resetWeekStartOf(todayKey), onPress: noop }}
          next={{ label: '다음 주', onPress: noop }}
        />
        <View className="gap-1.5">
          {partyRowsInWeek(props.parties, props.stored, weekStart, nameOf).map((row) => (
            <PartyTimeRow key={row.party.id} row={row} nameOf={nameOf} onPress={noop} />
          ))}
        </View>
      </View>
    </ScreenScroll>
  )
}
