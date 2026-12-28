/**
 * 주간 결정석 판매 한도를 넘긴 처치를 판정해 수익 건에 적는 흐름. 처치 기록을 쓰거나 고친 자리가 그 주를 넘겨 부른다.
 *
 * @see docs/features/boss-profit.md 의 `기록`
 */
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '../../lib/boss/bosses'
import { overCrystalLimitIds } from '../../lib/boss/crystal-limit'
import { rejudgeCrystalLimit } from '../../storage/boss-profit'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import type { SaveSession } from '../../storage/save-session'
import { loadMapleIdOwners } from '../maple-id/owners'

/** 앱을 켠 뒤 모든 주를 한 번 판정했나. 업데이트 전 주와 소속 · 추적 순서가 바뀐 주를 그때 맞춘다 */
let judgedAll = false
/** 판정끼리 겹치지 않게 잇는 줄. 겹치면 뒤 판정이 앞 판정보다 먼저 끝나 `judgedAll` 을 세운 뒤에 앞 판정이 받은 주만 본다 */
let queue: Promise<void> = Promise.resolve()

/**
 * 그 주들을 통째로 다시 판정하는 함수. 앱을 켠 뒤 처음 부르면 기록이 있는 모든 주를 판정한다.
 *
 * 던지지 않는다. 메이플 ID 소속을 못 읽거나 쓰기가 실패하면 지난 판정을 그대로 두고, 다음 판정이 다시 맞춘다.
 *
 * @param weekKeys 처치 기록을 쓰거나 고친 주(목요일 `YYYY-MM-DD`). 월간 키는 걸리는 기록이 없다. 어느 주를 고쳤는지 모르면 `'all'`
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 받은 주만 그 저장의 트랜잭션 안에서 판정하고, 바뀐 표시가 그 저장과 함께 서버에 감
 * @example await judgeCrystalLimit([row.periodKey])
 */
export function judgeCrystalLimit(weekKeys: readonly string[] | 'all', session?: SaveSession): Promise<void> {
  // 저장 안의 판정은 줄에 서지 않는다. 줄 선 앞 판정이 저장의 트랜잭션을 기다리고 있으면 서로 기다리며 멈춘다.
  if (session !== undefined) return judge(weekKeys, session).catch(() => undefined)
  const run = queue.then(() => judge(weekKeys, undefined)).catch(() => undefined)
  queue = run
  return run
}

async function judge(weekKeys: readonly string[] | 'all', session: SaveSession | undefined): Promise<void> {
  // 모든 주의 첫 판정은 저장 밖의 판정이 한다. 저장이 맡으면 바뀐 표시가 모두 그 저장의 요청에 실린다.
  const weeks = weekKeys === 'all' || (!judgedAll && session === undefined) ? 'all' : [...new Set(weekKeys)]
  if (weeks !== 'all' && weeks.length === 0) return

  const orderedOcids = (await getTrackedCharacterOcids(session)) ?? []
  const owners = await loadMapleIdOwners(orderedOcids)
  await rejudgeCrystalLimit(
    weeks,
    (records) => overCrystalLimitIds(records, { limit: WEEKLY_CRYSTAL_SALE_LIMIT, mapleIdOfOcid: owners.ofOcid, orderedOcids }),
    session,
  )
  if (weeks === 'all') judgedAll = true
}

/** 테스트 전용. 모듈 수준 상태라 테스트끼리 오염된다 */
export function resetCrystalLimitJudgeForTests(): void {
  judgedAll = false
  queue = Promise.resolve()
}
