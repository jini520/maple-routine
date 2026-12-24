/**
 * 페이지를 열 때 받지 않은 주와 묶음을 받는 채우기.
 *
 * 여기서 막는 사고는 여섯이다. 받다가 멈춘 달이 그 달의 전부처럼 보이는 것, 채우기의 번호를 적어 평소의 받기가 그 사이에 바뀐 다른 줄을
 * 건너뛰는 것, 두 페이지가 같은 달을 두 번 받는 것, 넣지 못했는데 받은 것으로 적어 그 달이 영영 비는 것, 앞 사람의
 * 기록과 범위가 새로 로그인한 사람의 것이 되는 것, 다른 탭의 받기가 지나친 줄을 놓치는 것이다.
 */
import { nexonIdHashHex } from '../../../lib/crypto/nexon-id-hash'
import type { RecordScope } from '../../../lib/record-scope'
import type { SyncPullOutcome, SyncPullResponse } from '../../../server/sync'
import type { ServerSyncCursors } from '../../../storage/server-sync-cursors'
import type { PulledRecord } from '../../../storage/server-sync-pull'
import type { ServerSyncTable } from '../../../storage/server-sync-queue'
import type { ServerSyncSkippedMapleIds } from '../../../storage/server-sync-skipped'
import { fillRecords, type FillDeps } from '../fill'
import { changeOwner } from '../owner-turn'

const HEADERS = { 'x-maple-id-hash': 'h' }
const MAPLE_HASH = nexonIdHashHex('maple-1')
const UNKNOWN_HASH = 'e'.repeat(64)
// 2026-12-24 는 목요일이다.
const SCOPE: RecordScope = { from: '2026-12-24', weeks: [], whole: [] }
const NOVEMBER = { weeks: ['2026-11-19'], whole: [] }

const cursorsAt = (seq: number): SyncPullResponse['cursors'] => ({
  nexonAccount: { id: 'account-1', changeSeq: seq },
  mapleIds: { [MAPLE_HASH]: seq },
})

function page(patch: Partial<SyncPullResponse> = {}): SyncPullOutcome {
  const response = { mapleIds: [MAPLE_HASH], cursors: cursorsAt(10), purgedChangeSeq: null, hasMore: false, records: {}, ...patch }
  return { outcome: 'answered', response }
}

const entry = (id: string) => ({ id, ocid: nexonIdHashHex('ocid-1'), mapleId: MAPLE_HASH, deletedAt: null })

function setup(outcomes: SyncPullOutcome[], stored: RecordScope | null = SCOPE, leapt = false) {
  let scope = stored
  let cursors: ServerSyncCursors = { nexonAccount: null, mapleIds: { [MAPLE_HASH]: 5 }, purgedChangeSeq: null }
  let skipped: ServerSyncSkippedMapleIds = {}
  const events: string[] = []
  const deps: FillDeps = {
    hold: jest.fn(async () => {
      events.push('hold')
      return () => events.push('release')
    }),
    identity: jest.fn(async () => HEADERS),
    getScope: jest.fn(async () => scope),
    getCursors: jest.fn(async () => cursors),
    restoreScope: jest.fn(async () => undefined),
    setScope: jest.fn(async (next) => {
      events.push('scope')
      scope = next
    }),
    pull: jest.fn(async () => {
      const next = outcomes.shift()
      if (next === undefined) throw new Error('요청이 더 나갔다')
      return next
    }),
    lookup: jest.fn(async () => ({
      ocids: new Map([[nexonIdHashHex('ocid-1'), 'ocid-1']]),
      mapleIds: new Map([[MAPLE_HASH, 'maple-1']]),
      nexonAccountIds: new Map(),
    })),
    replaceMatched: jest.fn(async () => new Set<ServerSyncTable>()),
    applyRecords: jest.fn(async (records: readonly PulledRecord[]) => {
      events.push(`apply ${records.map((one) => ('id' in one ? one.id : one.table)).join(',')}`)
      return records.map(() => true)
    }),
    applyPreferences: jest.fn(async () => undefined),
    getSkipped: jest.fn(async () => ({ ...skipped })),
    setSkipped: jest.fn(async (next) => {
      events.push('skipped')
      skipped = next
    }),
    settleWorldLeaps: jest.fn(async () => {
      events.push('leap')
      return leapt
    }),
    judgeCrystalLimit: jest.fn(async (weeks) => {
      events.push(`judge ${weeks === 'all' ? weeks : weeks.join(',')}`)
    }),
    afterRecordsChanged: jest.fn(() => {
      events.push('refresh')
    }),
  }
  const otherTabPulled = (seq: number) => {
    cursors = { ...cursors, mapleIds: { [MAPLE_HASH]: seq } }
  }
  return { deps, events, scope: () => scope, skipped: () => skipped, otherTabPulled }
}

it('받지 않은 주와 묶음만 번호 없이 끝까지 받은 뒤, 모두 한 번에 넣고 받은 범위를 적는다', async () => {
  const { deps, events, scope } = setup([
    page({ hasMore: true, records: { bossDrops: [{ id: 'drop-1', profitEntryId: 'entry-1', deletedAt: null }] } }),
    page({ cursors: cursorsAt(11), records: { bossProfitEntries: [entry('entry-1')] } }),
  ])

  await fillRecords({ weeks: ['2026-11-19', '2026-12-24'], whole: ['drops'] }, undefined, deps)

  const asked = { base: false, from: null, weeks: ['2026-11-19'], whole: ['drops'] }
  expect((deps.pull as jest.Mock).mock.calls).toEqual([
    [HEADERS, { nexonAccount: null, mapleIds: {} }, { count: false, scope: asked }],
    [HEADERS, cursorsAt(10), { count: false, scope: asked }],
  ])
  // 드롭이 가리키는 수익 건이 뒤 쪽에 와도 먼저 넣는다.
  expect(events).toEqual(['hold', 'apply entry-1,drop-1', 'leap', 'judge 2026-11-19', 'scope', 'refresh', 'release'])
  expect(scope()).toEqual({ from: '2026-12-24', weeks: ['2026-11-19'], whole: ['drops'] })
  expect(deps.afterRecordsChanged).toHaveBeenCalledWith(new Set(['bossProfitEntries', 'bossDrops']))
})

it.each<[string, SyncPullOutcome[]]>([
  ['응답이 없으면', [{ outcome: 'no-response' }]],
  ['이어 받다가 거절되면', [page({ hasMore: true, records: { bossProfitEntries: [entry('entry-1')] } }), { outcome: 'refused', status: 500 }]],
  // 서버가 같은 쪽을 계속 주면 끝나지 않는다.
  ['번호가 그대로면', [page({ hasMore: true }), page({ hasMore: true })]],
])('%s 아무것도 넣지 않고 던진다', async (_name, outcomes) => {
  const { deps, events, scope } = setup(outcomes)

  await expect(fillRecords(NOVEMBER, undefined, deps)).rejects.toThrow()

  expect(events).toEqual(['hold', 'release'])
  expect(scope()).toEqual(SCOPE)
})

// 서버에는 리프 전 캐릭터로 남아 있을 수 있다. 옮기지 않으면 다음 회차까지 옛 캐릭터의 기록으로 보인다.
it('리프한 캐릭터의 받은 기록을 옮겼으면 모든 주의 결정석 한도를 다시 판정한다', async () => {
  const { deps, events } = setup([page({ records: { bossProfitEntries: [entry('entry-1')] } })], SCOPE, true)

  await fillRecords(NOVEMBER, undefined, deps)

  expect(events).toEqual(['hold', 'apply entry-1', 'leap', 'judge all', 'scope', 'refresh', 'release'])
})

it('다 받은 페이지와 전부 받은 기기는 동기화를 멈추지도, 서버를 부르지도 않는다', async () => {
  const partial = setup([])
  const full = setup([], null)

  await fillRecords({ weeks: ['2026-12-24'], whole: [] }, undefined, partial.deps)
  await fillRecords(NOVEMBER, undefined, full.deps)
  await fillRecords('all', undefined, full.deps)

  expect([partial.events, full.events]).toEqual([[], []])
})

it('두 페이지가 같은 달을 부르면 한 번만 받고, 앞의 채우기가 실패해도 뒤의 것은 다시 받는다', async () => {
  const shared = setup([page()])
  await Promise.all([fillRecords(NOVEMBER, undefined, shared.deps), fillRecords(NOVEMBER, undefined, shared.deps)])
  expect(shared.deps.pull).toHaveBeenCalledTimes(1)

  const retried = setup([{ outcome: 'no-response' }, page()])
  const first = fillRecords(NOVEMBER, undefined, retried.deps)
  const second = fillRecords(NOVEMBER, undefined, retried.deps)
  await expect(first).rejects.toThrow()
  await expect(second).resolves.toBeUndefined()
  expect(retried.scope()?.weeks).toEqual(['2026-11-19'])
})

it('진행을 물으면 첫 요청에만 줄 수를 물어 받은 줄과 전체 줄을 알린다', async () => {
  const { deps } = setup([
    page({
      hasMore: true,
      records: { bossProfitEntries: [entry('entry-1'), entry('entry-2')] },
      remaining: { bossProfitEntries: 3, enhancementTotals: 1 },
    }),
    // 함께 싣는 줄이 두 번 와도 전체를 넘지 않는다.
    page({ cursors: cursorsAt(11), records: { bossProfitEntries: [entry('entry-1'), entry('entry-2'), entry('entry-3')] } }),
  ])
  const progress: [number, number][] = []

  await fillRecords(NOVEMBER, (done, total) => progress.push([done, total]), deps)

  expect((deps.pull as jest.Mock).mock.calls.map((call) => call[2].count)).toEqual([true, false])
  expect(progress).toEqual([
    [2, 4],
    [4, 4],
  ])
})

// 평소의 받기는 그 메이플 ID 의 줄을 이미 지나갔다. 목록에 없으면 알게 됐을 때 다시 받지 않는다.
it('모르는 메이플 ID 의 줄은 넣지 않고 건너뛴 목록에 적는다', async () => {
  const { deps, events, skipped } = setup([page({ records: { bossProfitEntries: [{ ...entry('entry-9'), mapleId: UNKNOWN_HASH }] } })])

  await fillRecords(NOVEMBER, undefined, deps)

  expect(events).toEqual(['hold', 'skipped', 'leap', 'judge 2026-11-19', 'scope', 'release'])
  expect(skipped()).toEqual({ [UNKNOWN_HASH]: 'unknown' })
})

it('남은 기록을 모두 받으면 전부 받은 기기로 적는다', async () => {
  const { deps, scope } = setup([page()])

  await fillRecords('all', undefined, deps)

  expect((deps.pull as jest.Mock).mock.calls[0][2].scope).toEqual({
    base: false,
    from: '2000-01-06',
    weeks: [],
    whole: ['cashbook', 'drops'],
  })
  expect(scope()).toBeNull()
})

it('신원이 없으면 던진다', async () => {
  const { deps } = setup([])
  ;(deps.identity as jest.Mock).mockResolvedValue(null)

  await expect(fillRecords(NOVEMBER, undefined, deps)).rejects.toThrow()
})

// 앞 사람의 신원으로 받은 응답이다. 넣으면 앞 사람의 기록이 섞이고, 앞 사람이 받은 기간이 새 사람이 받은 기간으로 적혀 다시 받지 않는다.
it('받는 사이에 다른 사람으로 로그인하면 아무것도 넣지 않고 던진다', async () => {
  const { deps, events, scope } = setup([page({ records: { bossProfitEntries: [entry('entry-1')] } })], { ...SCOPE, weeks: ['2026-10-01'] })
  const answer = deps.pull
  deps.pull = async (...args) => {
    await changeOwner(() => deps.setScope(SCOPE))
    return answer(...args)
  }

  await expect(fillRecords(NOVEMBER, undefined, deps)).rejects.toThrow()

  expect(events).toEqual(['hold', 'scope', 'release'])
  expect(scope()).toEqual(SCOPE)
})

// 다른 탭은 옛 범위로 받아, 그 사이에 바뀐 이 주의 줄을 범위 밖이라고 빼고 번호만 올린다.
it('받는 사이에 브라우저의 다른 탭이 번호를 올렸으면 처음부터 다시 받은 뒤 받은 범위를 적는다', async () => {
  const { deps, events, otherTabPulled } = setup([
    page({ records: { bossProfitEntries: [entry('entry-1')] } }),
    page({ records: { bossProfitEntries: [entry('entry-1'), entry('entry-2')] } }),
  ])
  const answer = deps.pull
  deps.pull = async (...args) => {
    if (events.length === 1) otherTabPulled(9)
    return answer(...args)
  }

  await fillRecords(NOVEMBER, undefined, deps)

  expect(events.filter((one) => one.startsWith('apply') || one === 'scope')).toEqual(['apply entry-1', 'apply entry-1,entry-2', 'scope'])
})
