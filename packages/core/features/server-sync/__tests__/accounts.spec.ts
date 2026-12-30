// 기록을 보내기 전에 서버가 계정을 알게 하는 단계. 서버는 기록의 메이플 ID 가 보낸 신원이 쓸 수 있는 것이 아니면 거절한다.
// 1.1.0 서버에서 세션은 그 로그인에 등록한 부계정의 메이플 ID 까지 쓸 수 있어, 부계정 키의 신원으로 따로 알리지 않는다.
import { apiKeyHashHex } from '../../../lib/crypto/api-key-hash'
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
import { getServerAccounts, setServerAccounts, type ServerAccountsState } from '../../../storage/server-accounts'
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import type { NexonAuthConfig } from '../../../types/auth'
import { prepareServerAccounts, type PrepareAccountsDeps } from '../accounts'

const LOGIN: NexonAuthConfig = {
  login: { type: 'login', id: 'acc-login', session: 'S' },
  mainKeyId: null,
  apiKeys: [
    { type: 'key', id: 'acc-sub', label: '', value: '부-키', loginId: 'acc-login' },
    { type: 'key', id: 'acc-other', label: '', value: '남의-키', loginId: 'acc-다른-로그인' },
  ],
}

function depsOf(config: NexonAuthConfig | null, byAccount: Record<string, string[]>, state?: ServerAccountsState) {
  let saved: ServerAccountsState = state ?? { reported: null, registered: [] }
  const deps = {
    config: jest.fn(async () => config),
    mapleIdsByAccount: jest.fn(async () => new Map(Object.entries(byAccount))),
    getState: jest.fn(async () => structuredClone(saved)),
    setState: jest.fn(async (next: ServerAccountsState) => {
      saved = next
    }),
    report: jest.fn(async (_headers: Record<string, string>, ids: readonly string[]) => ({ outcome: 'sent' as const, mapleIds: [...ids] })),
    register: jest.fn(async () => 'registered' as const),
  } satisfies PrepareAccountsDeps
  return { deps, saved: () => saved }
}

const h = nexonIdHashHex

/** 로그인 없이 키 하나만 쓰는 설정 */
const KEY_ONLY: NexonAuthConfig = {
  login: null,
  mainKeyId: 'acc-main',
  apiKeys: [{ type: 'key', id: 'acc-main', label: '', value: '메인-키', loginId: null }],
}

/** 부계정 없이 로그인만 있는 설정 */
const loginOnly = (id: string, session: string): NexonAuthConfig => ({ login: { type: 'login', id, session }, mainKeyId: null, apiKeys: [] })

it('메인 신원으로 메인 계정의 메이플 ID 해시만 알리고, 서버가 돌려준 목록을 적는다', async () => {
  const { deps, saved } = depsOf(LOGIN, { 'acc-login': ['m1', 'm2'], 'acc-sub': ['m3'], 'acc-other': ['m9'] })

  await prepareServerAccounts(deps)

  expect(deps.report).toHaveBeenCalledTimes(1)
  expect(deps.report).toHaveBeenCalledWith({ Authorization: 'Bearer S' }, [h('m1'), h('m2')])
  expect(saved().reported?.mapleIds).toEqual([h('m1'), h('m2')])
})

it('같은 신원으로 서버가 이미 아는 메이플 ID 뿐이면 다시 알리지 않고, 하나라도 새로 생기면 알린다', async () => {
  const config = loginOnly('acc-login', 'S')
  const first = depsOf(config, { 'acc-login': ['m1', 'm2'] })
  await prepareServerAccounts(first.deps)

  const { deps } = depsOf(config, { 'acc-login': ['m2'] }, first.saved())
  await prepareServerAccounts(deps)
  expect(deps.report).not.toHaveBeenCalled()

  const { deps: again } = depsOf(config, { 'acc-login': ['m2', 'm4'] }, first.saved())
  await prepareServerAccounts(again)
  expect(again.report).toHaveBeenCalledWith({ Authorization: 'Bearer S' }, [h('m2'), h('m4')])
})

// 서버의 로그인 계정은 키의 계정과 다른 줄이다. 세션으로 알려야 서버가 두 줄을 합치고, 알리지 않으면 그 로그인의 기록을 모두 거절한다.
it('키로 알린 뒤 넥슨 로그인이 그 키의 계정 id 를 이어받으면 세션으로 다시 알린다', async () => {
  const byAccount = { 'acc-main': ['m1', 'm2'] }
  const byKey = depsOf(KEY_ONLY, byAccount)
  await prepareServerAccounts(byKey.deps)
  expect(byKey.deps.report).toHaveBeenCalledWith({ 'x-maple-id-hash': h('m1') }, [h('m1'), h('m2')])

  const { deps, saved } = depsOf(loginOnly('acc-main', 'S'), byAccount, byKey.saved())
  await prepareServerAccounts(deps)
  expect(deps.report).toHaveBeenCalledWith({ Authorization: 'Bearer S' }, [h('m1'), h('m2')])

  const { deps: next } = depsOf(loginOnly('acc-main', 'S'), byAccount, saved())
  await prepareServerAccounts(next)
  expect(next.report).not.toHaveBeenCalled()
})

it('다시 로그인해 세션이 바뀌면 메이플 ID 는 다시 알리고, 등록한 부계정 키는 다시 등록하지 않는다', async () => {
  const byAccount = { 'acc-login': ['m1'], 'acc-sub': ['m3'] }
  const before = depsOf(LOGIN, byAccount)
  await prepareServerAccounts(before.deps)

  const { deps } = depsOf({ ...LOGIN, login: { type: 'login', id: 'acc-login', session: 'S2' } }, byAccount, before.saved())
  await prepareServerAccounts(deps)

  expect(deps.report).toHaveBeenCalledWith({ Authorization: 'Bearer S2' }, [h('m1')])
  // 다시 등록하면 그사이 다른 기기가 해제한 부계정을 되살린다.
  expect(deps.register).not.toHaveBeenCalled()
})

it('넥슨 계정 id 마다 적은 옛 표시는 누구로 알렸는지 몰라 한 번 다시 알리고, 등록한 부계정 키는 그대로 읽는다', async () => {
  const preferences = installFakePreferences()
  await preferences.set(
    'serverAccounts',
    JSON.stringify({ reported: { 'acc-login': [h('m1')] }, registered: ['acc-login:' + apiKeyHashHex('부-키')] }),
  )
  const byAccount = { 'acc-login': ['m1'], 'acc-sub': ['m3'] }
  const { deps } = depsOf(LOGIN, byAccount)
  const stored = { ...deps, getState: getServerAccounts, setState: setServerAccounts }

  await prepareServerAccounts(stored)
  await prepareServerAccounts(stored)

  expect(deps.report).toHaveBeenCalledTimes(1)
  expect(deps.register).not.toHaveBeenCalled()
})

// 이 표시는 로그아웃해도 기기에 남는다. 세션 원문이 있으면 그 값으로 서버에 그 사람으로 요청할 수 있다.
it('세션 원문은 기기에 적지 않는다', async () => {
  const { deps, saved } = depsOf(loginOnly('acc-login', 'session-원문'), { 'acc-login': ['m1'] })

  await prepareServerAccounts(deps)

  expect(saved().reported).not.toBeNull()
  expect(JSON.stringify(saved())).not.toContain('session-원문')
})

it('알리기가 실패하면 적지 않아 다음 회차에 다시 알린다', async () => {
  const { deps, saved } = depsOf({ ...LOGIN, apiKeys: [] }, { 'acc-login': ['m1'] })
  deps.report.mockResolvedValueOnce({ outcome: 'no-response' } as never)

  await prepareServerAccounts(deps)

  expect(saved().reported).toBeNull()
})

// 연동 때 등록하지 못한 키와, 이 기능 전부터 로그인과 함께 남아 있던 키가 여기서 등록된다.
it('지금 로그인의 부계정 키를 세션으로 메이플 ID 해시만 실어 등록하고, 등록한 키는 로그인마다 적어 다시 보내지 않는다', async () => {
  const { deps, saved } = depsOf(LOGIN, { 'acc-sub': ['m3'], 'acc-other': ['m9'] })

  await prepareServerAccounts(deps)

  expect(deps.register).toHaveBeenCalledTimes(1)
  expect(deps.register).toHaveBeenCalledWith({ Authorization: 'Bearer S' }, [h('m3')])
  expect(saved().registered).toEqual(['acc-login:' + apiKeyHashHex('부-키')])

  const { deps: again } = depsOf(LOGIN, { 'acc-sub': ['m3'] }, saved())
  await prepareServerAccounts(again)
  expect(again.register).not.toHaveBeenCalled()
})

it('메이플 ID 를 아직 모르는 키는 미루고, 같은 넥슨 ID 거절은 적고, 그 밖의 거절과 실패는 적지 않는다', async () => {
  const noIds = depsOf(LOGIN, {})
  await prepareServerAccounts(noIds.deps)
  expect(noIds.deps.register).not.toHaveBeenCalled()

  const same = depsOf(LOGIN, { 'acc-sub': ['m3'] })
  same.deps.register.mockResolvedValueOnce('same_account' as never)
  await prepareServerAccounts(same.deps)
  expect(same.saved().registered).toEqual(['acc-login:' + apiKeyHashHex('부-키')])

  for (const result of ['registered_elsewhere', 'has_sub_accounts', 'login_is_sub_account', 'failed']) {
    const other = depsOf(LOGIN, { 'acc-sub': ['m3'] })
    other.deps.register.mockResolvedValueOnce(result as never)
    await prepareServerAccounts(other.deps)
    expect(other.saved().registered).toEqual([])
  }
})

// 무효가 된 키는 지우지 않고 계정 관리에 남는다. 그 키로는 더 부르지도 등록하지도 않는다.
it('무효 표시가 붙은 부계정 키는 등록하지 않는다', async () => {
  const config: NexonAuthConfig = {
    ...LOGIN,
    apiKeys: [{ type: 'key', id: 'acc-sub', label: '', value: '부-키', loginId: 'acc-login', invalid: { untrackedOcids: [] } }],
  }
  const { deps } = depsOf(config, { 'acc-login': ['m1'], 'acc-sub': ['m3'] })

  await prepareServerAccounts(deps)

  expect(deps.register).not.toHaveBeenCalled()
  expect(deps.report).toHaveBeenCalledTimes(1)
  expect(deps.report).toHaveBeenCalledWith({ Authorization: 'Bearer S' }, [h('m1')])
})

// 같은 키로 늘 같은 값을 보내야 서버가 넥슨 계정 줄을 새로 만들었다가 합치지 않는다.
it('로그인이 없으면 등록하지 않고, 메인 키의 계정을 그 메이플 ID 해시 신원으로 알린다', async () => {
  const { deps } = depsOf(KEY_ONLY, { 'acc-main': ['m2', 'm1'] })

  await prepareServerAccounts(deps)

  expect(deps.register).not.toHaveBeenCalled()
  expect(deps.report).toHaveBeenCalledWith({ 'x-maple-id-hash': h('m1') }, [h('m2'), h('m1')])
})
