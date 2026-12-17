/**
 * 로그인 뒤 받기의 진행 모달이 그리는 줄. 받기는 쪽마다 그 쪽에 실린 줄 수와 응답의 남은 줄 수를 알린다.
 *
 * 여기서 막는 사고는 셋이다. 쪽마다 전체가 다시 늘어 막대가 뒤로 가는 것, 함께 싣는 줄이 다시 와서 받은 수가 전체를 넘는 것, 받다가
 * 멈췄는데 사용자가 고르기 전에 앱이 열리는 것이다.
 */
import {
  beginSignInPull,
  closeSignInPull,
  endSignInPull,
  retrySignInPull,
  signInPullCountOf,
  signInPullPercentOf,
  signInPullReporter,
  signInPullRowsOf,
  useSignInPullStore,
} from '../sign-in-pull-progress'

afterEach(() => endSignInPull())

const rows = () => signInPullRowsOf(useSignInPullStore.getState()).map((row) => [row.label, row.status, row.detail])

it('넥슨 로그인은 첫 줄을 확인하는 동안 기록 묶음 넷을 대기로 두고, 받기를 시작하면 첫 줄을 다 된 채 둔다', () => {
  beginSignInPull('nexon')
  const checking = rows()
  signInPullReporter.pulling()

  expect(checking).toEqual([
    ['넥슨 로그인 확인', 'run', null],
    ['설정 · 캐릭터 · 스케줄', 'wait', '대기'],
    ['보스 수익', 'wait', '대기'],
    ['가계부 · 인벤토리', 'wait', '대기'],
    ['강화 기록', 'wait', '대기'],
  ])
  expect(rows()[0]).toEqual(['넥슨 로그인 확인', 'done', null])
})

it('API 키 로그인은 받기를 시작할 때 첫 줄을 다 된 채로 띄운다', () => {
  beginSignInPull('key')

  expect(rows()[0]).toEqual(['API 키 확인', 'done', null])
  expect(useSignInPullStore.getState().phase).toBe('pulling')
})

// 휴대폰의 처음 올리기를 기다린 웹은 이미 로그인한 채 받는다. 로그인 확인이 도는 것처럼 보이면 다시 로그인하는 줄로 읽힌다.
it('이미 로그인한 사람의 받기는 넥슨 로그인도 첫 줄을 다 된 채로 띄운다', () => {
  beginSignInPull('nexon', { signedIn: true })

  expect(rows()[0]).toEqual(['넥슨 로그인 확인', 'done', null])
  expect(useSignInPullStore.getState().phase).toBe('pulling')
})

// 전체는 그때까지 받은 줄에 그 응답의 남은 줄을 더한 값이다. 첫 응답에만 세면 사람의 기록을 비우고 다시 받을 때 다시 오는 줄이 빠진다.
it('묶음마다 표의 받은 줄과 전체 줄을 더해 보이고, 막대는 네 묶음의 전체 줄로 채운다', () => {
  beginSignInPull('nexon')
  signInPullReporter.pulling()
  signInPullReporter.page({
    delivered: { trackedCharacters: 2, bossDrops: 3 },
    remaining: { trackedCharacters: 2, mvpGradeHistory: 1, bossDrops: 5, enhancementSettledDays: 2 },
  })
  const first = rows()
  const firstCount = [signInPullCountOf(useSignInPullStore.getState()), signInPullPercentOf(useSignInPullStore.getState())]
  signInPullReporter.page({ delivered: { mvpGradeHistory: 1, bossDrops: 2 }, remaining: { mvpGradeHistory: 1, bossDrops: 2, enhancementSettledDays: 2 } })

  expect(first.slice(1)).toEqual([
    ['설정 · 캐릭터 · 스케줄', 'run', '2 / 3건'],
    ['보스 수익', 'run', '3 / 5건'],
    ['가계부 · 인벤토리', 'done', '0건'],
    ['강화 기록', 'wait', '대기'],
  ])
  expect(firstCount).toEqual([{ received: 5, total: 10 }, 50])
  expect(rows().slice(1)).toEqual([
    ['설정 · 캐릭터 · 스케줄', 'done', '3건'],
    ['보스 수익', 'done', '5건'],
    ['가계부 · 인벤토리', 'done', '0건'],
    ['강화 기록', 'wait', '대기'],
  ])
})

it('전체 줄을 알기 전에는 막대를 비워 두고, 함께 싣는 줄이 다시 와도 받은 수는 전체에서 멈춘다', () => {
  beginSignInPull('nexon')
  const before = [signInPullCountOf(useSignInPullStore.getState()), signInPullPercentOf(useSignInPullStore.getState())]
  signInPullReporter.pulling()
  signInPullReporter.page({ delivered: { bossProfitEntries: 4 }, remaining: { bossProfitEntries: 3 } })

  expect(before).toEqual([null, 0])
  expect(rows()[2]).toEqual(['보스 수익', 'done', '3건'])
  expect(signInPullPercentOf(useSignInPullStore.getState())).toBe(100)
})

it('멈추면 사용자가 다시 시도나 닫기를 고를 때까지 기다리고, 다시 시도는 받은 수를 둔 채 이어 그린다', async () => {
  beginSignInPull('nexon')
  signInPullReporter.pulling()
  signInPullReporter.page({ delivered: { bossDrops: 1 }, remaining: { bossDrops: 2 } })

  const firstChoice = signInPullReporter.failed()
  const failed = useSignInPullStore.getState().phase
  retrySignInPull()
  const retried = await firstChoice
  signInPullReporter.pulling()
  const secondChoice = signInPullReporter.failed()
  closeSignInPull()

  expect([failed, retried, await secondChoice]).toEqual(['failed', 'retry', 'close'])
  expect(rows()[2]).toEqual(['보스 수익', 'run', '1 / 2건'])
})
