/**
 * 등록 시트의 보스 목록. 캐릭터마다 카드 하나를 두고, 왼쪽에 얼굴과 이름을, 오른쪽에 그 캐릭터의 보스 줄을 쌓는다.
 *
 * 줄은 손잡이 · 초상 · 보스 · 난이도 · `✕` 이다. 손잡이를 끌어 **같은 묶음 안에서** 차례를 바꾸고 `✕` 로 뺀다.
 * 캐릭터와 난이도는 보스 추가 화면에서 바꾼다. 상세(읽기 모드)에서는 손잡이 · `✕` · 보스 추가 칸 없이 줄만 선다.
 * 태블릿은 카드를 두 열로 놓는다.
 */
import { Pressable, View } from 'react-native'
import { runOnJS } from 'react-native-reanimated'
import Sortable from 'react-native-sortables'

import { Badge, PlusIcon, Text, XIcon } from '../../components/atoms'
import { BossPortrait } from '../../components/molecules/BossPortrait/BossPortrait'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { CharacterGroupLabel } from '../../components/organisms/CharacterGroupLabel/CharacterGroupLabel'
import { DragHandle } from '../../components/organisms/CharacterRow/DragHandle'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { groupBossesByCharacter, moveWithinGroup } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossShortNameOf, bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { selectionFeedback } from '@maple-routine/core/native/haptics'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { TutorialAnchor } from '../../lib/tutorial-anchor'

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

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 줄이 안 갈린다 */
function rowKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

/** 줄 하나의 가운데(초상 · 이름 · 난이도). 손잡이와 `✕` 는 부르는 쪽이 앞뒤에 붙인다 */
function RowBody(props: { boss: PartyAppointmentBoss }): React.JSX.Element {
  const { boss } = props
  const name = bossShortNameOf(boss.bossKey, boss.bossKey)
  return (
    <>
      <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={name} size={28} />
      <Text className="shrink text-sm font-semibold text-text" numberOfLines={1}>
        {name}
      </Text>
      <Badge variant={boss.difficulty as BossDifficulty} size="xs">
        {DIFFICULTY_NAME[boss.difficulty as BossDifficulty] ?? boss.difficulty}
      </Badge>
    </>
  )
}

const ROW_CLASS = 'h-[38px] flex-row items-center gap-2'

export function AppointmentBossList(props: AppointmentBossListProps): React.JSX.Element {
  const { bosses } = props
  const readOnly = props.readOnly === true
  const groups = groupBossesByCharacter(bosses)
  const isTablet = isTabletLayout(useScreenLayout())

  return (
    <View className="gap-1.5 px-4">
      <Text className="text-11 font-bold text-text-muted">보스 {bosses.length}</Text>
      <View className="gap-2">
        <ColumnGrid testID="appointment-boss-columns" columns={isTablet ? 2 : 1}>
          {groups.map((group) => (
            <View
              key={group.ocid}
              testID="appointment-boss-card"
              className={`flex-row items-center rounded-[16px] bg-surface py-1.5 pl-2.5 pr-3 ${readOnly ? 'gap-3' : 'gap-1.5'}`}
            >
              <CharacterGroupLabel name={props.names.get(group.ocid) ?? ''} imageUrl={props.faces.get(group.ocid) ?? null} />
              <View className="min-w-0 flex-1">
                {readOnly ? (
                  group.bosses.map((boss) => (
                    <View key={rowKey(boss)} className={ROW_CLASS}>
                      <RowBody boss={boss} />
                    </View>
                  ))
                ) : (
                  // 카드마다 정렬 줄이 따로라, 끌어도 다른 캐릭터 카드로는 못 넘어간다.
                  <Sortable.Grid
                    columns={1}
                    rowGap={0}
                    data={group.bosses}
                    keyExtractor={rowKey}
                    customHandle
                    dragActivationDelay={0}
                    activeItemScale={1}
                    inactiveItemOpacity={1}
                    itemEntering={null}
                    itemExiting={null}
                    onOrderChange={() => {
                      'worklet'
                      runOnJS(selectionFeedback)()
                    }}
                    onDragEnd={({ fromIndex, toIndex }) => props.onChange(moveWithinGroup(bosses, group.ocid, fromIndex, toIndex))}
                    renderItem={({ item }) => {
                      const name = bossShortNameOf(item.bossKey, item.bossKey)
                      const characterName = props.names.get(item.ocid) ?? ''
                      return (
                        // 줄에 카드 색을 깐다. 없으면 끄는 줄 아래로 지나가는 줄의 글자가 비친다.
                        <View testID="appointment-boss-row" className="bg-surface">
                          <TutorialAnchor name="party-boss-row" className={ROW_CLASS}>
                            <Sortable.Handle>
                              <DragHandle />
                            </Sortable.Handle>
                            <RowBody boss={item} />
                            <Pressable
                              role="button"
                              aria-label={`${characterName} ${name} 빼기`}
                              hitSlop={8}
                              onPress={() => props.onChange(bosses.filter((boss) => rowKey(boss) !== rowKey(item)))}
                              className="ml-auto"
                            >
                              <XIcon className="h-3.5 w-3.5 text-text-disabled" strokeWidth={2} aria-hidden />
                            </Pressable>
                          </TutorialAnchor>
                        </View>
                      )
                    }}
                  />
                )}
              </View>
            </View>
          ))}
        </ColumnGrid>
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
