/**
 * 기록을 숨길 메이플 ID 의 판정.
 *
 * 여기서 막는 사고는 둘이다. 관리하지 않는 메이플 ID 의 기록이 합계에 섞이는 것, 관리하는 캐릭터의 기록이 사라져 보이는 것이다.
 */
import type { CharacterAccountSighting } from '../../../lib/mvp/membership'
import type { NexonAuthConfig } from '../../../types/auth'

jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
jest.mock('../../../storage/character-accounts', () => ({ getCharacterAccountSightings: jest.fn(), getMapleIdsByNexonAccount: jest.fn() }))
jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn() }))

import { hiddenMapleIdsOf, isHiddenRecord, loadHiddenMapleIds } from '../inactive'

const { getAuthConfig } = jest.requireMock('../../../storage/api-key') as Record<string, jest.Mock>
const accounts = jest.requireMock('../../../storage/character-accounts') as Record<string, jest.Mock>
const { getTrackedCharacterOcids } = jest.requireMock('../../../storage/character-selection') as Record<string, jest.Mock>

function sighting(ocid: string, accountId: string): CharacterAccountSighting {
  return { ocid, name: ocid, accountId, firstSeenOn: '2026-11-01', lastSeenOn: '2026-11-20' }
}

const CONFIG: NexonAuthConfig = { login: { type: 'login', id: 'account-login', session: 's' }, apiKeys: [], mainKeyId: null }
const BY_ACCOUNT = new Map([['account-login', ['maple-main', 'maple-idle']]])
const SIGHTINGS = [sighting('ocid-main', 'maple-main'), sighting('ocid-removed', 'maple-main'), sighting('ocid-idle', 'maple-idle')]

function hidden(tracked: string[] | null, over: Partial<Parameters<typeof hiddenMapleIdsOf>[0]> = {}) {
  return hiddenMapleIdsOf({ config: CONFIG, byAccount: BY_ACCOUNT, sightings: SIGHTINGS, tracked, ...over })
}

describe('숨길 메이플 ID', () => {
  it('추적 캐릭터가 하나도 없는 메이플 ID 와 그 캐릭터를 고르고, 하나라도 남은 메이플 ID 는 고르지 않는다', () => {
    const scope = hidden(['ocid-main'])

    expect([...scope.mapleIds]).toEqual(['maple-idle'])
    expect([...scope.ocids]).toEqual([['ocid-idle', 'maple-idle']])
  })

  it('쓸 수 있는 키가 없는 부계정의 메이플 ID 는 추적 캐릭터가 있어도 고른다', () => {
    const byAccount = new Map([...BY_ACCOUNT, ['account-sub', ['maple-sub']]])
    const sightings = [...SIGHTINGS, sighting('ocid-sub', 'maple-sub')]

    const scope = hidden(['ocid-main', 'ocid-idle', 'ocid-sub'], { byAccount, sightings })

    expect([...scope.mapleIds]).toEqual(['maple-sub'])
    expect(scope.ocids.get('ocid-sub')).toBe('maple-sub')
  })

  // 그 캐릭터의 메이플 ID 를 비활성화로 잘못 보면 관리하는 캐릭터의 기록이 사라진다.
  it('메이플 ID 를 모르는 추적 캐릭터가 있으면 비활성화하지 않는다', () => {
    expect(hidden(['ocid-main', 'ocid-unknown']).mapleIds.size).toBe(0)
  })

  it('추적 목록이 비었거나 읽은 적이 없으면 비활성화하지 않는다', () => {
    expect(hidden([]).mapleIds.size).toBe(0)
    expect(hidden(null).mapleIds.size).toBe(0)
  })
})

describe('기록이 숨는가', () => {
  const scope = hidden(['ocid-main'])

  it('메이플 ID 기록은 적힌 메이플 ID 로, 캐릭터 기록은 그 캐릭터의 메이플 ID 로 가른다', () => {
    expect(isHiddenRecord(scope, 'maple-idle', null)).toBe(true)
    expect(isHiddenRecord(scope, undefined, 'ocid-idle')).toBe(true)
    expect(isHiddenRecord(scope, 'maple-main', null)).toBe(false)
    // 추적에서 뺀 캐릭터라도 그 메이플 ID 에 추적 캐릭터가 남았다.
    expect(isHiddenRecord(scope, undefined, 'ocid-removed')).toBe(false)
  })

  it('주인을 모르는 기록은 숨기지 않는다', () => {
    expect(isHiddenRecord(scope, undefined, null)).toBe(false)
    expect(isHiddenRecord(scope, undefined, 'ocid-unknown')).toBe(false)
  })
})

describe('loadHiddenMapleIds', () => {
  beforeEach(() => {
    getAuthConfig.mockResolvedValue(CONFIG)
    accounts.getMapleIdsByNexonAccount.mockResolvedValue(BY_ACCOUNT)
    accounts.getCharacterAccountSightings.mockResolvedValue(SIGHTINGS)
    getTrackedCharacterOcids.mockResolvedValue(['ocid-main'])
  })

  it('기기에 저장된 값으로 고른다', async () => {
    expect([...(await loadHiddenMapleIds()).mapleIds]).toEqual(['maple-idle'])
  })

  it('소속을 읽지 못하면 아무것도 숨기지 않는다', async () => {
    accounts.getCharacterAccountSightings.mockRejectedValue(new Error('db'))

    expect((await loadHiddenMapleIds()).mapleIds.size).toBe(0)
  })
})
