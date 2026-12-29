// 기록을 적는 화면이 보이는 동안 서버에 바뀐 것이 있는지 묻는 타이머.
//
// 여기가 지키는 것은 둘이다. **기록을 적는 화면이 보일 때만 묻는 것**과 **바뀐 것이 있다는 답에만 받는 것**이다. 앞의 것이 깨지면
// 공지나 시세를 보는 기기까지 10초마다 묻고, 뒤의 것이 깨지면 기록 화면을 연 기기가 모두 10초마다 받는다.
import { focusManager } from '@tanstack/react-query'

jest.mock('../../../server/sync', () => ({ __esModule: true, askSyncChanged: jest.fn() }))
jest.mock('../../../storage/server-sync-cursors', () => ({ __esModule: true, getServerSyncCursors: jest.fn() }))
jest.mock('../kick', () => ({ __esModule: true, kickServerSync: jest.fn(async () => undefined), isServerSyncRecent: jest.fn(() => false) }))

import { askSyncChanged, type SyncChangedOutcome } from '../../../server/sync'
import { getServerSyncCursors, type ServerSyncCursors } from '../../../storage/server-sync-cursors'
import { setScreenKind } from '../../screen-kind/kind'
import { useServerMaintenanceStore } from '../../server-maintenance/store'
import { resetWaitingRoomForTest, useWaitingRoomStore } from '../../server-waiting-room/store'
import { startChangedPoll } from '../changed-poll'
import { useFirstSyncLockStore } from '../first-sync-lock'
import { isServerSyncRecent, kickServerSync } from '../kick'

const 묻기 = askSyncChanged as jest.MockedFunction<typeof askSyncChanged>
const 번호읽기 = getServerSyncCursors as jest.MockedFunction<typeof getServerSyncCursors>
const 깨우기 = kickServerSync as jest.MockedFunction<typeof kickServerSync>
const 도는중 = isServerSyncRecent as jest.MockedFunction<typeof isServerSyncRecent>

const 번호 = (seq: number): ServerSyncCursors => ({
  nexonAccount: { id: 'account-1', changeSeq: seq },
  mapleIds: { ['a'.repeat(64)]: seq },
  purgedChangeSeq: null,
})
const 그대로 = (nextSeconds = 10): SyncChangedOutcome => ({ outcome: 'answered', changed: false, nextSeconds })
const 바뀜: SyncChangedOutcome = { outcome: 'answered', changed: true, nextSeconds: 10 }

const 첫잠금 = useFirstSyncLockStore.getState()
const 점검 = useServerMaintenanceStore.getState()
let stop: () => void = () => undefined

/** 밀린 약속을 모두 돌린다 */
const 잠깐 = () => jest.advanceTimersByTimeAsync(0)
const 초뒤 = (seconds: number) => jest.advanceTimersByTimeAsync(seconds * 1000)

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  resetWaitingRoomForTest()
  useFirstSyncLockStore.setState(첫잠금, true)
  useServerMaintenanceStore.setState(점검, true)
  focusManager.setFocused(true)
  setScreenKind(null)
  도는중.mockReturnValue(false)
  번호읽기.mockResolvedValue(번호(5))
  묻기.mockResolvedValue(그대로())
})

afterEach(() => {
  stop()
  setScreenKind(null)
  focusManager.setFocused(undefined)
  jest.useRealTimers()
})

it('기록을 적는 화면에 들어설 때 한 번 묻고, 서버가 답한 초가 지날 때마다 받은 번호를 보내 다시 묻는다', async () => {
  묻기.mockResolvedValueOnce(그대로(30))
  stop = startChangedPoll()

  setScreenKind('record')
  await 잠깐()
  await 초뒤(29)
  const before = 묻기.mock.calls.length
  await 초뒤(1)

  expect([before, 묻기.mock.calls.length]).toEqual([1, 2])
  expect(묻기).toHaveBeenLastCalledWith({ nexonAccount: { id: 'account-1', changeSeq: 5 }, mapleIds: { ['a'.repeat(64)]: 5 } })
})

it('보기만 하는 화면과 기록과 상관없는 화면에서는 묻지 않고, 기록을 적는 화면을 떠나면 멈춘다', async () => {
  stop = startChangedPoll()

  setScreenKind('view')
  await 초뒤(30)
  setScreenKind('other')
  await 초뒤(30)
  const elsewhere = 묻기.mock.calls.length
  setScreenKind('record')
  await 잠깐()
  setScreenKind('view')
  await 초뒤(60)

  expect([elsewhere, 묻기.mock.calls.length]).toEqual([0, 1])
})

// 탭 화면은 가려져도 살아 있다. 기록 화면끼리 옮길 때마다 물으면 탭을 넘기는 동안 요청이 잇달아 나간다.
it('기록을 적는 화면끼리 옮겨 가면 다시 묻지 않고 하던 간격을 잇는다', async () => {
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()

  await 초뒤(4)
  setScreenKind('record')
  await 초뒤(5)
  const before = 묻기.mock.calls.length
  await 초뒤(1)

  expect([before, 묻기.mock.calls.length]).toEqual([1, 2])
})

it('앱이 백그라운드에 있으면 묻지 않고, 돌아오면 바로 묻는다', async () => {
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()

  focusManager.setFocused(false)
  await 초뒤(60)
  const away = 묻기.mock.calls.length
  focusManager.setFocused(true)
  await 잠깐()

  expect([away, 묻기.mock.calls.length]).toEqual([1, 2])
})

it('바뀐 것이 있다는 답에만 동기화를 깨운다', async () => {
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()
  const unchanged = 깨우기.mock.calls.length

  묻기.mockResolvedValueOnce(바뀜)
  await 초뒤(10)

  expect([unchanged, 깨우기.mock.calls.length]).toEqual([0, 1])
})

// 받기가 실패하면 번호가 오르지 않아 서버는 계속 바뀌었다고 답한다. 그때마다 깨우면 서버가 밀릴 때 기록 화면의 기기가 모두 10초마다 받는다.
it('깨운 동기화가 번호를 올리지 못했으면 같은 번호로는 다시 깨우지 않고, 번호가 오르면 다시 깨운다', async () => {
  묻기.mockResolvedValue(바뀜)
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()

  await 초뒤(10)
  const stuck = 깨우기.mock.calls.length
  번호읽기.mockResolvedValue(번호(6))
  await 초뒤(10)

  expect([stuck, 깨우기.mock.calls.length]).toEqual([1, 2])
})

it('대기실에서 기다리는 동안, 점검 중, 처음 동기화 잠금 동안, 동기화가 도는 중에는 묻지 않고 풀리면 다음 차례에 묻는다', async () => {
  stop = startChangedPoll()
  useWaitingRoomStore.setState({ waiting: true })
  setScreenKind('record')
  await 초뒤(10)
  useWaitingRoomStore.setState({ waiting: false })
  useServerMaintenanceStore.setState({ locked: true })
  await 초뒤(10)
  useServerMaintenanceStore.setState({ locked: false })
  useFirstSyncLockStore.setState({ phase: 'running' })
  await 초뒤(10)
  useFirstSyncLockStore.setState(첫잠금, true)
  도는중.mockReturnValue(true)
  await 초뒤(10)
  const blocked = 묻기.mock.calls.length
  도는중.mockReturnValue(false)
  await 초뒤(10)

  expect([blocked, 묻기.mock.calls.length]).toEqual([0, 1])
})

it('받은 번호가 없는 기기는 묻지 않는다', async () => {
  번호읽기.mockResolvedValue({ nexonAccount: null, mapleIds: {}, purgedChangeSeq: null })
  stop = startChangedPoll()

  setScreenKind('record')
  await 초뒤(30)

  expect(묻기).not.toHaveBeenCalled()
})

// 앱이 서버보다 먼저 나가면 이 경로가 없다. 계속 물으면 없는 경로에 10초마다 요청이 쌓인다.
it('이 경로가 없는 서버에는 그 실행 동안 다시 묻지 않는다', async () => {
  묻기.mockResolvedValue({ outcome: 'missing' })
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()

  await 초뒤(60)
  setScreenKind('view')
  setScreenKind('record')
  await 초뒤(60)

  expect(묻기).toHaveBeenCalledTimes(1)
})

it('답을 못 받으면 깨우지 않고 10초 뒤에 다시 묻는다', async () => {
  묻기.mockResolvedValueOnce({ outcome: 'no-response' })
  stop = startChangedPoll()
  setScreenKind('record')
  await 잠깐()

  await 초뒤(10)

  expect([묻기.mock.calls.length, 깨우기.mock.calls.length]).toEqual([2, 0])
})
