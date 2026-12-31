/**
 * 파티 시간 정하기 화면의 브라우저 판. 매주 시간을 정하는 파티가 한 줄씩 서고, 시간 미정이 위, 정한 파티가 아래다. 파티가
 * 없으면 빈 상태를 보인다.
 *
 * 앱은 파티 · 스케줄 · 캐릭터를 저장소에서 읽는다. 브라우저 판은 그 값과 보는 주를 받고, 지금은 장면의 시각이다. 시간 정하기 시트는
 * 부르는 쪽이 이 화면 위에 그린다
 */
import { partyCharacterNames, partyRowsInWeek, partyWeekStartOf } from '@maple-routine/core/features/party-appointments/parties'
import { formatBossProfitPeriodLabel } from '@maple-routine/core/lib/boss/boss-profit-period'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'

import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { UsersIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { PeriodStepper } from '../../parts/molecules/PeriodStepper'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

import { PartyTimeRow } from './PartyTimeRow'

function noop(): void {}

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
  const isTablet = isTabletLayout(useDesignLayout())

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
        {props.parties.length === 0 ? (
          <EmptyState
            icon={UsersIcon}
            title="매주 시간을 정하는 파티가 없어요"
            description="매주 반복에서 ‘매주 시간 정하기’를 켜 보세요"
          />
        ) : (
          <View className="gap-1.5">
            <ColumnGrid testID="party-time-columns" columns={isTablet ? 2 : 1}>
              {partyRowsInWeek(props.parties, props.stored, weekStart, nameOf).map(({ party, occurrence }) => (
                <PartyTimeRow key={party.id} party={party} characterNames={partyCharacterNames(party, nameOf)} occurrence={occurrence} onPress={noop} />
              ))}
            </ColumnGrid>
          </View>
        )}
      </View>
    </ScreenScroll>
  )
}
