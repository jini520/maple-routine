/**
 * @jest-environment jsdom
 */
// 웹 더보기의 배선. 튜토리얼의 이름을 누르면 창을 거치지 않고 더보기에서 재생하는지, 개발 노트의 줄이 그 버전부터 여는지, 메일 본문에 브라우저
// 정보가 드는지, 점검 띠가 로그인했을 때만 서는지 본다.
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import { __resetTutorialForTest, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { __resetToastsForTest, useToastStore } from '@maple-routine/core/features/toast/store'
import { INITIAL_GAME_DATA, SECTIONS } from '@maple-routine/core/lib/game-data/sections'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { MoreHost } from '../../../app/settings/more-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { ReleaseNotesModal } from '../ReleaseNotesModal'

let mockAccess = 'ready'
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: mockAccess, openSignIn: () => {} }) }))
jest.mock('../../../app/site-notice-modals', () => ({ useNoticeModal: () => ({ openReleaseNotes: mockOpenReleaseNotes }) }))
jest.mock('../../../features/notices/NoticeFeedProvider', () => ({ useNoticeFeed: () => mockFeed, useLatestReleaseNotes: () => mockNotes }))
const mockFeed = LOADING_FEED
const mockOpenReleaseNotes = jest.fn()
const mockNotes = [
  { version: '1.0.9', date: '2026-09-04' },
  { version: '1.0.8', date: '2026-08-20' },
]

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  installFakePreferences()
  __resetTutorialForTest()
  __resetToastsForTest()
  resetNexonMaintenanceForTest()
  mockAccess = 'ready'
  mockOpenReleaseNotes.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const show = (frame: FrameKind = 'wide') =>
  act(async () =>
    root.render(
      <FrameScope value={frame}>
        <MoreHost />
      </FrameScope>,
    ),
  )
const dialog = () => document.querySelector('[role="dialog"]')
const column = (label: string) => host.querySelector(`section[aria-label="${label}"]`)
const buttons = (label: string) => [...column(label)!.querySelectorAll('button')]
const press = (target: HTMLButtonElement | undefined) => act(async () => target!.click())
const play = (label: string) => press(buttons('튜토리얼 다시 보기').find(({ textContent }) => textContent === label))
const run = () => useTutorialStore.getState().run

it('튜토리얼 일곱의 이름이 바로 있고, 누르면 창을 거치지 않고 더보기에서 재생한다', async () => {
  await show()
  expect(buttons('튜토리얼 다시 보기').map(({ textContent }) => textContent)).toEqual([
    'today',
    '보스 관리',
    '보스 수입',
    '주간 보스 수입 계산기',
    '파티 스케줄',
    '사냥 수입',
    '계정 관리',
  ])

  await play('파티 스케줄')
  expect(dialog()).toBeNull()
  expect(run()?.page).toBe('party-schedule')
  expect(useTutorialStore.getState().holds).toBe(0)
})

it('버튼이 놓인 모양은 지금 폭을 따른다', async () => {
  const anchors = () => run()!.moves.map(({ anchor }) => anchor)
  await show('phone')
  await play('주간 보스 수입 계산기')
  expect(anchors()).toContain('calculator-menu')

  __resetTutorialForTest()
  await show('wide')
  await play('주간 보스 수입 계산기')
  expect(anchors()).not.toContain('calculator-menu')
})

it('재생하는 동안 더보기를 떠나면 닫는다', async () => {
  await show()
  await play('사냥 수입')
  await act(async () => root.render(null))
  expect(run()).toBeNull()
})

it('재생하는 동안 로그인이 풀리면 닫는다. 다시 로그인했을 때 보던 동작이 뜨지 않는다', async () => {
  await show()
  await play('사냥 수입')
  mockAccess = 'signedOut'
  await show()
  expect(run()).toBeNull()
})

it('데모를 그릴 표를 받은 적이 없으면 토스트로 알린다', async () => {
  SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
  await show()
  await play('보스 수입')
  SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
  expect(run()).toBeNull()
  expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual(['튜토리얼을 불러오지 못했습니다'])
})

it('로그인하기 전에는 튜토리얼 칸이 없다', async () => {
  mockAccess = 'signedOut'
  await show()
  expect(column('튜토리얼 다시 보기')).toBeNull()
})

it('개발 노트의 줄은 그 버전을, 전체는 버전 없이 창을 연다', async () => {
  await show()
  const [all, , second] = buttons('개발 노트')
  await press(second)
  await press(all)
  expect(all!.textContent).toBe('전체')
  expect(mockOpenReleaseNotes.mock.calls).toEqual([['1.0.8'], [null]])
})

// 누른 버전이 화면 밖에 있으면 다른 버전을 읽는다. 버전 없이 열면 굴리지 않는다.
it('개발 노트 창은 받은 버전이 맨 위에 오게 굴린다', async () => {
  const scrolled: (string | null | undefined)[] = []
  // 요즘 크롬은 Promise 를 돌려준다. effect 가 그것을 그대로 돌려주면 창을 닫을 때 던진다.
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.querySelector('h3')?.textContent)
    return Promise.resolve() as never
  }
  const notes = mockNotes.map((head) => ({ ...head, items: [] }))
  await act(async () => root.render(<ReleaseNotesModal notes={notes} from="1.0.8" onClose={() => {}} />))
  expect(scrolled).toEqual(['1.0.8'])

  await act(async () => root.render(null))
  await act(async () => root.render(<ReleaseNotesModal notes={notes} from={null} onClose={() => {}} />))
  expect(scrolled).toEqual(['1.0.8'])
})

// 문의를 받는 쪽이 어디서 생긴 일인지 알아야 한다.
it('메일 본문의 끝 줄은 웹과 이 브라우저의 정보다', async () => {
  await show()
  const { href } = column('문의 · 버그 제보')!.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')!
  expect(new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('body')!.split('\n').at(-1)).toBe(`웹 / ${navigator.userAgent}`)
})

// 로그인 전에는 넥슨 데이터를 부르지 않는다.
it('점검 띠는 로그인했을 때만 제목 위에 선다', async () => {
  nexonMaintenanceReporter.maintenance('game', '/character/basic')
  const strip = () => host.querySelector('button[aria-label="점검 안내 닫기"]')
  await show()
  expect(strip()!.compareDocumentPosition(host.querySelector('h1')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

  mockAccess = 'signedOut'
  await show()
  expect(strip()).toBeNull()
})
