/**
 * 보스 추가 단계 첫 줄 캐릭터 드롭다운의 브라우저 판. 캐릭터가 바뀔 때 얼굴이 튀는 움직임은 옮기지 않는다
 */
import type { PickerCharacter } from '@maple-routine/core/features/party-appointments/picker-source'

import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { SelectChevron, SelectField } from '../../parts/organisms/SelectField'

export function PickerCharacterSelect(props: {
  characters: readonly PickerCharacter[]
  ocid: string
  onSelect: (ocid: string) => void
}): React.JSX.Element {
  const current = props.characters.find((character) => character.ocid === props.ocid)

  return (
    <SelectField
      label="캐릭터"
      testID="boss-picker-character"
      tall
      options={props.characters.map((character) => ({ value: character.ocid, label: character.name }))}
      selected={props.ocid}
      onSelect={(value) => {
        if (value !== null) props.onSelect(value)
      }}
      renderTrigger={(open, isOpen) => (
        <Pressable role="button" aria-label="캐릭터 고르기" onPress={open} className="flex-1 flex-row items-center gap-2.5">
          {/* 원 밖으로 나온 머리가 옆 이름 위에 서야 한다 */}
          <View style={{ zIndex: 1 }}>
            <CharacterAvatar overFrame imageUrl={current?.imageUrl ?? null} name={current?.name ?? ''} size={22} className="bg-surface-2" mirrored />
          </View>
          <Text className="text-sm font-semibold text-text">{current?.name ?? ''}</Text>
          {current?.level != null && <Text className="text-xs text-text-muted">Lv.{current.level}</Text>}
          <View className="ml-auto">
            <SelectChevron open={isOpen} />
          </View>
        </Pressable>
      )}
      renderOption={(option, isSelected) => {
        const character = props.characters.find((one) => one.ocid === option.value)
        return (
          <View className="flex-row items-center gap-2.5">
            <CharacterAvatar overFrame imageUrl={character?.imageUrl ?? null} name={option.label} size={20} className="bg-surface-2" mirrored />
            <Text className={`text-sm font-semibold ${isSelected ? 'text-primary-ink' : 'text-text'}`}>{option.label}</Text>
            {character?.level != null && <Text className="text-11 text-text-muted">Lv.{character.level}</Text>}
            <Text className="ml-auto text-11 text-text-muted">보스 {character?.registeredCount ?? 0}</Text>
          </View>
        )
      }}
    />
  )
}
