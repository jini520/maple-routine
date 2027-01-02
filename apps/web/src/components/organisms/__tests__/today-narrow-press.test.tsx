/**
 * @jest-environment jsdom
 */
// 웹 today 의 좁음 · 중간 폭에서 누르는 것. 중간 폭의 남은 스케줄은 누를 것이 없는 칸이라는 것과 좁은 폭의 캐릭터 줄을 펼치고 접는 것, 좁은 폭 공유 컨텐츠의 메이플 ID 드롭다운, 중간 폭에서 메이플 ID 쪽을 넘긴 뒤의 이름을 본다.
// 그리는 모양은 `today-narrow.test.tsx` 가 본다.
import { remainingOfChecklist, type ScheduleChecklist } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import type { ScheduleRowView, SharedContentGroupView, TodayViewModel } from '@maple-routine/core/features/today/view-model'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { FrameScope } from '../../../frame/use-frame'
import { TodayBody } from '../../templates/TodayBody'
import { RemainingScheduleWidget } from '../RemainingScheduleWidget'
import { PickedSharedContentWidget } from '../SharedContentWidget'

function group(category: string, label: string): SharedContentGroupView {
  return { category, label, items: [{ contentKey: `${category}-1`, shortName: `${label} 줄`, count: { now: 1, max: 2 }, isComplete: false, isWeeklyLimitClosed: false }], weeklyLimit: null } as SharedContentGroupView
}

describe('좁음 · 중간 폭에서 누르기', () => {
  let host: HTMLDivElement
  let root: Root

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  const EMPTY: Omit<ScheduleChecklist, 'weeklyBossTally'> = { daily: [], weekly: [], weeklyBosses: [], monthlyBosses: [] }
  function row(name: string, checklist: Partial<ScheduleChecklist>, syncIssue: ScheduleRowView['syncIssue'] = null): ScheduleRowView {
    const merged = { ...EMPTY, ...checklist }
    const full: ScheduleChecklist = { ...merged, weeklyBossTally: { remaining: merged.weeklyBosses.filter((boss) => !boss.done).length, total: merged.weeklyBosses.length } }
    return { ocid: name, characterName: name, imageUrl: null, worldKey: null, checklist: full, ...remainingOfChecklist(full), syncIssue }
  }
  const quest = (name: string) => ({ contentKey: null, name, done: false, score: null })
  const boss = (name: string) => ({ bossKey: null, name, difficulty: 'hard' as const, done: false })

  const toggles = () => [...host.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')]
  const opened = () => toggles().filter((button) => button.getAttribute('aria-expanded') === 'true').map((button) => button.closest('article')?.getAttribute('aria-label'))

  it.each([
    [3, 'grid-cols-2'],
    [1, null],
  ])('중간 폭의 남은 스케줄은 펼침 단추 없이 모두 보이고, 캐릭터가 %i 명이면 한 줄의 칸은 %s 다', (count, columns) => {
    const rows = ['하나', '둘', '셋'].slice(0, count).map((name) => row(name, { weekly: [quest(`${name}퀘`)], weeklyBosses: [boss(`${name}보스`)] }))
    act(() =>
      root.render(
        <FrameScope value="mid">
          <RemainingScheduleWidget rows={rows} initialCycle="weekly" />
        </FrameScope>,
      ),
    )
    expect(toggles()).toEqual([])
    expect(host.querySelector('[class*="grid-cols"]')?.classList.contains('grid-cols-2') ?? null).toBe(columns === null ? null : true)
    for (const { characterName } of rows) {
      expect(host.textContent).toContain(`${characterName}퀘`)
      expect(host.querySelector(`[aria-label="하드 ${characterName}보스"]`)).not.toBeNull()
    }
  })

  // 쪽마다의 수로 정하면 마지막 쪽에 하나 남은 메이플 ID 가 누구의 것인지 알 수 없다.
  it('중간 폭에서 쪽을 넘겨 메이플 ID 가 하나만 남아도 공유 컨텐츠와 결정석 판매에 이름이 선다', () => {
    const names = ['가', '나', '다', '라']
    const view = {
      representative: null,
      sharedContentsByMapleId: names.map((name) => ({ accountId: name, name, groups: [] })),
      crystalLimits: names.map((name) => ({ accountId: name, name, lines: [{ key: 'n', name: '일반 월드', cleared: 0, limit: 90 }] })),
      schedule: [],
      weeklyIncome: { loading: false, totals: { incomeMeso: 0, expenseMeso: 0, netMeso: 0 }, income: [], expense: [], characters: [] },
      topItem: null,
      unpricedCount: 0,
      resets: { daily: { atMs: 0 }, weekly: { atMs: 0 } },
      nextParty: [],
      undecidedParties: [],
    } as unknown as TodayViewModel
    const noop = () => undefined
    act(() =>
      root.render(
        <FrameScope value="mid">
          <TodayBody view={view} fetchedAt={null} party={[]} partyNowMs={0} onOpenMotion={noop} onSelectSharedMapleId={noop} />
        </FrameScope>,
      ),
    )
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="다음 메이플 ID"]')?.click())
    for (const label of ['계정 및 메이플 ID 공유 컨텐츠', '결정석 판매']) {
      const shown = [...host.querySelectorAll(`section[aria-label="${label}"] *`)].filter((node) => names.includes(node.textContent ?? '') && node.children.length === 0)
      expect(shown.map((node) => node.textContent)).toEqual(['라'])
    }
  })

  // 여섯 명을 다 펼치면 위젯이 화면 몇 개 길이가 된다. 앱 위젯처럼 한 줄만 펼친다.
  it('좁은 폭의 남은 스케줄은 캐릭터마다 한 줄이고, 누르면 그 줄만 펼쳐 퀘스트 다음에 보스를 놓고, 다시 누르면 접는다', () => {
    const rows = [row('하나', { weekly: [quest('주간퀘')], weeklyBosses: [boss('주간보스')] }), row('둘', { weekly: [quest('둘퀘')] })]
    act(() =>
      root.render(
        <FrameScope value="phone">
          <RemainingScheduleWidget rows={rows} initialCycle="weekly" />
        </FrameScope>,
      ),
    )
    expect(host.textContent).not.toContain('주간퀘')
    expect(opened()).toEqual([])

    act(() => toggles()[0]?.click())
    expect(opened()).toEqual(['하나'])
    const html = host.innerHTML
    expect(html.indexOf('주간퀘')).toBeGreaterThan(-1)
    expect(html.indexOf('주간퀘')).toBeLessThan(html.indexOf('하드 주간보스'))

    act(() => toggles()[1]?.click())
    expect(opened()).toEqual(['둘'])
    act(() => toggles()[1]?.click())
    expect(opened()).toEqual([])
  })

  // 실패한 캐릭터는 남은 것을 모르고, 그 탭에 담긴 것이 없으면 펼쳐도 보여 줄 것이 없다.
  it('실패한 캐릭터와 그 탭에 담긴 것이 없는 캐릭터의 줄은 펼치지 않고, 주기 탭을 바꾸면 펼친 줄이 접힌다', () => {
    const rows = [row('하나', { weekly: [quest('주간퀘')] }), row('둘', {}, 'failed'), row('셋', { daily: [quest('일일퀘')] })]
    act(() =>
      root.render(
        <FrameScope value="phone">
          <RemainingScheduleWidget rows={rows} initialCycle="weekly" />
        </FrameScope>,
      ),
    )
    expect(toggles().map((button) => button.closest('article')?.getAttribute('aria-label'))).toEqual(['하나'])

    act(() => toggles()[0]?.click())
    expect(opened()).toEqual(['하나'])
    const daily = [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent === '일일')
    act(() => daily?.click())
    expect(opened()).toEqual([])
  })

  // 앱 위젯처럼 고른 메이플 ID 하나의 계열 칸만 그린다. 고를 것이 하나뿐이면 드롭다운이 없다.
  it('좁은 폭의 공유 컨텐츠는 고른 메이플 ID 의 계열 칸만 그리고, 메이플 ID 가 둘 이상일 때만 드롭다운을 둔다', () => {
    const picked = [group('monster_park', '몬스터파크'), group('epic_dungeon', '에픽 던전')]
    const options = [
      { accountId: 'a', name: '주계정' },
      { accountId: 'b', name: '부계정' },
    ]
    const select = jest.fn()
    act(() => root.render(<PickedSharedContentWidget groups={picked} mapleIds={options} selected="a" onSelect={select} />))
    expect(host.textContent).toContain('몬스터파크')
    expect(host.textContent).toContain('에픽 던전')

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="공유 컨텐츠를 볼 메이플 ID"]')
    // 버튼은 폭을 재려고 모든 이름을 숨겨 품으므로, 화면 읽기 프로그램이 읽는 글자만 본다.
    const shown = trigger?.cloneNode(true) as HTMLElement
    shown.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove())
    expect(shown.textContent).toBe('주계정')
    // 앱 위젯과 같이 자리가 모자라면 제목을 자르지 않고 드롭다운 버튼을 줄인다. 버튼이 최소 폭 120 이 되어도 모자라면 제목을 자른다.
    const title = host.querySelector('h2')
    expect(title?.classList).toContain('shrink-0')
    expect(title?.style.maxWidth).toBe('calc(100% - 128px)')
    act(() => trigger?.click())
    const option = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find((button) => button.textContent === '부계정')
    act(() => option?.click())
    expect(select).toHaveBeenCalledWith('b')

    act(() => root.render(<PickedSharedContentWidget groups={picked} mapleIds={options.slice(0, 1)} selected="a" onSelect={select} />))
    expect(host.querySelector('button[aria-label="공유 컨텐츠를 볼 메이플 ID"]')).toBeNull()
  })
})
