import { getTrackedCharacterOcids } from '../../../storage/character-selection'
import { setTrackingMode } from '../../../storage/tracking-mode'
import { readManualSeedsOnModeSwitch, writeManualSeeds } from '../seed'
import { useTrackingModeStore } from '../store'

// 저장 한 번이 저장소 함수에 넘기는 쓰는 곳. 넘기지 않은 저장소 함수는 저장의 트랜잭션이 끝나기를 기다리며 멈춘다.
const mockSession = { db: null, prefs: {}, notePreferenceRecords: (): void => undefined }
jest.mock('../../manual-save/run', () => ({
  ...jest.requireActual('../../manual-save/run'),
  runManualSave: jest.fn(async (_route: unknown, work: (session: unknown) => Promise<unknown>) => work(mockSession)),
}))

jest.mock('../../../storage/tracking-mode', () => ({
  getTrackingMode: jest.fn(),
  setTrackingMode: jest.fn(),
}))

jest.mock('../../../storage/character-selection', () => ({
  getTrackedCharacterOcids: jest.fn(),
}))

jest.mock('../seed', () => ({
  readManualSeedsOnModeSwitch: jest.fn(),
  writeManualSeeds: jest.fn(),
}))

beforeEach(() => {
  jest.mocked(setTrackingMode).mockReset()
  jest.mocked(setTrackingMode).mockResolvedValue(undefined)
  jest.mocked(getTrackedCharacterOcids).mockReset()
  jest.mocked(getTrackedCharacterOcids).mockResolvedValue(null)
  jest.mocked(readManualSeedsOnModeSwitch).mockReset()
  jest.mocked(readManualSeedsOnModeSwitch).mockResolvedValue({ seeds: [], unseeded: 0 })
  jest.mocked(writeManualSeeds).mockReset()
  jest.mocked(writeManualSeeds).mockResolvedValue(undefined)
  useTrackingModeStore.setState({ mode: 'auto' })
})

describe('setMode: 시드 트리거 (a): auto → manual 전환', () => {
  // 캐릭터마다 부르면 그 호출들이 단일 비행에 서로 합류해 전원이 첫 캐릭터의
  // 스케줄로 시드된다. 목록을 통째로 넘겨 회차를 하나로 만드는 것이 계약이다.
  it('auto에서 manual로 전환하면 추적 중인 ocid 목록을 한 번에 넘겨 읽고, 읽은 목록을 모드와 같은 저장에 쓴다', async () => {
    const seeds = [{ ocid: 'ocid-a', items: [] }]
    jest.mocked(getTrackedCharacterOcids).mockResolvedValue(['ocid-a', 'ocid-b', 'ocid-c'])
    jest.mocked(readManualSeedsOnModeSwitch).mockResolvedValue({ seeds, unseeded: 0 })

    await useTrackingModeStore.getState().setMode('manual')

    expect(readManualSeedsOnModeSwitch).toHaveBeenCalledTimes(1)
    expect(readManualSeedsOnModeSwitch).toHaveBeenCalledWith(['ocid-a', 'ocid-b', 'ocid-c'])
    expect(setTrackingMode).toHaveBeenCalledWith('manual', mockSession)
    expect(writeManualSeeds).toHaveBeenCalledWith(seeds, mockSession)
  })

  it('추적 목록이 아직 없으면(null) 빈 목록을 넘긴다. 시드가 할 일이 없다', async () => {
    await useTrackingModeStore.getState().setMode('manual')

    expect(readManualSeedsOnModeSwitch).toHaveBeenCalledWith([])
    expect(useTrackingModeStore.getState().mode).toBe('manual')
  })

  it('이미 manual인 상태에서 다시 manual을 선택하면 시드하지 않는다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })

    await useTrackingModeStore.getState().setMode('manual')

    expect(readManualSeedsOnModeSwitch).not.toHaveBeenCalled()
  })

  // 일부 캐릭터를 못 채워도 채운 캐릭터는 수동으로 쓸 수 있다. 모달은 못 채운 수를 받아 토스트만 띄운다.
  it('못 채운 캐릭터가 있어도 모드는 manual 로 저장하고 못 채운 수를 돌려준다', async () => {
    jest.mocked(readManualSeedsOnModeSwitch).mockResolvedValue({ seeds: [], unseeded: 2 })

    await expect(useTrackingModeStore.getState().setMode('manual')).resolves.toEqual({ unseeded: 2 })

    expect(setTrackingMode).toHaveBeenCalledWith('manual', mockSession)
    expect(useTrackingModeStore.getState().mode).toBe('manual')
  })

  it('manual에서 auto로 전환하면 시드하지 않는다', async () => {
    useTrackingModeStore.setState({ mode: 'manual' })

    await useTrackingModeStore.getState().setMode('auto')

    expect(readManualSeedsOnModeSwitch).not.toHaveBeenCalled()
    expect(getTrackedCharacterOcids).not.toHaveBeenCalled()
  })
})
