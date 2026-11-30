// 고른 캐릭터와 대표 표식을 드는 스토어.
//
// 고른 캐릭터는 페이지마다 따로 들고 저장하지 않는다. 페이지를 떠났다 들어오거나 앱을 다시 켜면 첫 캐릭터로 연다. 컨텐츠에서
// 고른 캐릭터가 보스로 넘어가지 않는 것도 칸이 따로라서다.

jest.mock('../../../storage/character-selection', () => ({
  removeLegacyLastSelectedCharacter: jest.fn(),
  getRepresentativeCharacter: jest.fn(),
  setRepresentativeCharacter: jest.fn(),
  clearRepresentativeCharacter: jest.fn(),
}))
const {
  removeLegacyLastSelectedCharacter: removeLegacyLastSelectedCharacterMock,
  getRepresentativeCharacter: getRepresentativeCharacterMock,
  setRepresentativeCharacter: setRepresentativeCharacterMock,
  clearRepresentativeCharacter: clearRepresentativeCharacterMock,
} = jest.requireMock('../../../storage/character-selection') as Record<string, jest.Mock>

import { removeLegacySelection, useCharacterSelectionStore } from '../store'

beforeEach(() => {
  jest.clearAllMocks()
  removeLegacyLastSelectedCharacterMock.mockResolvedValue(undefined)
  getRepresentativeCharacterMock.mockResolvedValue(null)
  setRepresentativeCharacterMock.mockResolvedValue(undefined)
  clearRepresentativeCharacterMock.mockResolvedValue(undefined)
  useCharacterSelectionStore.setState({
    selectedOcidByPage: { content: null, boss: null },
    representativeOcid: null,
    isRepresentativeHydrated: false,
  })
})

/** 밖에서 끝을 정하는 약속. 늦게 도착하는 저장소 읽기를 흉내 낸다. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

describe('select', () => {
  it('그 페이지의 칸만 바꾸고 저장소에는 쓰지 않는다', () => {
    useCharacterSelectionStore.getState().select('content', 'ocid-2')

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: 'ocid-2', boss: null })
    expect(setRepresentativeCharacterMock).not.toHaveBeenCalled()
  })

  // 컨텐츠에서 고른 캐릭터로 보스를 열면 보스도 그 캐릭터였다. 옆 하위로 옮기는 것은 페이지를 떠나는 것이라 넘기지 않는다.
  it('컨텐츠와 보스는 서로의 선택을 바꾸지 않는다', () => {
    useCharacterSelectionStore.getState().select('content', 'ocid-2')
    useCharacterSelectionStore.getState().select('boss', 'ocid-3')

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: 'ocid-2', boss: 'ocid-3' })
  })
})

describe('clearSelection', () => {
  it('그 페이지의 칸만 비운다', () => {
    useCharacterSelectionStore.getState().select('content', 'ocid-2')
    useCharacterSelectionStore.getState().select('boss', 'ocid-3')

    useCharacterSelectionStore.getState().clearSelection('content')

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: null, boss: 'ocid-3' })
  })
})

describe('hydrate', () => {
  it('고른 캐릭터를 저장소에서 채우지 않는다', async () => {
    getRepresentativeCharacterMock.mockResolvedValue('ocid-3')

    await useCharacterSelectionStore.getState().hydrate()

    expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: null, boss: null })
  })

  it('여러 화면이 동시에 들어와도 결과가 같다', async () => {
    getRepresentativeCharacterMock.mockResolvedValue('ocid-9')

    await Promise.all([
      useCharacterSelectionStore.getState().hydrate(),
      useCharacterSelectionStore.getState().hydrate(),
      useCharacterSelectionStore.getState().hydrate(),
    ])

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-9')
  })
})

// 옛 설치본이 남긴 값은 아무도 읽지 않는다. 앱을 켤 때 셸이 부른다.
describe('removeLegacySelection', () => {
  it('옛 lastSelectedCharacter 를 지운다', async () => {
    await removeLegacySelection()

    expect(removeLegacyLastSelectedCharacterMock).toHaveBeenCalledTimes(1)
  })

  it('못 지워도 던지지 않는다. 다음에 켤 때 다시 지운다', async () => {
    removeLegacyLastSelectedCharacterMock.mockRejectedValue(new Error('native'))

    await expect(removeLegacySelection()).resolves.toBeUndefined()
  })
})

describe('forget', () => {
  it('두 칸과 대표를 비우고 저장된 대표를 지운다', async () => {
    useCharacterSelectionStore.setState({
      selectedOcidByPage: { content: 'ocid-2', boss: 'ocid-3' },
      representativeOcid: 'ocid-3',
      isRepresentativeHydrated: true,
    })

    await useCharacterSelectionStore.getState().forget()

    expect(useCharacterSelectionStore.getState()).toMatchObject({
      selectedOcidByPage: { content: null, boss: null },
      representativeOcid: null,
      isRepresentativeHydrated: true,
    })
    expect(clearRepresentativeCharacterMock).toHaveBeenCalledTimes(1)
  })
})

// 대표 표식도 이 스토어가 든다. today 가 화면 상태로 사본을 들던 때는 캐릭터 관리에서 대표를 바꿔도
// 당기기 전까지 옛 캐릭터를 그렸다(#395).
describe('대표 표식', () => {
  it('hydrate 가 저장된 대표를 함께 읽는다', async () => {
    getRepresentativeCharacterMock.mockResolvedValue('ocid-3')

    await useCharacterSelectionStore.getState().hydrate()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-3')
    expect(useCharacterSelectionStore.getState().isRepresentativeHydrated).toBe(true)
  })

  // 미지정(`null`)도 읽은 결과다. 안 가르면 대표를 안 고른 사용자가 진입할 때마다 저장소를 다시
  // 읽고, 늦게 온 읽기가 방금 지운 대표를 되살린다.
  it('미지정도 읽은 것으로 남아 다시 읽지 않는다', async () => {
    await useCharacterSelectionStore.getState().hydrate()
    await useCharacterSelectionStore.getState().hydrate()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBeNull()
    expect(useCharacterSelectionStore.getState().isRepresentativeHydrated).toBe(true)
    expect(getRepresentativeCharacterMock).toHaveBeenCalledTimes(1)
  })

  it('고른 캐릭터가 이미 있어도 대표는 읽는다', async () => {
    useCharacterSelectionStore.getState().select('boss', 'ocid-2')
    getRepresentativeCharacterMock.mockResolvedValue('ocid-3')

    await useCharacterSelectionStore.getState().hydrate()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-3')
  })

  it('setRepresentative 는 메모리를 먼저 바꾸고 저장소에 쓴다', async () => {
    const write = deferred<void>()
    setRepresentativeCharacterMock.mockReturnValue(write.promise)

    const pending = useCharacterSelectionStore.getState().setRepresentative('ocid-2')

    // 저장이 끝나기 전에 구독자가 새 대표를 본다.
    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-2')
    expect(useCharacterSelectionStore.getState().isRepresentativeHydrated).toBe(true)
    expect(setRepresentativeCharacterMock).toHaveBeenCalledWith('ocid-2')

    write.resolve()
    await pending
  })

  it('null 이면 저장된 대표를 지운다', async () => {
    useCharacterSelectionStore.setState({ representativeOcid: 'ocid-2', isRepresentativeHydrated: true })

    await useCharacterSelectionStore.getState().setRepresentative(null)

    expect(useCharacterSelectionStore.getState().representativeOcid).toBeNull()
    expect(clearRepresentativeCharacterMock).toHaveBeenCalledTimes(1)
    expect(setRepresentativeCharacterMock).not.toHaveBeenCalled()
  })

  // 쓰기 실패를 삼키면 호출부가 실패를 모른다. 메모리는 새 값 그대로다(사용자가 받아들인 대가).
  it('쓰기가 실패하면 호출부로 올리고 메모리는 새 값을 든다', async () => {
    setRepresentativeCharacterMock.mockRejectedValue(new Error('disk full'))

    await expect(useCharacterSelectionStore.getState().setRepresentative('ocid-2')).rejects.toThrow('disk full')

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-2')
  })

  it('대표를 쓴 뒤의 hydrate 는 대표를 읽지 않는다', async () => {
    await useCharacterSelectionStore.getState().setRepresentative('ocid-2')

    await useCharacterSelectionStore.getState().hydrate()

    expect(getRepresentativeCharacterMock).not.toHaveBeenCalled()
    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-2')
  })

  // 온보딩의 순서. 목록을 저장하면 today 가 서서 hydrate 를 부르고, 대표는 그 뒤에 쓴다. 저장소
  // 읽기가 쓰기보다 늦게 도착해도 사용자가 고른 대표가 남아야 한다.
  it('기다리는 동안 대표를 썼으면 늦게 온 읽기가 덮지 않는다', async () => {
    const read = deferred<string | null>()
    getRepresentativeCharacterMock.mockReturnValue(read.promise)

    const hydrating = useCharacterSelectionStore.getState().hydrate()
    await useCharacterSelectionStore.getState().setRepresentative('ocid-2')
    read.resolve(null)
    await hydrating

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('ocid-2')
  })

  // `hydrate` 는 스케줄러 스토어의 `loadTrackedOcids` 가 `Promise.all` 로 기다린다. 표식 하나를 못
  // 읽었다고 추적 목록 적재까지 실패하면 안 된다.
  it('표식을 못 읽으면 던지지 않고 안 읽음으로 남는다', async () => {
    getRepresentativeCharacterMock.mockRejectedValue(new Error('native'))

    await expect(useCharacterSelectionStore.getState().hydrate()).resolves.toBeUndefined()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBeNull()
    expect(useCharacterSelectionStore.getState().isRepresentativeHydrated).toBe(false)
  })

  // 월드 이전 확인은 대표를 옮길지를 저장소 함수가 정한다. 그 뒤 메모리를 저장소에 맞춘다.
  it('reloadRepresentative 는 이미 든 값이 있어도 저장소 값으로 덮는다', async () => {
    useCharacterSelectionStore.setState({ representativeOcid: 'old', isRepresentativeHydrated: true })
    getRepresentativeCharacterMock.mockResolvedValue('new')

    await useCharacterSelectionStore.getState().reloadRepresentative()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('new')
  })

  it('reloadRepresentative 가 못 읽으면 든 값을 그대로 둔다', async () => {
    useCharacterSelectionStore.setState({ representativeOcid: 'old', isRepresentativeHydrated: true })
    getRepresentativeCharacterMock.mockRejectedValue(new Error('native'))

    await expect(useCharacterSelectionStore.getState().reloadRepresentative()).resolves.toBeUndefined()

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('old')
  })
})
