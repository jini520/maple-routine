/**
 * @jest-environment jsdom
 */
// 웹 today 의 다음 파티 스케줄에서 누르는 것. 이번 주 시간 미정인 파티 줄을 누르면 파티 스케줄 페이지가 읽을 열기 요청을 남기는지 본다.
// 그리는 모양은 `today-widgets.test.tsx` 가 본다.
import { usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import type { UndecidedPartyView } from '@maple-routine/core/features/today/view-model'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { NextPartyWidget } from '../NextPartyWidget'

const UNDECIDED: UndecidedPartyView[] = [
  { party: { id: 'limbo', bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'a' }], leadMinutes: null }, characterNames: '아델', weekStart: '2026-11-26' },
  { party: { id: 'lucid', bosses: [{ bossKey: 'lucid', difficulty: 'hard', ocid: 'b' }], leadMinutes: null }, characterNames: '세나', weekStart: '2026-11-26' },
]

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
beforeEach(() => {
  usePartyAppointmentOpenStore.getState().clear()
  host = document.createElement('div')
  document.body.append(host)
  // jsdom 은 페이지를 옮기지 못한다. 링크가 남긴 요청만 보고 옮기는 것은 막는다.
  host.addEventListener('click', (event) => event.preventDefault())
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

// 시간 정하기 창을 닫으면 파티 시간 정하기 창으로 돌아와 남은 파티를 이어서 정한다.
it('파티 줄을 누르면 그 파티의 시간 정하기를 열 요청을 남긴다', () => {
  act(() => root.render(<NextPartyWidget occurrences={[]} undecided={UNDECIDED} nowMs={0} />))
  const rows = [...host.querySelectorAll<HTMLAnchorElement>('a[data-party-time-row]')]

  act(() => rows[1]!.click())

  expect(usePartyAppointmentOpenStore.getState().partyTime).toBe('lucid')
})
