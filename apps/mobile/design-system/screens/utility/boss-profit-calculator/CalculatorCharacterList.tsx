/** 넓은 폭의 계산기에서 합계 카드 아래에 서는 캐릭터 목록의 브라우저 판. 줄마다 초상화 · 이름 · 레벨 · 주간 수입이다 */
import type { TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import { TABULAR_NUMS } from '../../../../src/constants/style/text-styles'
import type { DemoCharacter } from '../../../demo'
import { Pressable, View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { CharacterAvatar } from '../../../parts/molecules/CharacterAvatar'

function noop(): void {}

/**
 * 계산기의 캐릭터 목록
 * @example <CalculatorCharacterList characters={scene.characters} totals={characterTotals} selectedOcid={selected.ocid} />
 */
export function CalculatorCharacterList(props: {
  readonly characters: readonly DemoCharacter[]
  /** 캐릭터마다 주간 수입 */
  readonly totals: readonly TotalCharacter[]
  readonly selectedOcid: string
}): React.JSX.Element {
  return (
    <View testID="calculator-character-list" className="gap-2">
      {props.characters.map((character) => {
        const selected = character.ocid === props.selectedOcid
        const meso = props.totals.find((total) => total.ocid === character.ocid)?.meso ?? 0
        return (
          <Pressable
            key={character.ocid}
            role="button"
            aria-label={character.name}
            aria-selected={selected}
            onPress={noop}
            className={`flex-row items-center gap-2.5 rounded-[14px] py-2.5 pl-3 pr-4 ${selected ? 'bg-primary-tint' : 'bg-surface'}`}
          >
            <CharacterAvatar overFrame imageUrl={character.imageUrl} name={character.name} size={36} className="bg-surface-2" mirrored />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className={`text-sm font-semibold ${selected ? 'text-primary-ink' : 'text-text'}`}>
                {character.name}
              </Text>
              <Text className="text-xs text-text-muted" style={TABULAR_NUMS}>
                Lv.{character.level}
              </Text>
            </View>
            <Text className={`text-sm font-bold ${meso === 0 ? 'text-text-disabled' : 'text-text'}`} style={TABULAR_NUMS}>
              {formatMesoUnits(meso)}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
