/**
 * @jest-environment jsdom
 */
// 웹 더보기의 배선. `튜토리얼 다시 보기` 가 고르는 창을 열고, 고르면 창을 닫고 더보기에서 재생하는지와, 점검 띠가 로그인했을 때만 서는지
// 본다.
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

let mockAccess = 'ready'
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: mockAccess, openSignIn: () => {} }) }))
jest.mock('../../../app/site-notice-modals', () => ({ useNoticeModal: () => ({}) }))
jest.mock('../../../features/notices/NoticeFeedProvider', () => ({ useNoticeFeed: () => mockFeed }))
const mockFeed = LOADING_FEED

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  installFakePreferences()
  __resetTutorialForTest()
  __resetToastsForTest()
  resetNexonMaintenanceForTest()
  mockAccess = 'ready'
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
const button = (label: string, within: ParentNode = document) =>
  [...within.querySelectorAll('button')].find(({ textContent }) => textContent === label)
const press = (target: HTMLButtonElement | undefined) => act(async () => target!.click())
const openList = () => press(button('튜토리얼 다시 보기'))
const run = () => useTutorialStore.getState().run

it('튜토리얼 일곱을 창으로 띄우고, 고르면 창을 닫고 더보기에서 재생한다', async () => {
  await show()
  await openList()
  for (const label of ['today', '보스 관리', '보스 수입', '주간 보스 수입 계산기', '파티 스케줄', '사냥 수입', '계정 관리']) expect(button(label, dialog()!)).toBeDefined()

  await press(button('파티 스케줄', dialog()!))
  expect(dialog()).toBeNull()
  expect(run()?.page).toBe('party-schedule')
  expect(useTutorialStore.getState().holds).toBe(0)
})

it('버튼이 놓인 모양은 지금 폭을 따른다', async () => {
  const anchors = () => run()!.moves.map(({ anchor }) => anchor)
  await show('phone')
  await openList()
  await press(button('주간 보스 수입 계산기', dialog()!))
  expect(anchors()).toContain('calculator-menu')

  __resetTutorialForTest()
  await show('wide')
  await openList()
  await press(button('주간 보스 수입 계산기', dialog()!))
  expect(anchors()).not.toContain('calculator-menu')
})

it('재생하는 동안 더보기를 떠나면 닫는다', async () => {
  await show()
  await openList()
  await press(button('사냥 수입', dialog()!))
  await act(async () => root.render(null))
  expect(run()).toBeNull()
})

it('재생하는 동안 로그인이 풀리면 닫는다. 다시 로그인했을 때 보던 동작이 뜨지 않는다', async () => {
  await show()
  await openList()
  await press(button('사냥 수입', dialog()!))
  mockAccess = 'signedOut'
  await show()
  expect(run()).toBeNull()
})

it('데모를 그릴 표를 받은 적이 없으면 토스트로 알린다', async () => {
  SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
  await show()
  await openList()
  await press(button('보스 수입', dialog()!))
  SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
  expect(run()).toBeNull()
  expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual(['튜토리얼을 불러오지 못했습니다'])
})

it('로그인하기 전에는 행이 없다', async () => {
  mockAccess = 'signedOut'
  await show()
  expect(button('튜토리얼 다시 보기')).toBeUndefined()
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
