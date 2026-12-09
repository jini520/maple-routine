import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'

import type { Cards } from '../../card'
import { ADELE, KANG_EUNHO } from '../../demo'
import { View } from '../../native'
import { CharacterPortrait } from '../../parts/organisms/CharacterPortrait'

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

export const cards: Cards = {
  CharacterPortrait: {
    height: 150,
    width: 520,
    render: () => (
      <View className="flex-row items-start gap-6">
        <View className="items-center gap-2">
          <CharacterPortrait variant="rail" ocid={ADELE.ocid} characterName={ADELE.name} level={ADELE.level} imageUrl={ADELE.imageUrl} rings={[]} isSelected onPress={noop} />
          <Label>rail · 링 0</Label>
        </View>
        <View className="items-center gap-2">
          <CharacterPortrait
            variant="rail"
            ocid={ADELE.ocid}
            characterName={ADELE.name}
            level={ADELE.level}
            imageUrl={ADELE.imageUrl}
            rings={[{ label: '주간', completed: 6, total: 8 }]}
            isSelected
            onPress={noop}
          />
          <Label>rail · 링 1</Label>
        </View>
        <View className="items-center gap-2">
          <CharacterPortrait
            variant="rail"
            ocid={ADELE.ocid}
            characterName={ADELE.name}
            level={ADELE.level}
            imageUrl={ADELE.imageUrl}
            rings={[
              { label: '일일', completed: 4, total: 6 },
              { label: '주간', completed: 2, total: 5 },
            ]}
            isSelected
            onPress={noop}
          />
          <Label>rail · 링 2</Label>
        </View>
        <View className="items-center gap-2">
          <CharacterPortrait
            variant="rail"
            ocid={KANG_EUNHO.ocid}
            characterName={KANG_EUNHO.name}
            level={KANG_EUNHO.level}
            imageUrl={KANG_EUNHO.imageUrl}
            rings={[{ label: '주간', completed: 6, total: 8 }]}
            isSelected={false}
            onPress={noop}
          />
          <Label>rail · 안 고름</Label>
        </View>
        <View className="items-center gap-2">
          <CharacterPortrait
            variant="compact"
            mirrored
            characterName={ADELE.name}
            imageUrl={ADELE.imageUrl}
            clears={{ cleared: 9, total: WEEKLY_BOSS_CLEAR_LIMIT, label: '주간' }}
          />
          <Label>compact</Label>
        </View>
      </View>
    ),
  },
}
