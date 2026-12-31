/**
 * 등록 시트의 보스 목록. 캐릭터마다 카드 하나를 두고, 왼쪽에 얼굴과 이름을, 오른쪽에 그 캐릭터의 보스 고리를 늘어놓는다.
 *
 * 보스 이름은 적지 않는다. 고리를 길게 눌러 끌어 **같은 카드 안에서** 차례를 바꾸고, 오른쪽 위의 `✕` 로 뺀다. 캐릭터와 난이도는 보스
 * 추가 화면에서 바꾼다. 상세(읽기 모드)에서는 `✕` · 끌기 · 보스 추가 칸이 없다.
 *
 * 이웃한 두 카드가 모두 반 폭에 들면 한 줄에 둘을 놓는다. 회차 카드의 캐릭터 칸과 같은 방법이다.
 */
import { Pressable, View } from 'react-native'
import { runOnJS } from 'react-native-reanimated'
import Sortable from 'react-native-sortables'

import { PlusIcon, Text, XIcon } from '../../components/atoms'
import { BossRingPortrait } from '../../components/organisms/BossRingPortrait/BossRingPortrait'
import { CharacterGroupLabel } from '../../components/organisms/CharacterGroupLabel/CharacterGroupLabel'
import { groupBossesByCharacter, moveWithinGroup } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossShortNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { selectionFeedback } from '@maple-routine/core/native/haptics'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import {
  BADGE_MAX_SCALE,
  bossCardSlotWidth,
  CARD_GAP,
  CARD_PADDING,
  LABEL_GAP,
  PORTRAIT_SIZE,
  REMOVE_HIT_SLOP,
  RING_GAP,
} from './boss-card-metrics'

export interface AppointmentBossListProps {
  bosses: PartyAppointmentBoss[]
  /** 캐릭터 `ocid → 이름` */
  names: ReadonlyMap<string, string>
  /** 캐릭터 `ocid → 얼굴 그림 URL` */
  faces: ReadonlyMap<string, string | null>
  onChange: (bosses: PartyAppointmentBoss[]) => void
  onAdd: () => void
  /** 상세의 읽기 모드 */
  readOnly?: boolean
}

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 고리가 안 갈린다 */
function ringKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

function BossRing(props: { boss: PartyAppointmentBoss }): React.JSX.Element {
  const { boss } = props
  return (
    <BossRingPortrait
      portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
      label={bossShortNameOf(boss.bossKey, boss.bossKey)}
      difficulty={boss.difficulty as BossDifficulty}
      portraitSize={PORTRAIT_SIZE}
      badgeMaxScale={BADGE_MAX_SCALE}
    />
  )
}

/** 고리 오른쪽 위에 걸친 `✕`. 둘레의 카드 색이 고리와 가른다 */
function RemoveButton(props: { label: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable
      role="button"
      aria-label={props.label}
      hitSlop={REMOVE_HIT_SLOP}
      onPress={props.onPress}
      className="absolute -right-1 -top-1 h-[18px] w-[18px] items-center justify-center rounded-full bg-surface"
    >
      <View className="h-3.5 w-3.5 items-center justify-center rounded-full bg-surface-2">
        <XIcon className="h-2.5 w-2.5 text-text-muted" strokeWidth={3} aria-hidden />
      </View>
    </Pressable>
  )
}

export function AppointmentBossList(props: AppointmentBossListProps): React.JSX.Element {
  const { bosses } = props
  const readOnly = props.readOnly === true

  return (
    <View className="gap-1.5 px-4">
      <Text className="text-11 font-bold text-text-muted">보스 {bosses.length}</Text>
      {/* 카드 자리가 좌우에 간격의 반씩 여백을 두므로 상자를 그만큼 넓힌다. 그래야 두 자리가 정확히 반씩 나눠 가진다. */}
      <View className="flex-row flex-wrap" style={{ marginHorizontal: -CARD_GAP / 2, rowGap: CARD_GAP }}>
        {groupBossesByCharacter(bosses).map((group) => {
          const characterName = props.names.get(group.ocid) ?? ''
          return (
            <View
              key={group.ocid}
              testID="appointment-boss-slot"
              // flexBasis 로 주면 Yoga 가 처음 계산한 값을 기억해, 보스를 뺀 뒤에도 옛 짝이 남는다. width 는 배치마다 다시 계산한다.
              style={{ width: bossCardSlotWidth(group.bosses.length), flexGrow: 1, minWidth: '50%', maxWidth: '100%', paddingHorizontal: CARD_GAP / 2 }}
            >
              <View
                testID="appointment-boss-card"
                className="flex-1 flex-row items-center rounded-[16px] bg-surface"
                style={{ gap: LABEL_GAP, ...CARD_PADDING }}
              >
                <CharacterGroupLabel name={characterName} imageUrl={props.faces.get(group.ocid) ?? null} />
                <View className="min-w-0 flex-1">
                  {readOnly ? (
                    <View className="flex-row flex-wrap" style={{ gap: RING_GAP }}>
                      {group.bosses.map((boss) => (
                        <BossRing key={ringKey(boss)} boss={boss} />
                      ))}
                    </View>
                  ) : (
                    // 카드마다 정렬 줄이 따로라, 끌어도 다른 캐릭터 카드로는 못 넘어간다.
                    <Sortable.Flex
                      gap={RING_GAP}
                      itemEntering={null}
                      itemExiting={null}
                      // 보스를 빼면 카드의 폭과 짝이 바로 바뀐다. 고리만 미끄러지면 카드와 따로 움직인다.
                      itemsLayoutTransitionMode="reorder"
                      onOrderChange={() => {
                        'worklet'
                        runOnJS(selectionFeedback)()
                      }}
                      onDragEnd={({ fromIndex, toIndex }) => props.onChange(moveWithinGroup(bosses, group.ocid, fromIndex, toIndex))}
                    >
                      {group.bosses.map((boss) => (
                        <TutorialAnchor key={ringKey(boss)} name="party-boss-row">
                          <BossRing boss={boss} />
                          <RemoveButton
                            label={`${characterName} ${bossShortNameOf(boss.bossKey, boss.bossKey)} 빼기`}
                            onPress={() => props.onChange(bosses.filter((one) => ringKey(one) !== ringKey(boss)))}
                          />
                        </TutorialAnchor>
                      ))}
                    </Sortable.Flex>
                  )}
                </View>
              </View>
            </View>
          )
        })}
      </View>
      {!readOnly && (
        // 테두리 대신 card-inset 면으로 캐릭터 카드와 가른다.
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
