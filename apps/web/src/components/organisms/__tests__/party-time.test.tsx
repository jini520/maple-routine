/**
 * @jest-environment jsdom
 */
// 매주 시간을 정하는 파티의 웹 창. 저장 결과의 규칙은 core `save-form.spec` 이 보고, 여기서는 창이 어느 단계로 열리고 무엇을 막는지와
// 저장으로 무엇을 넘기는지를 본다.
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import type { BossPickerSource } from '@maple-routine/core/features/party-appointments/picker-source'
import { resetWeekStartOf, shiftDateKey } from '@maple-routine/core/lib/calendar'
import { setUuidPort } from '@maple-routine/core/native/ports'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { Party } from '@maple-routine/core/types/party'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

type Outcome = 'saved' | 'failed' | 'rejected'
const mockSave = jest.fn<Promise<Outcome>, [unknown]>(async () => 'saved')
const mockRemove = jest.fn<Promise<Outcome>, [unknown]>(async () => 'saved')
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  savePartySchedule: (book: unknown) => mockSave(book),
  removePartySchedule: (book: unknown) => mockRemove(book),
}))

import { PartyTimeButton } from '../../molecules/PartyTimeButton'
import { AppointmentModal } from '../AppointmentModal'
import { PartyTimeModal } from '../PartyTimeModal'

const THIS_WEEK = resetWeekStartOf(getCurrentKstDateKey(new Date()))
const NEXT_WEEK = shiftDateKey(THIS_WEEK, 7)
/** 다음 주 일요일. 이번 주는 돌리는 날에 따라 지난 요일이 막힌다 */
const SUNDAY = shiftDateKey(NEXT_WEEK, 3)
const CHARACTERS = new Map([
  ['a', { name: '아델', imageUrl: null, worldKey: null }],
  ['b', { name: '세나', imageUrl: null, worldKey: null }],
])
const PICKER: BossPickerSource = { characters: [], initialOcid: '', sectionsOf: () => ({ party: [], scheduler: [], all: [] }) }
const LIMBO: Party = { id: 'p-limbo', bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'a' }], leadMinutes: 10, memo: '2번 방' }
const KALING: Party = { id: 'p-kaling', bosses: [{ bossKey: 'kaling', difficulty: 'hard', ocid: 'b' }], leadMinutes: null }
const DECIDED: PartyAppointment = {
  id: 'limbo-time',
  bosses: LIMBO.bosses,
  timeKst: '18:00',
  durationMinutes: 60,
  leadMinutes: 10,
  schedule: { type: 'once', dateKey: SUNDAY },
  exceptions: {},
  memo: LIMBO.memo,
  partyId: LIMBO.id,
}
const WEEKLY: PartyAppointment = {
  ...DECIDED,
  id: 'weekly',
  schedule: { type: 'weekly', weekday: 0, fromWeek: THIS_WEEK, untilWeek: null },
  partyId: undefined,
}
const [OCCURRENCE] = occurrencesInWeek([DECIDED], NEXT_WEEK)

let host: HTMLDivElement
let root: Root
const onClose = jest.fn()

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  setUuidPort({ random: () => 'new-id' })
})
beforeEach(() => {
  jest.clearAllMocks()
  mockSave.mockImplementation(async () => 'saved')
  mockRemove.mockImplementation(async () => 'saved')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const render = (element: ReactElement) => act(() => root.render(element))
const text = () => document.body.textContent ?? ''
function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const has = (name: string) => [...document.body.querySelectorAll('button')].some((one) => one.getAttribute('aria-label') === name || one.textContent === name)
const press = (name: string) => act(async () => button(name).click())

type ModalProps = Partial<Parameters<typeof AppointmentModal>[0]>
function modal(props: ModalProps, stored: PartyAppointment[] = [], parties: Party[] = [LIMBO]) {
  render(
    <AppointmentModal
      party={{ appointments: stored, stored, hidden: () => false, parties, storedParties: parties }}
      pickerSource={PICKER}
      characters={CHARACTERS}
      onClose={onClose}
      {...props}
    />,
  )
}

describe('시간 미정 버튼', () => {
  it('시간 미정 수를 배지로 달고 이름이 실제 수를 읽는다. 0 이면 배지가 없다', () => {
    render(<PartyTimeButton undecided={12} onClick={onClose} />)
    expect(button('파티 시간 정하기, 시간 미정 12개').textContent).toBe('시간 미정')
    expect(text()).toContain('9+')

    render(<PartyTimeButton undecided={0} onClick={onClose} />)
    expect(text()).toBe('시간 미정')
  })
})

describe('파티 시간 정하기 창', () => {
  const onSelect = jest.fn()
  const onChangeWeek = jest.fn()
  const list = (weekStart: string, parties: Party[] | null = [LIMBO, KALING]) =>
    render(
      <PartyTimeModal
        parties={parties}
        stored={[DECIDED]}
        characters={CHARACTERS}
        weekStart={weekStart}
        onChangeWeek={onChangeWeek}
        onSelect={onSelect}
        onClose={onClose}
      />,
    )

  it('시간 미정이 위에, 정한 파티가 아래에 시각과 함께 서고, 누르면 그 파티와 주를 넘긴다', async () => {
    list(NEXT_WEEK)
    expect(text().indexOf('세나')).toBeLessThan(text().indexOf('아델'))
    expect(text()).toContain('시간 정하기')
    expect(text()).toContain('일 18:00')

    await act(async () => [...document.body.querySelectorAll('button')].find((one) => one.textContent?.includes('일 18:00'))!.click())
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ party: LIMBO, weekStart: NEXT_WEEK }))
  })

  it('이번 주보다 앞으로는 가지 못한다', async () => {
    list(THIS_WEEK)
    expect(button('이전 주').disabled).toBe(true)

    await press('다음 주')
    expect(onChangeWeek).toHaveBeenCalledWith(NEXT_WEEK)
  })

  it('파티가 없으면 빈 상태를 보이고, 다 읽기 전에는 그리지 않는다', () => {
    list(THIS_WEEK, null)
    expect(text()).not.toContain('매주 시간을 정하는 파티가 없어요')

    list(THIS_WEEK, [])
    expect(text()).toContain('매주 시간을 정하는 파티가 없어요')
    expect(text()).toContain('매주 반복에서 ‘매주 시간 정하기’를 켜 보세요')
  })
})

describe('시간 정하기 창', () => {
  it('시간 미정인 파티는 아무것도 고르지 않은 채 열리고, 요일과 시작을 골라야 저장된다', async () => {
    modal({ timeTarget: { party: LIMBO, occurrence: null, weekStart: NEXT_WEEK } })
    expect(text().match(/미정/g)).toHaveLength(3)
    expect(button('종료 시각 고르기').disabled).toBe(true)
    expect(has('시간 미정으로')).toBe(false)

    await press('일요일')
    expect(button('저장').disabled).toBe(true)
    await press('시작 시각 고르기')
    await press('확인')
    expect(button('저장').disabled).toBe(false)

    await press('저장')
    expect(mockSave).toHaveBeenCalledWith({
      parties: [LIMBO],
      appointments: [expect.objectContaining({ partyId: LIMBO.id, memo: '2번 방', leadMinutes: 10, schedule: { type: 'once', dateKey: SUNDAY } })],
    })
    expect(onClose).toHaveBeenCalled()
  })

  // 한 번 정한 시간은 시간 미정으로 돌리지 않고 다시 정한다.
  it('정한 파티는 정한 값으로 열리고, 바닥은 저장과 파티 수정뿐이다', async () => {
    modal({ timeTarget: { party: LIMBO, occurrence: OCCURRENCE!, weekStart: NEXT_WEEK } }, [DECIDED])
    expect(text()).toContain('18:00')
    expect(has('저장')).toBe(true)
    expect(has('파티 수정')).toBe(true)
    expect(has('시간 미정으로')).toBe(false)
  })

  it('목록에서 열면 상세이고, 바닥은 시간 정하기를 여는 수정 하나다', async () => {
    modal({ target: { occurrence: OCCURRENCE!, weekStart: NEXT_WEEK } }, [DECIDED])
    expect(text()).toContain('매주 시간 정하기')
    expect(has('삭제')).toBe(false)
    expect(has('시간 미정으로')).toBe(false)

    await press('수정')
    expect(has('파티 수정')).toBe(true)
  })

  it('맨 위의 켜진 체크를 끄면 체크가 꺼진 스케줄 수정이 열리고, 저장하면 매주 반복이 된다. 뒤로 가면 시간 정하기다', async () => {
    modal({ timeTarget: { party: LIMBO, occurrence: null, weekStart: NEXT_WEEK } })
    const check = () => [...document.body.querySelectorAll('[role=checkbox]')].find((one) => one.textContent === '매주 시간 정하기')
    expect(check()?.getAttribute('aria-checked')).toBe('true')

    await act(async () => (check() as HTMLButtonElement).click())
    expect(text()).toContain('스케줄 수정')
    expect(check()?.getAttribute('aria-checked')).toBe('false')
    expect(text().match(/미정/g)).toHaveLength(3)

    await press('뒤로')
    expect(check()?.getAttribute('aria-checked')).toBe('true')
    expect(has('파티 수정')).toBe(true)

    await act(async () => (check() as HTMLButtonElement).click())
    await press('일요일')
    await press('시작 시각 고르기')
    await press('확인')
    await press('저장')
    expect(mockSave).toHaveBeenCalledWith({
      parties: [],
      appointments: [expect.objectContaining({ memo: '2번 방', schedule: expect.objectContaining({ type: 'weekly', weekday: 0 }) })],
    })
  })

  it('파티 수정은 체크가 켜진 채 열리고 끄면 미정에서 고른다. 삭제는 확인을 받는다', async () => {
    modal({ timeTarget: { party: LIMBO, occurrence: OCCURRENCE!, weekStart: NEXT_WEEK } }, [DECIDED])
    await press('파티 수정')
    const check = () => [...document.body.querySelectorAll('[role=checkbox]')].find((one) => one.textContent === '매주 시간 정하기')!
    expect(check().getAttribute('aria-checked')).toBe('true')
    expect(button('저장').disabled).toBe(false)

    await act(async () => (check() as HTMLButtonElement).click())
    expect(text().match(/미정/g)).toHaveLength(3)
    expect(button('저장').disabled).toBe(true)

    await press('삭제')
    expect(text()).toContain('이번 주부터 이 파티의 스케줄이 사라져요. 지난 주 스케줄은 그대로 남아요.')
    await press('이번 주부터 삭제')
    expect(mockRemove).toHaveBeenCalledWith({ parties: [], appointments: [] })
    expect(mockSave).not.toHaveBeenCalled()
  })
})

describe('서버 답을 기다리는 저장과 삭제', () => {
  /** 풀 때까지 답하지 않는 서버 */
  function hold(mock: typeof mockSave): (outcome: Outcome) => Promise<void> {
    let release: (outcome: Outcome) => void = () => undefined
    mock.mockImplementation(() => new Promise((resolve) => (release = resolve)))
    return (outcome) => act(async () => release(outcome))
  }
  const decided = () => modal({ timeTarget: { party: LIMBO, occurrence: OCCURRENCE!, weekStart: NEXT_WEEK } }, [DECIDED])

  // 먼저 닫으면 실패했을 때 고친 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('저장은 답이 올 때까지 스피너를 그리고, 서버가 받은 뒤에 창을 닫는다', async () => {
    const answer = hold(mockSave)
    decided()

    await press('저장')

    expect(button('저장').getAttribute('aria-busy')).toBe('true')
    expect(button('파티 수정').disabled).toBe(true)
    expect(onClose).not.toHaveBeenCalled()

    await answer('saved')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('서버가 받지 않으면 창을 연 채로 두고, 저장을 다시 누를 수 있다', async () => {
    const answer = hold(mockSave)
    decided()
    await press('저장')

    await answer('failed')

    expect(onClose).not.toHaveBeenCalled()
    expect(button('저장').getAttribute('aria-busy')).toBe('false')
    expect(button('저장').disabled).toBe(false)
  })

  // 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 창을 닫는다', async () => {
    mockSave.mockImplementation(async () => 'rejected')
    decided()

    await press('저장')

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('삭제는 답이 올 때까지 확인 창을 연 채 누른 글자에 스피너를 그리고, 서버가 받은 뒤에 두 창을 닫는다', async () => {
    const answer = hold(mockRemove)
    decided()
    await press('파티 수정')
    await press('삭제')

    await press('이번 주부터 삭제')

    expect(button('이번 주부터 삭제').getAttribute('aria-busy')).toBe('true')
    expect(button('취소').disabled).toBe(true)
    expect(text()).toContain('반복 스케줄을 삭제할까요?')
    expect(onClose).not.toHaveBeenCalled()

    await answer('saved')

    expect(text()).not.toContain('반복 스케줄을 삭제할까요?')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('삭제를 서버가 받지 않으면 확인 창을 연 채로 둔다', async () => {
    const answer = hold(mockRemove)
    decided()
    await press('파티 수정')
    await press('삭제')
    await press('이번 주부터 삭제')

    await answer('failed')

    expect(text()).toContain('반복 스케줄을 삭제할까요?')
    expect(button('이번 주부터 삭제').disabled).toBe(false)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('매주 시간 정하기 체크 상자', () => {
  const box = (name: string) => [...document.body.querySelectorAll<HTMLButtonElement>('[role=checkbox]')].find((one) => one.textContent?.startsWith(name))

  it('매주 반복 추가에만 있고, 켜면 타일을 남긴 채 막는다', async () => {
    modal({})
    expect(box('매주 시간 정하기')).toBeUndefined()
    act(() => root.unmount())
    root = createRoot(host)

    modal({ repeats: true })
    await act(async () => box('매주 시간 정하기')!.click())
    expect(button('시작 시각 고르기').closest('[inert]')).not.toBeNull()
  })

  // 앞의 것은 한 회차만, 뒤의 것은 앞으로의 모든 주를 바꾼다.
  it('이 주만 적용하기와 함께 켤 수 없다', async () => {
    const [occurrence] = occurrencesInWeek([WEEKLY], NEXT_WEEK)
    modal({ target: { occurrence: occurrence!, weekStart: NEXT_WEEK } }, [WEEKLY], [])
    await press('수정')

    await act(async () => box('이 주만 적용하기')!.click())
    expect(box('매주 시간 정하기')!.disabled).toBe(true)
    await act(async () => box('이 주만 적용하기')!.click())
    await act(async () => box('매주 시간 정하기')!.click())
    expect(box('이 주만 적용하기')!.disabled).toBe(true)
  })
})
