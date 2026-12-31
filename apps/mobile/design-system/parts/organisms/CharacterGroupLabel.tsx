/**
 * 캐릭터 카드 왼쪽의 얼굴 · 이름 organism 의 브라우저 판. 열 폭 · 얼굴 크기 · 이름 글자는 앱의 `label-metrics` 를 읽는다
 */
import type { CharacterGroupLabel as AppCharacterGroupLabel } from '../../../src/components/organisms/CharacterGroupLabel/CharacterGroupLabel'
import { CHARACTER_LABEL_WIDTH, FACE_SIZE, NAME_TEXT } from '../../../src/components/organisms/CharacterGroupLabel/label-metrics'
import { View } from '../../native'
import { CharacterAvatar } from '../molecules/CharacterAvatar'
import { CharacterName, useNameLines } from '../molecules/CharacterName'

export function CharacterGroupLabel(props: Parameters<typeof AppCharacterGroupLabel>[0]): React.JSX.Element {
  const { linesOf, probe } = useNameLines([props.name], NAME_TEXT, CHARACTER_LABEL_WIDTH)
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
      <CharacterName name={props.name} lines={linesOf(props.name)} cellWidth={CHARACTER_LABEL_WIDTH} textStyle={NAME_TEXT} />
      {probe}
    </View>
  )
}
