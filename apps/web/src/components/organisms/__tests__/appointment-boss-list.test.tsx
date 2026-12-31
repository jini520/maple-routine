/** @jest-environment jsdom */
// 스케줄 창의 보스 목록을 직접 누르고 끈다. 초상을 끌면 같은 카드 안에서만 차례가 바뀌고, `✕` 는 누른 보스만 뺀다.
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AppointmentBossList } from '../AppointmentBossList'

const BOSSES: readonly PartyAppointmentBoss[] = [
  { ocid: 'a', bossKey: 'kaling', difficulty: 'extreme' },
  { ocid: 'b', bossKey: 'lotus', difficulty: 'hard' },
  { ocid: 'a', bossKey: 'bellona', difficulty: 'hard' },
]
const CHARACTERS = new Map([
  ['a', { name: '아델', imageUrl: null, worldKey: null }],
  ['b', { name: '세나', imageUrl: null, worldKey: null }],
])

let root: Root
let host: HTMLElement
let onChange: jest.Mock

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(async () => {
  onChange = jest.fn()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root.render(<AppointmentBossList bosses={BOSSES} characters={CHARACTERS} onChange={onChange} onAdd={() => {}} />))
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

function ring(label: string): HTMLElement {
  return host.querySelector<HTMLElement>(`[role="img"][aria-label="${label}"]`)!
}

/** jsdom 에는 끌기 이벤트가 없어 이름만 같은 이벤트를 쏜다 */
async function send(target: HTMLElement, type: string): Promise<Event> {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: { effectAllowed: '' } })
  await act(async () => void target.dispatchEvent(event))
  return event
}

const keysOf = (): string[] => (onChange.mock.calls[0][0] as PartyAppointmentBoss[]).map(({ bossKey }) => bossKey)

it('초상을 끌어 같은 카드의 다른 보스에 놓으면 차례가 바뀐다', async () => {
  await send(ring('익스트림 카링'), 'dragstart')
  expect((await send(ring('하드 벨로나'), 'dragover')).defaultPrevented).toBe(true)
  await send(ring('하드 벨로나'), 'drop')

  expect(keysOf()).toEqual(['bellona', 'kaling', 'lotus'])
})

it('다른 캐릭터의 카드에는 놓이지 않는다', async () => {
  await send(ring('익스트림 카링'), 'dragstart')
  expect((await send(ring('하드 스우'), 'dragover')).defaultPrevented).toBe(false)
  await send(ring('하드 스우'), 'drop')

  expect(onChange).not.toHaveBeenCalled()
})

// `✕` 까지 끌리면 누르려던 손이 조금만 움직여도 끌기가 시작된다.
it('`✕` 는 누른 보스만 빼고, 끌리는 초상 밖에 있다', async () => {
  const remove = host.querySelector<HTMLElement>('button[aria-label="아델 카링 빼기"]')!
  expect(remove.closest('[draggable="true"]')).toBeNull()

  await act(async () => remove.click())

  expect(keysOf()).toEqual(['lotus', 'bellona'])
})
