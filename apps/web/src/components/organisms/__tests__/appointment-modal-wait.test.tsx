/**
 * @jest-environment jsdom
 */
// 웹 파티 스케줄 창이 서버 답을 기다리는 저장일 때. 기다리는 동안에는 닫히지도 앞 단계로 돌아가지도 않는다. 닫고 다른 스케줄을 열면 늦게
// 끝난 저장이 그 창을 닫고, 돌아가면 고치던 값을 버린다.
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { resetWeekStartOf } from '@maple-routine/core/lib/calendar'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { setUuidPort } from '@maple-routine/core/native/ports'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AppointmentModal } from '../AppointmentModal'

const mockSave = jest.fn<Promise<'saved' | 'rejected' | 'failed'>, [unknown]>()
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  ...jest.requireActual<typeof import('@maple-routine/core/features/party-appointments/query')>('@maple-routine/core/features/party-appointments/query'),
  savePartySchedule: (next: unknown) => mockSave(next),
}))

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = (() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  setUuidPort({ random: () => 'new-id' })
})
beforeEach(() => {
  mockSave.mockReset()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())

const THIS_WEEK = resetWeekStartOf(getCurrentKstDateKey(new Date()))
const WEEKLY: PartyAppointment = {
  id: 'weekly',
  bosses: [{ ocid: 'a', bossKey: 'kaling', difficulty: 'extreme' }],
  timeKst: '11:30',
  durationMinutes: 120,
  leadMinutes: 10,
  schedule: { type: 'weekly', weekday: 6, fromWeek: THIS_WEEK, untilWeek: null },
  exceptions: {},
}
const PARTY = { appointments: [WEEKLY], stored: [WEEKLY], hidden: () => false, parties: [], storedParties: [] }
const PICKER: BossPickerSource = { characters: [], initialOcid: '', sectionsOf: () => ({ party: [], scheduler: [], all: [] }) }
const CHARACTERS = new Map([['a', { name: '아델', imageUrl: null, worldKey: null }]])

/** 이번 주 회차의 상세에서 `수정` 을 눌러 폼을 열고 `저장` 을 누른 창 */
async function saving(onClose: () => void): Promise<void> {
  const [occurrence] = occurrencesInWeek([WEEKLY], THIS_WEEK)
  await act(async () =>
    root.render(<AppointmentModal target={{ occurrence: occurrence!, weekStart: THIS_WEEK }} party={PARTY} pickerSource={PICKER} characters={CHARACTERS} onClose={onClose} />),
  )
  await press('수정')
  await press('저장')
}

it('서버 답을 기다리는 동안에는 X · Esc 로 닫히지 않고 뒤로 돌아가지도 않으며, 서버가 받은 뒤에 닫는다', async () => {
  let received: (outcome: 'saved') => void = () => undefined
  mockSave.mockReturnValueOnce(new Promise((resolve) => (received = resolve)))
  const onClose = jest.fn()
  await saving(onClose)

  await press('닫기')
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  await press('뒤로')

  expect(onClose).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('스케줄 수정')

  await act(async () => received('saved'))

  expect(onClose).toHaveBeenCalledTimes(1)
})

// 실패한 뒤에는 고친 값을 버리고 나갈 수 있어야 한다.
it('서버가 받지 않으면 창을 연 채로 두고, 그 뒤에는 X 로 닫힌다', async () => {
  mockSave.mockResolvedValueOnce('failed')
  const onClose = jest.fn()
  await saving(onClose)

  expect(onClose).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('스케줄 수정')

  await press('닫기')

  expect(onClose).toHaveBeenCalledTimes(1)
})
