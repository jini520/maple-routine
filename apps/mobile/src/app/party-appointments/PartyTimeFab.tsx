/**
 * 파티 시간 정하기로 가는 떠 있는 버튼. 파티 스케줄의 ＋ 바로 위에 선다.
 *
 * 등록한 파티가 있을 때만 서고, 그 주에 시간을 정하지 않은 파티 수를 배지로 단다. `SpeedDial` 의 `beneath` 로 넘겨 ＋ 를 펼치면
 * 스크림 아래로 가게 한다.
 */
import { useParties, usePartyAppointments } from '@maple-routine/core/features/party-appointments/query'
import { undecidedPartyCount } from '@maple-routine/core/features/party-appointments/parties'

import { UsersIcon } from '../../components/atoms'
import { Fab, FabAnchor, FabCountBadge } from '../../components/molecules/Fab/Fab'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { TutorialAnchor } from '../../lib/tutorial-anchor'

export function PartyTimeFab(props: {
  /** 배지가 세고 화면이 열릴 리셋 주 */
  weekStart: string
}): React.JSX.Element | null {
  const navigation = useScreenNavigation()
  const { parties } = useParties()
  const { stored } = usePartyAppointments()
  if (parties.length === 0) return null

  return (
    <PartyTimeFabView
      undecided={undecidedPartyCount(parties, stored, props.weekStart)}
      onPress={() => navigation.navigate('PartyTime', { weekStart: props.weekStart })}
    />
  )
}

/** @param props.undecided 시간을 정하지 않은 파티 수 */
export function PartyTimeFabView(props: { undecided: number; onPress: () => void }): React.JSX.Element {
  const { undecided } = props
  return (
    <FabAnchor testID="party-time-fab" stacked>
      <TutorialAnchor name="party-time-button">
        <Fab label={undecided > 0 ? `파티 시간 정하기, 시간 미정 ${undecided}개` : '파티 시간 정하기'} onPress={props.onPress}>
          <UsersIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
        </Fab>
        <FabCountBadge testID="party-time-fab-badge" count={undecided} />
      </TutorialAnchor>
    </FabAnchor>
  )
}
