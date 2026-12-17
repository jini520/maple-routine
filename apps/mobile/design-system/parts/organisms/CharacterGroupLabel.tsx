/**
 * 캐릭터 묶음 머리 organism 의 브라우저 판. 열 폭 · 얼굴 크기는 앱의 `label-metrics` 를 읽는다
 */
import type { CharacterGroupLabel as AppCharacterGroupLabel } from '../../../src/components/organisms/CharacterGroupLabel/CharacterGroupLabel'
import { CHARACTER_LABEL_WIDTH, FACE_SIZE, NAME_MAX_SCALE } from '../../../src/components/organisms/CharacterGroupLabel/label-metrics'
import { View } from '../../native'
import { Text } from '../atoms/Text'
import { CharacterAvatar } from '../molecules/CharacterAvatar'

export function CharacterGroupLabel(props: Parameters<typeof AppCharacterGroupLabel>[0]): React.JSX.Element {
  return (
    <View testID="character-group-label" style={{ width: CHARACTER_LABEL_WIDTH }} className="items-center gap-0.5">
      <CharacterAvatar
        overFrame
        testID="character-group-face"
        mirrored
        imageUrl={props.imageUrl}
        name={props.name}
        size={FACE_SIZE}
        className="bg-surface-2"
      />
      <Text className="text-10 text-text-muted" numberOfLines={1} maxScale={NAME_MAX_SCALE}>
        {props.name}
      </Text>
    </View>
  )
}
