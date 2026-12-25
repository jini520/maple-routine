/**
 * 가로 태블릿의 보스 관리에서 보스 목록 왼쪽에 서는 캐릭터 목록. 초상화 레일을 대신해 캐릭터를 고른다. 모양은 주간 보스 수입 계산기의
 * 목록과 같다.
 *
 * @example <ManageCharacterList characters={characters} selectedOcid={selected.ocid} onSelect={selectCharacter} />
 */
import { Pressable, View } from 'react-native'

import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { selectionFeedback } from '@maple-routine/core/native/haptics'

import { Text } from '../../components/atoms'
import { CharacterAvatar } from '../../components/molecules/CharacterAvatar/CharacterAvatar'
import { MANAGE_CHARACTER_LIST_WIDTH_PX } from '../content-scheduler/scheduler-board-layout'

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
            // 레일처럼 고른 캐릭터가 바뀔 때만 두드린다.
            onPress={() => {
              if (!selected) selectionFeedback()
              props.onSelect(character.ocid)
            }}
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
