/**
 * 파티 한 줄의 브라우저 판. 첫 보스의 고리 · 보스 이름 · 캐릭터 이름이고, 오른쪽 끝이 `＋ 시간 정하기` 또는 정한 시간이다.
 *
 * 파티 시간 정하기 화면과 today 의 다음 파티 스케줄 위젯이 함께 쓴다
 */
import { partyBossNames, partyTimeLabel, type PartyRow } from '@maple-routine/core/features/party-appointments/parties'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { Party } from '@maple-routine/core/types/party'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { PlusIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'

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

/** @example <PartyTimeRow party={party} characterNames={names} occurrence={null} inset onPress={noop} /> */
export function PartyTimeRow(props: {
  party: Party
  characterNames: string
  occurrence: PartyRow['occurrence']
  /** 위젯 안의 칸이면 참. 바탕이 `card-inset` 이다 */
  inset?: boolean
  onPress: () => void
}): React.JSX.Element {
  const first = props.party.bosses[0]!
  const bosses = partyBossNames(props.party)
  return (
    <Pressable
      testID="party-time-row"
      role="button"
      onPress={props.onPress}
      className={`flex-row items-center gap-2.5 rounded-[10px] px-3 py-2 ${props.inset === true ? 'bg-card-inset' : 'bg-surface'}`}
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
          {props.characterNames}
        </Text>
      </View>
      <TimePill occurrence={props.occurrence} />
    </Pressable>
  )
}
