/**
 * 넓은 폭의 계산기에서 합계 카드 아래에 서는 캐릭터 목록. 초상화 레일을 대신해 캐릭터를 고르고, 줄마다 그 캐릭터의 주간 수입이 보인다.
 *
 * @example <CalculatorCharacterList characters={board.characters} totals={board.characterTotals} selectedOcid={selected.ocid} onSelect={select} />
 */
import { Pressable, View } from 'react-native'

import { Text } from '../../../components/atoms'
import { CharacterAvatar } from '../../../components/molecules/CharacterAvatar/CharacterAvatar'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import type { TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { selectionFeedback } from '@maple-routine/core/native/haptics'

export function CalculatorCharacterList(props: {
  characters: readonly BossCharacterView[]
  /** 캐릭터마다 주간 수입 */
  totals: readonly TotalCharacter[]
  selectedOcid: string
  onSelect: (ocid: string) => void
}): React.JSX.Element {
  return (
    <View testID="calculator-character-list" className="gap-2">
      {props.characters.map((character) => {
        const selected = character.ocid === props.selectedOcid
        const meso = props.totals.find((total) => total.ocid === character.ocid)?.meso ?? 0
        return (
          <TutorialAnchor key={character.ocid} name="calculator-character" of={character.ocid}>
            <Pressable
              testID={`calculator-character-${character.ocid}`}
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
              <CharacterAvatar overFrame imageUrl={character.imageUrl ?? null} name={character.characterName} size={36} className="bg-surface-2" mirrored />
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className={`text-sm font-semibold ${selected ? 'text-primary-ink' : 'text-text'}`}>
                  {character.characterName}
                </Text>
                {character.level != null && (
                  <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
                    Lv.{character.level}
                  </Text>
                )}
              </View>
              <Text className={`text-sm font-bold ${meso === 0 ? 'text-text-disabled' : 'text-text'}`} style={TABULAR_NUMS}>
                {formatMesoUnits(meso)}
              </Text>
            </Pressable>
          </TutorialAnchor>
        )
      })}
    </View>
  )
}
