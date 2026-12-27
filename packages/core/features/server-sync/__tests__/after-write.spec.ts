// 기록을 저장하거나 스케줄 회차가 넥슨에서 받으면 동기화를 깨운다. 조용하다가 깨우면 곧바로 돌아 입력 직후에 올라가고, 잇달아 깨우면 모아서
// 한 번 돈다. 회차 · 자동 기록 · 강화 수집이 저마다 끝날 때 깨워서, 모으지 않으면 앱을 한 번 켤 때 받기가 네 번에서 여덟 번 나간다.
import type { AppStateName } from '../../../native/ports'
import { __resetNativePortsForTest, setAppStatePort } from '../../../native/ports'
import { bumpBossProfitRecordsRevision } from '../../../storage/boss-profit'
import { batchRecordWrites } from '../../../storage/record-revision-batch'
import { noteRecordsWritten } from '../../../storage/server-sync-queue'
import { startServerSyncAfterWrites } from '../after-write'
import { kickServerSync } from '../kick'
import { withoutWakingServerSync } from '../wake-guard'

jest.mock('../run', () => ({ runServerSync: jest.fn() }))
const mockRoundListeners = new Set<() => void>()
jest.mock('../../schedule-sync/schedule-query', () => ({
  subscribeScheduleRoundReceived: (listener: () => void) => {
    mockRoundListeners.add(listener)
    return () => mockRoundListeners.delete(listener)
  },
}))
const { runServerSync } = jest.requireMock('../run') as { runServerSync: jest.Mock }

let stop: () => void = () => {}
let appState: AppStateName
const appStateListeners = new Set<(next: AppStateName) => void>()

/** 가짜 시계의 시각. 테스트마다 실제 시각으로 돌아가면 앞 테스트의 동기화가 미래에 시작한 것이 된다. */
let clock = Date.now()

/** 앱 상태를 바꾸고 알린다. */
function moveTo(next: AppStateName): void {
  appState = next
  for (const listener of appStateListeners) listener(next)
}

/** 시각을 옮기며 그사이의 타이머와 이어지는 일을 끝낸다. 0 이면 같은 작업의 알림을 모으는 것만 끝낸다. */
const pass = (ms = 0): Promise<void> => jest.advanceTimersByTimeAsync(ms)

const syncs = (): number => runServerSync.mock.calls.length

/** 앞 동기화가 시작한 지 오래되어 다음 깨우기가 곧바로 도는 상태로 만든다. */
const longQuiet = (): Promise<void> => pass(60_000)

beforeEach(async () => {
  jest.useFakeTimers({ now: clock, doNotFake: ['queueMicrotask', 'nextTick'] })
  appState = 'active'
  setAppStatePort({
    current: () => appState,
    subscribe(listener) {
      appStateListeners.add(listener)
      return () => appStateListeners.delete(listener)
    },
  })
  runServerSync.mockResolvedValue(undefined)
  await longQuiet()
})

afterEach(async () => {
  stop()
  stop = () => {}
  await longQuiet()
  runServerSync.mockReset()
  appStateListeners.clear()
  __resetNativePortsForTest()
  clock = Date.now()
  jest.useRealTimers()
})

it('조용하다가 기록을 쓰면 곧바로 돌고, 같은 작업 안의 여러 쓰기와 반복 쓰기 안의 쓰기는 한 번으로 모은다', async () => {
  stop = startServerSyncAfterWrites()

  noteRecordsWritten()
  noteRecordsWritten()
  await pass()
  expect(syncs()).toBe(1)

  await longQuiet()
  await batchRecordWrites(async () => {
    noteRecordsWritten()
    await pass()
    expect(syncs()).toBe(1)
    noteRecordsWritten()
  })
  await pass()
  expect(syncs()).toBe(2)
})

it('앞 동기화가 시작한 지 10초가 안 됐으면 깨움이 3초 동안 없을 때 한 번 돈다', async () => {
  stop = startServerSyncAfterWrites()
  noteRecordsWritten()
  await pass()

  for (let i = 0; i < 3; i += 1) {
    await pass(2_000)
    noteRecordsWritten()
  }
  await pass(2_900)
  expect(syncs()).toBe(1)

  await pass(200)
  expect(syncs()).toBe(2)

  await longQuiet()
  expect(syncs()).toBe(2)
})

// 쉬지 않고 저장하는 사람의 기록이 끝날 때까지 서버에 없으면, 그사이 앱이 꺼질 때 다음에 열 때까지 다른 기기에 오지 않는다.
it('깨움이 3초마다 이어져도 모으기 시작한 지 15초면 돈다', async () => {
  stop = startServerSyncAfterWrites()
  noteRecordsWritten()
  await pass()

  noteRecordsWritten()
  for (let i = 0; i < 14; i += 1) {
    await pass(1_000)
    noteRecordsWritten()
  }
  await pass(900)
  expect(syncs()).toBe(1)

  await pass(200)
  expect(syncs()).toBe(2)
})

// 앱을 켤 때의 첫 동기화는 셸이 바로 부른다. 그 동기화가 도는 동안 회차가 끝나는 일이 흔하다.
it('셸이 부른 동기화가 도는 중에 깨우면 그 뒤에 곧바로 한 번 더 돌지 않고 모은다', async () => {
  let finish: () => void = () => {}
  runServerSync.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)))
  stop = startServerSyncAfterWrites()
  void kickServerSync()
  await pass(20_000)

  for (const listener of mockRoundListeners) listener()
  await pass()
  finish()
  await pass(2_900)
  expect(syncs()).toBe(1)

  await pass(200)
  expect(syncs()).toBe(2)
})

// 앱이 멈추면 타이머도 멈춘다. 기다리던 기록은 다음에 앱을 열 때까지 서버에 없다.
it('모으는 동안 앱이 뒤로 가면 바로 돌고, 뒤에 있을 때 쓴 기록도 모으지 않는다', async () => {
  stop = startServerSyncAfterWrites()
  noteRecordsWritten()
  await pass(1_000)
  noteRecordsWritten()
  await pass()
  expect(syncs()).toBe(1)

  moveTo('background')
  await pass()
  expect(syncs()).toBe(2)

  noteRecordsWritten()
  await pass()
  expect(syncs()).toBe(3)

  await longQuiet()
  expect(syncs()).toBe(3)
})

it('모으는 것이 없으면 앱이 뒤로 가도 돌지 않는다', async () => {
  stop = startServerSyncAfterWrites()

  moveTo('background')
  await pass()

  expect(syncs()).toBe(0)
})

it('떼면 더 깨우지 않고, 모으던 것도 돌지 않는다', async () => {
  stop = startServerSyncAfterWrites()
  noteRecordsWritten()
  await pass()
  noteRecordsWritten()
  await pass()

  stop()
  noteRecordsWritten()
  moveTo('background')
  await longQuiet()

  expect(syncs()).toBe(1)
})

// 웹은 탭을 닫으면 페이지가 곧바로 사라진다. 모으던 기록은 그 브라우저에 남아 다음에 웹을 열 때까지 다른 기기에 보이지 않는다.
describe('쓰기를 모으지 않을 때(웹)', () => {
  const roundReceived = (): void => {
    for (const listener of mockRoundListeners) listener()
  }

  it('앞 동기화가 시작한 직후에 쓴 기록도 곧바로 돈다', async () => {
    stop = startServerSyncAfterWrites({ gatherWrites: false })
    noteRecordsWritten()
    await pass()

    for (let i = 0; i < 3; i += 1) {
      await pass(1_000)
      noteRecordsWritten()
      await pass()
    }

    expect(syncs()).toBe(4)
  })

  // 회차의 알림은 저장이 아니라서 탭을 닫아도 잃는 것이 없다. 바로 돌리면 웹을 열 때 바뀐 것이 없는 받기가 다시 늘어난다.
  it('회차가 넥슨에서 받았다는 알림은 그대로 모은다', async () => {
    stop = startServerSyncAfterWrites({ gatherWrites: false })
    roundReceived()
    await pass()

    await pass(1_000)
    roundReceived()
    await pass(2_900)
    expect(syncs()).toBe(1)

    await pass(200)
    expect(syncs()).toBe(2)
  })

  it('회차의 알림을 모으는 중에 기록을 쓰면 곧바로 돌고, 모으던 것은 다시 돌지 않는다', async () => {
    stop = startServerSyncAfterWrites({ gatherWrites: false })
    roundReceived()
    await pass()
    await pass(1_000)
    roundReceived()
    await pass(1_000)

    noteRecordsWritten()
    await pass()
    expect(syncs()).toBe(2)

    await longQuiet()
    expect(syncs()).toBe(2)
  })

  it('같은 작업 안에서 회차의 알림과 쓰기가 함께 오면 곧바로 한 번 돈다', async () => {
    stop = startServerSyncAfterWrites({ gatherWrites: false })
    noteRecordsWritten()
    await pass()

    roundReceived()
    noteRecordsWritten()
    await pass()
    expect(syncs()).toBe(2)

    await longQuiet()
    expect(syncs()).toBe(2)
  })
})

// 받은 줄을 넣은 뒤 화면을 다시 읽으려고 판을 올린다. 그 판에 깨우면 바뀐 것이 없는 받기가 한 번 더 나간다.
it('동기화가 화면을 다시 읽으려고 올린 판은 깨우지 않는다', async () => {
  stop = startServerSyncAfterWrites()

  withoutWakingServerSync(() => {
    bumpBossProfitRecordsRevision()
    noteRecordsWritten()
  })
  await longQuiet()
  expect(syncs()).toBe(0)

  bumpBossProfitRecordsRevision()
  await pass()
  expect(syncs()).toBe(1)
})

it('스케줄 회차가 넥슨에서 받으면 동기화를 깨운다', async () => {
  stop = startServerSyncAfterWrites()

  for (const listener of mockRoundListeners) listener()
  await pass()

  expect(syncs()).toBe(1)
})
