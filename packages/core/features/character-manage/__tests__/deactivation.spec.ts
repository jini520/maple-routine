// 캐릭터 관리의 저장으로 비활성화되는 메이플 ID 와, 새 계정을 등록한 뒤 열 메이플 ID.
import type { MapleAccount } from '../../../types'
import { deactivatedBySaveOf, mapleIdsOfCharacters, mapleIdToOpenOf } from '../deactivation'

const OWNERS: Record<string, string> = { a1: 'maple-a', a2: 'maple-a', b1: 'maple-b', c1: 'maple-c' }
const ownerOf = (ocid: string): string | null => OWNERS[ocid] ?? null

describe('이번 저장으로 비활성화되는 메이플 ID', () => {
  it('마지막 추적 캐릭터를 뺀 메이플 ID 만 고른다', () => {
    expect(deactivatedBySaveOf(['a1', 'a2', 'b1'], ['a1'], ownerOf)).toEqual(['maple-b'])
    expect(deactivatedBySaveOf(['a1', 'a2', 'b1'], ['a1', 'b1'], ownerOf)).toEqual([])
  })

  it('이미 비활성화된 메이플 ID 는 다시 고르지 않는다', () => {
    expect(deactivatedBySaveOf(['a1'], ['a2'], ownerOf)).toEqual([])
  })

  // 저장해도 기록이 숨지 않으므로 묻지 않는다.
  it('메이플 ID 를 모르는 캐릭터가 남으면 고르지 않는다', () => {
    expect(deactivatedBySaveOf(['a1', 'b1', 'unknown'], ['a1', 'unknown'], ownerOf)).toEqual([])
  })
})

describe('새 계정을 등록한 뒤 열 메이플 ID', () => {
  const character = (ocid: string, level: number) => ({ ocid, name: ocid, world: '스카니아', worldKey: 'scania', jobClass: '아델', level })
  const accounts: MapleAccount[] = [
    { accountId: 'maple-a', characters: [character('a1', 200), character('a2', 210)] },
    { accountId: 'maple-b', characters: [character('b1', 285)] },
    { accountId: 'maple-empty', characters: [] },
  ]

  it('대표 캐릭터의 레벨이 가장 높은 메이플 ID 다', () => {
    expect(mapleIdToOpenOf(accounts, ['other'])).toBe('maple-b')
  })

  it('추적 캐릭터가 이미 있거나 캐릭터가 없는 계정이면 열지 않는다', () => {
    expect(mapleIdToOpenOf(accounts, ['a1'])).toBeNull()
    expect(mapleIdToOpenOf([accounts[2]!], [])).toBeNull()
  })
})

// 목록을 못 받은 계정이나 리프 전 ocid 의 캐릭터를 모르면 배지와 확인 창이 화면에서 실제로 숨는 것과 어긋난다.
it('캐릭터의 메이플 ID 는 받은 목록이 먼저고, 목록에 없으면 본 기록에서 찾는다', () => {
  const seen = (ocid: string, accountId: string) => ({ ocid, name: ocid, accountId, firstSeenOn: '2026-11-01', lastSeenOn: '2026-11-20' })
  const listed = { ocid: 'a1', name: 'a1', world: '스카니아', worldKey: 'scania', jobClass: '아델', level: 200 }

  const mapleIds = mapleIdsOfCharacters([seen('a1', 'maple-old'), seen('gone', 'maple-b')], [{ accountId: 'maple-a', characters: [listed] }])

  expect([...mapleIds].sort()).toEqual([['a1', 'maple-a'], ['gone', 'maple-b']])
})
