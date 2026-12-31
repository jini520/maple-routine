import { calculatorPickerSections } from '@maple-routine/core/features/boss-profit-calculator/picker'
import { bossPickerSections, pickedDifficultyOf, type PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { activeBossesInSection, activeDifficultiesNow, WEEKLY_BOSS_CLEAR_LIMIT, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import { CharacterFace } from '../../../src/components/molecules/CharacterFace'
import { PickerCharacterSelect } from '../../../src/components/molecules/PickerCharacterSelect'
import { BossPickerBody, BossPickerTray } from '../../../src/components/organisms/BossPicker'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS, KANG_EUNHO } from '../../demo'

const noop = () => undefined
const NOW = new Date('2026-12-08T12:00:00+09:00')

/** 지금 기간 난이도 가운데 결정석 가격이 가장 높은 난이도와 그 가격 */
function priciest(entry: BossEntry): { readonly difficulty: string; readonly price: number } {
  return activeDifficultiesNow(entry.key, NOW).reduce(
    (best, difficulty) => {
      const price = currentCrystalPriceMeso(entry.key, difficulty, entry.cycle, NOW) ?? 0
      return price > best.price ? { difficulty, price } : best
    },
    { difficulty: entry.difficulties.at(-1) ?? '', price: -1 },
  )
}

/** 결정석 가격이 높은 차례의 주간 보스 12개. 타일의 난이도는 그 보스의 가장 비싼 난이도 */
const TOP_WEEKLY: PickerTile[] = activeBossesInSection('weekly', NOW)
  .map((entry) => ({ bossKey: entry.key, ...priciest(entry) }))
  .sort((a, b) => b.price - a.price)
  .slice(0, WEEKLY_BOSS_CLEAR_LIMIT)
  .map(({ bossKey, difficulty }) => ({ bossKey, difficulty }))

/** 스케줄러에 등록한 보스. 스케줄러 화면과 같은 보스 표 차례 */
const REGISTERED: PickerTile[] = activeBossesInSection('weekly', NOW).flatMap((entry) => TOP_WEEKLY.filter((tile) => tile.bossKey === entry.key))

const PICKER_CHARACTERS = DEMO_CHARACTERS.map((character) => ({
  ocid: character.ocid,
  name: character.name,
  level: character.level,
  imageUrl: character.imageUrl,
  worldKey: character.worldKey,
  registeredCount: REGISTERED.length,
}))

const TRAY_CHARACTERS = new Map(DEMO_CHARACTERS.map((character) => [character.ocid, { name: character.name, imageUrl: character.imageUrl, worldKey: character.worldKey }]))

const picksOf = (ocid: string, count: number): PartyAppointmentBoss[] => TOP_WEEKLY.slice(0, count).map((tile) => ({ ...tile, ocid }))

/** 파티 스케줄의 보스 추가에서 고른 보스. 아델 셋 · 강은호 둘 */
const APPOINTMENT_PICKED = [...picksOf(ADELE.ocid, 3), ...picksOf(KANG_EUNHO.ocid, 2)]

/** 계산기에서 등록한 주간 보스를 모두 고른 것 */
const CALCULATOR_PICKED = REGISTERED.map((tile) => ({ ...tile, ocid: ADELE.ocid }))

const APPOINTMENT_SECTIONS = bossPickerSections({ ocid: ADELE.ocid, registered: REGISTERED, partySizes: {}, partyShares: {}, now: NOW })
const CALCULATOR_SECTIONS = calculatorPickerSections({ worldKey: ADELE.worldKey, registered: REGISTERED, now: NOW })

export const cards = {
  BossPickerBody: {
    height: 600,
    render: () => (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-[13px]">
          <BossPickerBody
            character={<PickerCharacterSelect characters={PICKER_CHARACTERS} ocid={ADELE.ocid} onSelect={noop} />}
            groups={[
              { key: 'party', label: '파티', tiles: APPOINTMENT_SECTIONS.party },
              { key: 'scheduler', label: '스케줄러', tiles: APPOINTMENT_SECTIONS.scheduler },
              { key: 'all', label: '모든 보스', tiles: APPOINTMENT_SECTIONS.all, onlyWithAll: true },
            ]}
            selectedDifficulty={(tile) => pickedDifficultyOf(APPOINTMENT_PICKED, ADELE.ocid, tile.bossKey)}
            onPressTile={noop}
          />
        </div>
        <div className="flex flex-col gap-[13px]">
          <BossPickerBody
            character={
              <span className="flex h-10 min-w-0 items-center gap-2 rounded-full bg-field pr-4 pl-1.5">
                <CharacterFace imageUrl={ADELE.imageUrl} name={ADELE.name} size={28} overFrame mirrored />
                <span className="truncate text-sm font-bold text-text">{ADELE.name}</span>
              </span>
            }
            groups={[
              { key: 'season', label: '시즌 보스', tiles: CALCULATOR_SECTIONS.season },
              { key: 'scheduler', label: '스케줄러', tiles: CALCULATOR_SECTIONS.scheduler },
              { key: 'all', label: '모든 보스', tiles: CALCULATOR_SECTIONS.all, onlyWithAll: true },
            ]}
            selectedDifficulty={(tile) => pickedDifficultyOf(CALCULATOR_PICKED, ADELE.ocid, tile.bossKey)}
            onPressTile={noop}
          />
        </div>
      </div>
    ),
  },
  BossPickerTray: {
    height: 800,
    render: () => (
      <div className="flex flex-col gap-6">
        <BossPickerTray picked={APPOINTMENT_PICKED} characters={TRAY_CHARACTERS} onChange={noop} onConfirm={noop} />
        <BossPickerTray
          picked={CALCULATOR_PICKED}
          grouped={false}
          countLabel={`${CALCULATOR_PICKED.length} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
          confirmLabel="적용"
          onChange={noop}
          onConfirm={noop}
        />
        <BossPickerTray picked={[]} characters={TRAY_CHARACTERS} onChange={noop} onConfirm={noop} />
      </div>
    ),
  },
} satisfies Cards
