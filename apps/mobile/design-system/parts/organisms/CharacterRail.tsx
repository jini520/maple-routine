/**
 * 초상화 레일 organism 의 브라우저 판. 앱의 가로 `ScrollView` 자리에 가로로 넘치는 상자를 두고 스크롤바는 그리지 않는다. 고를 때의 촉각
 * 피드백은 브라우저에 없어 고르기만 한다
 */
import type { CharacterRailProps } from '../../../src/components/organisms/CharacterRail/CharacterRail'
import { PORTRAIT_RAIL } from '@maple-routine/tokens/portrait-metrics'
import { RAIL_EDGE_PADDING } from '../../../src/components/organisms/CharacterRail/rail-edge'
import { View } from '../../native'
import { CharacterPortrait } from './CharacterPortrait'

export function CharacterRail(props: CharacterRailProps): React.JSX.Element {
  return (
    <View testID="character-rail">
      <div data-testid="character-rail-scroll" className="rn-view" style={{ overflowX: 'auto' }}>
        <View className="flex-row self-start" style={{ paddingHorizontal: RAIL_EDGE_PADDING, gap: PORTRAIT_RAIL.gap }}>
          {props.entries.map((entry) => (
            <View key={entry.ocid} data-tutorial={entry.ocid === props.selectedOcid ? undefined : 'calculator-character'}>
              <CharacterPortrait
                variant="rail"
                ocid={entry.ocid}
                characterName={entry.characterName}
                level={entry.level}
                imageUrl={entry.imageUrl}
                rings={entry.rings}
                unavailable={entry.unavailable}
                isSelected={entry.ocid === props.selectedOcid}
                onPress={() => props.onSelect(entry.ocid)}
              />
            </View>
          ))}
        </View>
      </div>
    </View>
  )
}
