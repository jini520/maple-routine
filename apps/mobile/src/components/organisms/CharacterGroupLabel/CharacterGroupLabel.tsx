/**
 * 목록 카드 · 선택 줄에서 캐릭터 묶음 왼쪽 열에 서는 얼굴과 이름. 열 폭이 묶음마다 같아 보스 줄의 왼쪽 끝이 맞는다.
 */
import { View } from 'react-native'

import { Text } from '../../atoms'
import { CharacterAvatar } from '../../molecules/CharacterAvatar/CharacterAvatar'
import { CHARACTER_LABEL_WIDTH, FACE_SIZE, NAME_MAX_SCALE } from './label-metrics'

export function CharacterGroupLabel(props: { name: string; imageUrl: string | null }): React.JSX.Element {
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
