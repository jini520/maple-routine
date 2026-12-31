/**
 * 캐릭터 카드 왼쪽의 얼굴과 이름. 파티 스케줄 시트의 보스 목록과 보스 고르기의 선택 줄이 쓴다.
 *
 * 열 폭이 카드마다 같아 보스가 시작하는 자리가 맞는다. 열 폭을 넘는 이름은 두 줄로 나눈다.
 */
import { View } from 'react-native'

import { CharacterAvatar } from '../../molecules/CharacterAvatar/CharacterAvatar'
import { CharacterName } from '../../molecules/CharacterName/CharacterName'
import { useNameLines } from '../../molecules/CharacterName/use-name-lines'
import { CHARACTER_LABEL_WIDTH, FACE_SIZE, NAME_TEXT } from './label-metrics'

export function CharacterGroupLabel(props: { name: string; imageUrl: string | null }): React.JSX.Element {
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
