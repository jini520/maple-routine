// 웹 주간 보스 수입 계산기. 금액 · 범례 줄 · 기록 줄은 앱과 같은 core(`features/boss-profit-calculator`)가 세고 그쪽 시험이 본다. 여기서는
// 웹이 정한 것을 본다. 제목 줄의 버튼이 상태마다 무엇인지, 캐릭터 카드의 모양과 링, 보스 카드 머리와 버튼 차례, 비율 보스의 배지, 보스 선택의
// 12개 잠금, 계산 기록 창의 연 기록 · 빈 상태, 카드 모양이다. 좁음 · 중간 폭은 `calculator-narrow.test.tsx` 가 본다.
import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import type { CharacterCardFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import { calculatorPickerSections } from '@maple-routine/core/features/boss-profit-calculator/picker'
import type { ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import type { CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { bossShortNameOf, isSeasonBoss, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BossProfitCalculatorBody, type CalculatorBodyState } from '../../templates/BossProfitCalculatorBody'
import { CalculatorBossCard, CalculatorCharacterCard, CalculatorSaveBar, CalculatorTotalCard } from '../CalculatorCards'
import { CalculatorBossPickerModal, CalculatorRecordsModal, type CalculatorRecordView } from '../CalculatorModals'
import { ItemSplitFeeCard } from '../ItemSplitCards'
import { ProfitRailCard } from '../ProfitCards'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const NOW = new Date('2026-10-20T12:00:00+09:00')
const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }

function boss(bossKey: string, shares: CalculatorBoss['shares'] = EVEN): CalculatorBoss {
  return { bossKey, difficulty: 'hard', partySize: 2, shares }
}

function body(state: CalculatorBodyState): string {
  return html(<BossProfitCalculatorBody faq={null} state={state} onOpenRecords={noop} onSave={noop} />)
}

function bossCard(bosses: readonly CalculatorBoss[]): string {
  return html(
    <CalculatorBossCard
      character={{ name: '아델', imageUrl: null }}
      total={0}
      bosses={bosses}
      countedBosses={bosses.length}
      payoutOf={() => 0}
      onOpenPicker={noop}
      onImport={noop}
      onReset={noop}
      onChangeDifficulty={noop}
      onChangePartySize={noop}
      onOpenParty={noop}
    />,
  )
}

describe('제목 줄', () => {
  it('읽는 동안에는 계산 기록만 서고 결과 저장은 없다', () => {
    const markup = body('loading')

    expect(markup).toContain('계산 기록')
    expect(markup).not.toContain('결과 저장')
    expect(markup).toContain('불러오고 있어요')
  })

  it('로그인 전에는 버튼 없이 제목과 로그인 안내만 선다', () => {
    const markup = body('signedOut')

    expect(markup).not.toContain('계산 기록')
    expect(markup).not.toContain('결과 저장')
    expect(markup).toContain('로그인하면 계산할 수 있어요')
  })

  it('캐릭터가 있으면 계산 기록과 결과 저장이 함께 선다', () => {
    const markup = body('ready')

    expect(markup).toContain('계산 기록')
    expect(markup).toContain('결과 저장')
  })
})

describe('캐릭터 카드', () => {
  function card(selected: boolean, chosenBosses = 3): string {
    return html(
      <CalculatorCharacterCard character={{ name: '아델', level: 298, imageUrl: null }} meso={1_000_000_000} chosenBosses={chosenBosses} selected={selected} onSelect={noop} />,
    )
  }

  /** 카드(`li`) 여는 태그의 클래스 */
  function classesOf(markup: string): string[] {
    return /<li [^>]*class="([^"]*)"/.exec(markup)?.[1].split(' ').filter(Boolean) ?? []
  }

  const GROUP: CharacterGroup = { ocid: 'a', characterName: '아델', imageUrl: null, bossRows: [], weeklySubtotals: [] }
  const FACTS: CharacterCardFacts = {
    totalMeso: 1_000_000_000,
    itemMeso: 0,
    revenueDrops: [],
    hasItemRevenue: false,
    cannotStateAmount: false,
    badgeIssue: undefined,
    valuableDrops: [],
    hasValuable: false,
    weeklyItemLines: [],
    clears: { cleared: 3, total: WEEKLY_BOSS_CLEAR_LIMIT, label: '주간' },
  }
  /** 중간 폭(`mid:`)의 클래스는 뺀다. 보스 수입은 그 폭에서 이름 아래에 금액을 놓아 여백이 다르다 */
  const profit = (selected: boolean) =>
    classesOf(html(<ProfitRailCard group={GROUP} facts={FACTS} issue={undefined} selected={selected} onSelect={noop} />)).filter((name) => !name.startsWith('mid:'))

  // 같은 웹에서 캐릭터를 고르는 카드가 페이지마다 다르게 생기면 어느 것이 같은 일을 하는지 알아보기 어렵다.
  it('넓은 폭에서 보스 수입 레일 카드와 같은 판 · 모서리 · 여백이고, 고른 카드만 눌린 카드다', () => {
    expect(classesOf(card(true))).toEqual(profit(true))
    expect(classesOf(card(false))).toEqual(profit(false))
    expect(card(true)).toContain('aria-pressed="true"')
    expect(card(false)).toContain('aria-pressed="false"')
    expect(card(false)).toContain('lucide-chevron-right')
  })

  it('링은 고른 주간 보스 수를 12 칸에 채우고, 처치가 아니라 고른 수로 읽힌다', () => {
    const markup = card(false, 3)
    const ring = /<svg role="img"[^>]*>.*?<\/svg>/.exec(markup)?.[0] ?? ''

    expect(ring).toContain(`aria-label="고른 주간 보스 3 / ${WEEKLY_BOSS_CLEAR_LIMIT}"`)
    expect(markup).not.toContain('처치')
    expect(ring.match(/<circle /g)).toHaveLength(WEEKLY_BOSS_CLEAR_LIMIT)
    expect(ring.match(/stroke-accent/g)).toHaveLength(3)
  })
})

describe('보스 카드', () => {
  it('보스가 없으면 머리에 안내 글이, 있으면 n / 12 배지가 선다', () => {
    const empty = bossCard([])
    const filled = bossCard([boss('lotus'), boss('damien')])

    expect(empty).toContain('이 캐릭터가 잡을 보스를 선택하세요')
    expect(empty).not.toContain(`/ ${WEEKLY_BOSS_CLEAR_LIMIT}`)
    expect(filled).toContain(`2 / ${WEEKLY_BOSS_CLEAR_LIMIT}`)
    expect(filled).not.toContain('이 캐릭터가 잡을 보스를 선택하세요')
  })

  it('비율로 나누는 보스는 인원 스테퍼 대신 비율 배지가 선다', () => {
    const name = bossShortNameOf('lotus', 'lotus')
    const even = bossCard([boss('lotus')])
    const ratio = bossCard([boss('lotus', { myShare: 2, sharesTotal: 3, splitFeePercent: null })])

    expect(even).toContain(`aria-label="${name} 파티 인원"`)
    expect(ratio).not.toContain(`aria-label="${name} 파티 인원"`)
    expect(ratio).toContain('66.667%')
  })

  it('머리 버튼은 초기화 · 보스 선택 · 스케줄러 데이터 가져오기 차례이고, 초기화는 지울 보스가 있을 때만 선다', () => {
    const buttons = (markup: string) => [...markup.matchAll(/>(초기화|보스 선택|스케줄러 데이터 가져오기)<\/button>/g)].map((match) => match[1])

    expect(buttons(bossCard([boss('lotus')]))).toEqual(['초기화', '보스 선택', '스케줄러 데이터 가져오기'])
    expect(buttons(bossCard([]))).toEqual(['보스 선택', '스케줄러 데이터 가져오기'])
    expect(bossCard([boss('lotus')])).not.toContain('aria-haspopup="menu"')
  })
})

describe('보스 선택 창', () => {
  it('12개를 고르면 고르지 않은 주간 보스 타일은 막고, 고른 타일은 다시 눌러 뺄 수 있다', () => {
    const tiles = calculatorPickerSections({ worldKey: 'scania', registered: [], now: NOW }).all.filter((tile) => !isSeasonBoss(tile.bossKey))
    const picked = tiles.slice(0, WEEKLY_BOSS_CLEAR_LIMIT).map((tile) => boss(tile.bossKey))
    const rest = tiles[WEEKLY_BOSS_CLEAR_LIMIT]
    const markup = html(
      <CalculatorBossPickerModal
        character={{ ocid: 'a', name: '아델', imageUrl: null }}
        sections={{ season: [], scheduler: tiles.slice(0, WEEKLY_BOSS_CLEAR_LIMIT + 1), all: [] }}
        initial={picked}
        makeBoss={(tile) => boss(tile.bossKey)}
        onApply={noop}
        onClose={noop}
      />,
    )

    expect(rest).toBeDefined()
    expect(markup).toContain(`aria-label="${bossShortNameOf(rest.bossKey, rest.bossKey)}" disabled=""`)
    expect(markup).not.toContain(`aria-label="${bossShortNameOf(tiles[0].bossKey, tiles[0].bossKey)}" disabled=""`)
    expect(markup).toContain(`${WEEKLY_BOSS_CLEAR_LIMIT} / ${WEEKLY_BOSS_CLEAR_LIMIT}`)
  })
})

describe('계산 기록 창', () => {
  const records: CalculatorRecordView[] = [
    { id: 'r1', date: '11월 26일 (목)', time: '18:24', characters: '아델 외 4', totalMeso: 1_000_000 },
    { id: 'r2', date: '11월 25일 (수)', time: '09:10', characters: '세나', totalMeso: 2_000_000 },
  ]

  function window(patch: Partial<Parameters<typeof CalculatorRecordsModal>[0]> = {}): string {
    return html(<CalculatorRecordsModal records={records} loaded openedId="r2" onOpen={noop} onDelete={noop} onClose={noop} {...patch} />)
  }

  it('연 기록 하나에만 열려 있음이 붙는다', () => {
    const markup = window()

    expect(markup.match(/열려 있음/g)).toHaveLength(1)
    expect(markup.indexOf('열려 있음')).toBeGreaterThan(markup.indexOf('11월 25일 (수)'))
  })

  it('기록이 없으면 빈 상태가, 읽는 동안에는 불러오는 카드가 선다', () => {
    expect(window({ records: [] })).toContain('저장한 기록이 없어요')
    expect(window({ loaded: false })).toContain('불러오고 있어요')
    expect(window({ loaded: false })).not.toContain('11월 26일')
  })

  // 서버가 받은 뒤에 줄이 빠진다. 그동안 다른 기록을 지우면 요청이 겹친다.
  it('삭제를 기다리는 기록의 휴지통은 아이콘 자리에 스피너를 그리고, 그동안 모든 휴지통이 눌리지 않는다', () => {
    const trashOf = (markup: string) => [...markup.matchAll(/<button type="button" aria-label="[^"]* 기록 지우기".*?<\/button>/g)].map((match) => match[0])

    const [waiting, other] = trashOf(window({ removingId: 'r1' }))

    expect(waiting).toContain('aria-busy="true"')
    expect(waiting).toContain('role="status"')
    expect(other).toContain('aria-busy="false"')
    expect(other).not.toContain('role="status"')
    expect([waiting, other].every((button) => button.includes('disabled=""'))).toBe(true)
    expect(trashOf(window()).some((button) => button.includes('disabled=""') || button.includes('role="status"'))).toBe(false)
  })
})

// 서버가 받은 뒤에 기록이 남는다. 그동안 한 번 더 누르면 같은 기록이 둘 남는다.
describe('결과 저장을 기다리는 버튼', () => {
  const WAITING = /<button type="button" disabled="" aria-busy="true"[^>]*><span class="invisible">결과 저장<\/span>.*?role="status"/

  it('제목 줄의 버튼이 글자를 가리고 스피너를 그리며 눌리지 않는다', () => {
    expect(html(<BossProfitCalculatorBody faq={null} state="ready" saving onOpenRecords={noop} onSave={noop} />)).toMatch(WAITING)
    expect(body('ready')).not.toMatch(/aria-busy="true"/)
  })

  it('좁은 폭의 바닥 버튼도 같다', () => {
    const bar = (saving: boolean) => html(<CalculatorSaveBar character={{ name: '아델', imageUrl: null }} total={0} saving={saving} onSave={noop} />)

    expect(bar(true)).toMatch(WAITING)
    expect(bar(false)).not.toMatch(/aria-busy="true"|disabled=""/)
  })
})

describe('카드 모양', () => {
  /** 여는 태그의 모서리 · 그림자 클래스. 카드끼리 생김새를 견준다 */
  function shapeOf(openTag: string | undefined): string[] {
    const classes = /class="([^"]*)"/.exec(openTag ?? '')?.[1].split(' ') ?? []
    return classes.filter((name) => name.startsWith('rounded') || name.startsWith('shadow'))
  }

  const SPLIT: ItemSplit = {
    unit: 'base',
    selectUnit: noop,
    saleText: '',
    typeSale: noop,
    addSale: noop,
    clearSale: noop,
    salePriceMeso: 0,
    mode: '기본',
    selectMode: noop,
    partySize: 2,
    setPartySize: noop,
    percentText: '50',
    typePercent: noop,
    saleFeePercent: 3,
    setSaleFeePercent: noop,
    splitFeePercent: 3,
    setSplitFeePercent: noop,
    transfer: null,
  }
  const toolCard = shapeOf(/<section aria-label="경매장 수수료"[^>]*>/.exec(html(<ItemSplitFeeCard split={SPLIT} />))?.[0])

  // 계산기 카드만 그림자로 띄우거나 모서리를 키우면 같은 유틸리티의 다른 도구 카드와 생김새가 갈린다.
  it('합계 카드 · 보스 카드 · 기록 줄은 판매 분배금 계산기 카드와 같은 모서리에 그림자가 없다', () => {
    const total = html(<CalculatorTotalCard characters={[{ ocid: 'a', name: '아델', meso: 1_000_000 }]} bossCount={1} selectedOcid="a" />)
    const records = html(
      <CalculatorRecordsModal
        records={[
          { id: 'r1', date: '11월 26일 (목)', time: '18:24', characters: '아델', totalMeso: 1_000_000 },
          { id: 'r2', date: '11월 25일 (수)', time: '09:10', characters: '세나', totalMeso: 2_000_000 },
        ]}
        loaded
        openedId="r2"
        onOpen={noop}
        onDelete={noop}
        onClose={noop}
      />,
    )
    const rows = [...records.matchAll(/(<div [^>]*>)<button type="button" aria-label="[^"]* 기록 열기"/g)].map((match) => match[1])

    expect(toolCard).toEqual(['rounded-[14px]'])
    expect(shapeOf(/<section aria-label="주간 보스 예상 수입"[^>]*>/.exec(total)?.[0])).toEqual(toolCard)
    expect(shapeOf(/<section aria-label="아델 보스"[^>]*>/.exec(bossCard([]))?.[0])).toEqual(toolCard)
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(shapeOf(row)).toEqual(toolCard)
  })

  it('로그인 전 빈 상태와 캐릭터 없음 안내도 같은 모서리다', () => {
    expect(shapeOf(/<div [^>]*bg-panel[^>]*>/.exec(body('signedOut'))?.[0])).toEqual(toolCard)
    expect(shapeOf(/<p [^>]*>(?=캐릭터를 먼저 선택해주세요)/.exec(body('noCharacter'))?.[0])).toEqual(toolCard)
  })
})
