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
import { setScreenKind } from '../../screen-kind/kind'
import { VISIT_GAP_MS } from '../../usage-log/tracker'
import {
  askDeferredWaitingRoom,
  endNoticeView,
  resetWaitingRoomForTest,
  returnToWaitingRoom,
  startNoticeView,
  startWaitingRoom,
  useNoticeViewStore,
  useWaitingRoomStore,
} from '../store'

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
  setScreenKind(null)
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

  // 공지나 시세만 보고 나가는 방문까지 줄을 세우면, 기록을 쓰러 온 사람이 그만큼 더 기다린다.
  it('기록과 상관없는 화면에서 30분 넘게 나갔다 돌아오면 묻지 않고 막지도 않다가, 다른 종류의 화면으로 옮겨 갈 때 한 번 묻는다', async () => {
    묻기.mockResolvedValue(들임)
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)
    setScreenKind('other')

    returnToWaitingRoom(VISIT_GAP_MS)
    await jest.advanceTimersByTimeAsync(0)
    const onOther = [묻기.mock.calls.length, await admitted()]
    setScreenKind('record')
    askDeferredWaitingRoom()
    askDeferredWaitingRoom()
    await jest.advanceTimersByTimeAsync(0)

    expect(onOther).toEqual([1, true])
    expect(묻기).toHaveBeenCalledTimes(2)
  })

  it('기록과 상관없는 화면에서 30분이 안 돼 돌아왔으면, 다른 종류의 화면으로 옮겨 가도 묻지 않는다', async () => {
    묻기.mockResolvedValue(들임)
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)
    setScreenKind('other')

    returnToWaitingRoom(VISIT_GAP_MS - 1)
    setScreenKind('record')
    askDeferredWaitingRoom()
    await jest.advanceTimersByTimeAsync(0)

    expect(묻기).toHaveBeenCalledTimes(1)
  })

  // 웹은 공지나 계산기 주소로 바로 열 수 있다.
  it('기록과 상관없는 화면으로 바로 열면 열 때 묻지 않고 막지도 않다가, 다른 종류의 화면으로 옮겨 갈 때 묻는다', async () => {
    묻기.mockResolvedValue(들임)
    setScreenKind('other')

    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)
    const onOpen = [묻기.mock.calls.length, await admitted()]
    setScreenKind('view')
    askDeferredWaitingRoom()
    await jest.advanceTimersByTimeAsync(0)

    expect(onOpen).toEqual([0, true])
    expect(묻기).toHaveBeenCalledTimes(1)
  })

  // 줄을 선 기기가 묻지 않으면 서버가 그 번호를 대기열에서 뺀다.
  it('기다리던 중이면 기록과 상관없는 화면에서 돌아와도 가진 번호로 바로 묻는다', async () => {
    묻기.mockResolvedValueOnce(기다림(5, 'n7')).mockResolvedValueOnce(들임)
    startWaitingRoom(true)
    await jest.advanceTimersByTimeAsync(0)
    setScreenKind('other')

    returnToWaitingRoom(1_000)
    await jest.advanceTimersByTimeAsync(0)

    expect(묻기).toHaveBeenLastCalledWith('n7')
    expect(지금().waiting).toBe(false)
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

// 공지를 보이는 데는 서버의 차례가 필요 없다. 공지를 보는 동안 서버를 부르지 않아야, 공지 알림이 나간 직후의 몰림이 공지만 보고
// 닫는 사람에게서 생기지 않는다.
describe('공지 알림으로 열 때', () => {
  const 보는_중 = () => useNoticeViewStore.getState().viewing
  const 흘린다 = () => jest.advanceTimersByTimeAsync(0)

  it('켤 때 공지로 열렸으면 묻지 않고 서버 호출을 멈춘 채 두다가, 공지를 떠날 때 묻는다', async () => {
    묻기.mockResolvedValue(들임)

    startWaitingRoom(true, async () => true)
    await 흘린다()
    const whileReading = [묻기.mock.calls.length, 보는_중(), 지금().waiting, await admitted()]
    endNoticeView()
    await 흘린다()

    expect(whileReading).toEqual([0, true, false, false])
    expect([묻기.mock.calls.length, 보는_중(), await admitted()]).toEqual([1, false, true])
  })

  it('켤 때 공지로 열리지 않았으면 바로 묻는다', async () => {
    묻기.mockResolvedValue(들임)

    startWaitingRoom(true, async () => false)
    await 흘린다()

    expect([묻기.mock.calls.length, 보는_중(), await admitted()]).toEqual([1, false, true])
  })

  // 알림을 읽는 동안 나간 요청은 대기실이 멈추지 못한다.
  it('어느 알림으로 열렸는지 읽는 동안에도 서버 호출을 멈춘다', async () => {
    startWaitingRoom(true, () => new Promise(() => undefined))

    expect(await admitted()).toBe(false)
  })

  it('백그라운드에서 띄운 실행이 공지 알림으로 처음 앞으로 나와도 묻지 않는다', async () => {
    startWaitingRoom(false, async () => true)
    returnToWaitingRoom(0)
    await 흘린다()

    expect([묻기.mock.calls.length, 보는_중(), await admitted()]).toEqual([0, true, false])
  })

  // 쓰던 사람은 물을 때가 아니다. 물으면 앱을 바꿀 때마다 막힌다.
  it('나간 지 30분이 안 돼 공지 알림으로 돌아왔으면, 떠날 때 묻지 않고 멈춘 호출만 보낸다', async () => {
    returnToWaitingRoom(60_000)
    startNoticeView()
    const held = !(await admitted())
    endNoticeView()

    expect([held, await admitted(), 묻기.mock.calls.length]).toEqual([true, true, 0])
  })

  // 앱이 앞으로 나온 신호와 알림을 누른 신호는 순서가 정해져 있지 않다.
  it('30분 넘게 나갔다가 알림을 누른 신호가 먼저 오면, 떠날 때 묻는다', async () => {
    묻기.mockResolvedValue(들임)

    startNoticeView()
    returnToWaitingRoom(VISIT_GAP_MS)
    await 흘린다()
    const whileReading = 묻기.mock.calls.length
    endNoticeView()
    await 흘린다()

    expect([whileReading, 묻기.mock.calls.length, await admitted()]).toEqual([0, 1, true])
  })

  it('앞으로 나온 신호가 먼저 와 이미 물었으면, 기다리라는 답이 와도 띄우지 않고 떠날 때 그 번호로 묻는다', async () => {
    묻기.mockResolvedValueOnce(기다림(12)).mockResolvedValueOnce(기다림(3))

    returnToWaitingRoom(VISIT_GAP_MS)
    startNoticeView()
    await 흘린다()
    const whileReading = [지금().waiting, await admitted()]
    await jest.advanceTimersByTimeAsync(30_000)
    const asked = 묻기.mock.calls.length
    endNoticeView()
    await 흘린다()

    expect([whileReading, asked]).toEqual([[false, false], 1])
    expect(묻기.mock.calls).toEqual([[null], ['n1']])
    expect(지금()).toEqual({ waiting: true, ahead: 3, etaSeconds: 20 })
  })

  it('이미 물어 들이라는 답을 받았으면, 떠날 때 다시 묻지 않고 멈춘 호출만 보낸다', async () => {
    묻기.mockResolvedValue(들임)

    returnToWaitingRoom(VISIT_GAP_MS)
    startNoticeView()
    await 흘린다()
    const held = !(await admitted())
    endNoticeView()
    await 흘린다()

    expect([held, await admitted(), 묻기.mock.calls.length]).toEqual([true, true, 1])
  })

  it('물은 답이 오기 전에 떠났으면 그 답대로 한다', async () => {
    let answer: (value: WaitingRoomAnswer) => void = () => undefined
    묻기.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    returnToWaitingRoom(VISIT_GAP_MS)
    startNoticeView()

    endNoticeView()
    const beforeAnswer = await admitted()
    answer(기다림(7))
    await 흘린다()

    expect([beforeAnswer, 지금().waiting, 묻기.mock.calls.length]).toEqual([false, true, 1])
  })

  it('기다리던 중에 공지를 열면 대기실을 걷고, 떠날 때 가진 번호로 묻는다', async () => {
    묻기.mockResolvedValueOnce(기다림(12)).mockResolvedValueOnce(기다림(2))
    startWaitingRoom(true)
    await 흘린다()

    startNoticeView()
    await jest.advanceTimersByTimeAsync(30_000)
    const whileReading = [지금().waiting, 묻기.mock.calls.length, await admitted()]
    endNoticeView()
    await 흘린다()

    expect(whileReading).toEqual([false, 1, false])
    expect(묻기.mock.calls).toEqual([[null], ['n1']])
    expect(지금()).toEqual({ waiting: true, ahead: 2, etaSeconds: 20 })
  })

  it('공지를 보는 중이 아니면 끝내도 아무 일이 없다', async () => {
    묻기.mockResolvedValueOnce(기다림(12))
    startWaitingRoom(true)
    await 흘린다()

    endNoticeView()

    expect([지금().waiting, 묻기.mock.calls.length, await admitted()]).toEqual([true, 1, false])
  })
})
