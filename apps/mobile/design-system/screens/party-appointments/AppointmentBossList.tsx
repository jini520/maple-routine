/**
 * 등록 시트 보스 목록의 브라우저 판. 캐릭터마다 카드 하나를 두고 왼쪽에 얼굴과 이름을, 오른쪽에 보스 고리를 늘어놓는다. 고리 오른쪽 위에
 * `✕` 가 있고, 상세(읽기 모드)에서는 `✕` 와 보스 추가 칸이 없다. 끌어서 차례를 바꾸는 움직임은 옮기지 않는다. 치수는 앱의
 * `boss-card-metrics` 를 읽는다
 */
import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import type { AppointmentBossListProps } from '../../../src/app/party-appointments/AppointmentBossList'
import {
  BADGE_MAX_SCALE,
  bossCardSlotWidth,
  CARD_GAP,
  CARD_PADDING,
  LABEL_GAP,
  PORTRAIT_SIZE,
  RING_GAP,
} from '../../../src/app/party-appointments/boss-card-metrics'
import { Pressable, View } from '../../native'
import { PlusIcon, XIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'
import { CharacterGroupLabel } from '../../parts/organisms/CharacterGroupLabel'
import { TutorialAnchor } from '../../tutorial-anchor'

export type { AppointmentBossListProps } from '../../../src/app/party-appointments/AppointmentBossList'

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 고리가 안 갈린다 */
function ringKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

export function AppointmentBossList(props: AppointmentBossListProps): React.JSX.Element {
  const { bosses } = props
  const readOnly = props.readOnly === true

  return (
    <View className="gap-1.5 px-4">
      <Text className="text-11 font-bold text-text-muted">보스 {bosses.length}</Text>
      <View className="flex-row flex-wrap" style={{ marginHorizontal: -CARD_GAP / 2, rowGap: CARD_GAP }}>
        {groupBossesByCharacter(bosses).map((group) => {
          const characterName = props.names.get(group.ocid) ?? ''
          return (
            <View
              key={group.ocid}
              testID="appointment-boss-slot"
              style={{ width: bossCardSlotWidth(group.bosses.length), flexGrow: 1, minWidth: '50%', maxWidth: '100%', paddingHorizontal: CARD_GAP / 2 }}
            >
              <View
                testID="appointment-boss-card"
                className="flex-1 flex-row items-center rounded-[16px] bg-surface"
                style={{ gap: LABEL_GAP, ...CARD_PADDING }}
              >
                <CharacterGroupLabel name={characterName} imageUrl={props.faces.get(group.ocid) ?? null} />
                <View className="min-w-0 flex-1 flex-row flex-wrap" style={{ gap: RING_GAP }}>
                  {group.bosses.map((boss) => {
                    const name = bossShortNameOf(boss.bossKey, boss.bossKey)
                    return (
                      <TutorialAnchor key={ringKey(boss)} name="party-boss-row">
                        <BossRingPortrait
                          portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
                          label={name}
                          difficulty={boss.difficulty as BossDifficulty}
                          portraitSize={PORTRAIT_SIZE}
                          badgeMaxScale={BADGE_MAX_SCALE}
                        />
                        {!readOnly && (
                          <Pressable
                            role="button"
                            aria-label={`${characterName} ${name} 빼기`}
                            onPress={() => props.onChange(bosses.filter((one) => ringKey(one) !== ringKey(boss)))}
                            className="absolute -right-1 -top-1 h-[18px] w-[18px] items-center justify-center rounded-full bg-surface"
                          >
                            <View className="h-3.5 w-3.5 items-center justify-center rounded-full bg-surface-2">
                              <XIcon className="h-2.5 w-2.5 text-text-muted" strokeWidth={3} aria-hidden />
                            </View>
                          </Pressable>
                        )}
                      </TutorialAnchor>
                    )
                  })}
                </View>
              </View>
            </View>
          )
        })}
      </View>
      {!readOnly && (
        <TutorialAnchor name="party-boss-add" className="mt-1">
          <Pressable
            role="button"
            aria-label="보스 추가"
            onPress={props.onAdd}
            className="h-[46px] flex-row items-center justify-center gap-1.5 rounded-[10px] bg-card-inset"
          >
            <PlusIcon className="h-3.5 w-3.5 text-primary-ink" strokeWidth={2.6} aria-hidden />
            <Text className="text-xs font-semibold text-primary-ink">보스 추가</Text>
          </Pressable>
        </TutorialAnchor>
      )}
    </View>
  )
}
