// 웹 보스 수입. 앱과 같은 값(core `profit-view`)을 왼쪽 레일 카드 · 오른쪽 상세의 두 열 줄 · 요약 띠에 펼칠 때 웹에서 정한 것을 본다.
// 고를 수 없는 카드, 고가 드롭의 빛, 금액 위 칸과 상관없는 카드 높이, 금액 대신 서는 배지, 드롭 칩이 서는 조건,
// 고칠 수 없는 파티 요약, 주차 줄의 상태, 캐릭터가 없을 때의 제목 줄, 상세 판 머리의 보스 관리 단추다.
import type { CharacterGroup } from '@maple-routine/core/features/boss-profit/character-groups'
import type { BossProfitWeeklySubtotal } from '@maple-routine/core/features/boss-profit/period-snapshot'
import type { BossRowParty, CharacterCardFacts, PeriodSummaryFacts } from '@maple-routine/core/features/boss-profit/profit-view'
import type { BossProfitRow as BossProfitRowData } from '@maple-routine/core/features/boss-profit/rows'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BossProfitBody, type BossProfitBodyState, type ProfitHeadView } from '../../templates/BossProfitBody'
import { BossProfitRow, WeeklySubtotalRow } from '../BossProfitRows'
import { ProfitDetailCard, ProfitRailCard } from '../ProfitCards'
import { ProfitSummaryBar } from '../ProfitSummaryBar'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

const GROUP: CharacterGroup = { ocid: 'ocid-adel', characterName: '아델', imageUrl: null, bossRows: [], weeklySubtotals: [] }
const DROP: RecordedDrop = { dropRecordId: 'd1', category: 'equipment', itemKey: 'item', itemName: '아이템', quantity: 1 }

function facts(overrides: Partial<CharacterCardFacts> = {}): CharacterCardFacts {
  return {
    totalMeso: 1_200_000_000,
    itemMeso: 0,
    revenueDrops: [],
    hasItemRevenue: false,
    cannotStateAmount: false,
    badgeIssue: undefined,
    valuableDrops: [],
    hasValuable: false,
    weeklyItemLines: [],
    clears: { cleared: 7, total: 12, label: '주간' },
    ...overrides,
  }
}

function row(overrides: Partial<BossProfitRowData> = {}): BossProfitRowData {
  return {
    ocid: 'ocid-adel',
    characterName: '아델',
    imageUrl: null,
    world: null,
    worldKey: null,
    bossKey: 'lotus',
    bossName: '스우',
    difficulty: 'hard',
    cycle: 'weekly',
    periodKey: '2026-11-26',
    periodLabel: '이번 주',
    priceMeso: 100_000_000,
    maxPartySize: 6,
    partySize: 1,
    payoutMeso: 100_000_000,
    crystalMyShare: null,
    crystalSharesTotal: null,
    splitFeePercent: null,
    isComplete: true,
    defeatedOn: null,
    source: 'auto',
    ...overrides,
  }
}

const SOLO: BossRowParty = { partySize: 1, shares: { myShare: null, sharesTotal: null, splitFeePercent: null, excluded: false }, editable: true }

function subtotal(state: BossProfitWeeklySubtotal['state'], totalMeso = 0): BossProfitWeeklySubtotal {
  return { ocid: 'ocid-adel', characterName: '아델', imageUrl: null, periodKey: '2026-11-26', totalMeso, drops: [], state }
}

const LABEL = { primary: '1주차', secondary: '11.26 ~ 12.2' }

const STEP = { label: '이전', onClick: noop }
const HEAD: ProfitHeadView = {
  tab: 'weekly',
  onSelectTab: noop,
  period: { primary: '이번 주', secondary: '11.26 ~ 12.2', prev: STEP, next: { ...STEP, label: '다음' }, jumpForward: { ...STEP, label: '이번 주로' } },
  dropPrice: null,
}

function body(state: BossProfitBodyState, head: ProfitHeadView = HEAD): string {
  return html(<BossProfitBody faq={null} caption="12:34:56 기준" head={head} state={state} />)
}

describe('레일 카드', () => {
  it('고를 수 있는 카드는 카드를 덮는 버튼과 셰브런이 서고, 고른 카드는 눌린 상태다', () => {
    const markup = html(<ProfitRailCard group={GROUP} facts={facts()} issue={undefined} selected onSelect={noop} />)
    expect(markup).toContain('aria-label="아델 보스 수입 보기" aria-pressed="true"')
    expect(markup).toContain('lucide-chevron-right')
  })

  it('금액을 말할 수 없는 카드는 고를 수 없고, 금액 자리에 0 메소가 아니라 조회 불가 알약이 선다', () => {
    const markup = html(
      <ProfitRailCard group={GROUP} facts={facts({ totalMeso: 0, cannotStateAmount: true })} issue="unavailable" selected={false} onSelect={noop} />,
    )
    expect(markup).not.toContain('보스 수입 보기')
    expect(markup).not.toContain('lucide-chevron-right')
    expect(markup).not.toContain('0 메소')
    expect(markup).toContain('조회 불가')
    expect(markup).toContain('lucide-ban')
  })

  it('고가 드롭이 든 카드는 빛이 깔리고 금액이 오로라 글자다. 아이템만 섞이면 accent-ink 다', () => {
    const valuable = html(
      <ProfitRailCard group={GROUP} facts={facts({ hasValuable: true, valuableDrops: [DROP] })} issue={undefined} selected={false} onSelect={noop} />,
    )
    expect(valuable).toContain('data-sheen')
    expect(valuable).toContain('data-aurora-text')
    expect(valuable).toContain('data-valuable-mark')
    const item = html(<ProfitRailCard group={GROUP} facts={facts({ hasItemRevenue: true })} issue={undefined} selected={false} onSelect={noop} />)
    expect(item).not.toContain('data-sheen')
    expect(item).toContain('text-accent-ink')
  })

  it('금액 위 칸이 없는 카드도 금액 묶음이 두 줄 높이를 잡아 칸이 있는 카드와 높이가 같고, 빈 칸 없이 금액이 그 가운데에 선다', () => {
    const card = (overrides: Partial<CharacterCardFacts>) =>
      html(<ProfitRailCard group={GROUP} facts={facts(overrides)} issue={overrides.badgeIssue} selected={false} onSelect={noop} />)
    const stackOf = (markup: string) => markup.match(/class="([^"]*flex-col items-end[^"]*)"/)?.[1] ?? ''
    const plain = card({})
    const valuable = card({ hasValuable: true, valuableDrops: [DROP] })
    const failed = card({ badgeIssue: 'failed' })

    const stack = stackOf(plain)
    const rowHeight = Number(plain.match(/[" ]h-\[(\d+)px\]/)?.[1])
    const gap = Number(stack.match(/(?:^| )gap-(\d+(?:\.\d+)?)(?: |$)/)?.[1]) * 4
    expect(stack).toContain(`min-h-[${rowHeight * 2 + gap}px]`)
    expect(stack).toContain('justify-center')
    expect(stackOf(valuable)).toBe(stack)
    expect(stackOf(failed)).toBe(stack)

    const rows = (markup: string) => markup.match(new RegExp(`[" ]h-\\[${rowHeight}px\\]`, 'g'))?.length ?? 0
    expect(rows(plain)).toBe(1)
    expect(rows(valuable)).toBe(2)
    expect(rows(failed)).toBe(2)
  })
})

describe('보스 줄', () => {
  it('잡기 전 줄은 0 메소가 아니라 회색 미완료 배지고, 가격을 모르는 줄은 가격 미확정이다', () => {
    const pending = html(<BossProfitRow row={row({ isComplete: false, payoutMeso: 0 })} drops={[]} party={SOLO} onEditParty={noop} />)
    expect(pending).toContain('미완료')
    expect(pending).toContain('bg-hover text-text-muted')
    expect(pending).not.toContain('0 메소')
    const unpriced = html(<BossProfitRow row={row({ priceMeso: null, payoutMeso: null })} drops={[]} party={SOLO} onEditParty={noop} />)
    expect(unpriced).toContain('가격 미확정')
  })

  it('드롭 추가 칩과 이름 버튼은 드롭 창을 열 수 있을 때만 선다', () => {
    const withDrops = html(<BossProfitRow row={row()} drops={[]} party={SOLO} onEditParty={noop} onOpenDrops={noop} />)
    expect(withDrops).toContain('드롭 추가')
    expect(withDrops).toContain('스우 하드 드롭 아이템 관리')
    const without = html(<BossProfitRow row={row()} drops={[]} party={SOLO} onEditParty={noop} />)
    expect(without).not.toContain('드롭 추가')
    expect(without).not.toContain('드롭 아이템 관리')
  })

  it('파티 요약은 `변경` 글자 없이 배지 · 연필 차례의 한 버튼이다', () => {
    const markup = html(<BossProfitRow row={row()} drops={[]} party={{ ...SOLO, partySize: 2 }} onEditParty={noop} />)
    const button = /<button[^>]*aria-label="아델 스우 하드 파티 인원과 비율 변경"[^>]*>(.*?)<\/button>/.exec(markup)?.[1]
    expect(button).toMatch(/파티 2인.*lucide-pencil/)
    expect(markup).not.toContain('>변경<')
  })

  it('고칠 수 없는 파티 요약은 흐리고 연필도 버튼도 없다. 한도를 넘긴 처치는 제외 배지가 더 선다', () => {
    const locked = html(<BossProfitRow row={row({ priceMeso: null, payoutMeso: null })} drops={[]} party={{ ...SOLO, editable: false }} onEditParty={noop} />)
    expect(locked).toMatch(/[" ]opacity-40/)
    expect(locked).not.toContain('파티 인원과 비율 변경')
    expect(locked).not.toContain('lucide-pencil')
    const over = html(<BossProfitRow row={row({ overCrystalLimit: true, payoutMeso: 0 })} drops={[]} party={SOLO} onEditParty={noop} />)
    expect(over).toContain('제외')
    expect(over).toContain('아델 스우 하드 파티 인원과 비율 변경')
  })
})

describe('주차 합계 줄', () => {
  it('조회할 수 없는 캐릭터의 기록 없는 주는 금액 대신 조회 불가다. 진행 중인 주에 0 메소를 쓰면 0 원을 벌었다는 단정이 된다', () => {
    const markup = html(<WeeklySubtotalRow subtotal={subtotal('inProgress')} label={LABEL} unavailable onRetry={noop} />)
    expect(markup).toContain('조회 불가')
    expect(markup).not.toContain('메소')
    expect(markup).not.toContain('진행 중')
  })

  it('기간을 읽지 못한 주는 줄 전체가 흐리고, 불러오지 못한 주는 다시 시도가 선다', () => {
    const upcoming = html(<WeeklySubtotalRow subtotal={subtotal('upcoming')} label={LABEL} unavailable={false} onRetry={noop} />)
    expect(upcoming).toMatch(/[" ]opacity-40/)
    expect(upcoming).toContain('예정')
    const failed = html(<WeeklySubtotalRow subtotal={subtotal('failed')} label={LABEL} unavailable={false} onRetry={noop} />)
    expect(failed).toContain('1주차 다시 시도')
    expect(failed).not.toMatch(/[" ]opacity-40/)
  })
})

describe('요약 띠', () => {
  const SUMMARY: PeriodSummaryFacts = { totalMeso: 0, revenueDrops: [], itemMeso: 0, crystalMeso: 0, monthlyCrystalMeso: 0, valuableDrops: [] }

  it('결정석 칩은 월드가 둘 이상일 때만 월드별 현황을 여는 버튼이다', () => {
    const single = html(<ProfitSummaryBar tab="weekly" periodName="이번 주" summary={SUMMARY} crystals={{ weekly: 14, monthly: 1, breakdown: null }} />)
    expect(single).toContain('이번 주 총 수입')
    expect(single).toContain('role="img" aria-label="주간 결정석 판매 14개, 월간 결정석 1개"')
    expect(single).not.toContain('월드별 보기')
    const multi = html(
      <ProfitSummaryBar
        tab="weekly"
        periodName="이번 주"
        summary={SUMMARY}
        crystals={{ weekly: 14, monthly: 1, breakdown: { sections: [], namesMapleIds: false, lineSections: null, titleLine: null } }}
      />,
    )
    expect(multi).toContain('월드별 보기')
  })

  it('월간 탭은 월간 결정석 칩 하나다. 주간 판매 한도와 관계없는 수다', () => {
    const markup = html(<ProfitSummaryBar tab="monthly" periodName="11월" summary={SUMMARY} crystals={{ weekly: 14, monthly: 2, breakdown: null }} />)
    expect(markup).toContain('월간 결정석 2개')
    expect(markup).not.toContain('주간 결정석')
  })
})

describe('본문', () => {
  it('추적 캐릭터가 없으면 기간 · 탭 없이 제목과 고르러 가는 안내만 선다', () => {
    const markup = body({ kind: 'no-characters' })
    expect(markup).toContain('캐릭터 선택하러 가기</button>')
    expect(markup).not.toContain('role="radiogroup"')
    expect(markup).not.toContain('aria-label="이전"')
    expect(markup).not.toContain('보스 관리')
  })

  it('보스 관리는 제목 줄이 아니라 고른 캐릭터의 상세 판 머리에서 이름 뒤에 서는 단추다. 창을 열어 셰브런이 없다', () => {
    expect(body({ kind: 'no-kills' })).not.toContain('보스 관리')
    const detail = html(
      <ProfitDetailCard group={GROUP} facts={facts()} issue={undefined} onManage={noop}>
        {null}
      </ProfitDetailCard>,
    )
    expect(detail).toMatch(/<button[^>]*>(?:(?!<\/button>).)*보스 관리<\/button>/)
    expect(detail.indexOf('보스 관리')).toBeGreaterThan(detail.indexOf('<h2'))
    expect(detail).not.toContain('lucide-chevron-right')
  })

  // 이름을 모르는 캐릭터는 카드를 만들지 않는다. 처치한 보스가 없다고 하면 있는 기록을 없다고 하는 것이 된다.
  it('넥슨이 점검 중이라 캐릭터 이름을 하나도 모르면 처치한 보스가 없다고 하지 않고 언제 채워지는지 적는다', () => {
    const markup = body({ kind: 'awaits-names' })
    expect(markup).toContain(MAINTENANCE_CHARACTER_TEXT)
    expect(markup).not.toContain('아직 처치한 보스가 없습니다')
  })

  it('불러오지 못한 기간은 다시 시도가 서는 경고다', () => {
    const markup = body({ kind: 'failed', onRetry: noop })
    expect(markup).toContain('role="alert"')
    expect(markup).toContain('다시 시도')
  })
})
