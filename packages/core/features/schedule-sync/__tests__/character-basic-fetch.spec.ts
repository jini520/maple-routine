import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { NexonBadRequestError, NexonRateLimitError } from '../../../nexon/errors'
import type { CachedCharacterBasicEntry } from '../../../storage/character-basic-cache'
import { worldKeyOfApiName } from '../../../lib/world/worlds'
import type { CharacterBasicProfile } from '../../../types'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { CHARACTER_BASIC_TTL_MS, fetchCharacterBasicCached } from '../character-basic-fetch'
import type { NexonCredential } from '../../../types/auth'

/** 넥슨에 넘기는 자격. 지금은 API 키 한 종류뿐이다. */
const 자격 = (value: string): NexonCredential => ({ type: 'key', value, accountId: null })

jest.mock('../../../nexon/character', () => ({
  fetchCharacterBasic: jest.fn(),
}))
const { fetchCharacterBasic: fetchCharacterBasicMock } = jest.requireMock('../../../nexon/character') as Record<string, jest.Mock>

jest.mock('../../../storage/character-profiles', () => ({
  saveCharacterProfile: jest.fn().mockResolvedValue(undefined),
}))
const { saveCharacterProfile: saveCharacterProfileMock } = jest.requireMock('../../../storage/character-profiles') as Record<string, jest.Mock>

const NOW = new Date('2026-08-08T05:00:00.000Z')
const OCID = 'ocid-1'

function profile(overrides: Partial<CharacterBasicProfile> = {}): CharacterBasicProfile {
  return {
    name: '낟낟',
    level: 293,
    imageUrl: 'https://example.com/1.png',
    accessFlag: true,
    ...overrides,
  }
}

/** 쿼리 캐시 `characterBasic(ocid)` 에 든 값. 받은 적이 없으면 `undefined`. */
function cachedEntry(): CachedCharacterBasicEntry | undefined {
  return queryClient.getQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(OCID))
}

/** `now` 기준으로 `elapsedMs` 만큼 전에 받은 엔트리를 쿼리 캐시에 심는 도우미. */
function seedCache(elapsedMs: number, cached: CharacterBasicProfile): void {
  queryClient.setQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(OCID), {
    profile: cached,
    cachedAt: new Date(NOW.getTime() - elapsedMs).toISOString(),
  })
}

beforeEach(() => {
  installFakePreferences()
  queryClient.clear()
  fetchCharacterBasicMock.mockReset()
  saveCharacterProfileMock.mockClear()
})

// 이 함수가 앱 전체의 `character/basic` 통과 지점이라, 여기 한 줄이면 한 번이라도 조회된
// 캐릭터는 추적을 해제해도 이름과 얼굴을 갖는다.
describe('받은 프로필은 지워지지 않는 스냅샷에도 함께 쓴다', () => {
  it('네트워크로 받으면 스냅샷을 쓴다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(
      profile({
        name: '낟낟',
        level: 293,
        imageUrl: 'https://example.com/1.png',
        world: '스카니아',
        worldKey: 'scania',
        createdDate: '2025-06-19',
      }),
    )

    await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect(saveCharacterProfileMock).toHaveBeenCalledTimes(1)
    expect(saveCharacterProfileMock).toHaveBeenCalledWith({
      ocid: OCID,
      name: '낟낟',
      imageUrl: 'https://example.com/1.png',
      world: '스카니아',
      worldKey: 'scania',
      level: 293,
      // `character/basic` 은 직업을 안 준다. 호출부가 `character/list` 의 값을 함께 넘겨야
      // 실리고, 안 넘기면 UPSERT 의 COALESCE 가 이미 박아 둔 값을 지킨다.
      jobClass: null,
      // 리프 자동 판정이 읽는다. 리프한 옛 캐릭터는 다시 부를 수 없어 받을 때 남겨야 한다.
      createdDate: '2025-06-19',
      updatedAt: NOW.toISOString(),
    })
  })

  // 월드 이전 판정이 이 칸을 읽는다. 출처가 `character/list` 뿐이라 그 값을 든 호출부가
  // 넘길 때만 스냅샷에 실린다.
  it('호출부가 직업을 넘기면 스냅샷에도 실린다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile({ name: '지내우시', level: 285 }))

    await fetchCharacterBasicCached(자격('key'), OCID, NOW, { name: '지내우시', jobClass: '레테' })

    expect(saveCharacterProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({ jobClass: '레테' }),
    )
  })

  // 월드는 옛 응답에 없을 수 있다. undefined 를 그대로 넘기면 SQLite 바인딩이 갈라진다.
  it('월드를 모르면 null 로 넘긴다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile({ world: undefined }))

    await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect(saveCharacterProfileMock.mock.calls[0][0].world).toBeNull()
    expect(saveCharacterProfileMock.mock.calls[0][0].worldKey).toBeNull()
  })

  // 스냅샷 쓰기가 실패해도 프로필은 돌려줘야 한다. 이 저장은 화면의 목적이 아니라 뒷정리다.
  it('스냅샷 쓰기가 실패해도 프로필을 돌려준다', async () => {
    const fresh = profile()
    fetchCharacterBasicMock.mockResolvedValue(fresh)
    saveCharacterProfileMock.mockRejectedValueOnce(new Error('sqlite down'))

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(fresh)
  })

  // TTL 안이면 네트워크를 안 타므로 새로 알게 된 것이 없다. 같은 값을 다시 쓸 이유가 없다.
  it('캐시가 신선하면 스냅샷도 안 쓴다', async () => {
    const cached = profile({ name: '캐시' })
    seedCache(60_000, cached)

    await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect(saveCharacterProfileMock).not.toHaveBeenCalled()
  })
})

describe('캐시가 없으면 네트워크로 받고 그 결과가 쿼리 캐시에 든다', () => {
  it('fetchCharacterBasic 을 부르고 그 profile 을 돌려준다', async () => {
    const fresh = profile({ name: '새로받음' })
    fetchCharacterBasicMock.mockResolvedValue(fresh)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(fresh)
    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
    expect(fetchCharacterBasicMock).toHaveBeenCalledWith(자격('key'), OCID, worldKeyOfApiName)
    expect(cachedEntry()).toEqual({
      profile: fresh,
      cachedAt: NOW.toISOString(),
    })
  })

  it('새 엔트리의 cachedAt 은 인자로 받은 now 다. 함수 안에서 시계를 다시 읽지 않는다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile())

    await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect(cachedEntry()?.cachedAt).toBe(NOW.toISOString())
  })
})

describe('5분 TTL 가드', () => {
  it('TTL 안이면 네트워크를 부르지 않고 캐시 profile 을 돌려준다', async () => {
    const cached = profile({ name: '캐시값' })
    seedCache(CHARACTER_BASIC_TTL_MS - 1, cached)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(cached)
    expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
  })

  it('TTL 밖이면 다시 부르고 캐시를 갱신한다', async () => {
    seedCache(CHARACTER_BASIC_TTL_MS + 1, profile({ name: '캐시값' }))
    const fresh = profile({ name: '새로받음', level: 294 })
    fetchCharacterBasicMock.mockResolvedValue(fresh)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(fresh)
    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
    expect(cachedEntry()).toEqual({
      profile: fresh,
      cachedAt: NOW.toISOString(),
    })
  })

  it('경계는 배타적이다. 경과가 정확히 5분이면 만료로 보고 다시 부른다', async () => {
    seedCache(CHARACTER_BASIC_TTL_MS, profile({ name: '캐시값' }))
    fetchCharacterBasicMock.mockResolvedValue(profile({ name: '새로받음' }))

    await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
  })
})

// today 의 대표 캐릭터만 이 문을 연다. 그 화면이 EXP 를 그리는 캐릭터가 하나뿐이라, 5분 안에
// 새로고침을 눌러도 숫자가 안 움직이는 것을 여기서 푼다.
describe('force: 대표 캐릭터가 TTL 을 건너뛰는 문', () => {
  it('TTL 안이어도 다시 부르고 캐시를 갱신한다', async () => {
    seedCache(CHARACTER_BASIC_TTL_MS - 1, profile({ name: '캐시값', level: 293 }))
    const fresh = profile({ name: '새로받음', level: 294 })
    fetchCharacterBasicMock.mockResolvedValue(fresh)

    await expect(
      fetchCharacterBasicCached(자격('key'), OCID, NOW, undefined, { force: true }),
    ).resolves.toEqual(fresh)
    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
    expect(cachedEntry()).toEqual({
      profile: fresh,
      cachedAt: NOW.toISOString(),
    })
  })

  // 문을 여는 것은 `force` 뿐이다. 안 주면 지금까지의 규칙 그대로다.
  it('force 가 없으면 TTL 안의 캐시를 그대로 돌려준다', async () => {
    const cached = profile({ name: '캐시값' })
    seedCache(CHARACTER_BASIC_TTL_MS - 1, cached)

    await expect(
      fetchCharacterBasicCached(자격('key'), OCID, NOW, undefined, {}),
    ).resolves.toEqual(cached)
    expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
  })

  // 강제해도 jobClass 규칙은 안 바뀐다. 모르면 안 넘기고, 그때는 캐시에 있던 값을 유지한다.
  it('강제로 받아도 캐시에 있던 jobClass 를 잃지 않는다', async () => {
    seedCache(0, profile({ name: '캐시값', jobClass: '렌' }))
    fetchCharacterBasicMock.mockResolvedValue(profile({ name: '새로받음', level: 294 }))

    const result = await fetchCharacterBasicCached(자격('key'), OCID, NOW, undefined, {
      force: true,
    })

    expect(result.jobClass).toBe('렌')
  })
})

describe('신뢰할 수 없는 cachedAt 은 만료로 취급한다', () => {
  it('파싱 불가 문자열이면 다시 부른다', async () => {
    queryClient.setQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(OCID), {
      profile: profile({ name: '캐시값' }),
      cachedAt: '그런 시각 없음',
    })
    const fresh = profile({ name: '새로받음' })
    fetchCharacterBasicMock.mockResolvedValue(fresh)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(fresh)
    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
  })

  it('미래 시각(기기 시계 되감기)이면 다시 부른다. 캐시가 영구히 신선해지지 않는다', async () => {
    seedCache(-60_000, profile({ name: '캐시값' }))
    const fresh = profile({ name: '새로받음' })
    fetchCharacterBasicMock.mockResolvedValue(fresh)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(fresh)
    expect(fetchCharacterBasicMock).toHaveBeenCalledTimes(1)
  })
})

// 직업은 character/basic 이 아니라 character/list 가 준다. 저장 경로가 이 함수
// 하나뿐이므로 값을 손에 든 호출부가 여기로 함께 넘긴다.
describe('jobClass: character/list 가 준 값을 엔트리에 함께 싣는다', () => {
  it('넘긴 값이 profile 에 실려 캐시에 들고 그대로 반환된다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile())

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW, { name: '낟낟', jobClass: '렌' })).resolves.toEqual(
      profile({ jobClass: '렌' }),
    )
    expect(cachedEntry()).toEqual({
      profile: profile({ jobClass: '렌' }),
      cachedAt: NOW.toISOString(),
    })
  })

  it('넘기지 않으면 캐시에 있던 값을 유지한다. 아는 값을 undefined 로 덮으면 화면에서 직업이 사라진다', async () => {
    seedCache(CHARACTER_BASIC_TTL_MS + 1, profile({ jobClass: '비숍' }))
    fetchCharacterBasicMock.mockResolvedValue(profile({ name: '새로받음' }))

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).resolves.toEqual(
      profile({ name: '새로받음', jobClass: '비숍' }),
    )
  })

  it('넘긴 값은 캐시된 값을 덮는다. 전직하면 그 자리에서 바뀐다', async () => {
    seedCache(CHARACTER_BASIC_TTL_MS + 1, profile({ jobClass: '비숍' }))
    fetchCharacterBasicMock.mockResolvedValue(profile())

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW, { name: '낟낟', jobClass: '렌' })).resolves.toEqual(
      profile({ jobClass: '렌' }),
    )
  })

  it('캐시도 없고 넘기지도 않으면 키 자체가 없다. 없는 값을 지어내지 않는다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile())

    const result = await fetchCharacterBasicCached(자격('key'), OCID, NOW)

    expect('jobClass' in result).toBe(false)
  })
})

describe('실패는 캐시로 폴백하지 않고 그대로 전파한다', () => {
  it('400 OPENAPI00003(조회 불가)이 그대로 던져진다. 호출부의 characterUnavailable 분기가 산다', async () => {
    const error = new NexonBadRequestError('unavailable', 'OPENAPI00003')
    fetchCharacterBasicMock.mockRejectedValue(error)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).rejects.toBe(error)
    expect(cachedEntry()).toBeUndefined()
  })

  it('429 도 그대로 던져진다. 전역 실패 분기가 산다', async () => {
    const error = new NexonRateLimitError('rate limited')
    fetchCharacterBasicMock.mockRejectedValue(error)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).rejects.toBe(error)
  })

  it('만료된 캐시가 있어도 실패를 그 값으로 덮지 않는다', async () => {
    const stale = profile({ name: '만료된값' })
    seedCache(CHARACTER_BASIC_TTL_MS + 1, stale)
    const error = new NexonRateLimitError('rate limited')
    fetchCharacterBasicMock.mockRejectedValue(error)

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW)).rejects.toBe(error)
    // 캐시는 실패 전 값 그대로다. 새로 쓰지 않았다.
    const entry = cachedEntry()
    expect(entry?.profile).toEqual(stale)
    expect(entry?.cachedAt).not.toBe(NOW.toISOString())
  })
})

// 닉네임을 다른 캐릭터로 옮긴 뒤에도 `character/basic` 은 옛 이름을 준다. 그 이름을 쓰면 두 캐릭터가 같은 이름으로 선다.
describe('이름은 character/list 의 것을 쓴다', () => {
  const LISTED = { name: '새이름', jobClass: '키네시스' }

  it('받은 이름이 옛 이름이어도 목록의 이름을 돌려주고 쿼리 캐시와 스냅샷에 쓴다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile({ name: '옛이름' }))

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW, LISTED)).resolves.toMatchObject({ name: '새이름' })

    expect(cachedEntry()?.profile.name).toBe('새이름')
    expect(saveCharacterProfileMock).toHaveBeenCalledWith(expect.objectContaining({ name: '새이름' }))
  })

  it('5분 안의 캐시도 이름이 다르면 부르지 않고 이름만 고쳐 쓴다. 받은 시각은 그대로다', async () => {
    seedCache(60_000, profile({ name: '옛이름', jobClass: '키네시스' }))
    const before = cachedEntry()!

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW, LISTED)).resolves.toMatchObject({ name: '새이름' })

    expect(fetchCharacterBasicMock).not.toHaveBeenCalled()
    expect(cachedEntry()).toEqual({ profile: { ...before.profile, name: '새이름' }, cachedAt: before.cachedAt })
    expect(saveCharacterProfileMock).toHaveBeenCalledWith(expect.objectContaining({ name: '새이름', updatedAt: before.cachedAt }))
  })

  it('목록의 이름이 비었으면 받은 이름을 쓴다', async () => {
    fetchCharacterBasicMock.mockResolvedValue(profile())

    await expect(fetchCharacterBasicCached(자격('key'), OCID, NOW, { ...LISTED, name: '' })).resolves.toMatchObject({ name: '낟낟' })
  })
})
