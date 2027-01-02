// 웹 today 위젯. 앱과 같은 값을 넓은 폭에 펼칠 때 갈리는 곳을 본다. 남은 스케줄의 칸 수 · 이름표 · 고리 초상, 끝낸 것, 실패한 캐릭터, 공유
// 컨텐츠의 CLEAR,
// 결정석 판매의 줄과 이름, 다음 파티 스케줄의 빈 상태와 자리, 이번 주 수입의 읽는 중, 가격 미입력 0건, 불러오는 창의 모르는 분모다.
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
import { DIFFICULTY_BADGE_COLORS } from '@maple-routine/tokens/difficulty-badge'
import { questColorsOf } from '@maple-routine/tokens/quest-color'
import type { BossDifficulty } from '@maple-routine/core/types'
import { renderToStaticMarkup } from 'react-dom/server'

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

/** 결정석 판매의 줄마다 그 줄에 선 메이플 ID 이름 */
function crystalRowsOf(html: string): string[][] {
  return html
    .split('<div class="flex gap-2">')
    .slice(1)
    .map((row) => [...row.matchAll(/aria-label="(\S+) 결정석 판매 보스 수입에서 보기"/g)].map((match) => match[1] ?? ''))
}

function articleOrder(html: string): string[] {
  return [...html.matchAll(/<article aria-label="([^"]*)"/g)].map((match) => match[1] ?? '')
}

const quest = (name: string, done: boolean, contentKey: string | null = null) => ({ contentKey, name, done, score: null })
const boss = (name: string, done = false, difficulty: BossDifficulty = 'hard') => ({ bossKey: null, name, difficulty, done })

describe('남은 스케줄', () => {
  const rows = [
    row('하나', { daily: [quest('가', true), quest('나', false)] }),
    row('둘', { daily: [quest('다', true)] }),
    row('셋', {}, 'failed'),
    row('넷', { daily: [quest('라', false), quest('마', false)] }),
  ]

  // 실패한 캐릭터는 남은 것을 모른다. 위로 올리면 가장 밀린 캐릭터의 자리를 모르는 값이 차지한다.
  it('남은 수가 많은 순이고 실패는 맨 뒤다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={rows} />)
    expect(articleOrder(html)).toEqual(['넷', '하나', '둘', '셋'])
  })

  /** `count` 명의 캐릭터. 모두 일일 퀘스트 하나가 남았다 */
  const many = (count: number) => Array.from({ length: count }, (_, index) => row(`캐릭${index}`, { daily: [quest('가', false)] }))

  // 옆으로 넘기면 넘긴 뒤의 캐릭터를 놓친다. 몇 명이든 다음 줄로 내려 한 번에 보인다.
  it('한 줄에 세 칸이고, 일곱 명이어도 화살표 없이 모두 보인다. 둘이면 반씩 쓴다', () => {
    const seven = renderToStaticMarkup(<RemainingScheduleWidget rows={many(7)} />)
    expect(seven).toContain('grid-cols-3')
    expect(articleOrder(seven)).toHaveLength(7)
    expect(seven).not.toContain('overflow-x-auto')
    expect(seven).not.toContain('다음 캐릭터')
    expect(renderToStaticMarkup(<RemainingScheduleWidget rows={many(2)} />)).toContain('grid-cols-2')
  })

  it('캐릭터가 하나면 폭을 다 쓰는 가로 한 줄이다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={many(1)} />)
    expect(html).not.toContain('grid-cols')
    expect(article(html, '캐릭0')).toContain('>가<')
  })

  it.each([
    ['칸', ['하나', '둘']],
    ['가로 한 줄', ['하나']],
  ])('%s 은 퀘스트 묶음이 보스 묶음보다 먼저이고, 묶음마다 `남은 수/전체` 나 `CLEAR` 를 단다', (_, names) => {
    const checklist = { weekly: [quest('가', false), quest('나', true)], weeklyBosses: [boss('스우', true)] }
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={names.map((name) => row(name, checklist))} initialCycle="weekly" />)
    const cell = article(html, '하나')
    expect(cell.indexOf('>퀘스트<')).toBeGreaterThan(-1)
    expect(cell.indexOf('>퀘스트<')).toBeLessThan(cell.indexOf('>보스<'))
    expect(cell).toMatch(/>1<\/span><span class="text-text-muted">\/2</)
    expect(cell.indexOf('>보스<')).toBeLessThan(cell.indexOf('CLEAR'))
  })

  // 이름 글자를 두지 않는 곳이라, 읽어 주는 이름에 난이도가 없으면 무엇이 남았는지 색으로만 알 수 있다.
  it('남은 보스는 이름 글자 없이 난이도 고리를 두른 초상이다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { weeklyBosses: [boss('스우')] })]} initialCycle="weekly" />)
    const cell = article(html, '하나')
    expect(cell).toContain('aria-label="하드 스우"')
    expect(cell).toContain(`stroke="${DIFFICULTY_BADGE_COLORS.hard.border}"`)
    expect(cell).toContain('>하드<')
    expect(cell).not.toContain('>스우<')
  })

  it('끝낸 보스는 배지 없이 난이도 고리만 두르고 체크를 놓은 초상이다', () => {
    const html = renderToStaticMarkup(
      <RemainingScheduleWidget rows={[row('하나', { weeklyBosses: [boss('스우', true, 'normal')] })]} initialCycle="weekly" />,
    )
    const cell = article(html, '하나')
    expect(cell).toContain('aria-label="노멀 스우 완료"')
    expect(cell).toContain(`stroke="${DIFFICULTY_BADGE_COLORS.normal.border}"`)
    expect(cell).toContain('lucide-check')
    expect(cell).not.toContain('>노멀<')
    expect(cell).not.toContain('>스우<')
  })

  it('남은 퀘스트는 아이콘 색의 이름표이고, 색을 모르면 판 색의 이름표다', () => {
    const daily = [quest('레헬른', false, 'daily_quest_lacheln'), quest('지어낸 퀘스트', false)]
    const cell = article(renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { daily })]} />), '하나')
    const { light, dark } = questColorsOf('daily_quest_lacheln')!
    const chip = (name: string) => new RegExp(`<span[^>]*rounded-\\[7px\\][^>]*>(?:(?!rounded-\\[7px\\]).)*>${name}<`).exec(cell)?.[0] ?? ''
    for (const color of [light.background, light.ink, dark.background, dark.ink]) expect(chip('레헬른')).toContain(color)
    expect(chip('지어낸 퀘스트')).toMatch(/^<span[^>]*bg-panel/)
  })

  it('끝낸 퀘스트는 이름 글자 없이 체크를 놓은 아이콘이고 남은 것 뒤에 온다', () => {
    const daily = [quest('아르카나', true, 'daily_quest_arcana'), quest('레헬른', false, 'daily_quest_lacheln')]
    const cell = article(renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { daily })]} />), '하나')
    expect(cell).toContain('aria-label="아르카나 완료"')
    expect(cell).not.toContain('>아르카나<')
    expect(cell.indexOf('>레헬른<')).toBeLessThan(cell.indexOf('aria-label="아르카나 완료"'))
    expect(cell).toContain('lucide-check')
  })

  // 웹 테마는 Tailwind 기본 색을 비워 `bg-black` 같은 클래스가 CSS 로 만들어지지 않는다. 덮지 않으면 밝은 그림 위의 흰 체크가 보이지 않는다.
  it('끝낸 보스와 퀘스트의 그림을 검정 42% 로 덮는다', () => {
    const checklist = { weekly: [quest('에르다 스펙트럼', true, 'erda_spectrum')], weeklyBosses: [boss('스우', true)] }
    const cell = article(renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', checklist)]} initialCycle="weekly" />), '하나')
    expect(cell.split('background-color:rgb(0 0 0 / 0.42)').length - 1).toBe(2)
  })

  // 담긴 것이 없는 캐릭터는 묶음이 없어 `CLEAR` 를 달 곳이 없다.
  it('다 끝낸 캐릭터의 칸은 옅은 초록이고, 그 탭에 담긴 것이 없는 캐릭터는 머리에 체크를 단다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={[...rows, row('다섯', {})]} />)
    expect(article(html, '둘')).toContain('bg-success-soft')
    expect(article(html, '둘')).toContain('CLEAR')
    expect(article(html, '둘')).not.toContain('aria-label="모두 끝냄"')
    expect(article(html, '다섯')).toContain('bg-success-soft')
    expect(article(html, '다섯')).toContain('aria-label="모두 끝냄"')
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
  it('그 탭에 없는 묶음은 그리지 않는다', () => {
    const html = renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { daily: [quest('가', false)], weeklyBosses: [boss('스우')] })]} />)
    const only = article(html, '하나')
    expect(only).toContain('퀘스트')
    expect(only).not.toContain('보스')
  })

  // 등록 밖 처치로 주간 보스가 열셋이어도 그 주에 더 잡을 수 있는 것은 열한 마리다. 어느 보스를 거를지 모르므로 초상은 열둘을 둔다.
  it('주간 보스 묶음은 주간 한도로 자른 `남은 수/전체` 이고 초상은 후보를 모두 둔다', () => {
    const candidates = Array.from({ length: 12 }, (_, index) => boss(`보스${index}`))
    const offList = boss('데미안', true)
    const html = renderToStaticMarkup(
      <RemainingScheduleWidget
        rows={[row('하나', { weeklyBosses: [...candidates, offList], weeklyBossTally: { remaining: 11, total: 12 } })]}
        initialCycle="weekly"
      />,
    )
    const line = article(html, '하나')
    expect(line).toMatch(/>11<\/span><span class="text-text-muted">\/12</)
    for (const { name } of candidates) expect(line).toContain(`aria-label="하드 ${name}"`)
  })

  // 빈 상자로는 무엇을 끝냈는지 알 수 없다. 지하 수로는 점수에 상한이 없어 끝냈는지보다 몇 점인지가 볼 값이다.
  it('그림이 없는 퀘스트와 지하 수로는 `[길드]` 를 뗀 이름 글자이고, 끝냈으면 앞에 체크를 놓는다', () => {
    const weekly = [
      quest('에르다 스펙트럼', false, 'erda_spectrum'),
      quest('[길드] 플래그 레이스', false, 'guild_flag_race'),
      quest('[길드] 주간 미션 포인트', true, 'guild_weekly_mission_points'),
      { contentKey: 'guild_underground_waterway', name: '[길드] 지하 수로', done: true, score: 52480 },
    ]
    const cell = article(renderToStaticMarkup(<RemainingScheduleWidget rows={[row('하나', { weekly })]} initialCycle="weekly" />), '하나')
    expect(cell.split('background-image').length - 1).toBe(1)
    expect(cell).not.toContain('[길드]')
    expect(cell).toContain('>플래그 레이스<')
    expect(cell).toMatch(/lucide-check[^]*?<span[^>]*>주간 미션 포인트</)
    expect(cell).toMatch(/lucide-check[^]*?<span[^>]*>지하수로<\/span><span[^>]*>52480점</)
    expect(cell).toContain('aria-label="지하수로 52480점 완료"')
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
        named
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
        named
        page={0}
        pageCount={1}
        onPage={noop}
      />,
    )
    expect(html).not.toContain('CLEAR')
    expect(html).toContain('/3')
  })

  // 이름을 칸의 세로 가운데에 두면 `CLEAR` 가 붙고 떨어질 때마다 이름의 자리가 움직인다.
  it('이름은 `CLEAR` 와 상관없이 늘 칸의 첫 줄이고, `CLEAR` 나 주간 한도는 그 아래 줄이다', () => {
    const shown = (done: boolean) =>
      renderToStaticMarkup(
        <SharedContentWidget
          mapleIds={mapleId([{ category: 'epic_dungeon', label: '에픽 던전', items: [item('a', done)], weeklyLimit: { now: 1, max: 3 } }])}
          named
          page={0}
          pageCount={1}
          onPage={noop}
        />,
      )
    const beforeName = [true, false].map((done) => shown(done).split('>에픽 던전<')[0].replace(/bg-(success-soft|field)/g, ''))
    expect(beforeName[0]).toBe(beforeName[1])
    expect(shown(true).split('>에픽 던전<')[1]).toMatch(/^\/span><span[^>]*><span[^>]*>CLEAR</)
    expect(shown(false).split('>에픽 던전<')[1]).toMatch(/^\/span><span[^>]*><span[^>]*><span[^>]*>1</)
  })

  it('몬스터파크와 에픽 던전 칸은 폭이 같다', () => {
    const groups: SharedMapleIdContentsView['groups'] = [
      { category: 'monster_park', label: '몬스터파크', items: [item('a', false)], weeklyLimit: null },
      { category: 'epic_dungeon', label: '에픽 던전', items: [item('b', false)], weeklyLimit: { now: 0, max: 3 } },
    ]
    const html = renderToStaticMarkup(<SharedContentWidget mapleIds={mapleId(groups)} named page={0} pageCount={1} onPage={noop} />)
    const cells = [...html.matchAll(/<div class="([^"]*bg-field[^"]*)"/g)].map((match) => match[1])
    expect(cells).toHaveLength(2)
    expect(cells[0]).toBe(cells[1])
    expect(cells[0]).toContain('flex-1')
  })

  // 막힌 줄은 끝낸 것이 아니라 더 할 수 없는 것이라 체크를 놓지 않는다.
  it('완료한 줄은 아이콘에 체크를 놓고, 한도로 막힌 줄은 체크 없이 흐린 아이콘이며, 취소선이 없다', () => {
    const shown = (one: ReturnType<typeof item>) =>
      renderToStaticMarkup(
        <SharedContentWidget
          mapleIds={mapleId([{ category: 'epic_dungeon', label: '에픽 던전', items: [one], weeklyLimit: { now: 3, max: 3 } }])}
          named
          page={0}
          pageCount={1}
          onPage={noop}
        />,
      )
    const marks = [item('a', true), item('a', false, true), item('a', false)].map((one) => {
      const html = shown(one)
      return { check: html.includes('lucide-check'), faded: html.includes('opacity-45'), read: html.includes('aria-label="완료"'), struck: html.includes('line-through') }
    })
    expect(marks).toEqual([
      { check: true, faded: false, read: true, struck: false },
      { check: false, faded: true, read: false, struck: false },
      { check: false, faded: false, read: false, struck: false },
    ])
  })

  it('한 쪽뿐이면 쪽 단추와 점이 없다', () => {
    const html = renderToStaticMarkup(<SharedContentWidget mapleIds={mapleId([])} named page={0} pageCount={1} onPage={noop} />)
    expect(html).not.toContain('다음 메이플 ID')
  })
})

describe('결정석 판매', () => {
  const line = (key: string, name: string, cleared: number) => ({ key, name, cleared, limit: 90 })
  const crystal = (lines: CrystalMapleIdView['lines']) =>
    renderToStaticMarkup(<CrystalSalesWidget mapleIds={[{ accountId: 'a', name: '주계정', lines }]} named={false} page={0} pageCount={1} onPage={noop} />)

  it('한도 줄이 하나면 줄 이름을 적지 않고, 둘이면 링마다 줄 이름을 적는다', () => {
    expect(crystal([line('n', '일반 월드', 9)])).not.toContain('일반 월드')

    const two = crystal([line('n', '일반 월드', 9), line('c', '챌린저스', 0)])
    expect(two).toContain('일반 월드')
    expect(two).toContain('챌린저스')
    expect(two.match(/role="img"/g)).toHaveLength(2)
  })

  it('남은 수는 0 아래로 가지 않는다', () => {
    expect(crystal([line('n', '일반 월드', 95)])).toContain('>0</span>개 남음')
  })

  it('메이플 ID 가 없으면 집계할 기록이 없다고 한다', () => {
    expect(renderToStaticMarkup(<CrystalSalesWidget mapleIds={[]} named={false} page={0} pageCount={1} onPage={noop} />)).toContain('집계할 기록이 없습니다')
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

  const crystalOf = (name: string, lineCount = 1): CrystalMapleIdView => ({
    accountId: name,
    name,
    lines: ['일반 월드', '챌린저스'].slice(0, lineCount).map((lineName) => ({ key: lineName, name: lineName, cleared: 0, limit: 90 })),
  })
  const sharedOf = (name: string): SharedMapleIdContentsView => ({ accountId: name, name, groups: [] })

  // 칸 둘을 나란히 놓으면 옆의 공유 컨텐츠가 메이플 ID 둘을 그 높이에 담을 수 없어 이 위젯의 아래가 빈다.
  it('넓은 폭의 결정석 판매는 한도 줄 수와 상관없이 메이플 ID 마다 한 줄이고 받은 차례다', () => {
    const html = body([], { crystalLimits: [crystalOf('가'), crystalOf('나', 2), crystalOf('다')] })
    expect(crystalRowsOf(html)).toEqual([['가'], ['나'], ['다']])
  })

  it('메이플 ID 가 하나면 공유 컨텐츠와 결정석 판매에 메이플 ID 이름을 적지 않는다', () => {
    const one = body([], { sharedContentsByMapleId: [sharedOf('주계정')], crystalLimits: [crystalOf('주계정')] })
    expect(one).not.toContain('>주계정<')

    const two = body([], { sharedContentsByMapleId: ['주계정', '부계정'].map(sharedOf), crystalLimits: [crystalOf('주계정'), crystalOf('부계정')] })
    expect(two.match(/>주계정</g)).toHaveLength(2)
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
