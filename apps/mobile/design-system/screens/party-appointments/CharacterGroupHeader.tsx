/**
 * 시트 보스 목록의 캐릭터 묶음 머리 줄 브라우저 판. 캐릭터 얼굴 · 이름 · 보스 수
 */
import type { CharacterGroupHeaderProps } from '../../../src/app/party-appointments/CharacterGroupHeader'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'

export type { CharacterGroupHeaderProps } from '../../../src/app/party-appointments/CharacterGroupHeader'

export function CharacterGroupHeader(props: CharacterGroupHeaderProps): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-1.5">
      <CharacterAvatar overFrame imageUrl={props.imageUrl} name={props.name} size={20} className="bg-surface-2" mirrored />
      <Text className="shrink text-sm font-bold text-text" numberOfLines={1}>
        {props.name}
      </Text>
      <Text className="text-11 text-text-muted">보스 {props.count}</Text>
    </View>
  )
}
