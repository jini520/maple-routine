/**
 * 가로 태블릿 보스 관리의 캐릭터 목록의 브라우저 판. 초상화 레일을 대신해 보스 목록 왼쪽에 선다. 고를 때의 촉각 피드백은 브라우저에 없다
 */
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/store'

import { MANAGE_CHARACTER_LIST_WIDTH_PX } from '../../../src/app/content-scheduler/scheduler-board-layout'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'

/**
 * 캐릭터를 고르는 세로 목록. 고른 줄은 강조 바탕이다
 * @example <ManageCharacterList characters={characters} selectedOcid={ocid} onSelect={noop} />
 */
export function ManageCharacterList(props: {
  characters: readonly BossCharacterView[]
  selectedOcid: string
  onSelect: (ocid: string) => void
}): React.JSX.Element {
  return (
    <View className="shrink-0 gap-2" style={{ width: MANAGE_CHARACTER_LIST_WIDTH_PX }}>
      {props.characters.map((character) => {
        const selected = character.ocid === props.selectedOcid
        const unavailable = character.error?.kind === 'characterUnavailable'
        return (
          <Pressable
            key={character.ocid}
            testID="boss-manage-character"
            role="button"
            aria-label={character.characterName}
            aria-selected={selected}
            onPress={() => props.onSelect(character.ocid)}
            className={`flex-row items-center gap-2.5 rounded-[14px] py-2.5 pl-3 pr-4 ${selected ? 'bg-primary-tint' : 'bg-surface'}`}
          >
            <CharacterAvatar
              overFrame
              imageUrl={character.imageUrl ?? null}
              name={character.characterName}
              size={36}
              className="bg-surface-2"
              unavailable={unavailable}
              mirrored
            />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className={`text-sm font-semibold ${selected ? 'text-primary-ink' : 'text-text'}`}>
                {character.characterName}
              </Text>
              {unavailable ? (
                <Text className="text-xs text-error-ink">조회할 수 없는 캐릭터</Text>
              ) : (
                character.level != null && <Text className="text-xs text-text-muted">Lv.{character.level}</Text>
              )}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
