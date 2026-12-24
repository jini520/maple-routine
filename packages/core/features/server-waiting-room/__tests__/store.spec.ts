// 서버 대기실. 언제 차례를 묻고, 언제 대기실을 띄우고, 언제 들여 우리 서버로 가는 요청을 다시 보낼지를 여기서 정한다.
//
// 여기가 지키는 것은 셋이다. **방문을 세는 때에만 묻는 것**, **모르면 여는 것**, **나갔다 와도 가진 번호로 묻는 것**이다. 앞의 것이
// 깨지면 앱을 바꿀 때마다 막히고, 가운데 것이 깨지면 서버가 내려간 동안 건너뛸 수 없는 화면에 갇히고, 뒤의 것이 깨지면 다른 앱을
// 잠깐 본 사람이 처음부터 다시 기다린다.
import { focusManager } from '@tanstack/react-query'

jest.mock('../../../server/waiting-room', () => ({
  __esModule: true,
  fetchWaitingRoom: jest.fn(),
}))

import { admitServerCalls, whenAdmitted } from '../../../server/admission'
import { fetchWaitingRoom, type WaitingRoomAnswer } from '../../../server/waiting-room'
import { VISIT_GAP_MS } from '../../usage-log/tracker'
import { resetWaitingRoomForTest, returnToWaitingRoom, startWaitingRoom, useWaitingRoomStore } from '../store'

const 묻기 = fetchWaitingRoom as jest.MockedFunction<typeof fetchWaitingRoom>
const 지금 = () => useWaitingRoomStore.getState()

const 들임: WaitingRoomAnswer = { state: 'open' }
const 모름: WaitingRoomAnswer = { state: 'unknown' }
const 기다림 = (ahead: number, ticket = 'n1'): WaitingRoomAnswer => ({ state: 'wait', ticket, ahead, etaSeconds: 20, pollSeconds: 3 })

/** 들였는지. 멈춘 동안은 `whenAdmitted()` 가 끝나지 않는다 */
async function admitted(): Promise<boolean> {
  let passed = false
  void whenAdmitted().then(() => (passed = true))
  await jest.advanceTimersByTimeAsync(0)
  return passed
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  resetWaitingRoomForTest()
  admitServerCalls()
  focusManager.setFocused(undefined)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('묻는 때', () => {
  // 답이 오기 전에 앱을 켤 때의 요청이 다 나가면 대기실이 몰림을 막지 못한다.
  it('화면에 보이게 켜면 답을 받을 때까지 서버 호출을 멈추고, 들이면 보낸다', async () => {
    let answer: (value: WaitingRoomAnswer) => void = () => undefined
    묻기.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))

    startWaitingRoom(true)
    const beforeAnswer = await admitted()
    answer(들임)

    expect([beforeAnswer, await admitted(), 지금().waiting]).toEqual([false, true, false])
    expect(묻기).toHaveBeenCalledWith(null)
  })

  // OS 가 백그라운드에서 띄운 실행에는 기다릴 사람이 없고, 그 실행은 OS 가 정한 시간 안에 끝나야 한다.
  it('백그라운드에서 띄운 실행은 묻지 않고 막지도 않다가, 처음 앞으로 나올 때 묻는다', async () => {
    묻기.mockResolvedValue(들임)

    startWaitingRoom(false)
    const inBackground = [묻기.mock.calls.length, await admitted()]
    returnToWaitingRoom(0)
    await jest.advanceTimersByTimeAsync(0)

    expect(inBackground).toEqual([0, true])
    expect(묻기).toHaveBeenCalledTimes(1)
  })

  // 방문을 세는 규칙과 같아야 잰 방문 수로 들이는 속도를 정할 수 있다. 쓰던 사람을 앱을 바꿀 때마다 막지 않는다.
  it('30분이 안 돼 돌아오면 묻지 않고, 30분을 넘겨 돌아오면 다시 묻는다', async () => {
    묻기.mockResolvedValue(들임)
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)

    returnToWaitingRoom(VISIT_GAP_MS - 1)
    await jest.advanceTimersByTimeAsync(0)
    const shortAway = 묻기.mock.calls.length
    returnToWaitingRoom(VISIT_GAP_MS)
    await jest.advanceTimersByTimeAsync(0)

    expect([shortAway, 묻기.mock.calls.length]).toEqual([1, 2])
  })
})

describe('기다림', () => {
  it('기다리게 하면 앞 기기 수와 남은 초를 보이고, 받은 초 뒤에 그 번호로 다시 물어 들이면 닫는다', async () => {
    묻기.mockResolvedValueOnce(기다림(12)).mockResolvedValueOnce(기다림(4)).mockResolvedValueOnce(들임)

    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)
    const first = { ...지금() }
    await jest.advanceTimersByTimeAsync(3_000)
    const second = { ...지금() }
    const heldWhileWaiting = await admitted()
    await jest.advanceTimersByTimeAsync(3_000)

    expect([first, second]).toEqual([
      { waiting: true, ahead: 12, etaSeconds: 20 },
      { waiting: true, ahead: 4, etaSeconds: 20 },
    ])
    expect(heldWhileWaiting).toBe(false)
    expect([지금().waiting, await admitted()]).toEqual([false, true])
    expect(묻기.mock.calls).toEqual([[null], ['n1'], ['n1']])
  })

  // 다른 앱을 잠깐 본 사람이 처음부터 다시 기다리지 않게 한다. 화면에 없는 동안 묻지 않아야 서버가 그 번호를 대기열에서 뺀다.
  it('화면에 없는 동안은 묻지 않고, 돌아오면 30분이 안 됐어도 가진 번호로 바로 묻는다', async () => {
    묻기.mockResolvedValueOnce(기다림(12)).mockResolvedValueOnce(기다림(2))
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)

    focusManager.setFocused(false)
    await jest.advanceTimersByTimeAsync(30_000)
    const whileAway = 묻기.mock.calls.length
    focusManager.setFocused(true)
    returnToWaitingRoom(60_000)
    await jest.advanceTimersByTimeAsync(0)

    expect(whileAway).toBe(1)
    expect(묻기.mock.calls).toEqual([[null], ['n1']])
    expect(지금()).toEqual({ waiting: true, ahead: 2, etaSeconds: 20 })
  })
})

describe('모를 때', () => {
  // 오프라인에서도 앱을 쓸 수 있어야 한다. 대기실을 모르는 서버의 404 도 모름이다.
  it('처음 물을 때 모르면 대기실 없이 연다', async () => {
    묻기.mockResolvedValue(모름)

    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)

    expect([지금().waiting, await admitted()]).toEqual([false, true])
  })

  // 건너뛸 수 없는 화면이라 서버가 내려간 동안 갇히면 안 된다. 망이 잠깐 끊긴 것만으로는 열지 않는다.
  it('기다리는 중에 한 번 모르면 그대로 두고 다시 묻고, 두 번 잇달아 모르면 연다', async () => {
    묻기.mockResolvedValueOnce(기다림(12)).mockResolvedValueOnce(모름).mockResolvedValueOnce(기다림(9)).mockResolvedValueOnce(모름).mockResolvedValueOnce(모름)
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)

    await jest.advanceTimersByTimeAsync(3_000)
    const oneMiss = 지금().waiting
    await jest.advanceTimersByTimeAsync(3_000)
    await jest.advanceTimersByTimeAsync(3_000)
    const missAfterAnswer = 지금().waiting
    await jest.advanceTimersByTimeAsync(3_000)

    expect([oneMiss, missAfterAnswer, 지금().waiting, await admitted()]).toEqual([true, true, false, true])
    expect(묻기).toHaveBeenCalledTimes(5)
  })
})
