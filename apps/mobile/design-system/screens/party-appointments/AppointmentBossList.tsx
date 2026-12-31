/**
 * 등록 시트 보스 목록의 브라우저 판. 캐릭터마다 카드 하나를 두고 왼쪽에 얼굴과 이름을, 오른쪽에 보스 줄을 쌓는다. 줄은 손잡이 · 초상 ·
 * 보스 · 난이도 · `✕` 이고, 상세(읽기 모드)에서는 손잡이 · `✕` · 보스 추가 칸 없이 줄만 선다. 끌어서 차례를 바꾸는 움직임은 옮기지 않는다.
 * 태블릿은 카드를 두 열로 놓는다
 */
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import type { AppointmentBossListProps } from '../../../src/app/party-appointments/AppointmentBossList'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { PlusIcon, XIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BossPortrait } from '../../parts/molecules/BossPortrait'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { CharacterGroupLabel } from '../../parts/organisms/CharacterGroupLabel'
import { DragHandle } from '../../parts/organisms/CharacterRow'
import { TutorialAnchor } from '../../tutorial-anchor'

export type { AppointmentBossListProps } from '../../../src/app/party-appointments/AppointmentBossList'

/** 같은 보스를 다른 캐릭터로 넣을 수 있어 보스 key 만으로는 줄이 안 갈린다 */
function rowKey(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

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
  const isTablet = isTabletLayout(useDesignLayout())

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
                {group.bosses.map((boss) => (
                  <View key={rowKey(boss)} className={ROW_CLASS}>
                    {!readOnly && <DragHandle />}
                    <RowBody boss={boss} />
                    {!readOnly && (
                      <Pressable
                        role="button"
                        aria-label={`${props.names.get(boss.ocid) ?? ''} ${bossShortNameOf(boss.bossKey, boss.bossKey)} 빼기`}
                        onPress={() => props.onChange(bosses.filter((one) => rowKey(one) !== rowKey(boss)))}
                        className="ml-auto"
                      >
                        <XIcon className="h-3.5 w-3.5 text-text-disabled" strokeWidth={2} aria-hidden />
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ColumnGrid>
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
