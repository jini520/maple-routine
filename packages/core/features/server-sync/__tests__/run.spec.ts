/**
 * 한 번의 동기화. 올리기를 먼저 해야 아직 못 올린 기기 값이 받은 값에 덮이지 않고, 올리기의 거절로 지운 줄의 서버 값이 같은 동기화에
 * 들어온다.
 *
 * 처음 동기화는 거꾸로 받기를 먼저 끝낸다. 다른 기기가 먼저 올린 줄을 받아 유일 기준이 같은 기기 줄을 서버 id 로 바꾼 뒤에 올려야, 그
 * 줄이 `duplicate_record` 로 지워지며 드롭까지 사라지지 않는다. 처음 동기화를 마칠 때까지 앱을 잠가, 처음 올리기와 사용자의 새 입력이
 * 섞이지 않게 한다.
 */
import type { FirstServerSync } from '../../../storage/server-sync-first'
import type { PullSummary } from '../pull'
import type { PushSummary } from '../push'
import { runServerSync, type RunDeps } from '../run'

const DONE: FirstServerSync = { queuedAt: '2026-11-24T00:00:00.000Z', pulled: true, done: true }

function pulled(finished: boolean, applied = 0): PullSummary {
  return { pages: 1, applied, skipped: 0, stopped: !finished, finished }
}

function pushed(stopped = false): PushSummary {
  return { sent: 0, held: 0, rejected: 0, dropped: 0, conflicts: 0, stopped }
}

function setup(options: { first?: FirstServerSync | null; pulls?: (boolean | PullSummary)[]; pushes?: boolean[] } = {}) {
  const order: string[] = []
  /** 잠금 패널에 알린 것 */
  const lock: string[] = []
  let first = options.first === undefined ? DONE : options.first
  const pulls = [...(options.pulls ?? [true, true])]
  const pushes = [...(options.pushes ?? [])]
  const deps: RunDeps = {
    prepareAccounts: jest.fn(async () => {
      order.push('accounts')
    }),
    push: jest.fn(async (pushOptions) => {
      order.push(`push ${pushOptions.firstQueuedAt ?? '-'}`)
      pushOptions.onProgress?.({ sent: 1, total: 2 })
      return pushed(pushes.shift() ?? false)
    }),
    pull: jest.fn(async (pullOptions) => {
      order.push(`pull ${pullOptions.firstQueuedAt ?? '-'}`)
      const next = pulls.shift() ?? true
      return typeof next === 'boolean' ? pulled(next, 7) : next
    }),
    identity: jest.fn(async () => ({ 'x-maple-id-hash': 'h' })),
    underMaintenance: jest.fn(async () => {
      order.push('maintenance')
      return false
    }),
    getFirstSync: jest.fn(async () => first),
    enqueueAll: jest.fn(async () => {
      order.push('enqueue')
      first = { queuedAt: 'Q', pulled: false, done: false }
      return first
    }),
    markPulled: jest.fn(async (marked: FirstServerSync) => {
      order.push('pulled')
      first = { ...marked, pulled: true }
    }),
    markDone: jest.fn(async (marked: FirstServerSync) => {
      order.push('done')
      first = { ...marked, pulled: true, done: true }
    }),
    countFirstUploads: jest.fn(async () => 2),
    lock: {
      lock: () => lock.push('lock'),
      pulled: (count) => lock.push(`pulled ${count ?? '?'}`),
      uploading: ({ sent, total }) => lock.push(`uploading ${sent}/${total}`),
      waiting: (retryAt) => lock.push(`waiting ${retryAt ?? '-'}`),
      failed: () => lock.push('failed'),
      finished: () => lock.push('finished'),
      release: () => lock.push('release'),
    },
  }
  return { deps, order, lock }
}

it('처음 동기화를 마친 기기는 계정을 알리고 올린 뒤 받는다', async () => {
  const { deps, order } = setup()

  await runServerSync(deps)

  expect(order).toEqual(['accounts', `push ${DONE.queuedAt}`, 'pull -'])
  expect(deps.enqueueAll).not.toHaveBeenCalled()
})

// 남은 대기 줄의 기록은 받기가 건너뛰어 덮이지 않는다. 받기까지 멈추면 다른 기기의 기록이 그 동기화에 안 들어온다.
it('계정 알리기나 올리기가 던져도 받고, 받기가 던져도 던지지 않는다', async () => {
  const { deps } = setup()
  ;(deps.prepareAccounts as jest.Mock).mockRejectedValue(new Error('저장소'))
  ;(deps.push as jest.Mock).mockRejectedValue(new Error('저장소'))
  ;(deps.pull as jest.Mock).mockRejectedValue(new Error('저장소'))

  await expect(runServerSync(deps)).resolves.toBeUndefined()
  expect(deps.pull).toHaveBeenCalledTimes(1)
})

describe('처음 동기화', () => {
  // 처음 동기화의 받기만 id 없는 Preferences 기록의 서버 값을 남긴다. 올린 뒤의 받기는 평소 받기다.
  it('표시가 없으면 기록을 모두 넣고, 받기를 먼저 끝낸 뒤 올리고 한 번 더 받는다. 넣기를 마친 시각은 앞의 받기에만 넘긴다', async () => {
    const { deps, order } = setup({ first: null })

    await runServerSync(deps)

    expect(order).toEqual(['accounts', 'maintenance', 'enqueue', 'pull Q', 'pulled', 'push Q', 'pull -', 'done'])
  })

  // 다시 넣으면 받은 줄까지 대기 표에 들어가 서버로 되돌아간다.
  it('표시가 있으면 다시 넣지 않는다', async () => {
    const { deps } = setup({ first: null })

    await runServerSync(deps)
    await runServerSync(deps)

    expect(deps.enqueueAll).toHaveBeenCalledTimes(1)
    expect(deps.underMaintenance).toHaveBeenCalledTimes(1)
  })

  // 받지 못한 쪽에 유일 기준이 같은 서버 줄이 있으면 기기 줄이 서버 id 로 바뀌지 않은 채 올라가 지워진다.
  it('받기를 끝내지 못하면 올리지 않고, 다음 동기화가 받기부터 한다', async () => {
    const { deps, order } = setup({ first: null, pulls: [false, true, true] })

    await runServerSync(deps)
    expect(order).toEqual(['accounts', 'maintenance', 'enqueue', 'pull Q'])

    order.length = 0
    await runServerSync(deps)
    expect(order).toEqual(['accounts', 'pull Q', 'pulled', 'push Q', 'pull -', 'done'])
  })

  it('받기가 던져도 올리지 않는다', async () => {
    const { deps, order } = setup({ first: { queuedAt: 'Q', pulled: false, done: false } })
    ;(deps.pull as jest.Mock).mockRejectedValue(new Error('저장소'))

    await runServerSync(deps)

    expect(order).toEqual(['accounts'])
    expect(deps.push).not.toHaveBeenCalled()
    expect(deps.markPulled).not.toHaveBeenCalled()
  })

  // 신원이 없으면 받기를 끝낼 수 없다. 점검 중에는 새 서버가 아직 없다. 받기를 먼저 끝내야 해서 올리지도 않는다.
  it('신원이 없거나 점검 중이면 시작하지 않고 아무것도 보내지 않는다', async () => {
    const anonymous = setup({ first: null })
    ;(anonymous.deps.identity as jest.Mock).mockResolvedValue(null)
    await runServerSync(anonymous.deps)
    expect(anonymous.order).toEqual(['accounts'])

    const locked = setup({ first: null })
    ;(locked.deps.underMaintenance as jest.Mock).mockResolvedValue(true)
    await runServerSync(locked.deps)
    expect(locked.order).toEqual(['accounts'])
    expect(locked.deps.enqueueAll).not.toHaveBeenCalled()
  })
})

// 잠그는 동안에는 사용자가 기록을 고치지 못해 처음 올리기와 새 입력이 섞이지 않는다. 메이플 ID 를 몰라 둔 줄과 거절을 센 줄은 기다리지
// 않는다. 기다리면 지운 캐릭터의 기록 때문에 잠금이 풀리지 않는다.
describe('처음 동기화 잠금', () => {
  it('마치지 않은 처음 동기화는 잠그고 올릴 건수 · 받은 줄 수 · 올리기 진행을 알린 뒤, 다시 받기까지 마치면 마친 표시를 적고 푼다', async () => {
    const { deps, order, lock } = setup({ first: null })

    await runServerSync(deps)

    expect(lock).toEqual(['lock', 'uploading 0/2', 'pulled 7', 'uploading 1/2', 'finished'])
    expect(order.slice(-2)).toEqual(['pull -', 'done'])
  })

  // 표시가 없으면 다음 실행이 다시 잠그고 남은 일을 잇는다.
  it('받기 · 올리기 · 다시 받기 가운데 하나가 멈추면 못 함을 알리고 마친 표시를 적지 않는다', async () => {
    const cases = [
      { pulls: [false] },
      { pulls: [true], pushes: [true] },
      { pulls: [true, false] },
    ]
    for (const one of cases) {
      const { deps, lock } = setup({ first: null, ...one })

      await runServerSync(deps)

      expect(lock.at(-1)).toBe('failed')
      expect(deps.markDone).not.toHaveBeenCalled()
    }
  })

  it('받기를 마친 처음 동기화는 받은 수를 모르는 채로 올리기부터 잇는다', async () => {
    const { deps, order, lock } = setup({ first: { queuedAt: 'Q', pulled: true, done: false } })

    await runServerSync(deps)

    expect(order).toEqual(['accounts', 'push Q', 'pull -', 'done'])
    expect(lock).toEqual(['lock', 'uploading 0/2', 'pulled ?', 'uploading 1/2', 'finished'])
  })

  // 한 동기화의 받기는 쪽 수에 상한이 있다. 그대로 두면 잠금이 다음 동기화가 깨울 때까지 풀리지 않는다.
  it('쪽 상한에 걸려 받기를 다 하지 못하면 이어 받고, 받은 줄 수를 더한다', async () => {
    const capped: PullSummary = { pages: 100, applied: 50_000, skipped: 0, stopped: false, finished: false }
    const { deps, order, lock } = setup({ first: null, pulls: [capped, pulled(true, 5), capped, true] })

    await runServerSync(deps)

    expect(order.filter((step) => step.startsWith('pull '))).toEqual(['pull Q', 'pull Q', 'pull -', 'pull -'])
    expect(lock).toContain('pulled 50005')
    expect(lock.at(-1)).toBe('finished')
  })

  // 신원이 없으면 받기가 아무것도 하지 않고 돌아와, 기다리기만 하면 잠금이 풀리지 않는다.
  it('신원이 없으면 못 함을 알린다', async () => {
    const { deps, lock } = setup({ first: { queuedAt: 'Q', pulled: false, done: false } })
    ;(deps.identity as jest.Mock).mockResolvedValue(null)
    ;(deps.pull as jest.Mock).mockResolvedValue({ pages: 0, applied: 0, skipped: 0, stopped: false, finished: false })

    await runServerSync(deps)

    expect(lock).toEqual(['lock', 'uploading 0/2', 'failed'])
  })

  // 부팅은 표시가 없어도 신원이 있으면 미리 잠가, 게임 데이터 잠금 화면이 끝난 자리에서 앱이 열렸다 잠기지 않게 한다. 점검 중에는 셸이
  // 앱을 내리고 점검이 풀리면 다시 깨우므로 잠금을 그대로 둔다.
  it('처음 동기화를 마친 기기는 잠그지 않고, 점검 중이면 잠금을 그대로 두며, 신원이 없어 시작하지 못하면 미리 건 잠금을 푼다', async () => {
    const done = setup()
    await runServerSync(done.deps)

    const maintenance = setup({ first: null })
    ;(maintenance.deps.underMaintenance as jest.Mock).mockResolvedValue(true)
    await runServerSync(maintenance.deps)

    const anonymous = setup({ first: null })
    ;(anonymous.deps.identity as jest.Mock).mockResolvedValue(null)
    await runServerSync(anonymous.deps)

    expect([done.lock, maintenance.lock, anonymous.lock]).toEqual([[], [], ['release']])
  })

  // 잠근 채 멈추면 패널이 영영 받는 중으로 남는다.
  it('표시를 읽거나 기록을 넣다 던지면 못 함을 알린다', async () => {
    const { deps, lock } = setup({ first: null })
    ;(deps.enqueueAll as jest.Mock).mockRejectedValue(new Error('저장소'))

    await runServerSync(deps)

    expect(lock).toEqual(['lock', 'failed'])
  })
})
