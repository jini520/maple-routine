// 웹 가계부 창의 사냥 · 사냥 전리품 판매 폼. 값과 저장할 기록은 앱과 같은 core 훅이 내고(그쪽 시험은 core `hunt-forms.spec`), 여기서는 웹이
// 480 창의 칸에 펼칠 때 정한 것을 본다. 새 사냥의 `입력 방식` 줄과 잠긴 사냥 효율, 고쳐 연 기록이 어느 모양으로 서는지, 전리품의 분류 칸이다.
import { NEXT_CORE, NEXT_REGION, seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '@maple-routine/core/__fixtures__/game-data/core-regions'
import { huntLootOn } from '@maple-routine/core/lib/cashbook/hunt-loot'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { HuntIncomeForm } from '../HuntIncomeForm'
import { HuntLootSaleForm } from '../HuntLootSaleForm'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const never = () => new Promise<never>(() => {})

const GROUND = 'tallahart_land_of_ash_and_silence_1'
const characters = [
  { ocid: 'ocid-eunho', name: '강은호', level: 299, worldKey: 'scania' },
  { ocid: 'ocid-cannon', name: '진격캐넌', level: 305, worldKey: 'luna' },
]

function income(over: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: 'income-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-eunho',
    earnedOn: '2026-11-26',
    category: 'hunting',
    item: null,
    itemKey: null,
    mesoAmount: null,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    ...over,
  }
}

function hunt(editing?: IncomeRecord, loadMesoRate: () => Promise<never> = never) {
  return html(
    <HuntIncomeForm
      editing={editing}
      dateKey={editing?.earnedOn ?? '2026-11-26'}
      characters={characters}
      lastHunts={{}}
      typedMesoRates={{}}
      loadMesoRate={loadMesoRate}
      loadHuntFragmentFloor={() => Promise.resolve(0)}
      loadHuntCoreFloors={() => Promise.resolve({})}
      onSave={noop}
      onDelete={editing === undefined ? undefined : noop}
      onClose={noop}
    />,
  )
}

function loot(category: 'hunt_loot_sale' | 'sol_erda_fragment', dateKey: string, editing?: IncomeRecord) {
  return html(
    <HuntLootSaleForm
      category={category}
      editing={editing}
      dateKey={dateKey}
      characters={characters}
      loadFragmentStorage={() => Promise.resolve(null)}
      loadHuntCoreStorage={() => Promise.resolve(null)}
      onSave={noop}
      onSaveMany={noop}
      onDelete={editing === undefined ? undefined : noop}
      onClose={noop}
    />,
  )
}

describe('사냥 폼', () => {
  // 새 사냥은 계산기로 연다. 사냥터 전에는 효율 줄을 없애지 않고 40마리 기준 글자를 흐리게 잠가, 고르는 순간 아래 줄이 밀리지 않는다.
  it('새 사냥은 칸 판 첫 줄의 입력 방식이 간편 입력인 계산기로 열리고, 사냥터 전에는 효율이 잠기고 요약이 비며 저장을 못 누른다', () => {
    const markup = hunt()
    expect(markup).toMatch(/role="radiogroup" aria-label="입력 방식"[\s\S]*?aria-checked="true"[^>]*>간편 입력<[\s\S]*?>핸즈<[\s\S]*?>직접 입력</)
    expect(markup.indexOf('aria-label="입력 방식"')).toBeLessThan(markup.indexOf('캐릭터 선택'))
    expect(markup).toMatch(/role="radiogroup" aria-label="사냥 효율" aria-disabled="true"/)
    expect(markup).toContain('lv.-')
    expect(markup).toContain('-마리')
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>저장/)
  })

  // 어느 모양인지는 기록이 정하고 바꾸면 다른 기록이 된다. 계산기 기록은 그때의 레벨 · 메획으로 다시 센 값이라 `약` 이 붙는다.
  it('계산기 기록을 고쳐 열면 입력 방식 줄 없이 계산기가 서고, 사냥터 요약과 어림 합계가 선다', () => {
    const markup = hunt(
      income({
        item: '재와 침묵의 땅 1',
        itemKey: GROUND,
        mesoAmount: 1_000_000_000,
        hunt: { mode: 'calculator', characterLevel: 294, missedMobs: 0, boosts: [], sojae: 4, fragments: 0, fragmentPrice: null, mesoRate: 180, unionTier: 3 },
      }),
    )
    expect(markup).not.toContain('aria-label="입력 방식"')
    expect(markup).toContain('40마리')
    expect(markup).toMatch(/aria-label="메소 획득량"[^>]*value="180"/)
    expect(markup).toContain('<span class="mr-1 text-xs font-normal text-text-muted">약</span>')
    expect(markup).not.toContain('≈')
    expect(markup).toContain('>수정<')
  })

  // 직접 입력은 메소를 사람이 본 값이라 `약` 이 없다. 소재는 캐릭터 바로 아래, 조각은 보관(가격 빈 칸)이면 가격 칸에 자리표시자가 선다.
  it('직접 입력 기록을 고쳐 열면 소재가 캐릭터 아래에 서고, 친 메소 · 조각 개수 · 비운 가격이 그대로다', () => {
    const markup = hunt(
      income({
        mesoAmount: 1_100_000_000,
        hunt: { mode: 'manual', typedMeso: 1_100_000_000, sojae: 4, fragments: 309, fragmentPrice: null },
      }),
    )
    expect(markup.indexOf('aria-label="소재"')).toBeLessThan(markup.indexOf('aria-label="획득 메소"'))
    expect(markup).toContain('value="1,100,000,000"')
    expect(markup).toMatch(/aria-label="솔 에르다 조각"[^>]*value="309"/)
    expect(markup).toMatch(/aria-label="조각 가격"[^>]*placeholder="미입력 시 보관"[^>]*value=""/)
    expect(markup).not.toContain('>약<')
    expect(markup).toContain('11<span class="text-lg">억</span>')
    expect(markup).not.toContain('어센틱코어')
  })

  // 핸즈는 사냥터를 고르지 않고 쓴 시간만큼 센다. 그때의 레벨 · 메획으로 다시 세어 `약` 이 붙고, 메획 줄은 핸즈 혜택을 더한 값이다.
  it('핸즈 기록을 고쳐 열면 지역 · 사냥터 · 효율 · 소비 줄 없이 메소 획득량과 시간이 서고, 어림 합계가 선다', () => {
    const markup = hunt(
      income({
        mesoAmount: 258_381_900,
        hunt: { mode: 'hands', characterLevel: 294, hours: 2, mesoRate: 165, fragments: 0, fragmentPrice: null },
      }),
    )
    expect(markup).not.toContain('aria-label="입력 방식"')
    for (const label of ['지역 선택', '사냥터 선택', 'aria-label="사냥 효율"', '>소비<']) expect(markup).not.toContain(label)
    expect(markup).toMatch(/aria-label="메소 획득량"[^>]*value="215"/)
    expect(markup).toMatch(/role="group" aria-label="시간"[\s\S]*?value="2"/)
    expect(markup).toContain('약 258,381,900')
  })

  // 지역을 고르지 않는 모양이라 캐릭터가 들어갈 수 있는 지역의 코어가 모두 선다. 낮은 지역의 코어가 조각 바로 아래다.
  it('코어가 나오는 지역에 들어가는 캐릭터의 직접 입력은 조각 아래에 코어 칸이 낮은 지역부터 선다', () => {
    const restore = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
    const markup = hunt(
      income({
        ocid: 'ocid-cannon',
        mesoAmount: 1_100_000_000,
        hunt: { mode: 'manual', typedMeso: 1_100_000_000, sojae: 4, fragments: 309, fragmentPrice: null, cores: [{ itemId: ULTIMA_CORE.id, quantity: 42, price: 5_000_000 }] },
      }),
    )
    restore()
    const at = ['솔 에르다 조각', ULTIMA_CORE.name, NEXT_CORE.name].map((name) => markup.indexOf(`aria-label="${name}"`))
    expect(at[0]).toBeGreaterThan(-1)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(markup).toMatch(new RegExp(`aria-label="${ULTIMA_CORE.name}"[^>]*value="42"`))
    expect(markup).toMatch(new RegExp(`aria-label="${ULTIMA_CORE.name} 가격"[^>]*value="5,000,000"`))
  })
})

describe('사냥 전리품 판매 폼', () => {
  // 열린 이벤트가 있는 날이면 네 칸이다. 조각 칸이 먼저이고, 보관 개수를 읽기 전에는 `-` 다.
  it('새 판매는 분류 네 칸 가운데 조각이 서고, 조각 블록 머리에 보유 자리가 있다', () => {
    const markup = loot('hunt_loot_sale', '2026-11-01')
    expect(markup).toMatch(/aria-label="분류"[\s\S]*>조각<[\s\S]*>코어<[\s\S]*>소비<[\s\S]*>이벤트</)
    expect(markup).toContain('솔 에르다 조각')
    expect(markup).toContain('보유')
  })

  // 고치기는 그 줄의 아이템 하나다. 소비는 NPC 가격이 정해져 개수만 친다.
  it('소비 아이템 기록을 고쳐 열면 분류 줄 없이 그 아이템 한 줄과 NPC 개당 가격이 선다', () => {
    const item = huntLootOn('2026-11-26').find((each) => each.type === 'consumable' && each.npcPriceMeso === 2750)
    const markup = loot('hunt_loot_sale', '2026-11-26', income({ category: 'hunt_loot_sale', itemKey: item?.key ?? null, mesoAmount: 8250, quantity: 3 }))
    expect(markup).not.toContain('aria-label="분류"')
    expect(markup).toContain('개당 2,750 메소')
    expect(markup).toMatch(/개수"[^>]*value="3"/)
  })

  // 옛 조각 정산 기록은 분류가 `sol_erda_fragment` 다. 전리품 판매의 조각 칸으로 열고, 받은 돈 · 뗀 몫 · 개수로 단가를 되짚는다.
  it('옛 조각 정산 기록은 조각 칸 하나로 열리고 개당 가격과 개수가 되살아난다', () => {
    const markup = loot(
      'sol_erda_fragment',
      '2026-11-26',
      income({ category: 'sol_erda_fragment', mesoAmount: 190_000_000, saleFeeMeso: 10_000_000, saleFeePercent: 5, quantity: 40 }),
    )
    expect(markup).not.toContain('aria-label="분류"')
    expect(markup).toMatch(/개당 가격"[^>]*value="5,000,000"/)
    expect(markup).toMatch(/개수"[^>]*value="40"/)
  })
})
