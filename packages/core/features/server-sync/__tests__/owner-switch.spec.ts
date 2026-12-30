/**
 * 로그인을 저장하기 전에 앞 사람의 기록을 가리는 주인 바꾸기. 기기에는 지금 로그인한 사람의 기록만 둔다.
 *
 * 여기서 막는 사고는 셋이다. 앞 사람의 올리지 못한 기록을 말없이 지우는 것, 같은 사람의 기록을 앞 사람의 것으로 지우는 것, 앞 사람의
 * 기록이 새 사람의 화면에 그려지는 것이다.
 */
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
import type { FirstServerSync } from '../../../storage/server-sync-first'
import type { ServerSyncRecordOwner } from '../../../storage/server-sync-owners'
import { switchServerSyncOwner, type OwnerSwitchDeps } from '../owner-switch'
import { ownerTurn, writeForOwner } from '../owner-turn'

const h = nexonIdHashHex
const DONE: FirstServerSync = { queuedAt: '2026-11-24T00:00:00.000Z', pulled: true, done: true }

interface Setup {
  first?: FirstServerSync | null
  previous: string[]
  queue?: [string, string, ServerSyncRecordOwner][]
  device?: string[]
  subKeys?: string[]
  discard?: boolean
  /** 앞 사람의 기록을 비운 뒤 나눠 받는 기록이 한 줄도 없으면 참 */
  empty?: boolean
}

function setup(options: Setup) {
  const order: string[] = []
  const owners = new Map((options.queue ?? []).map(([, recordId, owner]) => [recordId, owner]))
  const save = jest.fn(async () => {
    order.push('save')
  })
  const deps: OwnerSwitchDeps = {
    getFirstSync: jest.fn(async () => (options.first === undefined ? DONE : options.first)),
    enqueueAll: jest.fn(async () => {
      order.push('enqueue')
    }),
    queue: jest.fn(async () => {
      order.push('queue')
      return (options.queue ?? []).map(([recordType, recordId]) => ({ recordType, recordId }))
    }),
    ownerOf: jest.fn(async (_table: string, recordId: string): Promise<ServerSyncRecordOwner> => owners.get(recordId) ?? { kind: 'unknown' }),
    previousMapleIds: jest.fn(async () => options.previous),
    loginSubKeyMapleIds: jest.fn(async () => options.subKeys ?? []),
    deviceMapleIds: jest.fn(async () => options.device ?? []),
    ask: jest.fn(async (count: number) => {
      order.push(`ask ${count}`)
      return options.discard ?? true
    }),
    discard: jest.fn(async (entries) => {
      order.push(`discard ${entries.map((one: { recordId: string }) => one.recordId).join(',')}`)
    }),
    forgetOwners: jest.fn(async (owners) => {
      order.push(`forget ${JSON.stringify(owners)}`)
    }),
    markSignIn: jest.fn(async (previous: readonly string[]) => {
      order.push(`mark ${previous.join(',')}`)
    }),
    resetPersonCursor: jest.fn(async () => {
      order.push('reset person cursor')
    }),
    hasNoRecords: jest.fn(async () => options.empty ?? false),
    startScope: jest.fn(async () => {
      order.push('start scope')
    }),
    afterRecordsChanged: jest.fn(() => {
      order.push('refresh')
    }),
  }
  return { deps, order, save }
}

it('같은 사람이면 묻지 않고, 새 계정에 없는 메이플 ID 의 기록만 비운 뒤 저장하고 첫 받기를 표시한다', async () => {
  const { deps, order, save } = setup({
    previous: [h('maple-1')],
    queue: [
      ['bossProfitEntries', 'entry-1', { kind: 'mapleId', mapleId: 'maple-1' }],
      ['partyAppointments', 'appointment-1', { kind: 'person' }],
      ['cashbookEntries', 'cash-gone', { kind: 'unknown' }],
      ['cashbookEntries', 'cash-marked', { kind: 'mapleId', mapleId: '#hash-sub' }],
    ],
    device: ['maple-1', 'maple-old', '#hash-sub'],
  })

  expect(await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, save, deps)).toBe(true)

  // `#` 메이플 ID 는 다른 기기에서 등록한 부계정일 수 있어 같은 사람이면 서버의 목록을 기다린다.
  expect(order).toEqual([
    'queue',
    `forget ${JSON.stringify({ mapleIds: ['maple-old'], person: false, anotherPerson: false })}`,
    'refresh',
    'save',
    `mark ${h('maple-1')}`,
  ])
  expect(deps.ask).not.toHaveBeenCalled()
})

it('다른 사람이면 앞 사람의 대기 줄 수로 묻고, 버리면 그 줄을 버리고 앞 사람의 기록을 비운 뒤 저장한다', async () => {
  const { deps, order, save } = setup({
    previous: [h('maple-old')],
    queue: [
      ['bossProfitEntries', 'entry-old', { kind: 'mapleId', mapleId: 'maple-old' }],
      ['bossProfitEntries', 'entry-new', { kind: 'mapleId', mapleId: 'maple-new' }],
      ['partyAppointments', 'appointment-1', { kind: 'person' }],
      ['cashbookEntries', 'cash-gone', { kind: 'unknown' }],
      ['cashbookEntries', 'cash-marked', { kind: 'mapleId', mapleId: '#hash-x' }],
    ],
    device: ['maple-old', 'maple-new', '#hash-x'],
  })

  expect(await switchServerSyncOwner({ mapleIds: ['maple-new'], login: false, fresh: false }, save, deps)).toBe(true)

  expect(order).toEqual([
    'queue',
    'ask 4',
    'discard entry-old,appointment-1,cash-gone,cash-marked',
    // `#` 로 적은 캐릭터의 기록과 맞추는 설정도 앞 사람의 것이다. 메모리의 설정도 다시 읽게 한다.
    `forget ${JSON.stringify({ mapleIds: ['maple-old', '#hash-x'], person: true, anotherPerson: true })}`,
    'refresh',
    'save',
    `mark ${h('maple-old')}`,
  ])
})

// 남은 기록은 앞 계정으로 다시 로그인하면 올라간다.
it('`그만두기` 면 아무것도 버리거나 비우지 않고 저장하지 않는다', async () => {
  const { deps, order, save } = setup({
    previous: [h('maple-old')],
    queue: [['bossProfitEntries', 'entry-old', { kind: 'mapleId', mapleId: 'maple-old' }]],
    device: ['maple-old'],
    discard: false,
  })

  expect(await switchServerSyncOwner({ mapleIds: ['maple-new'], login: false, fresh: false }, save, deps)).toBe(false)

  expect(order).toEqual(['queue', 'ask 1'])
})

it('같은 사람이어도 새 계정에 없는 메이플 ID 의 대기 줄은 앞 사람의 것으로 묻는다', async () => {
  const { deps, save } = setup({
    previous: [h('maple-1')],
    queue: [['bossProfitEntries', 'entry-9', { kind: 'mapleId', mapleId: 'maple-9' }]],
  })

  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, save, deps)

  expect(deps.ask).toHaveBeenCalledWith(1)
})

// 같은 넥슨 ID 로 다시 로그인하면 그 로그인에 귀속된 부계정 키가 다시 이어진다.
it('넥슨 로그인은 그 로그인에 귀속된 부계정 키의 메이플 ID 를 새 계정에 더한다', async () => {
  const { deps, save } = setup({
    previous: [h('maple-1')],
    queue: [['bossProfitEntries', 'entry-sub', { kind: 'mapleId', mapleId: 'maple-sub' }]],
    device: ['maple-1', 'maple-sub'],
    subKeys: ['maple-sub'],
  })

  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: true, fresh: false }, save, deps)

  expect(deps.loginSubKeyMapleIds).toHaveBeenCalledWith(['maple-1'])
  expect(deps.ask).not.toHaveBeenCalled()
  expect(deps.forgetOwners).not.toHaveBeenCalled()
})

it('API 키 로그인은 부계정 키를 보지 않는다', async () => {
  const { deps, save } = setup({ previous: [] })

  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, save, deps)

  expect(deps.loginSubKeyMapleIds).not.toHaveBeenCalled()
})

// 로그아웃한 채 1.1.0 으로 올린 기기는 기록이 대기 표에 없어 앞 사람의 올리지 못한 기록을 물을 수 없다.
it('처음 동기화가 기록을 넣지 않았으면 대기 표를 읽기 전에 넣는다', async () => {
  const { deps, order, save } = setup({ first: null, previous: [] })

  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, save, deps)

  expect(order.slice(0, 2)).toEqual(['enqueue', 'queue'])
})

// 아는 것 없이 비우면 같은 사람의 기록을 잃는다.
it('앞 계정의 메이플 ID 를 모르면 같은 사람으로 본다', async () => {
  const { deps, save } = setup({
    previous: [],
    queue: [['partyAppointments', 'appointment-1', { kind: 'person' }]],
    device: ['#hash-x'],
  })

  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, save, deps)

  expect(deps.ask).not.toHaveBeenCalled()
  expect(deps.forgetOwners).not.toHaveBeenCalled()
})

// 번호가 이어지면 서버가 번호 뒤의 줄만 주어, 비운 추적 목록이 다시 오지 않는다.
it('로그인 화면의 로그인은 같은 사람이어도 사람의 번호를 지운다. 메인 키 바꾸기는 지우지 않는다', async () => {
  const fresh = setup({ previous: [h('maple-1')] })
  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: true }, fresh.save, fresh.deps)
  expect(fresh.order).toEqual(['queue', 'reset person cursor', 'save', `mark ${h('maple-1')}`])

  const replaced = setup({ previous: [h('maple-1')] })
  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: false }, replaced.save, replaced.deps)
  expect(replaced.deps.resetPersonCursor).not.toHaveBeenCalled()
})

// 비우기 전에 보면 앞 사람의 기록 때문에 새 사람의 기록을 모두 받는다.
it('앞 사람의 기록을 비운 뒤 기록이 한 줄도 없는 기기만 저장하기 전에 받은 범위를 이번 주로 적는다', async () => {
  const empty = setup({ previous: [h('maple-old')], device: ['maple-old'], empty: true })
  await switchServerSyncOwner({ mapleIds: ['maple-new'], login: false, fresh: true }, empty.save, empty.deps)
  expect(empty.order.slice(1)).toEqual([
    `forget ${JSON.stringify({ mapleIds: ['maple-old'], person: true, anotherPerson: true })}`,
    'start scope',
    'refresh',
    'save',
    `mark ${h('maple-old')}`,
  ])

  const kept = setup({ previous: [h('maple-1')], device: ['maple-1'], empty: false })
  await switchServerSyncOwner({ mapleIds: ['maple-1'], login: false, fresh: true }, kept.save, kept.deps)
  expect(kept.deps.startScope).not.toHaveBeenCalled()
})

// 비운 뒤에 앞 사람의 기록이 들어오면 새 사람의 기록과 섞인다.
it('앞 사람의 기록을 넣는 중이면 다 넣기를 기다린 뒤 비운다', async () => {
  const { deps, order, save } = setup({ previous: [h('maple-old')], device: ['maple-old'] })
  let finish = (): void => undefined
  const writing = writeForOwner(ownerTurn(), async () => {
    await new Promise<void>((resolve) => (finish = resolve))
    order.push('written')
  })

  const switching = switchServerSyncOwner({ mapleIds: ['maple-new'], login: false, fresh: false }, save, deps)
  await new Promise((resolve) => setImmediate(resolve))
  finish()
  await Promise.all([writing, switching])

  expect(order.map((one) => one.split(' ')[0])).toEqual(['queue', 'written', 'forget', 'refresh', 'save', 'mark'])
})
