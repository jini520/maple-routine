// 처음 동기화의 잠금 패널이 그리는 상태. 부팅이 미리 잠가야 게임 데이터 잠금 화면이 끝난 자리에서 앱이 열렸다 다시 잠기지 않는다.
import type { FirstServerSync } from '../../../storage/server-sync-first'
import {
  dismissFirstSyncLock,
  firstSyncLockReporter as reporter,
  isFirstSyncLocked,
  restoreFirstSyncLock,
  useFirstSyncLockStore,
} from '../first-sync-lock'

const INITIAL = useFirstSyncLockStore.getState()

beforeEach(() => {
  useFirstSyncLockStore.setState(INITIAL, true)
})

const locked = () => isFirstSyncLocked(useFirstSyncLockStore.getState())

describe('부팅 복원', () => {
  const mark = (done: boolean): FirstServerSync => ({ queuedAt: 'Q', pulled: true, done })

  it('마치지 않은 표시가 있거나, 표시가 없고 신원이 있으면 잠근다', async () => {
    const cases: [FirstServerSync | null, boolean, boolean][] = [
      [mark(false), false, true],
      [null, true, true],
      [null, false, false],
      [mark(true), true, false],
    ]
    const results: boolean[] = []
    for (const [first, hasIdentity] of cases) {
      useFirstSyncLockStore.setState(INITIAL, true)
      await restoreFirstSyncLock({ getFirstSync: async () => first, hasIdentity: async () => hasIdentity })
      results.push(locked())
    }

    expect(results).toEqual(cases.map(([, , expected]) => expected))
  })

  // 늦게 읽은 표시로 덮으면 이미 마친 동기화가 다시 잠긴다.
  it('읽는 사이에 동기화가 알린 것이 있으면 덮지 않는다', async () => {
    let resolve: (first: FirstServerSync | null) => void = () => undefined
    const restoring = restoreFirstSyncLock({
      getFirstSync: () => new Promise((done) => (resolve = done)),
      hasIdentity: async () => true,
    })
    reporter.lock()
    reporter.finished()
    resolve(null)
    await restoring

    expect(locked()).toBe(false)
  })

  it('표시를 읽지 못하면 잠그지 않는다', async () => {
    await restoreFirstSyncLock({
      getFirstSync: async () => {
        throw new Error('저장소')
      },
      hasIdentity: async () => true,
    })

    expect(locked()).toBe(false)
  })
})

describe('동기화가 알리는 것', () => {
  it('받기 · 올리기 · 차례 기다림 · 못 함 · 마침을 차례로 그린다', () => {
    reporter.lock()
    const pulling = useFirstSyncLockStore.getState()
    reporter.pulled(12)
    reporter.uploading({ sent: 340, total: 918 })
    reporter.waiting(1_000)
    const waiting = useFirstSyncLockStore.getState()
    reporter.waiting(null)
    reporter.failed()
    const failed = useFirstSyncLockStore.getState()
    reporter.lock()
    reporter.finished()

    expect(pulling).toMatchObject({ phase: 'running', step: 'pull', pulled: null, total: null })
    expect(waiting).toMatchObject({ phase: 'running', step: 'push', pulled: 12, sent: 340, total: 918, retryAt: 1_000 })
    expect(failed).toMatchObject({ phase: 'failed', retryAt: null })
    expect(locked()).toBe(false)
  })

  // 잠그지 않은 동안의 실패(마친 기기의 저장소 오류)를 띄우면 쓰던 앱이 막힌다.
  it('잠그지 않은 동안의 못 함은 그리지 않는다', () => {
    reporter.failed()

    expect(locked()).toBe(false)
  })

  it('신원이 없어 시작하지 못하면 부팅이 건 잠금을 푼다', async () => {
    await restoreFirstSyncLock({ getFirstSync: async () => null, hasIdentity: async () => true })
    reporter.release()

    expect(locked()).toBe(false)
  })
})

// 닫은 뒤에는 남은 일을 평소 동기화가 뒤에서 잇는다. 다음 실행에서 아직 마치지 않았으면 부팅이 다시 잠근다.
it('닫으면 그 실행에서는 동기화가 다시 잠가도 열어 둔다', () => {
  reporter.lock()
  reporter.failed()
  dismissFirstSyncLock()
  reporter.lock()

  expect(locked()).toBe(false)
  expect(useFirstSyncLockStore.getState().phase).toBe('running')
})
