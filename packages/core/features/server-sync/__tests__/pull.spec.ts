/**
 * 번호를 보내 받고, 받은 줄을 넣은 뒤 번호를 갈아 끼우는 받기.
 *
 * 여기서 막는 사고는 넷이다. 넣기 전에 번호를 적어 앱이 꺼지면 그 줄을 영영 놓치는 것, 서버가 같은 쪽을 계속 주면 끝나지 않는 것,
 * 180일 넘게 받지 않은 기기가 서버가 지운 표식을 놓친 채 지운 기록을 계속 보이는 것, 놓치지 않은 주인을 비우고 다시 받기를
 * 되풀이하는 것이다.
 */
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
import type { RecordScope } from '../../../lib/record-scope'
import type { SyncPullCursors, SyncPullOutcome, SyncPullResponse } from '../../../server/sync'
import type { ServerSyncCursors } from '../../../storage/server-sync-cursors'
import type { PulledRecord } from '../../../storage/server-sync-pull'
import type { ServerSyncTable } from '../../../storage/server-sync-queue'
import type { ServerSyncSkippedMapleIds } from '../../../storage/server-sync-skipped'
import { pullServerSync, type PullDeps } from '../pull'

const HEADERS = { 'x-maple-id-hash': 'h' }
const MAPLE = 'maple-1'
const MAPLE_HASH = nexonIdHashHex(MAPLE)
const OTHER_HASH = 'e'.repeat(64)
const AT = '2026-11-23T00:00:00.000Z'

function response(patch: Partial<SyncPullResponse> = {}): SyncPullResponse {
  return {
    mapleIds: [MAPLE_HASH],
    cursors: { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 10 } },
    purgedChangeSeq: null,
    hasMore: false,
    records: {},
    ...patch,
  }
}

const answered = (one: SyncPullResponse): SyncPullOutcome => ({ outcome: 'answered', response: one })

/** 적어 둔 번호. 지운 번호를 빼면 null 이다. */
type Stored = Omit<ServerSyncCursors, 'purgedChangeSeq'> & { purgedChangeSeq?: number | null }

function setup(
  outcomes: SyncPullOutcome[],
  stored: Stored = { nexonAccount: null, mapleIds: {} },
  signIn: { previousMapleIds: string[] } | null = null,
  device: string[] = [],
  keyless: { skipped?: ServerSyncSkippedMapleIds; cleared?: boolean; usable?: string[] } = {},
  scope: RecordScope | null = null,
) {
  let cursors: ServerSyncCursors = { purgedChangeSeq: null, ...stored }
  let signedIn = signIn
  let skipped: ServerSyncSkippedMapleIds = { ...keyless.skipped }
  let cleared = keyless.cleared ?? true
  const events: string[] = []
  const sent: SyncPullCursors[] = []
  const deps: PullDeps = {
    identity: jest.fn(async () => HEADERS),
    getCursors: jest.fn(async () => cursors),
    setCursors: jest.fn(async (next: ServerSyncCursors) => {
      events.push(`cursors ${JSON.stringify(next)}`)
      cursors = next
    }),
    getScope: jest.fn(async () => scope),
    pull: jest.fn(async (_headers: Record<string, string>, request: SyncPullCursors) => {
      sent.push(request)
      const next = outcomes.shift()
      if (next === undefined) throw new Error('요청이 더 나갔다')
      return next
    }),
    lookup: jest.fn(async () => ({
      ocids: new Map([[nexonIdHashHex('ocid-1'), 'ocid-1']]),
      mapleIds: new Map([[MAPLE_HASH, MAPLE]]),
      nexonAccountIds: new Map([[MAPLE, 'nexon-account-1']]),
    })),
    applyRecords: jest.fn(async (records: readonly PulledRecord[]) =>
      records.map((record) => {
        if (record.table === 'enhancementSettledDays') {
          events.push(`settled ${record.fromDate}..${record.toDate}`)
          return true
        }
        events.push(`sqlite ${record.table} ${record.id}`)
        // 기기 표의 CHECK 에 걸린 줄과 대기 중인 줄이다.
        return record.id !== 'broken' && record.id !== 'queued'
      }),
    ),
    applyPreferences: jest.fn(async (records) => {
      events.push(`preferences ${records.map((one: { table: string }) => one.table).join(',')}`)
    }),
    clearOwners: jest.fn(async (owners) => {
      events.push(`clear ${JSON.stringify(owners)}`)
    }),
    replaceMatched: jest.fn(async () => {
      events.push('replace matched')
      return new Set<ServerSyncTable>()
    }),
    forgetReleasedSubAccounts: jest.fn(async (hashes: ReadonlySet<string>) => {
      events.push(`released ${[...hashes].join(',')}`)
    }),
    forgetMapleIds: jest.fn(async (hashes: readonly string[]) => {
      events.push(`forget ${hashes.join(',')}`)
    }),
    getSignIn: jest.fn(async () => signedIn),
    clearSignIn: jest.fn(async () => {
      events.push('sign-in cleared')
      signedIn = null
    }),
    deviceMapleIds: jest.fn(async () => device),
    afterRecordsChanged: jest.fn(),
    getSkipped: jest.fn(async () => ({ ...skipped })),
    setSkipped: jest.fn(async (next: ServerSyncSkippedMapleIds) => {
      events.push(`skipped ${JSON.stringify(next)}`)
      skipped = next
    }),
    usableMapleIdHashes: jest.fn(async () => new Set(keyless.usable ?? [])),
    isUnmatchedCleared: jest.fn(async () => cleared),
    markUnmatchedCleared: jest.fn(async () => {
      cleared = true
    }),
    isPartiesRepulled: jest.fn(async () => true),
    markPartiesRepulled: jest.fn(async () => undefined),
  }
  return { deps, events, sent, current: () => cursors, skipped: () => skipped }
}

it('신원이 없으면 받지 않는다', async () => {
  const { deps } = setup([])
  ;(deps.identity as jest.Mock).mockResolvedValue(null)

  const summary = await pullServerSync({}, deps)

  expect(deps.pull).not.toHaveBeenCalled()
  // 처음 동기화는 끝까지 받았을 때만 올린다. 신원이 없어 받지 않은 것을 끝까지 받은 것으로 읽으면 받기 없이 올린다.
  expect(summary.finished).toBe(false)
})

// 파티 표를 모르던 버전은 그 줄을 버리면서 번호는 올렸다. 지우지 않으면 다른 기기에서 먼저 등록한 파티가 오지 않는다.
it('파티 표를 처음 아는 받기는 사람의 번호만 비우고 한 번만 그렇게 한다', async () => {
  const stored = { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5 } }
  const { deps, sent } = setup([answered(response()), answered(response())], stored)
  ;(deps.isPartiesRepulled as jest.Mock).mockResolvedValueOnce(false)

  await pullServerSync({}, deps)

  expect(sent[0]).toEqual({ nexonAccount: null, mapleIds: { [MAPLE_HASH]: 5 } })
  expect(deps.markPartiesRepulled).toHaveBeenCalledTimes(1)

  await pullServerSync({}, deps)
  expect(deps.markPartiesRepulled).toHaveBeenCalledTimes(1)
})

it('기억한 번호를 보내고, 받은 줄을 표 차례로 다 넣은 뒤에 응답의 번호를 적는다', async () => {
  const stored = { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5 } }
  const { deps, events, sent, current } = setup(
    [
      answered(
        response({
          records: {
            bossDrops: [{ id: 'drop-1', profitEntryId: 'entry-1', deletedAt: null }],
            bossProfitEntries: [{ id: 'entry-1', ocid: nexonIdHashHex('ocid-1'), deletedAt: null }],
            enhancementSettledDays: [{ mapleId: MAPLE_HASH, apiType: 'cube', fromDate: '2026-11-19', toDate: '2026-11-20' }],
            mapleIdNames: [{ mapleId: MAPLE_HASH, name: '본캐' }],
          },
        }),
      ),
    ],
    stored,
  )

  const summary = await pullServerSync({}, deps)

  expect(sent).toEqual([stored])
  expect(events).toEqual([
    'replace matched',
    'sqlite bossProfitEntries entry-1',
    'sqlite bossDrops drop-1',
    'settled 2026-11-19..2026-11-20',
    'preferences mapleIdNames',
    `cursors ${JSON.stringify({ nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 10 }, purgedChangeSeq: null })}`,
  ])
  expect(current()).toEqual({ ...response().cursors, purgedChangeSeq: null })
  expect(summary).toMatchObject({ applied: 4, skipped: 0, stopped: false, finished: true })
  // 한 쪽의 SQLite 줄은 트랜잭션 하나로 넣도록 한 번에 넘긴다.
  expect(deps.applyRecords).toHaveBeenCalledTimes(1)
  expect(deps.afterRecordsChanged).toHaveBeenCalledWith(
    new Set(['bossProfitEntries', 'bossDrops', 'enhancementSettledDays', 'mapleIdNames']),
  )
})

// 기기가 받아서 버리면 받는 양이 줄지 않는다. 늘 받는 표는 범위와 상관없이 바뀐 것을 받아야 한다.
it('일부만 받은 기기는 쪽마다 받은 범위를 싣고, 전부 받은 기기는 싣지 않는다', async () => {
  const scope: RecordScope = { from: '2026-12-24', weeks: ['2026-11-26'], whole: ['drops'] }
  const pages = () => [
    answered(response({ hasMore: true })),
    answered(response({ cursors: { nexonAccount: { id: 'account-1', changeSeq: 11 }, mapleIds: { [MAPLE_HASH]: 11 } } })),
  ]
  const partial = setup(pages(), undefined, null, [], {}, scope)
  const full = setup(pages())

  await pullServerSync({}, partial.deps)
  await pullServerSync({}, full.deps)

  const scopes = (deps: PullDeps) => (deps.pull as jest.Mock).mock.calls.map((call) => call[2].scope)
  expect(scopes(partial.deps)).toEqual([
    { base: true, ...scope },
    { base: true, ...scope },
  ])
  expect(scopes(full.deps)).toEqual([undefined, undefined])
})

// 한 줄 때문에 받기가 멈추면 번호가 오르지 않아 같은 줄에서 계속 멈춘다.
// 옛 범위의 응답에는 그 주의 바뀐 줄이 빠져 있다. 번호를 올리면 그 줄은 다시 오지 않는다.
it('받는 사이에 받은 범위가 바뀌었으면 그 응답을 버리고 바뀐 범위로 다시 받는다', async () => {
  const before: RecordScope = { from: '2026-12-24', weeks: [], whole: [] }
  const after: RecordScope = { ...before, weeks: ['2026-11-19'] }
  const { deps, events, sent } = setup([
    answered(response({ records: { bossProfitEntries: [{ id: 'old', deletedAt: null }] } })),
    answered(response()),
  ])
  let scope = before
  deps.getScope = async () => scope
  const answer = deps.pull
  const scopes: unknown[] = []
  deps.pull = async (headers, cursors, options) => {
    scopes.push(options.scope)
    scope = after
    return answer(headers, cursors, options)
  }

  expect(await pullServerSync({}, deps)).toMatchObject({ pages: 1, finished: true })

  expect(scopes).toEqual([{ base: true, ...before }, { base: true, ...after }])
  expect(sent[1]).toEqual(sent[0])
  expect(events.filter((one) => one.startsWith('sqlite'))).toEqual([])
})

it('넣지 못한 줄과 대기 중이라 건너뛴 줄은 세고 나머지를 넣은 뒤 번호를 적는다', async () => {
  const { deps, current } = setup([
    answered(
      response({
        records: {
          bossSplitSettings: [{ id: 'broken' }, { id: 'queued' }, { id: 'split-1' }],
          trackedCharacters: [{ ocid: OTHER_HASH, sortOrder: 0, isRepresentative: true }],
        },
      }),
    ),
  ])

  const summary = await pullServerSync({}, deps)

  expect(summary).toMatchObject({ applied: 1, skipped: 3 })
  expect(current()).toEqual({ ...response().cursors, purgedChangeSeq: null })
  expect(deps.applyPreferences).not.toHaveBeenCalled()
})

// 처음 동기화의 받기만 id 없는 Preferences 기록의 서버 값을 남긴다. 짝이 없는 대표를 모르면 기기 쪽 대표가 올라가 서버가 그 대표를 내린다.
it('처음 동기화의 받기는 넣기를 마친 시각과 서버 대표가 짝이 없는 캐릭터인지를 Preferences 넣기에 넘긴다', async () => {
  const records = {
    trackedCharacters: [
      { ocid: OTHER_HASH, sortOrder: 0, isRepresentative: true, deletedAt: null },
      { ocid: nexonIdHashHex('ocid-1'), sortOrder: 1, isRepresentative: false, deletedAt: null },
    ],
  }
  const first = setup([answered(response({ records }))])
  await pullServerSync({ firstQueuedAt: 'Q' }, first.deps)
  expect(first.deps.applyPreferences).toHaveBeenCalledWith(
    [expect.objectContaining({ table: 'trackedCharacters', ocid: 'ocid-1' })],
    { firstQueuedAt: 'Q', unpairedRepresentative: true },
  )

  const later = setup([answered(response({ records }))])
  await pullServerSync({}, later.deps)
  expect(later.deps.applyPreferences).toHaveBeenCalledWith([expect.objectContaining({ ocid: 'ocid-1' })], {
    firstQueuedAt: undefined,
    unpairedRepresentative: false,
  })
})

it('`hasMore` 가 꺼질 때까지 이어 받고 화면은 끝에 한 번 다시 읽는다', async () => {
  const first = response({
    hasMore: true,
    cursors: { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 4 } },
    records: { mvpGradeHistory: [{ id: 'mvp-1', mapleId: MAPLE_HASH }] },
  })
  const { deps, sent } = setup([answered(first), answered(response({ records: { rememberedLevels: [{ id: 'level-1' }] } }))])

  const summary = await pullServerSync({}, deps)

  expect(sent[1]).toEqual(first.cursors)
  expect(summary.pages).toBe(2)
  expect(deps.afterRecordsChanged).toHaveBeenCalledTimes(1)
  expect(deps.afterRecordsChanged).toHaveBeenCalledWith(new Set(['mvpGradeHistory', 'rememberedLevels']))
})

// 서버가 같은 쪽을 계속 주면 받기가 끝나지 않는다.
it('`hasMore` 인데 번호가 그대로면 멈춘다', async () => {
  const stuck = response({ hasMore: true })
  const { deps } = setup([answered(stuck), answered(stuck), answered(stuck)])

  const summary = await pullServerSync({}, deps)

  expect(deps.pull).toHaveBeenCalledTimes(2)
  expect(summary).toMatchObject({ stopped: true, finished: false })
})

it('응답이 없거나 요청 전체가 거절되면 번호를 두고 멈춘다', async () => {
  for (const outcome of [{ outcome: 'no-response' } as const, { outcome: 'refused', status: 401 } as const]) {
    const { deps } = setup([outcome])

    const summary = await pullServerSync({}, deps)

    expect(summary).toMatchObject({ stopped: true, finished: false })
    expect(deps.setCursors).not.toHaveBeenCalled()
  }
})

// 표식을 놓치는 것은 표식이 선 줄이 180일 뒤 실제로 지워질 때뿐이다. 남은 표식과 견주면 줄이 많은 주인이 비우고 다시 받기를 끝없이
// 되풀이한다(2026-11-24 심사용 서버에서 재현).
describe('180일 뒤 지우기가 지운 번호', () => {
  const page = (mapleIdSeq: number, patch: Partial<SyncPullResponse> = {}): SyncPullResponse =>
    response({ hasMore: true, cursors: { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: mapleIdSeq } }, ...patch })

  it('줄이 많은 주인을 쪽으로 받을 때 쪽의 번호가 남은 표식이나 지운 번호보다 작아도 비우지 않고 끝까지 받는다', async () => {
    const pages = (purgedChangeSeq: number | null): SyncPullOutcome[] => [
      answered(page(500, { purgedChangeSeq, records: { rememberedLevels: [{ id: 'level-1' }] } })),
      answered(page(1000, { purgedChangeSeq, records: { mvpGradeHistory: [{ id: 'mvp-1', mapleId: MAPLE_HASH }] } })),
      answered(response({ purgedChangeSeq, cursors: { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 2000 } } })),
    ]
    // 재현한 상태다. 서버에 오늘 생긴 표식(번호 1828)만 있고 지운 줄이 없다. 쪽의 번호 500 · 1000 은 그 표식보다 작다.
    const fresh = setup(pages(null))
    const summary = await pullServerSync({}, fresh.deps)
    expect(fresh.deps.clearOwners).not.toHaveBeenCalled()
    expect(fresh.deps.pull).toHaveBeenCalledTimes(3)
    expect(summary).toMatchObject({ applied: 2, finished: true })
    expect(fresh.current()).toEqual({ nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 2000 }, purgedChangeSeq: null })

    // 앞서 지운 번호 700 을 이미 적은 기기가 처음 보는 메이플 ID 를 0 부터 받는다. 쪽의 번호 500 은 700 보다 작다.
    const known = setup(pages(700), { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: {}, purgedChangeSeq: 700 })
    await pullServerSync({}, known.deps)
    expect(known.deps.clearOwners).not.toHaveBeenCalled()
    expect(known.deps.pull).toHaveBeenCalledTimes(3)
    expect(known.current().purgedChangeSeq).toBe(700)
  })

  it('지운 번호가 바뀌면 그보다 작은 주인을 한 번만 비우고, 0 부터 다시 받는 쪽에서는 다시 비우지 않는다', async () => {
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 2500 }, mapleIds: { [MAPLE_HASH]: 300, [OTHER_HASH]: 0 }, purgedChangeSeq: 100 }
    const { deps, events, sent, current } = setup(
      [
        answered(response({ mapleIds: [MAPLE_HASH, OTHER_HASH], purgedChangeSeq: 1000, records: { mvpGradeHistory: [{ id: 'mvp-old', mapleId: MAPLE_HASH }] } })),
        answered(page(500, { mapleIds: [MAPLE_HASH, OTHER_HASH], purgedChangeSeq: 1000, records: { mvpGradeHistory: [{ id: 'mvp-1', mapleId: MAPLE_HASH }] } })),
        answered(response({ mapleIds: [MAPLE_HASH, OTHER_HASH], purgedChangeSeq: 1000, cursors: { nexonAccount: { id: 'account-1', changeSeq: 2600 }, mapleIds: { [MAPLE_HASH]: 2600, [OTHER_HASH]: 2600 } } })),
      ],
      stored,
    )

    await pullServerSync({}, deps)

    // 번호가 0 인 주인은 받은 적이 없어 놓친 지우기가 없다. 번호가 지운 번호보다 큰 사람도 놓치지 않았다.
    expect(deps.clearOwners).toHaveBeenCalledTimes(1)
    expect(events[1]).toBe(`clear ${JSON.stringify({ mapleIds: [MAPLE], person: false })}`)
    expect(sent.map((one) => one.mapleIds[MAPLE_HASH])).toEqual([300, 0, 500])
    expect(events).not.toContain('sqlite mvpGradeHistory mvp-old')
    expect(events).toContain('sqlite mvpGradeHistory mvp-1')
    expect(current().purgedChangeSeq).toBe(1000)
  })

  it('다음 동기화도 지운 번호가 적은 값과 같으면, 다 받지 못한 주인의 번호가 그보다 작아도 비우지 않는다', async () => {
    // 앞 동기화가 비운 뒤 0 부터 다시 받다 한 쪽에서 멈췄다.
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 500 }, purgedChangeSeq: 1000 }
    const { deps, sent } = setup([answered(response({ purgedChangeSeq: 1000 }))], stored)

    const summary = await pullServerSync({}, deps)

    expect(deps.clearOwners).not.toHaveBeenCalled()
    expect(sent).toEqual([{ nexonAccount: stored.nexonAccount, mapleIds: stored.mapleIds }])
    expect(summary.finished).toBe(true)
  })

  it('사람의 번호도 같은 규칙이다. 넥슨 계정 줄이 바뀐 번호는 서버가 0 으로 봐 비우지 않는다', async () => {
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 5 }, mapleIds: { [MAPLE_HASH]: 50 }, purgedChangeSeq: 3 }
    const { deps, sent, current } = setup([answered(response({ purgedChangeSeq: 20 })), answered(response({ purgedChangeSeq: 20 }))], stored)

    await pullServerSync({}, deps)

    expect(deps.clearOwners).toHaveBeenCalledWith({ mapleIds: [], person: true })
    expect(sent[1]).toEqual({ nexonAccount: null, mapleIds: { [MAPLE_HASH]: 50 } })
    expect(current().purgedChangeSeq).toBe(20)

    const moved = setup(
      [answered(response({ purgedChangeSeq: 20, cursors: { nexonAccount: { id: 'account-2', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 60 } } }))],
      stored,
    )
    await pullServerSync({}, moved.deps)
    expect(moved.deps.clearOwners).not.toHaveBeenCalled()
  })

  // 이 칸이 생기기 전에 적은 번호는 지운 번호가 없다. 값이 실린 첫 응답에서 한 번 견준다.
  it('적은 값이 없으면 null 로 보고 견주며, 짝이 없는 메이플 ID 는 `#` 를 붙인 해시로 비운다. 응답이 null 이면 비우지 않는다', async () => {
    const stored = { nexonAccount: null, mapleIds: { [OTHER_HASH]: 5 } }
    const first = setup([answered(response({ mapleIds: [OTHER_HASH], purgedChangeSeq: 20 })), answered(response({ purgedChangeSeq: 20 }))], stored)
    await pullServerSync({}, first.deps)
    expect(first.deps.clearOwners).toHaveBeenCalledWith({ mapleIds: [`#${OTHER_HASH}`], person: false })

    const none = setup([answered(response({ mapleIds: [OTHER_HASH], purgedChangeSeq: null }))], stored)
    await pullServerSync({}, none.deps)
    expect(none.deps.clearOwners).not.toHaveBeenCalled()
  })
})

it('받은 줄의 해시를 원문으로 바꿔 넣는다', async () => {
  const { deps } = setup([
    answered(response({ records: { bossSplitSettings: [{ id: 'split-1', ocid: nexonIdHashHex('ocid-1'), createdAt: AT, updatedAt: AT }] } })),
  ])

  await pullServerSync({}, deps)

  expect(deps.applyRecords).toHaveBeenCalledWith([expect.objectContaining({ id: 'split-1', row: expect.objectContaining({ ocid: 'ocid-1' }) })])
})

// 짝이 생긴 `#` 를 먼저 원문으로 바꿔야 받은 줄의 유일 기준이 기기 줄과 맞는다.
it('받기 전에 짝이 생긴 `#` 를 원문으로 바꾸고, 바꾼 표의 화면을 다시 읽는다', async () => {
  const { deps, events } = setup([answered(response())])
  ;(deps.replaceMatched as jest.Mock).mockImplementation(async () => {
    events.push('replace matched')
    return new Set(['bossProfitEntries'])
  })

  await pullServerSync({}, deps)

  expect(events[0]).toBe('replace matched')
  expect(deps.afterRecordsChanged).toHaveBeenCalledWith(new Set(['bossProfitEntries']))
})

describe('다른 기기의 부계정 해제', () => {
  it('앞 받기의 목록에 있던 메이플 ID 가 빠지면 그 부계정을 이 기기에서 뺀다. 이어 받는 쪽에서는 다시 보지 않는다', async () => {
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 9 }, mapleIds: { [MAPLE_HASH]: 9, [OTHER_HASH]: 9 } }
    const first = response({ hasMore: true, cursors: { nexonAccount: { id: 'account-1', changeSeq: 10 }, mapleIds: { [MAPLE_HASH]: 10 } } })
    const { deps } = setup([answered(first), answered(response())], stored)

    await pullServerSync({}, deps)

    expect(deps.forgetReleasedSubAccounts).toHaveBeenCalledTimes(1)
    expect(deps.forgetReleasedSubAccounts).toHaveBeenCalledWith(new Set([OTHER_HASH]))
  })

  // 해제한 메이플 ID 의 기록은 서버가 받지 않는다. 다시 등록하면 받기가 0 부터 받아 돌아온다.
  it('그 메이플 ID 의 기록을 대기 중인 것까지 비우고, 응답의 번호로 그 메이플 ID 의 번호를 뺀다', async () => {
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 9 }, mapleIds: { [MAPLE_HASH]: 9, [OTHER_HASH]: 9 } }
    const { deps, events, current } = setup([answered(response())], stored)

    await pullServerSync({}, deps)

    expect(events.indexOf(`forget ${OTHER_HASH}`)).toBeGreaterThan(events.indexOf(`released ${OTHER_HASH}`))
    expect(current().mapleIds).toEqual({ [MAPLE_HASH]: 10 })
    expect(deps.afterRecordsChanged).toHaveBeenCalled()
  })

  // 다른 사람으로 로그인했거나 넥슨 계정 줄이 합쳐졌으면 목록이 바뀌는 것이 해제가 아니다.
  it('넥슨 계정 줄이 바뀌었거나 앞 목록이 없으면 견주지 않는다', async () => {
    const moved = setup(
      [answered(response())],
      { nexonAccount: { id: 'account-2', changeSeq: 9 }, mapleIds: { [OTHER_HASH]: 9 } },
    )
    await pullServerSync({}, moved.deps)
    expect(moved.deps.forgetReleasedSubAccounts).not.toHaveBeenCalled()

    const fresh = setup([answered(response())])
    await pullServerSync({}, fresh.deps)
    expect(fresh.deps.forgetReleasedSubAccounts).not.toHaveBeenCalled()
  })
})

// 같은 사람인지는 서버가 답한다. 로그인할 때 기기가 비운 것은 기기가 아는 새 계정의 메이플 ID 로 가린 것이다.
describe('로그인 뒤 첫 받기', () => {
  it('응답의 목록에 없는 메이플 ID 의 기록을 비우고 표시를 지운다. 같은 사람이면 그 응답의 줄을 넣는다', async () => {
    const { deps, events } = setup(
      [answered(response({ records: { bossProfitEntries: [{ id: 'entry-1', ocid: nexonIdHashHex('ocid-1'), deletedAt: null }] } }))],
      { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5 } },
      { previousMapleIds: [MAPLE_HASH] },
      [MAPLE, 'maple-old', `#${OTHER_HASH}`, `#${MAPLE_HASH}`],
    )

    await pullServerSync({}, deps)

    expect(events.slice(0, 4)).toEqual([
      'replace matched',
      `clear ${JSON.stringify({ mapleIds: ['maple-old', `#${OTHER_HASH}`], person: false })}`,
      'sign-in cleared',
      'sqlite bossProfitEntries entry-1',
    ])
    expect(deps.pull).toHaveBeenCalledTimes(1)
  })

  // 번호의 넥슨 계정 줄이 응답과 같으면 서버가 번호 뒤의 줄만 주어 비운 기록이 돌아오지 않는다.
  it('앞 계정과 하나도 겹치지 않으면 사람의 기록도 비우고, 사람의 번호 없이 그 응답의 줄은 넣지 않고 다시 받는다', async () => {
    const { deps, events, sent } = setup(
      [answered(response({ records: { partyAppointments: [{ id: 'appointment-1' }] } })), answered(response())],
      { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5 } },
      { previousMapleIds: [OTHER_HASH] },
      [MAPLE],
    )

    await pullServerSync({}, deps)

    // 다른 사람이면 `#` 로 적은 캐릭터의 기록과 맞추는 설정도 앞 사람의 것이다.
    expect(events).toContain(`clear ${JSON.stringify({ mapleIds: [], person: true, anotherPerson: true })}`)
    expect(sent[1]).toEqual({ nexonAccount: null, mapleIds: { [MAPLE_HASH]: 5 } })
    expect(deps.applyPreferences).not.toHaveBeenCalled()
    expect(deps.getSignIn).toHaveBeenCalledTimes(1)
  })

  // 비우고 다시 받는 요청을 세면 상한만큼 받지 못한다. 상한이 한 쪽이면 비우기만 하고 아무것도 넣지 못한 채 끝난다.
  it('쪽 상한을 셀 때 사람의 기록을 비우고 다시 받는 요청은 세지 않는다', async () => {
    const { deps } = setup(
      [answered(response({ hasMore: true })), answered(response({ hasMore: true, records: { partyAppointments: [{ id: 'appointment-1' }] } }))],
      { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5 } },
      { previousMapleIds: [OTHER_HASH] },
      [MAPLE],
    )

    const summary = await pullServerSync({ maxPages: 1 }, deps)

    expect(deps.pull).toHaveBeenCalledTimes(2)
    expect(deps.applyPreferences).toHaveBeenCalledTimes(1)
    expect(summary.finished).toBe(false)
  })

  it('쪽 상한에 닿으면 `hasMore` 여도 더 받지 않는다', async () => {
    const { deps } = setup([answered(response({ hasMore: true })), answered(response())])

    const summary = await pullServerSync({ maxPages: 1 }, deps)

    expect(deps.pull).toHaveBeenCalledTimes(1)
    expect(summary.finished).toBe(false)
  })

  it('표시가 없으면 비우지 않는다', async () => {
    const { deps } = setup([answered(response())], { nexonAccount: null, mapleIds: {} }, null, ['maple-old'])

    await pullServerSync({}, deps)

    expect(deps.clearOwners).not.toHaveBeenCalled()
    expect(deps.clearSignIn).not.toHaveBeenCalled()
  })
})

describe('이 기기에 키가 없는 부계정의 줄', () => {
  const entry = (id: string, mapleId: string) => ({ id, mapleId, ocid: nexonIdHashHex('ocid-1'), deletedAt: null })

  it('메이플 ID 를 모르는 줄은 넣지 않고, 번호보다 먼저 건너뛴 목록에 적는다', async () => {
    const { deps, events, skipped } = setup([
      answered(response({ mapleIds: [MAPLE_HASH, OTHER_HASH], records: { bossProfitEntries: [entry('mine', MAPLE_HASH), entry('keyless', OTHER_HASH)] } })),
    ])

    const summary = await pullServerSync({}, deps)

    expect(events.filter((one) => one.startsWith('sqlite'))).toEqual(['sqlite bossProfitEntries mine'])
    expect(skipped()).toEqual({ [OTHER_HASH]: 'unknown' })
    // 번호만 오르고 앱이 꺼지면, 키를 등록해도 그 메이플 ID 를 처음부터 다시 받지 않는다.
    const skippedAt = events.findIndex((one) => one.startsWith('skipped'))
    const cursorsAt = events.findIndex((one) => one.startsWith('cursors'))
    expect(skippedAt).toBeLessThan(cursorsAt)
    expect(summary.skipped).toBe(1)
  })

  it('이 기기에서 지운 메이플 ID 의 줄은 메이플 ID 를 알아도 넣지 않는다', async () => {
    const { deps, events } = setup([answered(response({ records: { bossProfitEntries: [entry('discarded', MAPLE_HASH)] } }))], undefined, null, [], {
      skipped: { [MAPLE_HASH]: 'discarded' },
    })

    await pullServerSync({}, deps)

    expect(events.filter((one) => one.startsWith('sqlite'))).toEqual([])
  })

  it('모르던 메이플 ID 를 알게 되면 목록에서 빼고 그 번호를 0 으로 적어 처음부터 받는다', async () => {
    const { deps, sent, skipped } = setup([answered(response())], { nexonAccount: null, mapleIds: { [MAPLE_HASH]: 7, [OTHER_HASH]: 9 } }, null, [], {
      skipped: { [MAPLE_HASH]: 'unknown', [OTHER_HASH]: 'unknown' },
    })

    await pullServerSync({}, deps)

    expect(sent[0].mapleIds).toEqual({ [MAPLE_HASH]: 0, [OTHER_HASH]: 9 })
    expect(skipped()).toEqual({ [OTHER_HASH]: 'unknown' })
  })

  it('지운 메이플 ID 는 알아도 두고, 그 계정에 쓸 수 있는 키가 생겨야 처음부터 받는다', async () => {
    const stored = { nexonAccount: null, mapleIds: { [MAPLE_HASH]: 7 } }
    const kept = setup([answered(response())], stored, null, [], { skipped: { [MAPLE_HASH]: 'discarded' } })
    await pullServerSync({}, kept.deps)
    expect(kept.sent[0].mapleIds).toEqual({ [MAPLE_HASH]: 7 })

    const released = setup([answered(response())], stored, null, [], { skipped: { [MAPLE_HASH]: 'discarded' }, usable: [MAPLE_HASH] })
    await pullServerSync({}, released.deps)
    expect(released.sent[0].mapleIds).toEqual({ [MAPLE_HASH]: 0 })
    expect(released.skipped()).toEqual({})
  })

  it('메이플 ID 를 모르고 넣은 옛 `#` 기록은 한 번만 비우고 메이플 ID 를 처음부터 다시 받는다', async () => {
    const stored = { nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 5, [OTHER_HASH]: 6 } }
    const { deps, sent } = setup([answered(response()), answered(response())], stored, null, [MAPLE, `#${OTHER_HASH}`], { cleared: false })

    await pullServerSync({}, deps)
    await pullServerSync({}, deps)

    expect(deps.clearOwners).toHaveBeenCalledTimes(1)
    expect(deps.clearOwners).toHaveBeenCalledWith({ mapleIds: [`#${OTHER_HASH}`], person: false, unmatchedOcids: true })
    // 사람의 번호는 두어 추적 목록과 설정을 다시 받지 않는다.
    expect(sent[0]).toEqual({ nexonAccount: { id: 'account-1', changeSeq: 3 }, mapleIds: { [MAPLE_HASH]: 0, [OTHER_HASH]: 0 } })
  })
})
