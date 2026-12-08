/**
 * 휴대폰이 아직 처음 동기화를 하지 않은 기존 사용자의 웹 안내. 캐릭터 설정을 세우기 전에 서버에 묻고, 기다리면 안내 창을 세운다.
 *
 * 여기서 막는 사고는 넷이다. 기존 사용자가 새 사용자처럼 캐릭터를 다시 고르는 것, 서버에 묻지 못해 웹을 쓸 수 없는 것, 누르지 않은
 * 사용자에게 실패 안내를 띄우는 것, 받기 창과 안내 창을 겹쳐 세우는 것이다.
 */
import {
  askPhoneFirstSync,
  recheckPhoneFirstSync,
  resetPhoneFirstSyncGuide,
  startWithoutPhone,
  usePhoneFirstSyncGuideStore,
  type PhoneFirstSyncGuideDeps,
} from '../phone-first-sync-guide'

const HEADERS = { 'x-maple-id-hash': 'a'.repeat(64) }

type Answer = boolean | 'throws' | Promise<boolean>

function setup(answers: Answer[], options: { identity?: Record<string, string> | null; method?: 'nexon' | 'key' } = {}) {
  const order: string[] = []
  const deps: PhoneFirstSyncGuideDeps = {
    identity: jest.fn(async () => (options.identity === undefined ? HEADERS : options.identity)),
    ask: jest.fn(async (headers) => {
      order.push(`ask ${Object.keys(headers).join(',')}`)
      const answer = answers.shift() ?? true
      if (answer === 'throws') throw new Error('묻지 못했다')
      return answer
    }),
    method: jest.fn(async () => options.method ?? 'nexon'),
    beginPull: jest.fn((method) => {
      order.push(`begin ${method} ${view()}`)
    }),
    pull: jest.fn(async () => {
      order.push(`pull ${view()}`)
    }),
    endPull: jest.fn(() => {
      order.push('end')
    }),
    resolveStage: jest.fn(async () => {
      order.push('stage')
    }),
  }
  return { deps, order }
}

const view = () => usePhoneFirstSyncGuideStore.getState().view
const notYet = () => usePhoneFirstSyncGuideStore.getState().notYet

afterEach(() => resetPhoneFirstSyncGuide())

describe('캐릭터 설정을 세울 때', () => {
  // 캐릭터 설정을 먼저 세우면 답이 온 뒤 안내 창으로 바뀌며 번쩍인다.
  it('묻는 동안은 아무 창도 세우지 않고, 기다리면 안내 창을 세운다', async () => {
    let answer: (waiting: boolean) => void = () => {}
    const { deps } = setup([new Promise((resolve) => (answer = resolve))])

    const asked = askPhoneFirstSync(deps)
    const during = view()
    answer(true)
    await asked

    expect(during).toBe('asking')
    expect(view()).toBe('guide')
    expect(notYet()).toBe(false)
  })

  it.each<[string, Answer]>([
    ['기다리지 않으면', false],
    ['묻지 못하면', 'throws'],
  ])('%s 캐릭터 설정을 세운다', async (_name, answer) => {
    const { deps } = setup([answer])

    await askPhoneFirstSync(deps)

    expect(view()).toBe('characterSetup')
  })

  it('신원이 없으면 묻지 않고 캐릭터 설정을 세운다', async () => {
    const { deps, order } = setup([true], { identity: null })

    await askPhoneFirstSync(deps)

    expect(order).toEqual([])
    expect(view()).toBe('characterSetup')
  })

  // 창이 내려간 뒤(로그인 창을 열었거나 앱이 열렸다) 늦게 온 답이 다음에 세울 창을 정하면 묻지 않은 답으로 창이 선다.
  it('묻는 사이에 창을 내리면 늦게 온 답을 버린다', async () => {
    let answer: (waiting: boolean) => void = () => {}
    const { deps } = setup([new Promise((resolve) => (answer = resolve))])

    const asked = askPhoneFirstSync(deps)
    resetPhoneFirstSyncGuide()
    answer(true)
    await asked

    expect(view()).toBe('idle')
  })
})

describe('다시 확인', () => {
  it('누른 뒤 아직이거나 묻지 못하면 안쪽 안내를 띄우고 창을 둔다. 묻는 동안 단추가 대기한다', async () => {
    let answer: (waiting: boolean) => void = () => {}
    const { deps } = setup([true, new Promise((resolve) => (answer = resolve)), 'throws'])
    await askPhoneFirstSync(deps)

    const rechecked = recheckPhoneFirstSync('button', deps)
    const busy = usePhoneFirstSyncGuideStore.getState().checking
    answer(true)
    await rechecked
    const afterStill = [view(), notYet(), usePhoneFirstSyncGuideStore.getState().checking]
    usePhoneFirstSyncGuideStore.setState({ notYet: false })
    await recheckPhoneFirstSync('button', deps)

    expect(busy).toBe(true)
    expect(afterStill).toEqual(['guide', true, false])
    expect([view(), notYet()]).toEqual(['guide', true])
  })

  // 휴대폰을 보다가 탭으로 돌아온 사용자는 누르지 않았다. 아직이라는 안내가 뜨면 실패처럼 보인다.
  it('탭으로 돌아와 저절로 물은 답이 아직이거나 묻지 못하면 안쪽 안내를 띄우지 않는다', async () => {
    const { deps } = setup([true, true, 'throws'])
    await askPhoneFirstSync(deps)

    await recheckPhoneFirstSync('return', deps)
    await recheckPhoneFirstSync('return', deps)

    expect([view(), notYet()]).toEqual(['guide', false])
  })

  // 탭이 보이게 되는 것과 창이 포커스를 받는 것은 함께 온다.
  it('묻는 중에는 겹쳐 묻지 않는다', async () => {
    let answer: (waiting: boolean) => void = () => {}
    const { deps, order } = setup([true, new Promise((resolve) => (answer = resolve))])
    await askPhoneFirstSync(deps)

    const first = recheckPhoneFirstSync('return', deps)
    await recheckPhoneFirstSync('return', deps)
    await recheckPhoneFirstSync('button', deps)
    answer(true)
    await first

    expect(order.filter((step) => step.startsWith('ask'))).toHaveLength(2)
  })

  it('안내 창이 서 있지 않으면 묻지 않는다', async () => {
    const { deps, order } = setup([false, false])
    await askPhoneFirstSync(deps)

    await recheckPhoneFirstSync('return', deps)

    expect(order.filter((step) => step.startsWith('ask'))).toHaveLength(1)
  })
})

describe('올라온 뒤', () => {
  // 두 창을 겹치면 막이 두 겹이 된다. 이미 로그인했으므로 받기 창의 첫 줄은 다 된 채 선다.
  it.each(['nexon', 'key'] as const)('%s 는 안내 창을 내리고 받기 창을 띄워 받은 뒤 진입 단계를 다시 정하고 받기 창을 내린다', async (method) => {
    const { deps, order } = setup([true, false], { method })
    await askPhoneFirstSync(deps)

    await recheckPhoneFirstSync('return', deps)

    expect(order.slice(1)).toEqual(['ask x-maple-id-hash', `begin ${method} pulling`, 'pull pulling', 'stage', 'end'])
  })

  // 앱이 열리면 셸이 온보딩 창을 내린다. 받지 못하고 닫았거나 받은 목록이 비었으면 캐릭터 설정을 세우고 다시 묻지 않는다.
  it('진입 단계를 다시 정한 뒤에도 창이 서 있으면 캐릭터 설정을 세운다', async () => {
    const { deps } = setup([true, false])
    await askPhoneFirstSync(deps)

    await recheckPhoneFirstSync('button', deps)

    expect(view()).toBe('characterSetup')
  })

  it('받는 사이에 앱이 열려 창이 내려가면 다시 세우지 않는다', async () => {
    const { deps } = setup([true, false])
    deps.resolveStage = jest.fn(async () => resetPhoneFirstSyncGuide())
    await askPhoneFirstSync(deps)

    await recheckPhoneFirstSync('button', deps)

    expect(view()).toBe('idle')
    expect(deps.endPull).toHaveBeenCalled()
  })
})

// 휴대폰을 잃었거나 앱을 지운 사람이 나갈 길이다. 저장하지 않아 다시 열면 다시 묻는다.
it('휴대폰 없이 웹에서 시작하면 안쪽 안내를 걷고 캐릭터 설정을 세운다', async () => {
  const { deps } = setup([true, true])
  await askPhoneFirstSync(deps)
  await recheckPhoneFirstSync('button', deps)

  startWithoutPhone()

  expect([view(), notYet()]).toEqual(['characterSetup', false])
})
