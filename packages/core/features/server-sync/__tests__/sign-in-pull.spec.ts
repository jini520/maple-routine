/**
 * 로그인 화면의 로그인 뒤 받기. 화면을 넘기기 전에 그 사람의 기록을 끝까지 받는다.
 *
 * 여기서 막는 사고는 넷이다. 첫 쪽만 받고 앱을 열어 추적 목록 · 설정 · MVP 등급 이력이 빠진 채 판정하는 것, 처음 동기화의 받기를 끝낸
 * 것으로 적어 받지 않은 줄의 기기 줄이 서버 id 로 바뀌지 않은 채 올라가는 것, 받기보다 올리기가 먼저 나가는 것, 받다가 멈춘 채 사용자
 * 모르게 앱을 여는 것이다.
 */
import type { FirstServerSync } from '../../../storage/server-sync-first'
import type { PullSummary } from '../pull'
import { pullAfterSignIn, type SignInPullDeps } from '../sign-in-pull'

function setup(first: FirstServerSync | null, outcomes: ('finished' | 'stopped' | 'throws')[] = ['finished'], choices: ('retry' | 'close')[] = []) {
  const order: string[] = []
  const deps: SignInPullDeps = {
    hold: jest.fn(async () => {
      order.push('hold')
      return () => order.push('release')
    }),
    prepareAccounts: jest.fn(async () => {
      order.push('accounts')
    }),
    getFirstSync: jest.fn(async () => first),
    pull: jest.fn(async (options): Promise<PullSummary> => {
      order.push(`pull ${options.firstQueuedAt ?? '-'} ${options.maxPages ?? 'all'}`)
      options.onPage?.({ delivered: { bossDrops: 1 }, remaining: { bossDrops: 2 } })
      const outcome = outcomes.shift() ?? 'finished'
      if (outcome === 'throws') throw new Error('저장소가 안 열렸다')
      return { pages: 1, applied: 1, skipped: 0, stopped: outcome === 'stopped', finished: outcome === 'finished' }
    }),
    progress: {
      pulling: jest.fn(() => {
        order.push('pulling')
      }),
      page: jest.fn((page) => {
        order.push(`page ${JSON.stringify(page)}`)
      }),
      failed: jest.fn(async () => {
        const choice = choices.shift() ?? 'close'
        order.push(`failed ${choice}`)
        return choice
      }),
    },
  }
  return { deps, order }
}

const PAGE = `page ${JSON.stringify({ delivered: { bossDrops: 1 }, remaining: { bossDrops: 2 } })}`

// 사람의 줄이 한 쪽보다 많으면 추적 목록 · 설정 · MVP 등급 이력이 뒤 쪽에 온다. 첫 쪽만 받고 열면 등급을 다시 묻는다.
it('동기화를 멈춘 채 계정을 알린 뒤 쪽 상한을 따로 주지 않고 끝까지 받는다. 올리지 않는다', async () => {
  const { deps, order } = setup({ queuedAt: 'Q', pulled: true, done: true })

  await pullAfterSignIn(deps)

  expect(order).toEqual(['hold', 'accounts', 'pulling', 'pull - all', PAGE, 'release'])
})

// 받기를 끝냈다는 표시(`pulled`)는 적지 않는다. 받기가 중간에 멈출 수 있어, 켜면 다음 동기화가 받기를 끝내지 않은 채 올린다. 적는
// 일을 맡지 않아 이 받기는 그 표시를 켤 수 없다.
it('처음 동기화가 받기를 끝내지 않았으면 넣기를 마친 시각을 넘긴다', async () => {
  const { deps, order } = setup({ queuedAt: 'Q', pulled: false, done: false })

  await pullAfterSignIn(deps)

  expect(order).toEqual(['hold', 'accounts', 'pulling', 'pull Q all', PAGE, 'release'])
})

// 넣기 전에 받으면 받은 줄까지 처음 올리기로 넣어 서버로 되돌린다.
it('처음 동기화가 기록을 넣지 않았으면 받지 않는다', async () => {
  const { deps, order } = setup(null)

  await pullAfterSignIn(deps)

  expect(order).toEqual(['hold', 'accounts', 'release'])
})

// 받다가 멈춘 채 앱을 열면 받지 않은 기록으로 판정한다. 사용자가 다시 시도하거나 닫을 때까지 진행 모달이 기다린다.
it('받기가 멈추거나 던지면 사용자를 기다리고, 다시 시도하면 이어 받고 닫으면 던지지 않고 멈춤을 푼다', async () => {
  const { deps, order } = setup({ queuedAt: 'Q', pulled: true, done: true }, ['stopped', 'throws'], ['retry', 'close'])

  await expect(pullAfterSignIn(deps)).resolves.toBeUndefined()

  expect(order).toEqual([
    'hold',
    'accounts',
    'pulling',
    'pull - all',
    PAGE,
    'failed retry',
    'pulling',
    'pull - all',
    PAGE,
    'failed close',
    'release',
  ])
})
