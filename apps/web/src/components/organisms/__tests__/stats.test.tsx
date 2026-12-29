// 웹 통계 페이지. 카드의 값은 앱과 같은 core `features/stats` · `lib/stats` 가 내고(그쪽 시험은 core 의 `aggregate` · `character-bars` ·
// `category-donut` · `chart-bubble` · `trend-scale`), 여기서는 웹이 정한 배치를 본다. 네 줄 배치의 카드 차례, 카드마다 선 글자와 그림,
// 기록 없는 주의 문구, 읽는 동안의 막대 자리다.
import type { CategoryTotal, CharacterTotals, HuntTotals } from '@maple-routine/core/features/stats/aggregate'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { placePopover } from '../../molecules/AnchoredPopover'
import { StatsBody, type StatsHeadView } from '../../templates/StatsBody'
import { StatsBossCard } from '../StatsBossCard'
import { StatsCategoryCard } from '../StatsCategoryCard'
import { StatsCharacterCard } from '../StatsCharacterCard'
import { StatsCumulativeCard } from '../StatsCumulativeCard'
import { StatsHuntCard } from '../StatsHuntCard'
import { StatsNetCard } from '../StatsNetCard'
import { StatsTrendCard } from '../StatsTrendCard'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const 억 = 100_000_000

function 수입(dateKey: string, meso: number): unknown {
  return {
    kind: 'income',
    characterName: '',
    record: {
      id: `i-${dateKey}`, ocid: null, earnedOn: dateKey, category: 'etc', item: null, itemKey: null,
      mesoAmount: meso, pointAmount: null, pointPer100mMeso: null, cashAmount: null, quantity: null,
      itemKind: null, saleFeePercent: null, saleFeeMeso: null, saleFeeAuto: false, hunt: null,
      recordedAt: dateKey,
    },
  }
}

function 지출(dateKey: string, meso: number): unknown {
  return {
    kind: 'spend',
    characterName: '',
    record: {
      id: `s-${dateKey}`, ocid: null, spentOn: dateKey, category: 'etc', item: null, itemKey: null,
      formItemKeys: null, itemKind: null, levelFrom: null, levelTo: null, quantity: null, mesoAmount: meso,
      tariffMeso: null, pointAmount: null, pointPer100mMeso: null, cashAmount: null,
      recordedAt: dateKey,
    },
  }
}

function 결정석(ocid: string, bosses: [string, 'hard' | 'normal' | 'extreme', number][]): unknown {
  return {
    kind: 'bossCrystal',
    ocid,
    characterName: ocid,
    payoutMeso: bosses.reduce((sum, [, , meso]) => sum + meso, 0),
    count: bosses.length,
    bosses: bosses.map(([bossKey, difficulty, payoutMeso]) => ({ bossKey, bossName: bossKey, difficulty, payoutMeso })),
  }
}

/** 9월 3주차는 순수익 −2억, 9월 4주차는 +3억이다 */
const days = {
  '2026-09-18': [수입('2026-09-18', 1 * 억), 지출('2026-09-18', 3 * 억)],
  '2026-09-25': [수입('2026-09-25', 5 * 억), 지출('2026-09-25', 2 * 억)],
} as never
const bossDays = {
  '2026-09-24': [결정석('a', [['chosen_seren', 'extreme', 720_000_000], ['lucid', 'hard', 300_000_000]])],
  '2026-09-25': [결정석('b', [['chosen_seren', 'hard', 610_000_000], ['lucid', 'hard', 300_000_000]])],
} as never
const WEEK = '2026-09-24'
const ranges = statsRanges('weekly', WEEK)

const rows: CharacterTotals[] = [
  { key: 'ocid:b', ocid: 'b', name: '낟넘', incomeMeso: 8.9 * 억, expenseMeso: 3.1 * 억, netMeso: 5.8 * 억 },
  { key: 'ocid:c', ocid: 'c', name: '지내우시다', incomeMeso: 4.6 * 억, expenseMeso: 1.2 * 억, netMeso: 3.4 * 억 },
  { key: 'account:x', ocid: null, accountId: 'x', name: '메이플ID', incomeMeso: 1 * 억, expenseMeso: 0, netMeso: 1 * 억 },
  { key: 'name:단풍라떼', ocid: null, name: '단풍라떼', incomeMeso: 0, expenseMeso: 0.4 * 억, netMeso: -0.4 * 억 },
  { key: 'ocid:a', ocid: 'a', name: '낟낟', incomeMeso: 26.1 * 억, expenseMeso: 29.4 * 억, netMeso: -3.3 * 억 },
]

const incomeItems: CategoryTotal[] = [
  { key: 'boss_crystal', name: '보스 결정석', meso: 354.3 * 억 },
  {
    key: 'boss_drop',
    name: '보스 드롭',
    meso: 40.18 * 억,
    parts: [
      { key: 'faith', name: '신념의 연마석', meso: 31.6 * 억 },
      { key: 'life', name: '생명의 연마석', meso: 8.58 * 억 },
    ],
  },
  { key: 'item_sale', name: '아이템 판매', meso: 33.7 * 억, parts: [{ key: 'trace', name: '주문의 흔적', meso: 33.7 * 억 }] },
  { key: 'hunting', name: '사냥', meso: 11 * 억, parts: [{ key: 'hunt', name: '사냥 메소', meso: 11 * 억 }] },
]

const hunt: HuntTotals = {
  recorded: true,
  sojae: 4,
  manualCount: 1,
  handsHours: 3,
  fragments: 309,
  heldFragments: 845,
  huntMeso: 11 * 억,
  fragmentSaleMeso: 0,
  lootSaleMeso: 0,
  totalMeso: 11 * 억,
}

const head: StatsHeadView = {
  cycle: 'weekly',
  onSelectCycle: noop,
  period: {
    primary: '이번 주',
    secondary: '11월 26일 ~ 12월 2일',
    year: null,
    prev: { label: '이전 주', onClick: noop },
    next: { label: '다음 주', onClick: noop, disabled: true },
    jumpForward: { label: '이번 주로 이동', onClick: noop, disabled: true },
  },
}

const cards = {
  net: <StatsNetCard totals={{ incomeMeso: 439.2 * 억, expenseMeso: 5.07 * 억, netMeso: 434.13 * 억 }} />,
  trend: <StatsTrendCard days={days} cycle="weekly" trend={ranges.trend} />,
  characters: <StatsCharacterCard rows={rows} images={new Map([['ocid:b', 'https://img/b.png']])} />,
  income: <StatsCategoryCard title="수입 내역" side="income" items={incomeItems} />,
  bosses: <StatsBossCard days={bossDays} range={ranges.current} />,
  expense: <StatsCategoryCard title="지출 내역" side="expense" items={[]} />,
  hunt: <StatsHuntCard totals={hunt} />,
  cumulative: (
    <StatsCumulativeCard days={days} cycle="weekly" periodKey={WEEK} startDateKey={null} earliest="2026-04-24" latest="2026-12-01" onChangeStart={noop} />
  ),
}

/** 카드 판의 차례. 판마다 제목을 이름으로 든다 */
function cardOrder(markup: string): string[] {
  return [...markup.matchAll(/<section aria-label="([^"]+)"/g)].map((match) => match[1])
}

describe('통계 페이지', () => {
  // 1줄 순수익 → 2줄 추이 | 캐릭터별 → 3줄 수입 내역 | 보스별 수입(2칸) → 4줄 지출 내역 | 사냥 수입 | 누적 순수익
  it('제목 줄에 기간 스테퍼와 주간/월간이 서고, 카드는 네 줄 배치의 차례이며 보스별 수입이 수입 내역의 두 배 폭이다', () => {
    const markup = html(<StatsBody faq={null} caption="12:34:56 기준" head={head} cards={cards} />)
    expect(markup).toContain('>통계<')
    expect(markup).toContain('>12:34:56 기준<')
    expect(markup).toMatch(/aria-label="이전 주"/)
    expect(markup).toMatch(/role="radiogroup" aria-label="통계 기간"[\s\S]*?aria-checked="true"[^>]*>주간</)
    expect(cardOrder(markup)).toEqual(['순수익', '추이', '캐릭터별', '수입 내역', '보스별 수입', '지출 내역', '사냥 수입', '누적 순수익'])
    expect(markup).toMatch(/class="col-span-2[^"]*"><section aria-label="수입 내역"/)
    expect(markup).toMatch(/class="col-span-4[^"]*"><section aria-label="보스별 수입"/)
  })

  // 읽기 전에 `0 메소` 와 빈 그래프를 보이면 기록이 없는 것으로 읽힌다. 제목은 그대로 서고 본문은 막대다.
  it('읽는 동안은 카드 제목과 막대만 서고, 값과 빈 문구는 없다', () => {
    const markup = html(<StatsBody faq={null} caption="" head={head} cards={null} />)
    expect(markup).toMatch(/role="status" aria-busy="true"/)
    expect(cardOrder(markup)).toEqual(['순수익', '추이', '캐릭터별', '수입 내역', '보스별 수입', '지출 내역', '사냥 수입', '누적 순수익'])
    expect(markup).not.toContain('메소')
    expect(markup).not.toContain('기록이 없어요')
    expect(markup).toContain('bg-field')
  })

  it('순수익은 부호를 따라 수입 · 지출 색이고 0 이면 본문 색이며, 오른쪽에 수입 · 지출이 선다', () => {
    const markup = html(cards.net)
    expect(markup).toMatch(/text-2xl font-bold text-rise[^"]*">\+434\.1억/)
    expect(markup).toMatch(/>수입<[\s\S]*?text-rise[^"]*">\+439\.2억</)
    expect(markup).toMatch(/>지출<[\s\S]*?text-fall[^"]*">−5\.07억</)
    expect(html(<StatsNetCard totals={{ incomeMeso: 0, expenseMeso: 0, netMeso: 0 }} />)).toMatch(/text-2xl font-bold text-text[^"]*">0/)
  })

  // 막대 여덟 · 눈금 · 두 줄 축 글자 · 제목 옆 평균. 고르지 않으면 모든 막대가 진하다.
  it('추이는 여덟 칸의 막대와 눈금 · 두 줄 축 글자를 그리고, 제목 옆에 구간 평균이 서며 칸마다 누르는 자리가 있다', () => {
    const markup = html(cards.trend)
    expect(markup).toContain('>8주 평균 순수익 +1,250만<')
    expect(markup.match(/<rect[^>]*rx="3"/g)).toHaveLength(8)
    expect(markup.match(/<rect[^>]*class="fill-fall"/g)).toHaveLength(1)
    expect(markup.match(/<rect[^>]*opacity="0.95"/g)).toHaveLength(8)
    expect(markup).toMatch(/>9월<\/text><text[^>]*>4주차</)
    expect(markup.match(/<button[^>]*aria-label="\d+월 \d주차 보기"/g)).toHaveLength(8)
    expect(markup).toContain('aria-label="9월 4주차 보기"')
    expect(markup).toMatch(/role="radiogroup" aria-label="추이 보기"[\s\S]*?aria-checked="true"[^>]*>순수익</)
    expect(markup).not.toContain('aria-pressed="true"')
  })

  // 값이 큰 차례의 막대 줄과 0 축, 단상 셋. 메이플 ID 줄은 그림이 없어 막대에만 선다.
  it('캐릭터별은 큰 차례의 막대 줄과 0 축을 그리고, 단상에는 메이플 ID 를 뺀 셋이 2 · 1 · 3 차례로 선다', () => {
    const markup = html(cards.characters)
    const names = [...markup.matchAll(/data-character-row="[^"]*"[\s\S]*?>([^<]+)<\/span>/g)].map((match) => match[1])
    expect(names).toEqual(['낟넘', '지내우시다', '메이플ID', '단풍라떼', '낟낟'])
    // 음수 몫이 3.3 / (5.8 + 3.3) 이라 0 축이 그만큼 오른쪽에 선다.
    expect(markup).toMatch(/data-zero-axis="true"[^>]*style="left:36\.26/)
    expect(markup).toMatch(/>순수익<\/span><span[^>]*text-rise[^"]*">\+6\.5억</)
    const podium = [...markup.matchAll(/aria-label="(\d위 [^"]+)"/g)].map((match) => match[1])
    expect(podium).toEqual(['2위 지내우시다', '1위 낟넘', '3위 단풍라떼'])
    expect(markup).not.toMatch(/aria-label="\d위 메이플ID"/)
    expect(markup).toContain('>지내우\n시다<')
    expect(markup).toContain('src="https://img/b.png"')
  })

  // 캐릭터별 카드는 2줄의 오른쪽 칸이라 단상 오른쪽 끝이 본문 오른쪽 끝 가까이에 있다. 금액을 재는 판이 단상 왼쪽 끝에서 고정 폭으로
  // 넓어지면 본문 밖으로 나가, 보이지 않는데도 페이지에 가로 스크롤이 생긴다.
  it('단상 금액을 재는 숨은 판은 단상 오른쪽 끝에 붙어 글자 폭만큼만 넓어지고, 단상 밖으로 나가지 않는다', () => {
    const measure = html(cards.characters).match(/<div aria-hidden="true" class="(invisible absolute [^"]*)"/)?.[1].split(' ')
    expect(measure).toEqual(expect.arrayContaining(['right-0', 'w-max']))
    expect(measure?.filter((name) => name === 'left-0' || name.startsWith('w-['))).toEqual([])
  })

  // 넓은 조각은 안에 흰 글자, 좁은 조각은 오른쪽에 선으로 이어 적는다. 하위 줄이 있는 조각은 누르는 단추다.
  it('수입 내역은 넓은 조각 안에 흰 글자, 좁은 조각 오른쪽에 선 글자를 세우고, 가운데에 합계가 선다', () => {
    const markup = html(cards.income)
    expect(markup).toMatch(/text-white[\s\S]*?>보스 결정석<[\s\S]*?>81%<[\s\S]*?>354\.3억</)
    expect(markup).toMatch(/aria-label="보스 드롭 세부 항목"[\s\S]*?>보스 드롭 ›<[\s\S]*?>9% · 40\.18억</)
    expect(markup).toMatch(/<polyline[^>]*class="stroke-text-subtle"/)
    expect(markup).toMatch(/>수입<\/span><span[^>]*text-rise[^"]*">439\.2억</)
    expect(markup).toContain('var(--color-stats-slice-rise-0)')
    expect(markup).not.toContain('aria-label="보스 결정석 세부 항목"')
  })

  // 바깥 글자는 도넛 오른쪽 끝에 붙어 있어, 글자 가운데에 맞추면 판이 카드 밖으로 나간다. 꼬리는 그대로 누른 글자를 가리킨다.
  it('세부 줄 팝오버는 누른 글자 아래 가운데에 놓되 도넛 오른쪽 끝 안으로 밀리고, 꼬리는 글자 가운데를 가리킨다', () => {
    const label = { left: 318, right: 378, top: 142, bottom: 172 }
    const placed = placePopover(label, { width: 170, height: 82 }, 'center', { width: 1440, height: 900 }, { left: 59, right: 416 })
    expect(placed.left + 170).toBe(416)
    expect(placed.top).toBe(172 + 12)
    expect(placed.left + placed.caretX).toBe(348)
    // 도넛 안 글자처럼 가운데 맞춤이 범위 안이면 그대로 가운데다.
    const inside = placePopover({ left: 138, right: 163, top: 126, bottom: 171 }, { width: 170, height: 82 }, 'center', { width: 1440, height: 900 }, { left: 59, right: 416 })
    expect(inside.left).toBe(150.5 - 85)
  })

  it('기록이 없는 분류 카드는 문구만 선다', () => {
    const markup = html(cards.expense)
    expect(markup).toContain('>이 기간의 지출 기록이 없어요<')
    expect(markup).not.toContain('<svg')
  })

  // 합계와 처치 횟수는 제목 줄 오른쪽에 선다. 타일이 넘치면 가로로 굴린다.
  it('보스별 수입은 제목 줄에 처치 횟수 · 합계 · 보기가 서고, 타일이 큰 차례로 가로 줄에 선다', () => {
    const markup = html(cards.bosses)
    expect(markup).toMatch(/>처치 4회<\/span><span[^>]*text-rise[^"]*">19\.3억<[\s\S]*?role="radiogroup" aria-label="보스별 수입 보기"/)
    const tiles = [...markup.matchAll(/data-boss-tile="([^"]+)"/g)].map((match) => match[1])
    expect(tiles).toEqual(['chosen_seren|extreme', 'chosen_seren|hard', 'lucid|hard'])
    expect(markup).toMatch(/data-boss-tile="lucid\|hard"[\s\S]*?aria-label="하드 루시드"[\s\S]*?>루시드<[\s\S]*?>2회 처치<[\s\S]*?>6억</)
    expect(markup).toMatch(/overflow-x-auto[^"]*\[scrollbar-width:thin\]/)
    expect(html(<StatsBossCard days={{}} range={ranges.current} />)).toContain('>이 기간에 결정석을 판 보스가 없어요<')
  })

  it('사냥 수입은 합계 아래 설명 줄, 그 아래 소재 · 조각 줄이고, 기록이 없으면 높이를 지킨 채 문구만 보인다', () => {
    const markup = html(cards.hunt)
    expect(markup).toMatch(/text-lg font-bold text-rise[^"]*">11억<span[^>]*> 메소</)
    expect(markup).toContain('>사냥 메소 11억<')
    expect(markup).toMatch(/>4 <span[^>]*>소재<[\s\S]*?>직접 입력 1건 · 핸즈 3시간</)
    expect(markup).toMatch(/>조각<\/span> 309<span[^>]*>개<[\s\S]*?>보유 조각 845개</)
    const empty = html(<StatsHuntCard totals={{ ...hunt, recorded: false }} />)
    expect(empty).toContain('>이 기간에 사냥 기록이 없어요<')
    expect(empty).toMatch(/aria-hidden="true" class="[^"]*invisible/)
  })

  // 처음 기록이 있는 날부터 더한다. 알약을 누르면 달력이 열린다.
  it('누적 순수익은 큰 숫자 줄 오른쪽에 시작 날짜 알약과 `부터` 가 서고, 0 선 위아래를 수입 · 지출 색으로 그린다', () => {
    const markup = html(cards.cumulative)
    expect(markup).toMatch(/text-2xl font-bold text-rise[^"]*">\+1억/)
    expect(markup).toMatch(/aria-label="누적 시작 날짜 고르기"[\s\S]*?>9월 18일 \(금\)<[\s\S]*?>부터</)
    expect(markup).toMatch(/<path[^>]*class="stroke-rise"/)
    expect(markup).toMatch(/<path[^>]*class="stroke-fall"/)
    expect(markup).toContain('aria-label="9월 4주차까지 보기"')
  })
})
