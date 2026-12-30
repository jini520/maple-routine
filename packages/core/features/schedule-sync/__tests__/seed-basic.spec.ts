import type { CachedCharacterBasicEntry } from '../../../storage/character-basic-cache'
import type { MapleCharacter } from '../../../types'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { seedBasicFromList, seedBasicsFromProfiles } from '../seed-basic'

jest.mock('../../../storage/character-profiles', () => ({ getCharacterProfiles: jest.fn() }))
const { getCharacterProfiles: profilesMock } = jest.requireMock('../../../storage/character-profiles') as Record<string, jest.Mock>

const 받은적없음 = '1970-01-01T00:00:00.000Z'

const 표의줄 = {
  ocid: 'a',
  name: '강은호',
  imageUrl: 'https://open.api.nexon.com/static/maplestory/character/look/A',
  world: '스카니아',
  worldKey: 'scania',
  level: 285,
  jobClass: '렌',
  createdDate: '2020-01-02',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const 목록의캐릭터: MapleCharacter = {
  ocid: 'a',
  name: '새이름',
  world: '스카니아',
  worldKey: 'scania',
  jobClass: '렌',
  level: 286,
}

const 받은값: CachedCharacterBasicEntry = {
  profile: { name: '받은이름', level: 290, imageUrl: 'https://look/received', accessFlag: true, expRate: 12.3, guildName: '길드' },
  cachedAt: '2026-12-30T00:00:00.000Z',
}

const 읽기 = (ocid: string) => queryClient.getQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid))

beforeEach(() => {
  queryClient.clear()
  profilesMock.mockReset().mockResolvedValue(new Map([['a', 표의줄]]))
})

describe('seedBasicsFromProfiles', () => {
  it('빈 캐시를 기기 표의 값으로 채운다. EXP 와 길드는 모르는 값으로 남는다', async () => {
    await seedBasicsFromProfiles(['a'])

    expect(읽기('a')).toEqual({
      profile: {
        name: '강은호',
        level: 285,
        imageUrl: 표의줄.imageUrl,
        accessFlag: false,
        world: '스카니아',
        worldKey: 'scania',
        jobClass: '렌',
        createdDate: '2020-01-02',
      },
      cachedAt: 받은적없음,
    })
  })

  // 방금 받은 값으로 보이면 5분 가드가 `character/basic` 을 건너뛰어 EXP 가 빈 채로 남는다.
  it('쿼리의 받은 시각도 1970 년이다', async () => {
    await seedBasicsFromProfiles(['a'])

    expect(queryClient.getQueryState(queryKeys.characterBasic('a'))?.dataUpdatedAt).toBe(0)
  })

  it('든 값은 덮지 않고, 빈 캐릭터만 표에서 읽는다', async () => {
    queryClient.setQueryData(queryKeys.characterBasic('a'), 받은값)

    await seedBasicsFromProfiles(['a', 'b'])

    expect(profilesMock).toHaveBeenCalledWith(['b'])
    expect(읽기('a')).toEqual(받은값)
    expect(읽기('b')).toBeUndefined()
  })

  it('표를 읽는 사이에 받은 값도 덮지 않는다', async () => {
    profilesMock.mockImplementation(async () => {
      queryClient.setQueryData(queryKeys.characterBasic('a'), 받은값)
      return new Map([['a', 표의줄]])
    })

    await seedBasicsFromProfiles(['a'])

    expect(읽기('a')).toEqual(받은값)
  })

  it('레벨을 모르는 줄은 채우지 않는다', async () => {
    profilesMock.mockResolvedValue(new Map([['a', { ...표의줄, level: null }]]))

    await seedBasicsFromProfiles(['a'])

    expect(읽기('a')).toBeUndefined()
  })

  it('월드와 직업을 모르면 그 칸을 만들지 않는다', async () => {
    profilesMock.mockResolvedValue(new Map([['a', { ...표의줄, world: null, worldKey: null, jobClass: null, createdDate: null }]]))

    await seedBasicsFromProfiles(['a'])

    expect(읽기('a')?.profile).toEqual({ name: '강은호', level: 285, imageUrl: 표의줄.imageUrl, accessFlag: false })
  })

  it('표를 못 읽어도 던지지 않는다', async () => {
    profilesMock.mockRejectedValue(new Error('표 읽기 실패'))

    await expect(seedBasicsFromProfiles(['a'])).resolves.toBeUndefined()
  })
})

describe('seedBasicFromList', () => {
  it('목록의 이름 · 레벨 · 월드 · 직업에 표의 얼굴과 만든 날을 더한다', async () => {
    await seedBasicFromList(목록의캐릭터)

    expect(읽기('a')).toEqual({
      profile: {
        name: '새이름',
        level: 286,
        imageUrl: 표의줄.imageUrl,
        accessFlag: false,
        world: '스카니아',
        worldKey: 'scania',
        jobClass: '렌',
        createdDate: '2020-01-02',
      },
      cachedAt: 받은적없음,
    })
  })

  it('표에 없는 캐릭터의 얼굴은 모르는 값이다', async () => {
    profilesMock.mockResolvedValue(new Map())

    await seedBasicFromList(목록의캐릭터)

    expect(읽기('a')?.profile.imageUrl).toBeNull()
  })

  it('표를 못 읽어도 목록의 값으로 채운다', async () => {
    profilesMock.mockRejectedValue(new Error('표 읽기 실패'))

    await seedBasicFromList(목록의캐릭터)

    expect(읽기('a')?.profile).toMatchObject({ name: '새이름', imageUrl: null })
  })

  it('든 값은 덮지 않고 표도 읽지 않는다', async () => {
    queryClient.setQueryData(queryKeys.characterBasic('a'), 받은값)

    await seedBasicFromList(목록의캐릭터)

    expect(읽기('a')).toEqual(받은값)
    expect(profilesMock).not.toHaveBeenCalled()
  })
})
