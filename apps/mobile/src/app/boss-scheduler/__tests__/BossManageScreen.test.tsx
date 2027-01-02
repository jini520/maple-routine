// `BossManageScreen.test.tsx` 574줄의 **명세를 읽어 다시 쓴 것**이다.
import { resetCurrentPageForTests, setCurrentPage } from '../../../navigation/current-page'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'
import { create, type StoreApi, type UseBoundStore } from 'zustand'

import { bossesInSection, bossKeyOfApiName } from '@maple-routine/core/lib/boss/bosses'
import { INITIAL_BOSS_CATALOG, setBossCatalog } from '@maple-routine/core/lib/boss/catalog'
import type { BossCatalog } from '@maple-routine/core/types/boss-catalog'
import {
  useBossSchedulerStore,
  type BossCharacterView,
  type BossSchedulerStore,
} from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule, type BossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import type { MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import type { BossDifficulty, ManualTrackedItem } from '@maple-routine/core/types'

import { columnsOf, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { ScreenStack } from '../../../navigation/__tests__/screen-stack'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setHapticsPort } from '@maple-routine/core/native/ports'
import { BossManageScreen } from '../BossManageScreen'

/** 시즌이 끝난 메이린을 다시 연 표. 번들은 서버가 적은 시즌 끝(2026-09-16)을 들어 지금 기간에는 안 선다. */
function withMeirinOpen(): BossCatalog {
  return {
    ...INITIAL_BOSS_CATALOG,
    bosses: INITIAL_BOSS_CATALOG.bosses.map((boss) =>
      boss.key === 'meirin' ? { ...boss, validFrom: undefined, validUntil: undefined } : boss,
    ),
  }
}

beforeEach(() => {
  setBossCatalog(withMeirinOpen())
})

afterAll(() => {
  setBossCatalog(INITIAL_BOSS_CATALOG)
})

const mockShowError = jest.fn()
const mockShowInfo = jest.fn()
const mockShowSuccess = jest.fn()
const goBack = jest.fn()

// 머리의 `hh:mm:ss 기준` 은 쿼리 캐시를 읽는다. 이 화면 테스트는 프로바이더 없이 그리므로 값만 돌려준다.
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: jest.fn(() => null) }))

// 가운데 창이 자기 안에 토스트 스택을 두어 훅으로도 읽힌다. 띄운 토스트는 없다.
jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: Object.assign(() => ({ toasts: [], dismiss: () => undefined }), {
    getState: () => ({ showError: mockShowError, showSuccess: mockShowSuccess, showInfo: mockShowInfo }),
  }),
}))

// 넥슨에서 받은 스케줄은 스토어가 아니라 `useBossSchedule` 이 낸다. 스토어에는 기기 값(파티 인원 · 수동
// 추적)만 남는다. 출처가 둘이라 목도 둘이다.
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: jest.fn(),
}))

jest.mock('@maple-routine/core/features/boss-scheduler/store', () => ({
  useBossSchedulerStore: jest.fn(),
  partySizeKey: (ocid: string, boss: string, difficulty: string) => `${ocid}:${boss}:${difficulty}`,
}))

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))

const mockedSchedule = jest.mocked(useBossSchedule)
const mockedStore = jest.mocked(useBossSchedulerStore)
const mockedNavigation = jest.mocked(useScreenNavigation)

type Schedule = BossSchedule
type Store = BossSchedulerStore

/** 참조표에서 뽑은 보이는 이름. 손으로 적으면 데이터가 바뀔 때 조용히 어긋난다. */
const WEEKLY_NAMES = bossesInSection('weekly').map((entry) => entry.name)
const SEASON_NAME = bossesInSection('eventWeekly')[0].name
const MONTHLY_NAME = bossesInSection('monthly')[0].name

/** 보이는 이름에서 보스 key. 스토어 호출과 추적 항목은 key 를 든다. */
/** 스크린리더에서 숨긴 꾸밈까지 찾는다. */
const HIDDEN = { includeHiddenElements: true }

const keyOf = (name: string): string => bossKeyOfApiName(name) ?? name

/** 훅이 내는 스케줄. 이 화면은 캐릭터 목록 · 상태 · 추적 순서를 읽는다. */
function mockSchedule(overrides: Partial<Schedule> = {}): Schedule {
  const schedule: Schedule = {
    status: 'loaded',
    characters: [],
    error: null,
    trackedOcids: ['ocid-1'],
    manualCompletedByOcid: {},
    refresh: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  mockedSchedule.mockReturnValue(schedule)
  return schedule
}

/** 목 스토어의 실물. 받기가 저장된 목록을 바꾼 것을 흉내 낼 때 `setState` 로 바꾼다. */
let liveStore: UseBoundStore<StoreApi<Store>>

function mockStore(overrides: Partial<Store> = {}): Store {
  const base = {
    partySizes: {},
    partyShares: {},
    manualTrackedByOcid: {},
    saveBossManageDraft: jest.fn(async () => ({ status: 'saved' as const })),
    ...overrides,
  } as Store

  // 탭이 걷혔다. 목이 흉내 낼 탭 상태가 없다.
  const live = create<Store>(() => base)
  liveStore = live
  mockedStore.mockImplementation(() => live())
  return base
}

/** 화면을 연 동안 받기가 저장된 값을 바꾼다. */
async function receive(change: Partial<Store>): Promise<void> {
  await act(async () => {
    liveStore.setState(change)
  })
}

/** 화면에 선 섹션 헤더를 위에서 아래 순서로. 스케줄러 화면의 같은 이름 헬퍼와 같은 규칙이다. */
function sectionOrder(): string[] {
  return screen
    .queryAllByTestId(/^boss-section-header-/)
    .map((node) => String(node.props.testID).replace('boss-section-header-', ''))
}

/** 그 무리 묶음 제목 안의 글자들을 앞에서부터. 제목과 수가 따로 선다. */
function headerTexts(cycle: 'weekly' | 'monthly'): string[] {
  return within(screen.getByTestId(`boss-section-header-${cycle}`))
    .queryAllByText(/.+/)
    .map((node) => String(node.props.children))
}

function character(overrides: Partial<BossCharacterView> = {}): BossCharacterView {
  return {
    ocid: 'ocid-1',
    characterName: '낟낟',
    weeklyBosses: [],
    monthlyBosses: [],
    weeklyBossClearCount: null,
    weeklyBossClearLimitCount: null,
    isStale: false,
    syncedAt: null,
    error: null,
    ...overrides,
  }
}

function registeredBoss(overrides: Partial<MatchedBoss> = {}): MatchedBoss {
  return {
    apiName: '자쿰',
    difficulty: 'chaos',
    cycle: 'weekly',
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
    bossKey: 'zakum',
    portraitAssetId: 'zakum',
    isSeasonBoss: false,
    ...overrides,
  }
}

function trackedBoss(bossName: string, difficulty: BossDifficulty): ManualTrackedItem {
  return { kind: 'boss', bossKey: keyOf(bossName), difficulty }
}

async function renderScreen(): Promise<ReturnType<typeof renderOverlay>> {
  return renderOverlay(<ScreenStack screen={BossManageScreen} />)
}

/** 아래 `저장`. 확인 창에도 같은 글자가 있어 testID 로 찾는다. */
function saveButton(): AtomElement {
  return screen.getByTestId('boss-manage-save')
}

/** 파티 모달을 열어 인원을 `steps` 만큼 올리고 `적용` 한다. */
async function applyPartySize(bossName: string, steps: number): Promise<void> {
  await press(screen.getByLabelText(`${bossName} 파티 인원과 비율 변경`))
  for (let i = 0; i < steps; i += 1) await press(screen.getByLabelText(`${bossName} 파티원 수 증가`))
  await press(screen.getByText('적용'))
}

const EVEN_SHARES = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

/** 수동 모드 행의 추적 토글. 이 체크박스 역할의 누르개에 보스명이 `aria-label` 로 박혀 있다. */
function rowToggle(bossName: string): AtomElement {
  return screen.getByLabelText(bossName)
}

/** 보스 행의 카드 */
function row(bossName: string): AtomElement {
  return screen.getByTestId(`boss-manage-row-${keyOf(bossName)}`)
}

function stateOf(node: AtomElement): { selected?: boolean; disabled?: boolean; checked?: boolean } {
  return (node.props.accessibilityState ?? {}) as {
    selected?: boolean
    disabled?: boolean
    checked?: boolean
  }
}

/** 행의 난이도 고르개를 펼치고 그 난이도를 고른다. 접힌 동안에는 고른 난이도 하나만 보인다. */
async function pickDifficulty(bossName: string, current: string, next: string): Promise<void> {
  await press(screen.getByLabelText(`${bossName} 난이도 ${current}, 눌러서 바꾸기`))
  await press(screen.getByLabelText(`${bossName} ${next}`))
}

beforeEach(() => {
  mockShowError.mockClear()
  mockShowInfo.mockClear()
  mockShowSuccess.mockClear()
  goBack.mockClear()
  mockedNavigation.mockReturnValue({ navigate: jest.fn(), goBack, setParams: jest.fn() } as never)
  useTrackingModeStore.setState({ mode: 'auto' })
  // 케이스가 한쪽만 고쳐도 다른 쪽이 비지 않게 둘 다 기본값으로 세운다.
  mockSchedule()
  mockStore()
})

// 보스 스케줄러 위에 열린 보스 관리는 `useCharacterSelectionStore` 의 보스 칸을 함께 쓴다. 따로 적지 않은 케이스는 그 경우다.
// 실물 스토어라 값이 파일 안에서 넘어가므로 테스트마다 되돌린다.
beforeEach(() => {
  resetCurrentPageForTests()
  setCurrentPage('Boss')
  useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
})

describe('BossManageScreen: 공통', () => {
  // 제목 줄 우측의 compact 드롭다운이 **초상화 레일**이 됐다. 캐릭터 이름은
  // 이제 SVG 곡선 글자라 `getByText` 로 안 잡힌다. 레일이 섰는지로 본다.
  //
  // 설정에서 여는 하위 페이지라 하단바가 없고, 돌아가는 일은 화면의 ← 가 진다.
  it('제목·캐릭터 레일이 보이고, 뒤로 버튼이 화면을 닫는다', async () => {
    mockSchedule({ characters: [character()] })

    await renderScreen()

    expect(screen.getByText('보스 관리')).toBeTruthy()
    expect(screen.getByTestId('character-rail')).toBeTruthy()
    await act(async () => {
      fireEvent.press(screen.getByLabelText('뒤로'))
    })
    expect(goBack).toHaveBeenCalled()
  })

  it('표시할 캐릭터가 없으면 안내 문구를 보여준다', async () => {
    mockSchedule({ status: 'loaded', characters: [] })

    await renderScreen()

    expect(screen.getByText(/캐릭터를 먼저 선택해주세요/)).toBeTruthy()
  })

  // 조회가 끝나기 전에는 빈 상태 문구로 위장하지 않는다.
  it('조회가 끝나기 전에는 빈 상태 문구 대신 로딩 카드를 보여준다', async () => {
    mockSchedule({ status: 'loading', characters: [] })

    await renderScreen()

    expect(screen.getByText('불러오고 있어요')).toBeTruthy()
    expect(screen.queryByText(/캐릭터를 먼저 선택해주세요/)).toBeNull()
  })

  // 스케줄러가 한 목록이 되면서 이 화면의 탭도 함께 걷혔다. 공유할 상대가 사라졌으므로
  // 되살리지 말 것.
  it('탭 없이 월간·주간이 한 목록에 서고, 월간이 위다', async () => {
    mockSchedule({ characters: [character()] })

    await renderScreen()

    expect(screen.getByText(MONTHLY_NAME)).toBeTruthy()
    expect(screen.getByText(WEEKLY_NAMES[0])).toBeTruthy()
    expect(screen.queryByRole('button', { name: '월간' })).toBeNull()
    expect(sectionOrder()).toEqual(['monthly', 'weekly'])
  })

  // 보스 스케줄러 위에 열렸으면 고른 캐릭터를 스케줄러와 함께 쓴다. 여기서 바꾼 캐릭터는 돌아가도 스케줄러에 남는다.
  it('레일에서 다른 초상화를 누르면 보스 칸이 그 ocid 가 된다', async () => {
    mockSchedule({
      characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })
    await renderScreen()

    await press(screen.getAllByTestId('character-portrait')[1])

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
  })

  // 훅이 내는 것은 레벨 내림차순이고, 그 위에 캐릭터 관리에서 정한 저장 배열 순서를 얹는다.
  // 그래서 **입력과 다른 순서**로 주는 것이 이 케이스의 요점이다. 스케줄러 화면의 같은 이름 케이스와
  // 짝이다. 두 화면이 다른 차례로 서면 같은 캐릭터를 오갈 때마다 다시 찾아야 한다.
  it('레일 순서는 훅 순서가 아니라 trackedOcids 저장 순서다', async () => {
    mockSchedule({
      trackedOcids: ['ocid-2', 'ocid-1'],
      characters: [
        character({ characterName: '캐릭터1' }),
        character({ ocid: 'ocid-2', characterName: '캐릭터2' }),
      ],
    })

    await renderScreen()

    expect(
      screen.getAllByTestId('character-portrait').map((node) => node.props.accessibilityLabel),
    ).toEqual([expect.stringContaining('캐릭터2'), expect.stringContaining('캐릭터1')])
  })

  // 순서를 정하는 함수가 목록의 크기를 바꾸면 안 된다. 저장 직후와 동기화의 중간 커밋에서 두 목록이
  // 한순간 어긋나는데, 그때 초상화가 통째로 사라지는 것이 가장 나쁜 실패다.
  it('저장 목록에 없는 캐릭터도 레일에서 사라지지 않는다', async () => {
    mockSchedule({
      trackedOcids: ['ocid-2'],
      characters: [
        character({ characterName: '캐릭터1' }),
        character({ ocid: 'ocid-2', characterName: '캐릭터2' }),
      ],
    })

    await renderScreen()

    expect(
      screen.getAllByTestId('character-portrait').map((node) => node.props.accessibilityLabel),
    ).toEqual([expect.stringContaining('캐릭터2'), expect.stringContaining('캐릭터1')])
  })

  // 폴백도 같은 순서를 봐야 한다. `resolveSelectedCharacter` 는 목록의 첫 번째를 고르므로, 훅
  // 순서를 넘기면 아직 아무것도 안 고른 사용자에게 스케줄러와 다른 캐릭터가 열린다.
  it('아직 안 골랐으면 저장 순서의 첫 캐릭터가 열린다', async () => {
    mockSchedule({
      trackedOcids: ['ocid-2', 'ocid-1'],
      characters: [
        character({ characterName: '캐릭터1' }),
        character({ ocid: 'ocid-2', characterName: '캐릭터2' }),
      ],
    })

    await renderScreen()

    const 고른칸 = screen
      .getAllByTestId('character-portrait')
      .find((node) => stateOf(node).selected === true)
    expect(고른칸?.props.accessibilityLabel).toEqual(expect.stringContaining('캐릭터2'))
  })
})

describe('BossManageScreen: 수동 모드', () => {
  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
  })

  it('주간 탭에 참조표의 주간 보스가 나오고, 추적 중인 보스만 선택 상태다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })

    await renderScreen()

    expect(stateOf(rowToggle('자쿰')).checked).toBe(true)
    expect(stateOf(rowToggle('매그너스')).checked).toBe(false)
  })

  it('추적 중인 행에만 난이도 고르개와 파티 줄이 선다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard')] } })

    await renderScreen()

    expect(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기')).toBeTruthy()
    expect(screen.getByLabelText('스우 파티 인원과 비율 변경')).toBeTruthy()
    expect(screen.queryByLabelText(/^자쿰 난이도 /)).toBeNull()
    expect(screen.queryByLabelText('자쿰 파티 인원과 비율 변경')).toBeNull()
  })

  // 추적은 카드 오른쪽 끝의 체크박스가 보인다. 컨텐츠 관리와 같다. 상자는 꾸밈이라 읽히지 않고, 읽는 것은 카드 토글의 체크 상태다.
  it('모든 행에 체크박스가 서고, 추적 중인 행만 켜진다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard'), trackedBoss('자쿰', 'chaos')] } })

    await renderScreen()

    const box = (bossName: string): AtomElement => within(row(bossName)).getByTestId('checkbox-box', HIDDEN)
    // 켜진 상자만 체크를 그린다.
    expect(box('스우').children).not.toHaveLength(0)
    expect(box('자쿰').children).not.toHaveLength(0)
    expect(box('매그너스').children).toHaveLength(0)
  })

  // 바탕 판이 없어 펼친 배지가 바로 오른쪽 이름 위에 겹치고, 난이도가 넷이면 파티 요약까지 닿는다.
  it('고르개를 펼친 동안 그 행의 이름과 파티 요약을 감추고, 다 접히면 다시 세운다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard'), trackedBoss('자쿰', 'chaos')] } })
    await renderScreen()

    await press(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))

    expect(within(row('스우')).queryByText('스우')).toBeNull()
    expect(screen.queryByLabelText('스우 파티 인원과 비율 변경')).toBeNull()
    // 다른 행은 그대로다.
    expect(within(row('자쿰')).getByText('자쿰')).toBeTruthy()
    expect(screen.getByLabelText('자쿰 파티 인원과 비율 변경')).toBeTruthy()

    await press(screen.getByLabelText('스우 익스트림'))

    await waitFor(() => expect(within(row('스우')).getByText('스우')).toBeTruthy())
    expect(screen.getByLabelText('스우 파티 인원과 비율 변경')).toBeTruthy()
  })

  // 누를 때마다 저장하면 그만큼 서버 동기화가 깨어난다. 누른 것은 초안에 들고 화면은 초안을 얹어 그린다.
  it('미추적 보스를 탭하면 기본 난이도(등록 난이도 우선)로 초안에 들고, 저장하지 않는다', async () => {
    const store = mockStore()
    mockSchedule({
      characters: [
        character({
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'extreme' })],
        }),
      ],
    })
    await renderScreen()

    await press(rowToggle('스우'))

    expect(stateOf(rowToggle('스우')).checked).toBe(true)
    expect(screen.getByLabelText('스우 난이도 익스트림, 눌러서 바꾸기')).toBeTruthy()
    expect(store.saveBossManageDraft).not.toHaveBeenCalled()

    await press(saveButton())

    expect(store.saveBossManageDraft).toHaveBeenCalledTimes(1)
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: 'extreme' }, party: {} })
  })

  it('등록 난이도가 없으면 참조표의 첫 난이도로 든다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore()
    await renderScreen()

    await press(rowToggle('스우'))
    await press(saveButton())

    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: 'normal' }, party: {} })
  })

  it('추적 중인 보스를 탭하면 추적 안 함이 초안에 든다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard')] } })
    await renderScreen()

    await press(rowToggle('스우'))

    expect(stateOf(rowToggle('스우')).checked).toBe(false)
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: null }, party: {} })
  })

  // 캐릭터 관리의 저장 버튼과 같은 규칙이다. 다시 켜면 저장된 난이도로 돌아가 바꾼 것이 없다.
  it('바꾼 것이 없으면 `저장` 을 누를 수 없고, 껐다 다시 켜면 다시 꺼진다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard')] } })
    await renderScreen()

    expect(stateOf(saveButton()).disabled).toBe(true)
    await press(rowToggle('스우'))
    expect(stateOf(saveButton()).disabled).toBe(false)
    await press(rowToggle('스우'))

    expect(screen.getByLabelText('스우 난이도 하드, 눌러서 바꾸기')).toBeTruthy()
    expect(stateOf(saveButton()).disabled).toBe(true)
  })

  // 바꾸기 전 난이도를 들지 않는다. 보스마다 마지막에 고른 난이도만 남는다.
  it('추적 중인 보스의 다른 난이도를 고르면 그 보스의 난이도만 초안에 든다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'hard')] } })
    await renderScreen()

    await pickDifficulty('스우', '하드', '익스트림')

    expect(screen.getByLabelText('스우 난이도 익스트림, 눌러서 바꾸기')).toBeTruthy()
    expect(store.saveBossManageDraft).not.toHaveBeenCalled()
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: 'extreme' }, party: {} })
  })

  // 행에는 스테퍼가 없다. 수 하나만 올리고 내릴 수 있어 비율이 들어갈 자리가 없다.
  it('파티 줄은 결정석 몫을 적고, 연필 · 배지 버튼으로 모달을 연다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({
      manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'extreme')] },
      partySizes: { 'ocid-1:lotus:extreme': 2 },
      partyShares: {
        'ocid-1:lotus:extreme': {
          crystalMyShare: 2,
          crystalSharesTotal: 3,
          splitFeePercent: 3,
        },
      },
    })
    await renderScreen()

    // 소수 셋째 자리까지다. 보스 수익 카드와 같은 수를 적는다.
    expect(screen.getByText('66.667%')).toBeTruthy()
    expect(screen.queryByText('결정석')).toBeNull()
    // `변경` 글자 대신 연필이다.
    expect(screen.queryByText('변경')).toBeNull()
    expect(within(screen.getByLabelText('스우 파티 인원과 비율 변경')).getByTestId('party-share-pencil', HIDDEN)).toBeTruthy()

    await press(screen.getByLabelText('스우 파티 인원과 비율 변경'))

    expect(screen.getByTestId('party-size-modal')).toBeTruthy()
  })

  // 스우 익스트림의 상한은 2인이다(`boss-crystal-prices.json`). 화면이 숫자를 정하지 않는다.
  it('상한은 (보스, 난이도)마다 다르고, 모달의 `적용` 은 저장하지 않고 초안에 넣는다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore({
      manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'extreme')] },
      partySizes: { 'ocid-1:lotus:extreme': 2 },
    })
    await renderScreen()

    await press(screen.getByLabelText('스우 파티 인원과 비율 변경'))

    // 익스트림 상한은 2 다. 배지가 그것을 말하고 스테퍼의 + 가 막힌다.
    expect(screen.getByText('최대 2명')).toBeTruthy()
    expect(stateOf(screen.getByLabelText('스우 파티원 수 증가')).disabled).toBe(true)

    await press(screen.getByLabelText('스우 파티원 수 감소'))
    await press(screen.getByText('적용'))

    expect(store.saveBossManageDraft).not.toHaveBeenCalled()
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', {
      tracking: {},
      party: { 'ocid-1:lotus:extreme': { bossKey: 'lotus', difficulty: 'extreme', partySize: 1, shares: EVEN_SHARES } },
    })
  })

  // 고친 값이 어디에도 안 보이면 `적용` 이 먹지 않은 것으로 읽힌다. 토스트는 `저장` 의 결과만 알린다.
  it('`적용` 한 값이 파티 요약과 다시 연 모달에 보이고, `적용` 에는 토스트가 없다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })
    await renderScreen()

    await applyPartySize('자쿰', 2)

    expect(screen.getByText('파티 3인')).toBeTruthy()
    expect(mockShowSuccess).not.toHaveBeenCalled()
    await press(screen.getByLabelText('자쿰 파티 인원과 비율 변경'))
    expect(within(screen.getByTestId('party-size-panel')).getByText('3')).toBeTruthy()
  })

  // 바꾼 행이 화면에 그대로 있어 무엇이 저장되지 않았는지 보인다. 다시 누를 수 있다.
  it('추적 목록을 쓰지 못하면 `추적 목록을 저장하지 못했습니다` 를 띄우고 초안이 남는다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ saveBossManageDraft: jest.fn(async () => ({ status: 'trackingFailed' as const })) })
    await renderScreen()

    await press(rowToggle('자쿰'))
    await press(saveButton())

    expect(mockShowError).toHaveBeenCalledWith('추적 목록을 저장하지 못했습니다')
    expect(stateOf(rowToggle('자쿰')).checked).toBe(true)
    expect(stateOf(saveButton()).disabled).toBe(false)
  })

  // 자동 모드에는 추적 목록이 없어서, 파티만 실패했는데 `추적 목록` 을 말하면 저장하지 않은 것을 가리키게 된다.
  it('파티 설정을 쓰지 못하면 `파티원 수를 저장하지 못했습니다` 를 띄우고 초안이 남는다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore({
      manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos'), trackedBoss('스우', 'hard')] },
      saveBossManageDraft: jest.fn(async () => ({ status: 'partyFailed' as const })),
    })
    await renderScreen()

    await applyPartySize('자쿰', 1)
    await applyPartySize('스우', 1)
    await press(saveButton())

    expect(mockShowError).toHaveBeenCalledWith('파티원 수를 저장하지 못했습니다')
    // 한 요청이라 하나도 남지 않았다. 다시 누르면 바꾼 것을 모두 다시 보낸다.
    ;(store.saveBossManageDraft as jest.Mock).mockResolvedValue({ status: 'saved' })
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenLastCalledWith('ocid-1', {
      tracking: {},
      party: {
        'ocid-1:zakum:chaos': { bossKey: 'zakum', difficulty: 'chaos', partySize: 2, shares: EVEN_SHARES },
        'ocid-1:lotus:hard': { bossKey: 'lotus', difficulty: 'hard', partySize: 2, shares: EVEN_SHARES },
      },
    })
  })

  // 저장이 거절 문구를 띄운다. 같은 초안을 다시 눌러도 같은 답이라 초안을 버린다.
  it('다른 기기 때문에 거절되면 실패 문구를 띄우지 않고 초안을 버린다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ saveBossManageDraft: jest.fn(async () => ({ status: 'rejected' as const })) })
    await renderScreen()

    await press(rowToggle('자쿰'))
    await press(saveButton())

    expect(mockShowError).not.toHaveBeenCalled()
    expect(stateOf(rowToggle('자쿰')).checked).toBe(false)
    expect(stateOf(saveButton()).disabled).toBe(true)
  })

  // 저장 뒤에도 레일로 다른 캐릭터를 이어서 고치는 화면이다. 성공 문구는 없다.
  it('저장하면 `저장` 이 다시 꺼지고 화면에 남는다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore()
    ;(store.saveBossManageDraft as jest.Mock).mockImplementation(async () => {
      liveStore.setState({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('스우', 'normal')] } })
      return { status: 'saved' }
    })
    await renderScreen()

    await press(rowToggle('스우'))
    await press(saveButton())

    expect(stateOf(saveButton()).disabled).toBe(true)
    expect(stateOf(rowToggle('스우')).checked).toBe(true)
    expect(mockShowSuccess).not.toHaveBeenCalled()
    expect(goBack).not.toHaveBeenCalled()
  })

  // 관리 화면을 연 동안에도 받기가 저장된 목록을 바꿀 수 있다. 목록 전체를 복사해 두면 만지지 않은 항목까지 옛 값으로 덮는다.
  it('화면을 연 동안 받은 보스가 만지지 않은 행에 보이고, 저장은 바꾼 보스만 넘긴다', async () => {
    mockSchedule({ characters: [character()] })
    const store = mockStore()
    await renderScreen()

    await press(rowToggle('스우'))
    await receive({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })

    expect(stateOf(rowToggle('자쿰')).checked).toBe(true)
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: 'normal' }, party: {} })
  })

  // 받기가 추적 캐릭터를 바꿔 고른 캐릭터가 넘어가도 앞 캐릭터의 초안이 새 캐릭터의 행에 얹히지 않는다.
  it('초안의 주인이 아닌 캐릭터에는 초안이 얹히지 않는다', async () => {
    mockSchedule({ characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })] })
    await renderScreen()

    await press(rowToggle('스우'))
    await act(async () => {
      useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: 'ocid-2' } })
    })

    expect(stateOf(rowToggle('스우')).checked).toBe(false)
    expect(stateOf(saveButton()).disabled).toBe(true)
  })
})

// 보스 수입 · 설정 · today 빠른 이동에서 연 보스 관리는 보스 스케줄러를 떠난 자리에서 열린 것이다.
describe('BossManageScreen: 다른 페이지에서 열 때', () => {
  const twoCharacters = (): void => {
    mockSchedule({ characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })] })
  }

  it('보스 스케줄러가 지금 페이지면 그 선택으로 열린다', async () => {
    twoCharacters()
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: 'ocid-2' } })

    await renderScreen()

    expect(screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected)).toEqual([false, true])
  })

  it('다른 페이지에서 열면 보스 스케줄러의 선택과 상관없이 첫 캐릭터로 열린다', async () => {
    twoCharacters()
    setCurrentPage('Profit')
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'ocid-2', boss: 'ocid-2' } })

    await renderScreen()

    expect(screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected)).toEqual([true, false])
  })

  it('다른 페이지에서 연 화면에서 고른 캐릭터는 보스 칸에 쓰지 않는다', async () => {
    twoCharacters()
    setCurrentPage('Today')
    await renderScreen()

    await press(screen.getAllByTestId('character-portrait')[1])

    expect(screen.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected)).toEqual([false, true])
    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBeNull()
  })
})

describe('BossManageScreen: 자동 모드', () => {
  // 상단 안내 한 줄을 없앤다. 체크박스가 없고 파티 요약만 있다는 것을 화면이 이미
  // 보여 준다. 설명은 보스 관리 FAQ(`boss-manage` 묶음)가 진다.
  it('안내 문구 없이 등록 보스만 나오고 체크 토글이 없다', async () => {
    mockSchedule({ characters: [character({ weeklyBosses: [registeredBoss()] })] })

    await renderScreen()

    expect(screen.queryByText(/자동 모드에서는 목록이 게임 등록 기준이에요/)).toBeNull()
    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.queryByText('매그너스')).toBeNull()
    // 수동 모드의 행 토글 버튼과 체크박스가 없다.
    expect(screen.queryByLabelText('자쿰')).toBeNull()
    expect(screen.queryByTestId('checkbox-box', HIDDEN)).toBeNull()
  })

  it('토글을 켜면 전체 보스가 나와 미등록 보스도 파티를 미리 설정할 수 있다', async () => {
    mockSchedule({ characters: [character({ weeklyBosses: [registeredBoss()] })] })
    await renderScreen()

    await press(screen.getByLabelText('모든 보스 보기'))

    expect(screen.getByText('매그너스')).toBeTruthy()
    expect(stateOf(screen.getByLabelText('모든 보스 보기')).checked).toBe(true)
  })

  // 스위치만 표적이면 44x24 하나뿐이다. 줄의 글자를 눌러도 켜져야 한다.
  it.each(['모든 보스 보기', '끄면 스케줄러에 등록한 보스만 보여요'])('`모든 보스 보기` 줄의 글자(%s)를 눌러도 켜진다', async (글자) => {
    mockSchedule({ characters: [character({ weeklyBosses: [registeredBoss()] })] })
    await renderScreen()
    const 스위치 = screen.getByLabelText('모든 보스 보기')

    await press(within(스위치).getByText(글자))

    expect(stateOf(스위치).checked).toBe(true)
  })

  // 등록 보스가 하나도 없으면 토글이 꺼져 있어도 전체로 대체한다.
  it('등록된 보스가 하나도 없으면 토글이 꺼져 있어도 전체 목록이다', async () => {
    mockSchedule({ characters: [character()] })

    await renderScreen()

    expect(stateOf(screen.getByLabelText('모든 보스 보기')).checked).toBe(false)
    expect(screen.getByText('자쿰')).toBeTruthy()
    expect(screen.getByText('매그너스')).toBeTruthy()
  })

  // 자동 모드의 초안에는 파티 설정만 든다. 추적은 게임 등록을 따른다.
  it('등록 난이도가 기본 선택되고, `저장` 은 그 난이도의 파티 설정만 넘긴다', async () => {
    const store = mockStore()
    mockSchedule({
      characters: [
        character({
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard' })],
        }),
      ],
    })
    await renderScreen()

    await applyPartySize('스우', 1)
    expect(store.saveBossManageDraft).not.toHaveBeenCalled()
    await press(saveButton())

    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', {
      tracking: {},
      party: { 'ocid-1:lotus:hard': { bossKey: 'lotus', difficulty: 'hard', partySize: 2, shares: EVEN_SHARES } },
    })
  })

  // 자동 모드의 난이도 선택은 멤버십이 아니라 "편집 대상" 전환이다.
  it('자동 모드에서 난이도를 바꿔도 멤버십 API 를 부르지 않는다', async () => {
    const store = mockStore()
    mockSchedule({
      characters: [
        character({
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard' })],
        }),
      ],
    })
    await renderScreen()

    await pickDifficulty('스우', '하드', '익스트림')

    // 어느 난이도의 파티를 고칠지 고른 것일 뿐이라 바꾼 것이 아니다.
    expect(stateOf(saveButton()).disabled).toBe(true)

    await applyPartySize('스우', 1)
    await press(saveButton())
    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', {
      tracking: {},
      party: { 'ocid-1:lotus:extreme': { bossKey: 'lotus', difficulty: 'extreme', partySize: 2, shares: EVEN_SHARES } },
    })
  })

  // 이슈 #341. 고른 난이도는 어느 난이도의 파티 인원을 편집 중인가 라는 화면 전용 상태다.
  // 캐릭터를 옮기는 것이 그 편집을 끝내는 행위라 표를 비운다. 안 비우면 보스 이름만으로 다음
  // 캐릭터의 행에 남아, 등록이 노멀인 보스가 익스트림으로 선다.
  it('캐릭터를 옮기면 앞 캐릭터에서 고른 난이도가 따라오지 않는다', async () => {
    mockSchedule({
      characters: [
        character({
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard' })],
        }),
        character({
          ocid: 'ocid-2',
          characterName: '캐릭터2',
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'normal' })],
        }),
      ],
    })
    await renderScreen()

    await pickDifficulty('스우', '하드', '익스트림')
    expect(screen.getByLabelText('스우 난이도 익스트림, 눌러서 바꾸기')).toBeTruthy()

    await press(screen.getAllByTestId('character-portrait')[1])

    expect(screen.getByLabelText('스우 난이도 노멀, 눌러서 바꾸기')).toBeTruthy()
    expect(screen.queryByLabelText('스우 난이도 익스트림, 눌러서 바꾸기')).toBeNull()
  })

  // 표시만 틀리는 것이 아니다. 같은 값이 스테퍼로 흘러가 `partySizeKey` 의 다른 칸을 열고,
  // 거기서 수를 고치면 그 캐릭터가 잡지도 않는 난이도의 파티 인원이 기기에 적힌다.
  it('캐릭터를 옮긴 뒤 적용은 그 캐릭터의 등록 난이도로 저장한다', async () => {
    const store = mockStore()
    mockSchedule({
      characters: [
        character({
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'hard' })],
        }),
        character({
          ocid: 'ocid-2',
          characterName: '캐릭터2',
          weeklyBosses: [registeredBoss({ apiName: '스우', bossKey: 'lotus', difficulty: 'normal' })],
        }),
      ],
    })
    await renderScreen()

    await pickDifficulty('스우', '하드', '익스트림')
    await press(screen.getAllByTestId('character-portrait')[1])
    await applyPartySize('스우', 1)
    await press(saveButton())

    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-2', {
      tracking: {},
      party: { 'ocid-2:lotus:normal': { bossKey: 'lotus', difficulty: 'normal', partySize: 2, shares: EVEN_SHARES } },
    })
  })
})

describe('BossManageScreen: 주간 12개 한도', () => {
  // 참조표에서 앞에서부터 12마리를 뽑는다. 이름을 손으로 적지 않는다.
  const TWELVE = WEEKLY_NAMES.slice(0, WEEKLY_BOSS_CLEAR_LIMIT)

  const atLimit = (extra: Partial<Store> = {}): Store => {
    mockSchedule({ characters: [character({ worldKey: 'challengers' })] })
    return mockStore({
      manualTrackedByOcid: { 'ocid-1': TWELVE.map((name) => trackedBoss(name, 'normal')) },
      ...extra,
    })
  }

  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
  })

  // 카운트 규칙은 `countManualWeeklyBosses` 한 곳에만 있다. 화면이 다시 세면 선택 12/12 인데
  // 처치 11/12 인 모순이 생긴다.
  it('시즌 보스·월간 보스는 카운터에 포함하지 않는다', async () => {
    mockSchedule({ characters: [character({ worldKey: 'challengers' })] })
    mockStore({
      manualTrackedByOcid: {
        'ocid-1': [
          trackedBoss('자쿰', 'chaos'),
          trackedBoss(SEASON_NAME, 'hard'),
          trackedBoss(MONTHLY_NAME, 'hard'),
        ],
      },
    })

    await renderScreen()

    expect(screen.getByText(`추적 1/${WEEKLY_BOSS_CLEAR_LIMIT}`)).toBeTruthy()
  })

  // 12 는 주간 한도라 이 수가 주간 것임을 `주간` 묶음 제목이 대신 말한다. 스케줄러의 처치 수와 갈리게 `추적` 을 붙인다.
  it('카운터는 `주간` 묶음 제목 옆의 흐린 `추적 n/12` 이고 `월간` 에는 없다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })

    await renderScreen()

    expect(headerTexts('weekly')).toEqual(['주간', `추적 1/${WEEKLY_BOSS_CLEAR_LIMIT}`])
    expect(headerTexts('monthly')).toEqual(['월간'])
  })

  it('자동 모드에는 카운터를 표시하지 않는다. 선택 자체가 없다', async () => {
    useTrackingModeStore.setState({ mode: 'auto' })
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })

    await renderScreen()

    expect(screen.queryByText(`추적 1/${WEEKLY_BOSS_CLEAR_LIMIT}`)).toBeNull()
    expect(headerTexts('weekly')).toEqual(['주간'])
  })

  // 비활성 버튼은 클릭 이벤트가 나지 않아 이유를 알릴 수 없다.
  it('한도에 도달해도 미선택 보스의 토글을 비활성화하지 않는다', async () => {
    atLimit()
    await renderScreen()

    const blocked = rowToggle(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT])
    expect(stateOf(blocked).disabled).not.toBe(true)
  })

  // 그림 카드에서 글자만 흐리면 그림이 그대로 밝아 흐린 행으로 안 읽힌다. 컨텐츠 관리의 잠긴 행처럼 카드째 덮는다.
  it('한도가 찬 상태에서는 고르지 못하는 행에만 스크림을 덮는다', async () => {
    atLimit()
    await renderScreen()

    expect(within(row(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT])).getByTestId('boss-manage-limit-scrim', HIDDEN)).toBeTruthy()
    expect(within(row(TWELVE[0])).queryByTestId('boss-manage-limit-scrim', HIDDEN)).toBeNull()
    expect(within(row(MONTHLY_NAME)).queryByTestId('boss-manage-limit-scrim', HIDDEN)).toBeNull()
  })

  it('한도가 찬 상태에서 미선택 보스를 누르면 켜지 않고 정보 톤 토스트로 이유를 알린다', async () => {
    atLimit()
    await renderScreen()

    await press(rowToggle(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT]))

    expect(stateOf(rowToggle(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT])).checked).toBe(false)
    // 실패가 아니라 규칙 안내라 `showError` 가 아니다(그쪽은 자동 소멸이 없다).
    expect(mockShowInfo).toHaveBeenCalledWith(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
    expect(mockShowError).not.toHaveBeenCalled()
  })

  // 저장된 목록으로 세면 화면에서는 13개를 고를 수 있고 `저장` 을 누른 뒤에야 막힌다.
  it('아직 저장하지 않은 초안까지 세어, 초안으로 12개가 차면 `n/12` 가 따라가고 13번째를 켜지 않는다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ manualTrackedByOcid: { 'ocid-1': TWELVE.slice(0, 11).map((name) => trackedBoss(name, 'normal')) } })
    await renderScreen()

    await press(rowToggle(TWELVE[11]))

    expect(
      within(screen.getByTestId('boss-section-header-weekly')).getByText(`추적 ${WEEKLY_BOSS_CLEAR_LIMIT}/${WEEKLY_BOSS_CLEAR_LIMIT}`),
    ).toBeTruthy()
    await press(rowToggle(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT]))
    expect(stateOf(rowToggle(WEEKLY_NAMES[WEEKLY_BOSS_CLEAR_LIMIT])).checked).toBe(false)
    expect(mockShowInfo).toHaveBeenCalledWith(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
  })

  // 화면을 연 동안 받은 항목으로 목록이 늘어난 경우다. 저장 함수가 막고 초안은 남는다.
  it('저장 함수가 한도에 걸리면 같은 안내를 띄우고 초안이 남는다', async () => {
    mockSchedule({ characters: [character()] })
    mockStore({ saveBossManageDraft: jest.fn(async () => ({ status: 'limitReached' as const })) })
    await renderScreen()

    await press(rowToggle('자쿰'))
    await press(saveButton())

    expect(mockShowInfo).toHaveBeenCalledWith(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
    expect(stateOf(rowToggle('자쿰')).checked).toBe(true)
    expect(stateOf(saveButton()).disabled).toBe(false)
  })

  it('한도에 걸리지 않은 추가는 토스트를 띄우지 않는다', async () => {
    mockSchedule({ characters: [character()] })
    await renderScreen()

    await press(rowToggle('자쿰'))

    expect(mockShowInfo).not.toHaveBeenCalled()
  })

  it('한도에 도달해도 이미 선택된 보스는 해제할 수 있다', async () => {
    atLimit()
    await renderScreen()

    await press(rowToggle(TWELVE[0]))

    expect(stateOf(rowToggle(TWELVE[0])).checked).toBe(false)
  })

  it.each([
    ['시즌 보스', SEASON_NAME],
    ['월간 보스', MONTHLY_NAME],
  ])('한도에 도달해도 %s 는 선택할 수 있다', async (_label, name) => {
    atLimit()
    await renderScreen()

    await press(rowToggle(name))

    expect(stateOf(rowToggle(name)).checked).toBe(true)
    expect(mockShowInfo).not.toHaveBeenCalled()
  })
})

describe('BossManageScreen: 목록 구성', () => {
  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
  })

  it.each([
    ['챌린저스 월드 캐릭터에게는 시즌 보스가 나온다', 'challengers_2', true],
    ['일반 월드 캐릭터에게는 시즌 보스가 나오지 않는다', 'scania', false],
  ])('%s', async (_label, worldKey, shown) => {
    mockSchedule({ characters: [character({ worldKey })] })

    await renderScreen()

    expect(screen.queryByText(SEASON_NAME) !== null).toBe(shown)
  })

  // 스케줄러의 시즌 배지와 **같은 판정**이어야 두 화면이 갈라지지 않는다.
  it('월드를 모르면(구버전 캐시) 시즌 보스를 숨긴다', async () => {
    mockSchedule({ characters: [character({ worldKey: undefined })] })

    await renderScreen()

    expect(screen.queryByText(SEASON_NAME)).toBeNull()
  })

  it('자동 모드에서도 같은 규칙이 적용된다', async () => {
    useTrackingModeStore.setState({ mode: 'auto' })
    mockSchedule({ characters: [character({ worldKey: 'scania' })] })

    await renderScreen()

    expect(screen.queryByText(SEASON_NAME)).toBeNull()
  })
})


// 편집할 목록이 **빈 것이 아니라 모르는 것**이다. 체크박스를 세우면 사용자가 지금 추적을 고르고
// 있다고 믿는데, 그 선택은 조회가 돌아와야 뜻을 갖는다.
describe('조회 불가 캐릭터', () => {
  it('편집 목록 대신 안내가 선다', async () => {
    mockSchedule({
      status: 'loaded',
      characters: [character({ error: { kind: 'characterUnavailable' } })],
    })

    const { getByText } = await renderScreen()

    expect(getByText('이 캐릭터는 조회할 수 없습니다')).toBeTruthy()
    expect(getByText('캐릭터 관리로 이동하기')).toBeTruthy()
  })
})

// 켜고 끄는 것도 고른 값이 바뀌는 일이라 선택 촉각이다.
describe('`모든 보스 보기` 스위치의 촉각', () => {
  const select = jest.fn(async () => undefined)

  beforeEach(() => {
    select.mockClear()
    setHapticsPort({ tap: async () => {}, select })
  })

  afterEach(installNoopNativePorts)

  it('누르면 한 번 난다', async () => {
    mockSchedule({ characters: [character({ weeklyBosses: [registeredBoss()] })] })
    await renderScreen()

    await press(screen.getByLabelText('모든 보스 보기'))

    expect(select).toHaveBeenCalledTimes(1)
  })
})

// 확인 창의 버튼 하나하나는 컨텐츠 관리 화면 테스트가 본다. 두 화면이 같은 훅을 쓴다. 여기서는 보스 관리의 이동이 같은 창에 걸리는지 본다.
describe('BossManageScreen: 저장하지 않고 나갈 때 · 캐릭터를 바꿀 때', () => {
  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({ characters: [character(), character({ ocid: 'ocid-2', characterName: '캐릭터2' })] })
  })

  it('바꾼 것이 있으면 `←` 가 확인 창을 띄우고, `저장` 은 저장한 뒤 나간다', async () => {
    mockedNavigation.mockImplementation(
      jest.requireActual<typeof import('../../../hooks/useScreenNavigation')>('../../../hooks/useScreenNavigation')
        .useScreenNavigation,
    )
    const store = mockStore()
    await renderScreen()

    await press(rowToggle('스우'))
    await press(screen.getByLabelText('뒤로'))

    expect(screen.getByText('저장하지 않은 변경이 있어요')).toBeTruthy()
    expect(screen.getByTestId('screen-BossManage')).toBeTruthy()

    await press(screen.getByTestId('unsaved-changes-primary'))

    expect(store.saveBossManageDraft).toHaveBeenCalledWith('ocid-1', { tracking: { lotus: 'normal' }, party: {} })
    expect(screen.queryByTestId('screen-BossManage', HIDDEN)).toBeNull()
  })

  it('파티만 바꿨어도 캐릭터를 바꿀 때 확인 창을 띄우고, `버리기` 는 초안을 버리고 바꾼다', async () => {
    const store = mockStore({ manualTrackedByOcid: { 'ocid-1': [trackedBoss('자쿰', 'chaos')] } })
    await renderScreen()

    await applyPartySize('자쿰', 1)
    await press(screen.getAllByTestId('character-portrait')[1])

    expect(screen.getByText('저장하지 않은 변경이 있어요')).toBeTruthy()
    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBeNull()

    await press(screen.getByText('버리기'))

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
    expect(store.saveBossManageDraft).not.toHaveBeenCalled()
  })
})

const 원래_창 = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }

/** 창 크기를 바꾼다. 그린 뒤에 부르면 화면을 돌린 것이다. */
async function 창(width: number, height: number): Promise<void> {
  const size = { width, height, scale: 2, fontScale: 1 }
  await act(async () => Dimensions.set({ window: size, screen: size }))
}

describe('BossManageScreen: 태블릿', () => {
  afterEach(async () => {
    await act(async () => Dimensions.set(원래_창))
  })

  beforeEach(() => {
    useTrackingModeStore.setState({ mode: 'manual' })
    mockSchedule({
      trackedOcids: ['ocid-1', 'ocid-2'],
      characters: [character({ level: 285 }), character({ ocid: 'ocid-2', characterName: '캐릭터2' })],
    })
  })

  const listed = (): AtomElement[] => screen.getAllByTestId('boss-manage-character')

  it('세로는 위에 레일이고 보스 줄은 두 열이다', async () => {
    await 창(820, 1180)

    await renderScreen()

    expect(screen.getByTestId('character-rail')).toBeTruthy()
    expect(screen.queryByTestId('boss-manage-character')).toBeNull()
    expect(columnsOf(screen.getAllByTestId('boss-manage-columns-cell')[0])).toBe(2)
  })

  it('가로는 레일 대신 왼쪽에 캐릭터 목록이 서고, 보스 줄은 두 열이다', async () => {
    await 창(1180, 820)

    await renderScreen()

    expect(screen.queryByTestId('character-rail')).toBeNull()
    expect(listed()).toHaveLength(2)
    expect(within(listed()[0]).getByText('낟낟')).toBeTruthy()
    expect(within(listed()[0]).getByText('Lv.285')).toBeTruthy()
    expect(listed().map((one) => stateOf(one).selected)).toEqual([true, false])
    expect(columnsOf(screen.getAllByTestId('boss-manage-columns-cell')[0])).toBe(2)
  })

  it('목록에서 다른 캐릭터를 누르면 보스 칸이 그 ocid 가 된다', async () => {
    await 창(1180, 820)
    await renderScreen()

    await press(listed()[1])

    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
  })

  it('저장하지 않은 것이 있으면 목록에서 바꿀 때도 확인 창이 먼저 뜬다', async () => {
    await 창(1180, 820)
    await renderScreen()
    await press(rowToggle('자쿰'))

    await press(listed()[1])

    expect(screen.getByText('저장하지 않은 변경이 있어요')).toBeTruthy()
    expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBeNull()
  })

  // 세로와 가로의 부모 상자가 다르면 행이 다시 마운트되어, 펼친 난이도 고르개가 접히고 이름만 감춰진 채 남는다.
  it('돌려도 저장 전 초안과 펼친 난이도 고르개가 남는다', async () => {
    await 창(820, 1180)
    await renderScreen()
    await press(rowToggle('자쿰'))
    await press(rowToggle('스우'))
    const before = row('스우')

    await 창(1180, 820)

    expect(stateOf(rowToggle('자쿰')).checked).toBe(true)
    expect(row('스우')).toBe(before)
  })

  it('자동 모드의 `모든 보스 보기` 는 가로에서도 하나다', async () => {
    await 창(1180, 820)
    useTrackingModeStore.setState({ mode: 'auto' })
    mockSchedule({ characters: [character({ weeklyBosses: [registeredBoss()] })] })
    await renderScreen()
    expect(screen.queryByTestId('boss-manage-row-lotus')).toBeNull()

    await press(screen.getByLabelText('모든 보스 보기'))

    expect(screen.getAllByLabelText('모든 보스 보기')).toHaveLength(1)
    expect(screen.getByTestId('boss-manage-row-lotus')).toBeTruthy()
  })
})
