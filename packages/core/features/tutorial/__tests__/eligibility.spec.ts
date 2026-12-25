import type { BossPartyEvidence } from '../../../storage/guide-signals'
import { needsDifficultyGuide, needsLootGuide, needsPartySizeGuide } from '../eligibility'

type Entry = BossPartyEvidence['entries'][number]

const LUCID_HARD = { ocid: 'ocid-1', bossKey: 'lucid', difficulty: 'hard' }

function entry(over: Partial<Entry> = {}): Entry {
  return { ...LUCID_HARD, periodKey: '2026-12-24', isParty: true, isCleared: true, ...over }
}

describe('인원', () => {
  it('파티로 정한 보스가 하나도 없으면 보여 준다. 1인으로 정한 보스만 있어도 보여 준다', () => {
    expect(needsPartySizeGuide({ settings: [], entries: [] })).toBe(true)
    expect(needsPartySizeGuide({ settings: [{ ...LUCID_HARD, isParty: false }], entries: [] })).toBe(true)
  })

  it('파티로 정한 보스가 있고 거듭 고친 흔적이 없으면 보여 주지 않는다', () => {
    const settings = [{ ...LUCID_HARD, isParty: true }]

    expect(needsPartySizeGuide({ settings, entries: [] })).toBe(false)
    // 정해 둔 보스가 매주 파티로 적히는 것은 정한 대로다.
    expect(needsPartySizeGuide({ settings, entries: [entry(), entry({ periodKey: '2026-12-17' })] })).toBe(false)
  })

  it('정하지 않은 보스를 두 주 파티로 고쳐 적었으면 보여 주고, 한 주면 보여 주지 않는다', () => {
    const settings = [{ ocid: 'ocid-1', bossKey: 'lotus', difficulty: 'hard', isParty: true }]

    expect(needsPartySizeGuide({ settings, entries: [entry()] })).toBe(false)
    expect(needsPartySizeGuide({ settings, entries: [entry(), entry({ periodKey: '2026-12-17' })] })).toBe(true)
    expect(needsPartySizeGuide({ settings, entries: [entry(), entry({ periodKey: '2026-12-17', ocid: 'ocid-2' })] })).toBe(false)
  })

  // 1인으로 정한 보스를 이번 주만 파티로 고치는 것은 `변경` 을 맞게 쓴 것이다.
  it('1인으로 정한 보스를 고쳐 적은 것은 세지 않는다', () => {
    const settings = [
      { ...LUCID_HARD, isParty: false },
      { ocid: 'ocid-1', bossKey: 'lotus', difficulty: 'hard', isParty: true },
    ]

    expect(needsPartySizeGuide({ settings, entries: [entry(), entry({ periodKey: '2026-12-17' })] })).toBe(false)
  })
})

describe('난이도', () => {
  const settings = [{ ...LUCID_HARD, isParty: true }]

  it('정하지 않은 난이도로 잡아 솔로로 적혔고 다른 난이도는 파티로 정해 두었으면 보여 준다', () => {
    expect(needsDifficultyGuide({ settings, entries: [entry({ difficulty: 'normal', isParty: false })] })).toBe(true)
  })

  it('잡지 않은 기록 · 그 난이도도 정한 보스 · 다른 캐릭터의 설정은 세지 않는다', () => {
    const solo = entry({ difficulty: 'normal', isParty: false })

    expect(needsDifficultyGuide({ settings, entries: [{ ...solo, isCleared: false }] })).toBe(false)
    expect(needsDifficultyGuide({ settings: [...settings, { ...solo, isParty: false }], entries: [solo] })).toBe(false)
    expect(needsDifficultyGuide({ settings, entries: [{ ...solo, ocid: 'ocid-2' }] })).toBe(false)
  })
})

describe('전리품', () => {
  it('사냥 기록이 없거나, 보관하고 한 번도 팔지 않았으면 보여 준다', () => {
    expect(needsLootGuide({ hasHunt: false, hasStored: false, hasSold: false })).toBe(true)
    expect(needsLootGuide({ hasHunt: true, hasStored: true, hasSold: false })).toBe(true)
    expect(needsLootGuide({ hasHunt: true, hasStored: false, hasSold: false })).toBe(false)
    expect(needsLootGuide({ hasHunt: true, hasStored: true, hasSold: true })).toBe(false)
  })
})
