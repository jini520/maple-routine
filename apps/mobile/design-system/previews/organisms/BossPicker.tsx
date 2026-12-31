import { pickedDifficultyOf, type PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { bossPortraitAssetIdOf, bossShortNameOf, supportedDifficultiesOf } from '@maple-routine/core/lib/boss/bosses'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { ITEM_PORTRAIT } from '../../../src/components/organisms/BossPicker/picker-metrics'
import { bossRingBox } from '../../../src/components/organisms/BossRingPortrait/boss-ring-box'
import { ADELE } from '../../demo'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { BossDifficultyPopover, BossPickerBody, BossPickerTray } from '../../parts/organisms/BossPicker'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'

function noop(): void {}

/** Figma 의 타일 다섯. 난이도는 `모든 보스` 묶음처럼 가장 높은 난이도다 */
const TILES: PickerTile[] = ['zakum', 'magnus', 'papulatus', 'lotus', 'damien'].map((bossKey) => {
  const difficulties = supportedDifficultiesOf(bossKey)
  return { bossKey, difficulty: difficulties[difficulties.length - 1] ?? '' }
})
/** 고른 보스. Figma 처럼 앞의 둘이다 */
const PICKED: PartyAppointmentBoss[] = TILES.slice(0, 2).map((tile) => ({ bossKey: tile.bossKey, difficulty: tile.difficulty, ocid: ADELE.ocid }))
/** `등록됨` 이 붙는 보스 */
const REGISTERED = 'lotus'
/** 난이도 캡슐을 연 칸. 장면 상자 기준 자리다 */
const EDITING = { bossKey: 'lotus', difficulty: 'hard' } as const
const ANCHOR = { left: 170, top: 74, ...bossRingBox(ITEM_PORTRAIT) }

function Label(props: { children: string }): React.JSX.Element {
  return <span className="px-4 text-xs text-text-muted">{props.children}</span>
}

/** 계산기 시트의 캐릭터 자리. 바꿀 수 없는 캐릭터 알약이다 */
function CharacterPill(): React.JSX.Element {
  return (
    <View className="h-10 flex-row items-center gap-2 self-start rounded-full bg-surface pl-1.5 pr-4">
      <CharacterAvatar overFrame imageUrl={ADELE.imageUrl} name={ADELE.name} size={28} className="bg-surface-2" mirrored />
      <Text className="text-sm font-semibold text-text">{ADELE.name}</Text>
    </View>
  )
}

function Tray(props: { picked: PartyAppointmentBoss[] }): React.JSX.Element {
  return (
    <View className="px-4 pb-4 pt-3">
      <BossPickerTray
        picked={props.picked}
        grouped
        countLabel={`${props.picked.length}개 선택됨`}
        confirmLabel={`${props.picked.length}개 추가`}
        emptyLabel="보스를 선택해주세요"
        names={new Map([[ADELE.ocid, ADELE.name]])}
        faces={new Map([[ADELE.ocid, ADELE.imageUrl]])}
        flight={null}
        onFlightDone={noop}
        onPressItem={noop}
        onConfirm={noop}
      />
    </View>
  )
}

export const cards: Cards = {
  BossPicker: {
    height: 720,
    width: cardWidth(DESIGN_SCREEN_LAYOUT.windowWidthPx),
    render: () => (
      <View className="gap-3" style={{ width: DESIGN_SCREEN_LAYOUT.windowWidthPx }}>
        <Label>BossPickerBody</Label>
        <BossPickerBody
          character={<CharacterPill />}
          groups={[{ key: 'scheduler', label: '스케줄러', tiles: TILES }]}
          selectedDifficulty={(tile) => pickedDifficultyOf(PICKED, ADELE.ocid, tile.bossKey)}
          isRegistered={(tile) => tile.bossKey === REGISTERED}
          onPressTile={noop}
        />
        <Label>BossPickerTray</Label>
        <Tray picked={PICKED} />
        <Tray picked={[]} />
        <Label>BossDifficultyPopover</Label>
        <div className="relative" style={{ height: 140 }}>
          <View style={{ position: 'absolute', ...ANCHOR }}>
            <BossRingPortrait
              portraitAssetId={bossPortraitAssetIdOf(EDITING.bossKey)}
              label={bossShortNameOf(EDITING.bossKey, EDITING.bossKey)}
              difficulty={EDITING.difficulty}
              portraitSize={ITEM_PORTRAIT}
            />
          </View>
          <BossDifficultyPopover bossKey={EDITING.bossKey} difficulty={EDITING.difficulty} anchor={ANCHOR} onSelect={noop} onRemove={noop} onClose={noop} />
        </div>
      </View>
    ),
  },
}
