// 웹 today 의 좁음 · 중간 폭. 폭 구간마다의 블록 차례, 초기화까지 카드와 MASPI 카드가 서는 구간을 본다. 좁음 · 중간 폭에서 모양이 바뀌는
// 위젯(좁은 폭 공유 컨텐츠의 고른 메이플 ID, 결정석 판매의 줄, 다음 파티 스케줄의 D-day 줄, 좁은 폭의 MASPI · 대표 캐릭터 카드)도
// 본다. 눌러 보는 것은 `today-narrow-press.test.tsx`, 넓은 폭은 `today-widgets.test.tsx` 가 본다.
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import type { NextPartyView, SharedContentGroupView, TodayViewModel, UndecidedPartyView, WeeklyIncomeView } from '@maple-routine/core/features/today/view-model'
import { renderToStaticMarkup } from 'react-dom/server'

import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { TodayBody } from '../../templates/TodayBody'

const noop = () => {}

const WEEKLY: WeeklyIncomeView = { loading: false, totals: { incomeMeso: 0, expenseMeso: 0, netMeso: 0 }, income: [], expense: [], characters: [] }

const OCCURRENCE: NextPartyView = {
  appointmentId: 'p',
  dateKey: '2026-12-01',
  timeKst: '21:00',
  endClock: '22:00',
  startsAtMs: Date.parse('2026-12-01T12:00:00Z'),
  endsAtMs: Date.parse('2026-12-01T13:00:00Z'),
  groups: [{ ocid: 'o', name: '루틴', imageUrl: null, worldKey: null, bosses: [{ bossKey: 'x', difficulty: 'hard', ocid: 'o' }] }],
  leadMinutes: 10,
  repeats: true,
}
const PARTY_NOW = OCCURRENCE.startsAtMs - 3_600_000
const UNDECIDED: UndecidedPartyView[] = [
  { party: { id: 'limbo', bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'o' }], leadMinutes: null }, characterNames: '루틴', weekStart: '2026-11-26' },
]

const REPRESENTATIVE = {
  ocid: 'o',
  name: '아델',
  level: 298,
  jobClass: '아델',
  worldKey: null,
  imageUrl: 'https://example.invalid/a.png',
  unavailable: false,
  expRate: 37.265,
  motion: { actions: [], emotions: [] },
}

function group(category: string, label: string): SharedContentGroupView {
  return { category, label, items: [{ contentKey: `${category}-1`, shortName: `${label} 줄`, count: { now: 1, max: 2 }, isComplete: false, isWeeklyLimitClosed: false }], weeklyLimit: null } as SharedContentGroupView
}

function viewOf(extra: Partial<TodayViewModel> = {}): TodayViewModel {
  return {
    representative: null,
    sharedContents: [],
    sharedMapleIds: [],
    selectedSharedMapleId: null,
    sharedContentsByMapleId: [],
    crystalLimits: [],
    schedule: [],
    weeklyIncome: WEEKLY,
    topItem: null,
    unpricedCount: 0,
    resets: { daily: { atMs: 0 }, weekly: { atMs: 0 } },
    nextParty: [],
    undecidedParties: [],
    maspi: null,
    ...extra,
  } as unknown as TodayViewModel
}

function bodyHtml(frame: FrameKind, { party = [OCCURRENCE], view = viewOf() }: { readonly party?: readonly NextPartyView[]; readonly view?: TodayViewModel } = {}): string {
  return renderToStaticMarkup(
    <FrameScope value={frame}>
      <TodayBody view={view} fetchedAt={null} party={party} partyNowMs={PARTY_NOW} onOpenMotion={noop} onSelectSharedMapleId={noop} />
    </FrameScope>,
  )
}

/** 판(`section`)의 이름을 문서 차례로 */
function sectionOrder(html: string): string[] {
  return [...html.matchAll(/<section aria-label="([^"]*)"/g)].map((match) => match[1] ?? '')
}

/** 이름이 `label` 인 판 하나의 HTML. 판 안에 판이 없다 */
function section(html: string, label: string): string {
  const start = html.indexOf(`<section aria-label="${label}"`)
  if (start < 0) throw new Error(`${label} 판이 없다`)
  return html.slice(start, html.indexOf('</section>', start))
}

function timerLabels(html: string): string[] {
  return [...html.matchAll(/role="timer" aria-label="([^"]*)"/g)].map((match) => match[1] ?? '')
}

describe('배치', () => {
  // 좁은 폭은 앱 폰 배치를 따른다. 빠른 이동 · 공지 배너는 웹에 없다.
  it('좁은 폭은 앱 폰의 차례로 제목 줄 · 대표 캐릭터 · MASPI · 초기화까지 · 결정석 판매 · 다음 파티 스케줄 · 공유 컨텐츠 · 남은 스케줄 · 수입 · 최고가 · 가격 미입력이다', () => {
    const html = bodyHtml('phone')
    expect(html.indexOf('>today</h1>')).toBeGreaterThan(-1)
    expect(html.indexOf('>today</h1>')).toBeLessThan(html.indexOf('<section'))
    expect(sectionOrder(html)).toEqual([
      '대표 캐릭터',
      'MASPI',
      '초기화까지',
      '결정석 판매',
      '다음 파티 스케줄',
      '계정 및 메이플 ID 공유 컨텐츠',
      '남은 스케줄',
      '이번 주 수입',
      '이번 주 최고가',
      '가격 미입력',
    ])
  })

  // 넓은 폭의 줄 차례를 지키고 나란히 서던 판을 한 줄에 하나씩 쌓는다. MASPI 는 상단 공지 줄의 칩이 있다.
  it('중간 폭은 넓은 폭의 차례로 인사 줄 · 초기화까지 · 공유 컨텐츠 · 결정석 판매 · 남은 스케줄 · 다음 파티 스케줄 · 수입 · 최고가 · 가격 미입력이고 MASPI 카드가 없다', () => {
    const html = bodyHtml('mid', { view: viewOf({ representative: REPRESENTATIVE as never }) })
    expect(html.indexOf('>아델</p>')).toBeGreaterThan(-1)
    expect(html.indexOf('>아델</p>')).toBeLessThan(html.indexOf('<section'))
    expect(sectionOrder(html)).toEqual([
      '초기화까지',
      '계정 및 메이플 ID 공유 컨텐츠',
      '결정석 판매',
      '남은 스케줄',
      '다음 파티 스케줄',
      '이번 주 수입',
      '이번 주 최고가',
      '가격 미입력',
    ])
    // 2/3 · 1/3 줄이 남으면 결정석 판매가 1/3 열에서 메이플 ID 를 세로로 쌓아 공유 컨텐츠보다 길어진다.
    expect(html).not.toContain('grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')
  })

  // 회차가 없으면 등록 칸만 남는다. 위에 두면 할 일이 없는 칸이 위젯 사이를 차지한다.
  it('그릴 파티 회차가 없으면 좁음 · 중간 폭도 다음 파티 스케줄이 맨 아래다', () => {
    for (const frame of ['phone', 'mid'] as const) expect(sectionOrder(bodyHtml(frame, { party: [] })).at(-1)).toBe('다음 파티 스케줄')
  })

  // 정할 일이 있는 위젯이 맨 아래로 가면 그 일이 보이지 않는다.
  it('그릴 회차가 없어도 이번 주 시간 미정인 파티가 있으면 좁음 · 중간 폭도 제자리이고, 좁은 폭의 파티 줄은 한 열이다', () => {
    for (const frame of ['phone', 'mid'] as const) {
      const order = sectionOrder(bodyHtml(frame, { party: [], view: viewOf({ undecidedParties: UNDECIDED }) }))
      expect(order.indexOf('다음 파티 스케줄')).toBeLessThan(order.indexOf('이번 주 수입'))
    }
    expect(section(bodyHtml('phone', { view: viewOf({ undecidedParties: UNDECIDED }) }), '다음 파티 스케줄')).not.toContain('grid-cols-2')
    expect(section(bodyHtml('mid', { view: viewOf({ undecidedParties: UNDECIDED }) }), '다음 파티 스케줄')).toContain('grid grid-cols-2')
  })

  // 사용자가 초기화 타일을 따로 위젯 카드로 만들고, 중간 폭에서도 대표 캐릭터와 같은 줄에 두지 말라고 했다.
  it('좁음 · 중간 폭은 숫자 타일이 초기화까지 카드에만 있고, 카드에는 제목 없이 `일일 초기화까지` · `주간 초기화까지` 만 선다', () => {
    for (const frame of ['phone', 'mid'] as const) {
      const html = bodyHtml(frame, { view: viewOf({ representative: REPRESENTATIVE as never }) })
      const labels = timerLabels(html)
      expect(labels).toHaveLength(2)
      expect(timerLabels(section(html, '초기화까지'))).toEqual(labels)
      expect(labels[0]).toMatch(/^일일 초기화까지 /)
      expect(labels[1]).toMatch(/^주간 초기화까지 /)
      expect(section(html, '초기화까지')).not.toContain('>초기화까지<')
    }
  })

  it('넓은 폭은 지금처럼 숫자 타일이 인사 줄 안에 있고 초기화까지 카드와 MASPI 카드가 없다', () => {
    const html = bodyHtml('wide', { view: viewOf({ representative: REPRESENTATIVE as never }) })
    expect(sectionOrder(html)).not.toContain('초기화까지')
    expect(sectionOrder(html)).not.toContain('MASPI')
    const labels = timerLabels(html)
    expect(labels[0]).toMatch(/^일일 초기화까지 /)
    expect(labels[1]).toMatch(/^주간 초기화까지 /)
  })
})

describe('위젯', () => {
  it('좁은 폭 today 는 공유 컨텐츠에 메이플 ID 마다의 칸 대신 고른 메이플 ID 의 칸을 넘긴다', () => {
    const view = viewOf({
      sharedContentsByMapleId: [
        { accountId: 'a', name: '주계정', groups: [group('monster_park', '주계정 몬파')] },
        { accountId: 'b', name: '부계정', groups: [group('monster_park', '부계정 몬파')] },
      ],
      sharedContents: [group('monster_park', '부계정 몬파')],
      sharedMapleIds: [
        { accountId: 'a', name: '주계정' },
        { accountId: 'b', name: '부계정' },
      ],
      selectedSharedMapleId: 'b',
    } as never)
    const shared = section(bodyHtml('phone', { view }), '계정 및 메이플 ID 공유 컨텐츠')
    expect(shared).toContain('부계정 몬파')
    expect(shared).not.toContain('주계정 몬파')
    expect(section(bodyHtml('mid', { view }), '계정 및 메이플 ID 공유 컨텐츠')).toContain('주계정 몬파')
  })

  /** 결정석 판매의 줄마다 그 줄에 선 메이플 ID 이름과, 줄에 놓인 칸의 수(폭을 맞추는 빈 칸까지) */
  function crystalRowsOf(frame: FrameKind, lineCounts: Readonly<Record<string, number>>): { names: string[]; cells: number }[] {
    const crystalLimits = Object.entries(lineCounts).map(([name, count]) => ({
      accountId: name,
      name,
      lines: ['일반 월드', '챌린저스'].slice(0, count).map((lineName) => ({ key: lineName, name: lineName, cleared: 0, limit: 90 })),
    }))
    return section(bodyHtml(frame, { view: viewOf({ crystalLimits } as never) }), '결정석 판매')
      .split('<div class="flex gap-2">')
      .slice(1)
      .map((row) => {
        const names = [...row.matchAll(/aria-label="(\S+) 결정석 판매 보스 수입에서 보기"/g)].map((match) => match[1] ?? '')
        return { names, cells: names.length + (row.match(/<div aria-hidden="true"/g)?.length ?? 0) }
      })
  }

  // 셋을 한 줄에 두면 링이 둘인 칸의 글자가 잘린다.
  it('중간 폭의 결정석 판매는 받은 차례대로 한 줄에 셋까지이고, 한도 줄이 둘인 칸이 있으면 둘까지다', () => {
    expect(crystalRowsOf('mid', { 가: 1, 나: 1, 다: 1 })).toEqual([{ names: ['가', '나', '다'], cells: 3 }])
    expect(crystalRowsOf('mid', { 가: 1, 나: 2, 다: 1 })).toEqual([
      { names: ['가', '나'], cells: 2 },
      { names: ['다'], cells: 2 },
    ])
  })

  it('좁은 폭의 결정석 판매는 한도 줄이 하나인 칸이 잇달아 오면 둘씩 놓고, 짝 없는 칸은 한 줄을 다 쓴다', () => {
    expect(crystalRowsOf('phone', { 가: 1, 나: 2, 다: 1, 라: 1 })).toEqual([
      { names: ['가'], cells: 1 },
      { names: ['나'], cells: 1 },
      { names: ['다', '라'], cells: 2 },
    ])
  })

  // 넓은 폭은 왼쪽 220 에 D-day 를 두고 오른쪽에 시각과 캐릭터 칸을 둔다. 좁은 판에서는 캐릭터 칸을 놓을 폭이 모자란다.
  it('좁음 · 중간 폭의 다음 파티 스케줄은 D-day 줄을 캐릭터 칸 위에 두고 왼쪽 220 칸이 없다', () => {
    for (const frame of ['phone', 'mid'] as const) {
      const party = section(bodyHtml(frame), '다음 파티 스케줄')
      expect(party).not.toContain('w-[220px]')
      expect(party.indexOf('D-')).toBeGreaterThan(-1)
      expect(party.indexOf('21:00 ~ 22:00')).toBeGreaterThan(party.indexOf('D-'))
      // 한글 네 글자가 넘는 이름은 칸에서 두 줄로 나뉘어, 한 줄에 드는 이름으로 칸의 위치를 잰다.
      expect(party.indexOf('>루틴<')).toBeGreaterThan(party.indexOf('21:00 ~ 22:00'))
    }
    expect(section(bodyHtml('wide'), '다음 파티 스케줄')).toContain('w-[220px]')
  })

  it('좁은 폭의 MASPI 카드는 종가와 전일 대비를 적고 MASPI 페이지로 가며, 받은 값이 없으면 `0.00` 이다', () => {
    const maspi = { date: '2026-12-21', close: 1234.56, change: 24.82, series: [{ date: '2026-12-20', value: 1209.74 }, { date: '2026-12-21', value: 1234.56 }] }
    const card = section(bodyHtml('phone', { view: viewOf({ maspi } as never) }), 'MASPI')
    expect(card).toContain('1,234.56')
    expect(card).toContain('▲ 24.82')
    expect(card).toContain('href="/utility/maspi"')
    expect(section(bodyHtml('phone'), 'MASPI')).toContain('0.00')
  })

  it('좁은 폭의 대표 캐릭터 카드는 조회할 수 없으면 EXP 대신 조회 불가이고, 추적 캐릭터가 없으면 그 사실을 적는다', () => {
    const known = section(bodyHtml('phone', { view: viewOf({ representative: REPRESENTATIVE as never }) }), '대표 캐릭터')
    expect(known).toContain('37.265%')
    const unknown = section(bodyHtml('phone', { view: viewOf({ representative: { ...REPRESENTATIVE, unavailable: true } as never }) }), '대표 캐릭터')
    expect(unknown).toContain('조회 불가')
    expect(unknown).not.toContain('EXP')
    expect(section(bodyHtml('phone'), '대표 캐릭터')).toContain('추적 중인 캐릭터가 없습니다')
  })

  it('넥슨이 점검 중이라 받지 못한 대표 캐릭터는 EXP 를 모르면 EXP 띠 자리에, 이름을 모르면 카드에 언제 채워지는지 적는다', () => {
    const card = (representative: object | null) =>
      section(bodyHtml('phone', { view: viewOf({ representative: representative as never, awaitsRepresentativeInfo: true }) }), '대표 캐릭터')

    const noExp = card({ ...REPRESENTATIVE, expRate: undefined })
    expect(noExp).toContain('아델')
    expect(noExp).toContain(MAINTENANCE_CHARACTER_TEXT)
    expect(noExp).not.toContain('role="progressbar"')

    const noName = card(null)
    expect(noName).toContain(MAINTENANCE_CHARACTER_TEXT)
    expect(noName).not.toContain('추적 중인 캐릭터가 없습니다')
  })
})
