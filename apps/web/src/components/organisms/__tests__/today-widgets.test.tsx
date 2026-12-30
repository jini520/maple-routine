// 웹 today 위젯. 앱과 같은 값을 넓은 폭에 펼칠 때 갈리는 자리를 본다. 남은 스케줄의 열 · 줄과 열 폭 · 넘기는 화살표 · 보스 한 줄, 끝낸 것,
// 실패한 캐릭터, 공유 컨텐츠의 CLEAR,
// 결정석 링의 크기, 다음 파티 스케줄의 빈 상태와 자리, 이번 주 수입의 읽는 중, 가격 미입력 0건, 불러오는 창의 모르는 분모다.
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { remainingOfChecklist, type ScheduleChecklist } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import type {
  CrystalMapleIdView,
  NextPartyView,
  ScheduleRowView,
  SharedMapleIdContentsView,
  TodayViewModel,
  UndecidedPartyView,
  WeeklyIncomeView,
} from '@maple-routine/core/features/today/view-model'
import { renderToStaticMarkup } from 'react-dom/server'

import { SideScroller } from '../../molecules/SideScroller'
import { WIDGET_PANEL_PADDING_X } from '../../molecules/WidgetPanel'
import { TodayBody } from '../../templates/TodayBody'
import { CrystalSalesWidget } from '../CrystalSalesWidget'
import { LoadingWindow } from '../LoadingWindow'
import { NextPartyWidget } from '../NextPartyWidget'
import { RemainingScheduleWidget } from '../RemainingScheduleWidget'
import { SharedContentWidget } from '../SharedContentWidget'
import { TodayGreeting } from '../TodayGreeting'
import { UnpricedWidget } from '../UnpricedWidget'
import { WeeklyIncomeWidget } from '../WeeklyIncomeWidget'

const noop = () => {}
const EMPTY_CHECKLIST: Omit<ScheduleChecklist, 'weeklyBossTally'> = { daily: [], weekly: [], weeklyBosses: [], monthlyBosses: [] }

/** 주간 보스 수를 따로 주지 않으면 이름 그대로 센다. 주간 한도로 자르는 경우만 따로 준다 */
function row(name: string, checklist: Partial<ScheduleChecklist>, syncIssue: ScheduleRowView['syncIssue'] = null): ScheduleRowView {
  const merged = { ...EMPTY_CHECKLIST, ...checklist }
  const full: ScheduleChecklist = {
    ...merged,
    weeklyBossTally: checklist.weeklyBossTally ?? { remaining: merged.weeklyBosses.filter((boss) => !boss.done).length, total: merged.weeklyBosses.length },
  }
  return { ocid: name, characterName: name, imageUrl: null, worldKey: null, checklist: full, ...remainingOfChecklist(full), syncIssue }
}

/** `aria-label` 이 `label` 인 칸 하나의 HTML */
function article(html: string, label: string): string {
  const start = html.indexOf(`<article aria-label="${label}"`)
  if (start < 0) throw new Error(`${label} 칸이 없다`)
  return html.slice(start, html.indexOf('</article>', start))
}

function articleOrder(html: string): string[] {
  return [...html.matchAll(/<article aria-label="([^"]*)"/g)].map((match) => match[1] ?? '')
}

const quest = (name: string, done: boolean) => ({ contentKey: null, name, done, score: null })

describe('남은 스케줄', () => {
  const rows = [
    row('하나', { daily: [quest('가', true), quest('나', false)] }),
    row('둘', { daily: [quest('다', true)] }),
    row('셋', {}, 'failed'),
    row('넷', { daily: [quest('라', false), quest('마', false)] }),
  ]

  // 실패한 캐릭터는 남은 것을 모른다. 위로 올리면 가장 밀린 캐릭터의 자리를 모르는 값이 차지한다.
  it('셋 이상이면 세로 열이고, 남은 수가 많은 순 · 실패는 맨 뒤다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={rows} />)
    expect(articleOrder(html)).toEqual(['넷', '하나', '둘', '셋'])
  })

  /** `count` 명의 캐릭터. 모두 일일 퀘스트 하나가 남았다 */
  const many = (count: number) => Array.from({ length: count }, (_, index) => row(`캐릭${index}`, { daily: [quest('가', false)] }))
  const openTagOf = (html: string) => /^<article[^>]*>/.exec(article(html, '캐릭0'))?.[0] ?? ''
  const styleOf = (html: string) => /style="([^"]*)"/.exec(openTagOf(html))?.[1] ?? ''

  // 열이 판 폭을 캐릭터 수로 나눠 가지면 캐릭터가 늘 때마다 열이 좁아지고, 같은 보스 줄이 계정마다 다른 자리에서 꺾인다.
  it('세로 열의 폭은 캐릭터 수와 상관없이 여섯 명일 때의 폭이다', () => {
    const three = renderToStaticMarkup(<RemainingScheduleWidget rows={many(3)} />)
    expect(styleOf(three)).toContain('/ 6)')
    expect(openTagOf(three)).not.toContain('flex-1')
    for (const count of [6, 8]) expect(styleOf(renderToStaticMarkup(<RemainingScheduleWidget rows={many(count)} />))).toBe(styleOf(three))
  })

  // 여섯 명이면 열이 모두 보여 넘길 것이 없다.
  it('일곱 명부터 판 양옆에 화살표가 서고, 처음 자리에서는 이전 화살표가 막혀 있다', () => {
    const tagOf = (html: string, label: string) => new RegExp(`<button(?=[^>]*aria-label="${label}")[^>]*>`).exec(html)?.[0] ?? null
    expect(tagOf(renderToStaticMarkup(<RemainingScheduleWidget rows={many(6)} />), '다음 캐릭터')).toBeNull()
    const seven = renderToStaticMarkup(<RemainingScheduleWidget rows={many(7)} />)
    expect(tagOf(seven, '이전 캐릭터')).toContain('disabled=""')
    expect(tagOf(seven, '다음 캐릭터')).not.toContain('disabled=""')
  })

  // 남은 스케줄의 띠는 위젯 판 안쪽 여백 안에 있다. 띠 끝에서 재면 파티 스케줄 보드의 화살표보다 그 여백만큼 안쪽에 선다.
  it('화살표는 위젯 판 안쪽 여백만큼 더 바깥에 서 파티 스케줄 보드와 같은 자리다', () => {
    const leftOf = (html: string) => Number(/left:(-?\d+)px/.exec(new RegExp('<button(?=[^>]*aria-label="이전 캐릭터")[^>]*>').exec(html)?.[0] ?? '')?.[1])
    const board = renderToStaticMarkup(
      <SideScroller labels={{ prev: '이전 캐릭터', next: '다음 캐릭터' }} stepOf={() => 1} className="flex">
        <span />
      </SideScroller>,
    )
    expect(leftOf(renderToStaticMarkup(<RemainingScheduleWidget rows={many(7)} />)) - leftOf(board)).toBe(-WIDGET_PANEL_PADDING_X)
  })

  // 가로로 넘기는 상자는 그 밖으로 나온 그림을 자른다. 오버 프레임 얼굴은 머리를 원 위로 지름만큼 그려, 상자가 그대로면 머리 위가 잘린다.
  it('여섯 명까지는 띠가 넘기는 상자가 아니고, 일곱 명부터는 띠를 얼굴 머리가 나오는 높이만큼 위로 넓힌다', () => {
    expect(renderToStaticMarkup(<RemainingScheduleWidget rows={many(6)} />)).not.toContain('overflow-x-auto')
    const seven = renderToStaticMarkup(<RemainingScheduleWidget rows={many(7)} />)
    expect(seven).toContain('overflow-x-auto')
    // 머리는 원(지름 32) 위로 32 까지 나오고, 원은 열 위끝에서 10 아래다.
    expect(seven).toMatch(/margin-top:-22px[^>]*>(<div[^>]*>)?<div[^>]*padding-top:22px/)
  })

  // 배지와 이름을 초상 옆에 두 줄로 쌓으면 보스가 열 왼쪽에 몰리고, 보스가 많은 캐릭터의 열이 길어진다.
  it('세로 열의 남은 보스는 초상 24 · 난이도 배지 · 이름이 한 줄이다', () => {
    const boss = { bossKey: null, name: '스우', difficulty: 'hard' as const, done: false }
    const html = renderToStaticMarkup(
      <RemainingScheduleWidget rows={['하나', '둘', '셋'].map((name) => row(name, { weeklyBosses: [boss] }))} initialCycle="weekly" />,
    )
    expect(article(html, '하나')).toMatch(/width:24px[^<]*<\/span><\/span><span[^>]*>하드<\/span><span[^>]*>스우<\/span><\/div>/)
  })

  it('끝낸 퀘스트는 남은 것 뒤에 취소선으로 남고, 다 끝낸 캐릭터는 옅은 초록 열에 체크다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={rows} />)
    const first = article(html, '하나')
    expect(first.indexOf('>나<')).toBeLessThan(first.indexOf('>가<'))
    expect(first).toMatch(/line-through[^>]*>가</)
    expect(article(html, '둘')).toContain('bg-success-soft')
    expect(article(html, '둘')).toContain('aria-label="모두 끝냄"')
  })

  it('실패한 캐릭터는 배지만 달고 본문이 없다', () => {
    const failed = article(renderToStaticMarkup(<RemainingScheduleWidget rows={rows} />), '셋')
    expect(failed).toContain('동기화 실패')
    expect(failed).not.toContain('퀘스트')
  })

  // 웹만 `일간` 이면 앱과 웹을 함께 쓰는 사람이 같은 탭을 두 이름으로 읽는다.
  it('주기 탭은 앱과 같은 `일일 · 주간 · 월간` 이다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={rows} />)
    const tabs = [...html.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((match) => match[1])
    expect(tabs).toEqual(['일일', '주간', '월간'])
  })

  // 일일 탭에 보스 묶음이 서면 그 탭에 없는 일이 `CLEAR` 로 읽힌다.
  it('그 탭에 없는 묶음은 그리지 않고, 하나 · 둘이면 가로 줄이다', () => {
    const boss = { bossKey: null, name: '스우', difficulty: 'hard' as const, done: false }
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { daily: [quest('가', false)], weeklyBosses: [boss] })]} />)
    const only = article(html, '하나')
    expect(only).toContain('퀘스트')
    expect(only).not.toContain('보스')
    expect(only).not.toContain('flex-1 flex-col gap-[11px]')
  })

  // 등록 밖 처치로 주간 보스가 열셋이어도 그 주에 더 잡을 수 있는 것은 열한 마리다. 어느 보스를 거를지 모르므로 이름은 열둘을 둔다.
  it('주간 보스 묶음은 주간 한도로 자른 `남은 수/전체` 이고 이름은 후보를 모두 둔다', () => {
    const candidates = Array.from({ length: 12 }, (_, index) => ({ bossKey: null, name: `보스${index}`, difficulty: 'hard' as const, done: false }))
    const offList = { bossKey: null, name: '데미안', difficulty: 'hard' as const, done: true }
    const html = renderToStaticMarkup(
      <RemainingScheduleWidget
        rows={[row('하나', { weeklyBosses: [...candidates, offList], weeklyBossTally: { remaining: 11, total: 12 } })]}
        initialCycle="weekly"
      />,
    )
    const line = article(html, '하나')
    expect(line).toMatch(/>11<\/span><span class="text-text-muted">\/12</)
    for (const boss of candidates) expect(line).toContain(`>${boss.name}<`)
  })

  // 빈 상자로는 무엇을 끝냈는지 알 수 없다. 지하 수로는 점수에 상한이 없어 끝냈는지보다 몇 점인지가 볼 값이다.
  describe('그림이 없는 퀘스트와 지하 수로는 글자다', () => {
    const weekly = [
      { contentKey: 'erda_spectrum', name: '에르다 스펙트럼', done: false, score: null },
      { contentKey: 'guild_flag_race', name: '[길드] 플래그 레이스', done: false, score: null },
      { contentKey: 'guild_underground_waterway', name: '[길드] 지하 수로', done: true, score: 52480 },
    ]
    /** 지역 아이콘 상자 수 */
    const icons = (html: string) => html.split('rounded-[4px] bg-panel').length - 1

    it('세로 열은 그림이 있는 것만 아이콘이고, 끝낸 지하수로는 이름에만 취소선을 긋는다', () => {
      const html = renderToStaticMarkup(
        <RemainingScheduleWidget rows={[row('하나', { weekly }), row('둘', { weekly }), row('셋', { weekly })]} initialCycle="weekly" />,
      )
      const column = article(html, '하나')
      expect(icons(column)).toBe(1)
      expect(column).toContain('>[길드] 플래그 레이스<')
      expect(column).not.toContain('[길드] 지하 수로')
      expect(column).toMatch(/line-through[^>]*>지하수로</)
      expect(column).toMatch(/class="[^"]*"[^>]*>52480점</)
      expect(column).not.toMatch(/line-through[^>]*>52480점</)
    })

    it('가로 줄은 남은 것에 이름 글자, `완료 n` 줄에 흐린 `지하수로 n점` 이다', () => {
      const html = renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { weekly })]} initialCycle="weekly" />)
      const line = article(html, '하나')
      expect(icons(line)).toBe(1)
      expect(line).toContain('>[길드] 플래그 레이스<')
      expect(line).toContain('완료 1')
      expect(line).toMatch(/opacity-45[^>]*><span[^>]*>지하수로<\/span><span[^>]*>52480점</)
    })
  })
})

describe('공유 컨텐츠', () => {
  const mapleId = (groups: SharedMapleIdContentsView['groups']): SharedMapleIdContentsView[] => [{ accountId: 'a', name: '주계정', groups }]
  const item = (contentKey: string, done: boolean, closed = false) => ({
    contentKey,
    shortName: contentKey,
    count: done || closed ? null : { now: 1, max: 2 },
    isComplete: done,
    isWeeklyLimitClosed: closed,
  })

  // 주간 한도가 찬 줄은 이번 주에 더 할 수 없다. 남은 줄로 두면 칸이 끝나지 않은 것처럼 보인다.
  it('줄을 모두 끝내거나 주간 한도로 막히면 칸이 CLEAR 다', () => {
    const html = renderToStaticMarkup(
      <SharedContentWidget
        mapleIds={mapleId([{ category: 'epic_dungeon', label: '에픽 던전', items: [item('a', true), item('b', false, true)], weeklyLimit: { now: 1, max: 3 } }])}
        page={0}
        pageCount={1}
        onPage={noop}
      />,
    )
    expect(html).toContain('CLEAR')
    expect(html).toContain('bg-success-soft')
  })

  it('남은 칸은 주간 한도를 `n/max` 로 단다', () => {
    const html = renderToStaticMarkup(
      <SharedContentWidget
        mapleIds={mapleId([{ category: 'epic_dungeon', label: '에픽 던전', items: [item('a', false)], weeklyLimit: { now: 1, max: 3 } }])}
        page={0}
        pageCount={1}
        onPage={noop}
      />,
    )
    expect(html).not.toContain('CLEAR')
    expect(html).toContain('/3')
  })

  it('한 쪽뿐이면 쪽 단추와 점이 없다', () => {
    const html = renderToStaticMarkup(<SharedContentWidget mapleIds={mapleId([])} page={0} pageCount={1} onPage={noop} />)
    expect(html).not.toContain('다음 메이플 ID')
  })
})

describe('결정석 판매', () => {
  const group = (lines: CrystalMapleIdView['lines']): CrystalMapleIdView[] => [{ accountId: 'a', name: '주계정', lines }]

  it('한도 줄이 하나면 큰 링, 둘이면 작은 링 둘이고, 남은 수는 0 아래로 가지 않는다', () => {
    const one = renderToStaticMarkup(
      <CrystalSalesWidget mapleIds={group([{ key: 'n', name: '일반 월드', cleared: 95, limit: 90 }])} page={0} pageCount={1} onPage={noop} />,
    )
    expect(one).toContain('width:60px')
    expect(one).toContain('>0</span><span class="text-text-muted">개 남음')

    const two = renderToStaticMarkup(
      <CrystalSalesWidget
        mapleIds={group([
          { key: 'n', name: '일반 월드', cleared: 9, limit: 90 },
          { key: 'c', name: '챌린저스', cleared: 0, limit: 90 },
        ])}
        page={0}
        pageCount={1}
        onPage={noop}
      />,
    )
    expect(two.match(/width:46px/g)).toHaveLength(2)
  })

  it('메이플 ID 가 없으면 집계할 기록이 없다고 한다', () => {
    expect(renderToStaticMarkup(<CrystalSalesWidget mapleIds={[]} page={0} pageCount={1} onPage={noop} />)).toContain('집계할 기록이 없습니다')
  })
})

const OCCURRENCE: NextPartyView = {
  appointmentId: 'p',
  dateKey: '2026-12-01',
  timeKst: '21:00',
  endClock: '22:00',
  startsAtMs: Date.parse('2026-12-01T12:00:00Z'),
  endsAtMs: Date.parse('2026-12-01T13:00:00Z'),
  groups: [{ ocid: 'o', name: '메이플루틴', imageUrl: null, worldKey: null, bosses: [{ bossKey: 'x', difficulty: 'hard', ocid: 'o' }] }],
  leadMinutes: 10,
  repeats: true,
}

const UNDECIDED: UndecidedPartyView[] = [
  { party: { id: 'limbo', bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'a' }], leadMinutes: null }, characterNames: '아델', weekStart: '2026-11-26' },
  { party: { id: 'lucid', bosses: [{ bossKey: 'lucid', difficulty: 'hard', ocid: 'b' }], leadMinutes: null }, characterNames: '세나', weekStart: '2026-11-26' },
]

describe('다음 파티 스케줄', () => {
  it('회차가 없으면 등록 칸 둘이고, 있으면 회차마다 파티 스케줄로 가는 줄이다', () => {
    const empty = renderToStaticMarkup(<NextPartyWidget occurrences={[]} undecided={[]} nowMs={0} />)
    expect(empty).toContain('매주 반복 파티 스케줄 등록')
    expect(empty).toContain('한 번만 파티 스케줄 등록')

    const html = renderToStaticMarkup(<NextPartyWidget occurrences={[OCCURRENCE]} undecided={[]} nowMs={OCCURRENCE.startsAtMs - 3_600_000} />)
    expect(html).toContain('21:00 ~ 22:00')
    expect(html).toContain('10분 전')
    expect(html).toContain('매주')
    const tag = /<a [^>]*aria-label="21:00 파티 스케줄 상세"[^>]*>/.exec(html)?.[0] ?? ''
    expect(tag).toContain('href="/appointments"')
  })

  // 파티는 요일과 시각이 없어 회차로 서지 않으므로, 이번 주 정할 파티는 이 줄로만 보인다.
  it('이번 주 시간 미정인 파티가 있으면 회차나 등록 칸 아래에 `시간 미정` 과 파티 줄이 넓은 폭에서 세 열로 서고, 줄은 파티 스케줄로 간다', () => {
    const html = renderToStaticMarkup(<NextPartyWidget occurrences={[OCCURRENCE]} undecided={UNDECIDED} nowMs={OCCURRENCE.startsAtMs - 3_600_000} />)
    expect(html.indexOf('>시간 미정<')).toBeGreaterThan(html.indexOf('21:00 ~ 22:00'))
    expect(html.indexOf('>세나<')).toBeGreaterThan(html.indexOf('>아델<'))
    expect(html).toContain('>하드 림보<')
    expect(html.match(/시간 정하기/g)).toHaveLength(2)
    const rows = [...html.matchAll(/<a [^>]*data-party-time-row[^>]*>/g)].map((match) => match[0])
    expect(rows).toHaveLength(2)
    for (const tag of rows) expect(tag).toContain('href="/appointments"')
    // 넓은 폭에서 한 열로 쌓으면 보스 이름과 `시간 정하기` 사이가 멀어진다.
    expect(html).toContain('grid grid-cols-3')

    const empty = renderToStaticMarkup(<NextPartyWidget occurrences={[]} undecided={UNDECIDED} nowMs={0} />)
    expect(empty.indexOf('>시간 미정<')).toBeGreaterThan(empty.indexOf('한 번만 파티 스케줄 등록'))

    expect(renderToStaticMarkup(<NextPartyWidget occurrences={[OCCURRENCE]} undecided={[]} nowMs={0} />)).not.toContain('시간 미정')
  })
})

const WEEKLY: WeeklyIncomeView = { loading: false, totals: { incomeMeso: 0, expenseMeso: 0, netMeso: 0 }, income: [], expense: [], characters: [] }

describe('이번 주 수입 · 가격 미입력', () => {
  // 읽기 전의 0 을 그리면 이번 주에 번 것이 없다고 읽힌다.
  it('읽는 동안은 숫자 없이 빈 반원이고, 기록이 없으면 그 사실을 적는다', () => {
    const loading = renderToStaticMarkup(<WeeklyIncomeWidget view={{ ...WEEKLY, loading: true }} />)
    expect(loading).not.toContain('text-lg font-bold')
    expect(loading).not.toContain('아직 이번 주 기록이 없습니다')
    expect(renderToStaticMarkup(<WeeklyIncomeWidget view={WEEKLY} />)).toContain('아직 이번 주 기록이 없습니다')
  })

  it('가격 미입력이 0건이면 누를 곳 없이 전부 기록했다고 한다', () => {
    const done = renderToStaticMarkup(<UnpricedWidget count={0} />)
    expect(done).toContain('전부 기록했습니다')
    expect(done).not.toContain('href=')
    expect(renderToStaticMarkup(<UnpricedWidget count={3} />)).toContain('href="/profit"')
  })
})

describe('인사 줄', () => {
  const representative = { ocid: 'o', name: '아델', level: 298, imageUrl: 'https://example.invalid/a.png', unavailable: false, expRate: 37.265, motion: { actions: [], emotions: [] } }

  it('EXP 를 소수 셋째 자리까지 적고, 조회할 수 없으면 EXP 대신 조회 불가다', () => {
    const resets = { dailyResetAtMs: 0, weeklyResetAtMs: 0 }
    const known = renderToStaticMarkup(<TodayGreeting representative={representative as never} awaitsInfo={false} fetchedAt={null} {...resets} onOpenMotion={noop} />)
    expect(known).toContain('37.265%')

    const unknown = renderToStaticMarkup(<TodayGreeting representative={{ ...representative, unavailable: true } as never} awaitsInfo={false} fetchedAt={null} {...resets} onOpenMotion={noop} />)
    expect(unknown).toContain('조회 불가')
    expect(unknown).not.toContain('EXP')
  })

  describe('넥슨이 점검 중이라 받지 못한 캐릭터', () => {
    const greeting = (view: object | null, awaitsInfo = true) =>
      renderToStaticMarkup(
        <TodayGreeting representative={view as never} awaitsInfo={awaitsInfo} fetchedAt={null} dailyResetAtMs={0} weeklyResetAtMs={0} onOpenMotion={noop} />,
      )

    it('EXP 를 모르면 EXP 알약 자리에 언제 채워지는지 적는다', () => {
      const html = greeting({ ...representative, expRate: undefined })
      expect(html).toContain('>아델</p>')
      expect(html).toContain(MAINTENANCE_CHARACTER_TEXT)
      expect(html).not.toContain('role="progressbar"')
    })

    it('이름을 모르면 추적 캐릭터가 없다고 하지 않고 그 문구만 적는다', () => {
      const html = greeting(null)
      expect(html).toContain(MAINTENANCE_CHARACTER_TEXT)
      expect(html).not.toContain('추적 중인 캐릭터가 없습니다')
    })

    it('기다리는 것이 아니면 EXP 를 몰라도 문구가 없다', () => {
      expect(greeting({ ...representative, expRate: undefined }, false)).not.toContain(MAINTENANCE_CHARACTER_TEXT)
      expect(greeting(null, false)).toContain('추적 중인 캐릭터가 없습니다')
    })
  })
})

describe('today 본문', () => {
  function body(party: readonly NextPartyView[], mapleIds: Partial<Pick<TodayViewModel, 'sharedContentsByMapleId' | 'crystalLimits' | 'undecidedParties'>> = {}): string {
    const view = {
      representative: null,
      sharedContentsByMapleId: [],
      crystalLimits: [],
      schedule: [],
      weeklyIncome: WEEKLY,
      topItem: null,
      unpricedCount: 0,
      resets: { daily: { atMs: 0 }, weekly: { atMs: 0 } },
      nextParty: [],
      undecidedParties: [],
      ...mapleIds,
    } as unknown as TodayViewModel
    return renderToStaticMarkup(<TodayBody view={view} fetchedAt={null} party={party} partyNowMs={0} onOpenMotion={noop} onSelectSharedMapleId={noop} />)
  }

  // 회차가 없으면 등록 칸만 남아, 위에 두면 할 일이 없는 칸이 남은 스케줄과 수입 사이를 차지한다.
  it('그릴 파티 회차가 없으면 다음 파티 스케줄이 맨 아래 줄이다', () => {
    const empty = body([])
    expect(empty.indexOf('aria-label="다음 파티 스케줄"')).toBeGreaterThan(empty.indexOf('aria-label="가격 미입력"'))

    const some = body([OCCURRENCE])
    expect(some.indexOf('aria-label="다음 파티 스케줄"')).toBeLessThan(some.indexOf('aria-label="이번 주 수입"'))
  })

  // 정할 일이 있는 위젯이 맨 아래로 가면 그 일이 보이지 않는다.
  it('그릴 회차가 없어도 이번 주 시간 미정인 파티가 있으면 다음 파티 스케줄이 제자리다', () => {
    const html = body([], { undecidedParties: UNDECIDED })
    expect(html.indexOf('aria-label="다음 파티 스케줄"')).toBeLessThan(html.indexOf('aria-label="이번 주 수입"'))
  })

  // 판 높이를 정해 두면 메이플 ID 가 그보다 적은 계정에서 판 아래가 빈다.
  it('공유 컨텐츠와 결정석 판매 판은 메이플 ID 가 하나여도 높이를 정해 두지 않는다', () => {
    const html = body([], {
      sharedContentsByMapleId: [{ accountId: 'a', name: '주계정', groups: [] }],
      crystalLimits: [{ accountId: 'a', name: '주계정', lines: [{ key: 'n', name: '일반 월드', cleared: 0, limit: 90 }] }],
    })
    for (const label of ['계정 및 메이플 ID 공유 컨텐츠', '결정석 판매']) {
      const panel = new RegExp(`<section aria-label="${label}" class="([^"]*)"`).exec(html)
      expect(panel?.[1]).toBeDefined()
      expect(panel?.[1]).not.toMatch(/(^|\s)(min-)?h-/)
    }
  })
})

describe('불러오는 창', () => {
  // `0 / 0` 은 다 끝난 것처럼 읽힌다.
  it('분모를 모르는 동안은 숫자 자리에 `-` 를 둔다', () => {
    expect(renderToStaticMarkup(<LoadingWindow title="체크리스트를 불러오고 있어요" done={0} total={0} />)).toContain('- / -')
    expect(renderToStaticMarkup(<LoadingWindow title="체크리스트를 불러오고 있어요" done={3} total={12} />)).toContain('25%')
  })
})
