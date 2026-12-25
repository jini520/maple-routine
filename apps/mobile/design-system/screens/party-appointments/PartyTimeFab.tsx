/**
 * 파티 시간 정하기로 가는 떠 있는 원의 브라우저 판. ＋ 바로 위에 서고, 그 주에 시간을 정하지 않은 파티 수를 배지로 단다. 앱은 등록한
 * 파티와 스케줄을 저장소에서 읽는다. 브라우저 판은 미정 수를 장면 값으로 받는다
 */
import { UsersIcon } from '../../parts/atoms/Icon'
import { Fab, FabAnchor, FabCountBadge } from '../../parts/molecules/Fab'
import { TutorialAnchor } from '../../tutorial-anchor'

function noop(): void {}

/** @example <PartyTimeFab undecided={2} /> */
export function PartyTimeFab({ undecided }: { readonly undecided: number }): React.JSX.Element {
  return (
    <FabAnchor testID="party-time-fab" stacked>
      <TutorialAnchor name="party-time-button">
        <Fab label={undecided > 0 ? `파티 시간 정하기, 시간 미정 ${undecided}개` : '파티 시간 정하기'} onPress={noop}>
          <UsersIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
        </Fab>
      </TutorialAnchor>
      <FabCountBadge testID="party-time-fab-badge" count={undecided} />
    </FabAnchor>
  )
}
