/**
 * 로그인 뒤 받기의 진행 모달이 그리는 두 줄.
 *
 * 여기서 막는 사고는 둘이다. 이미 로그인한 사람에게 로그인 확인이 도는 것처럼 보이는 것, 받다가 멈췄는데 사용자가 고르기 전에 앱이
 * 열리는 것이다.
 */
import {
  beginSignInPull,
  closeSignInPull,
  endSignInPull,
  retrySignInPull,
  signInPullReporter,
  signInPullRowsOf,
  useSignInPullStore,
} from '../sign-in-pull-progress'

afterEach(() => endSignInPull())

const rows = () => signInPullRowsOf(useSignInPullStore.getState()).map((row) => [row.label, row.status])

it('넥슨 로그인은 첫 줄을 확인하는 동안 받기를 대기로 두고, 받기를 시작하면 첫 줄을 다 된 채 둔다', () => {
  beginSignInPull('nexon')
  const checking = rows()
  signInPullReporter.pulling()

  expect(checking).toEqual([
    ['넥슨 로그인 확인', 'run'],
    ['설정 · 캐릭터 · 스케줄', 'wait'],
  ])
  expect(rows()).toEqual([
    ['넥슨 로그인 확인', 'done'],
    ['설정 · 캐릭터 · 스케줄', 'run'],
  ])
})

// 휴대폰의 처음 올리기를 기다린 웹은 이미 로그인한 채 받는다. 로그인 확인이 도는 것처럼 보이면 다시 로그인하는 줄로 읽힌다.
it.each([
  ['API 키 로그인', 'key', undefined, 'API 키 확인'],
  ['이미 로그인한 사람의 받기', 'nexon', { signedIn: true }, '넥슨 로그인 확인'],
] as const)('%s은 첫 줄을 다 된 채로 띄운다', (_name, method, options, label) => {
  beginSignInPull(method, options)

  expect(rows()).toEqual([
    [label, 'done'],
    ['설정 · 캐릭터 · 스케줄', 'run'],
  ])
})

it('멈추면 사용자가 다시 시도나 닫기를 고를 때까지 기다린다', async () => {
  beginSignInPull('nexon')
  signInPullReporter.pulling()

  const firstChoice = signInPullReporter.failed()
  const failed = useSignInPullStore.getState().phase
  retrySignInPull()
  const retried = await firstChoice
  signInPullReporter.pulling()
  const secondChoice = signInPullReporter.failed()
  closeSignInPull()

  expect([failed, retried, await secondChoice]).toEqual(['failed', 'retry', 'close'])
})
