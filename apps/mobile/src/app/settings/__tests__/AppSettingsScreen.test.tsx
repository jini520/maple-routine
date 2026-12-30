// 이 화면이 지키는 것을 적는다.
//
// ① 라우터 프로브가 없다. 라우트 이름으로 미므로 **`navigate` 가 무엇으로 불렸는가** 를 본다.
//    실제로 그 화면이 열리는 것은 `RootNavigator` 테스트가 라우트 표 전체로 본다.
// ② 행을 세는 축이 `SettingsRow` 가 심는 라벨 목록이다. RN 은 자식 글자를 합쳐 접근성 이름을
//    만들지 않아 `row.textContent` 같은 축이 없다.
// ③ 콘텐츠 블록이 상단 안전영역을 직접 갖지 않는다. 머리글(`PageHeader`)이 자기 패딩으로 먹는다.
// ④ 하단 버전은 실행 중인 OTA 번들이 아니라 빌드 시점 값이다.
// ⑤ 캐릭터 관리 행의 계약은 셋뿐이다. 배지(단위 개), 누르면 그 화면을 민다, `openPicker` 로
//    들어와도 같은 곳으로 민다. 조회·저장·401/429 배선은 `SettingsCharactersScreen` 이 갖는다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { useThemeStore } from '../../../features/theme/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { getCharacterPickerRoster } from '@maple-routine/core/features/schedule-sync/schedule-sync'
import { useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { THEME_NAMES } from '../../../lib/theme/theme-registry'

import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import packageJson from '../../../../package.json'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { flattenStyle, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { AppSettingsScreen } from '../AppSettingsScreen'
import { topLinesIn } from './row-lines'
import { useSettingsNavigation } from '../../../hooks/useSettingsNavigation'

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데
// 그 접두사만 예외로 통과시킨다(스케줄러 화면 테스트와 같은 규칙).
const mockGetRoster = jest.fn()
const mockPrefetchSchedules = jest.fn()
const mockReloadContentLocal = jest.fn()
const mockReloadBossLocal = jest.fn()

jest.mock('../../../features/theme/store', () => ({ useThemeStore: jest.fn() }))
jest.mock('@maple-routine/core/features/tracking-mode/store', () => ({ useTrackingModeStore: jest.fn() }))
jest.mock('../../../hooks/useSettingsNavigation', () => ({ useSettingsNavigation: jest.fn() }))

// 배지의 추적 캐릭터 수는 쿼리 캐시에서 온다. 이 하네스에는 쿼리 클라이언트가 없어 훅을 세운다.
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({ useTrackedOcids: jest.fn() }))

// 스케줄 관리 방법을 바꾼 뒤 `reloadTabStores` 가 부르는 것. 스케줄러 둘은 회차를 미리 받고 기기 값을 다시 읽는다.
// 보스 수익은 회차와 기록 판에 매인 쿼리라 여기서 할 일이 없다. 화면은 `getState` 로만 만진다(구독하지 않는다).
jest.mock('@maple-routine/core/features/schedule-sync/schedule-query', () => ({
  prefetchSchedules: (...args: unknown[]) => mockPrefetchSchedules(...args),
}))
jest.mock('@maple-routine/core/features/content-scheduler/store', () => ({
  useContentSchedulerStore: { getState: () => ({ reloadLocal: mockReloadContentLocal }) },
}))
jest.mock('@maple-routine/core/features/boss-scheduler/store', () => ({
  useBossSchedulerStore: { getState: () => ({ reloadLocal: mockReloadBossLocal }) },
}))

// 이 화면은 로스터를 **부르지 않는 것**이 계약이라 그것을 단언하려면 감시할
// 대상이 필요하다. `...requireActual` 을 통째로 쓰면 순환 참조가 아직 구성 중인 모듈을 `undefined`
// 로 만난다. 스케줄러 화면 테스트와 같은 처방으로 부분 모킹한다.
jest.mock('@maple-routine/core/features/schedule-sync/schedule-sync', () => ({
  toScheduleSyncError: jest.requireActual<typeof import('@maple-routine/core/features/schedule-sync/errors')>(
    '@maple-routine/core/features/schedule-sync/errors',
  ).toScheduleSyncError,
  getCharacterPickerRoster: (...args: unknown[]) => mockGetRoster(...args),
}))

// 라우트 파라미터(`openPicker`)는 케이스마다 갈리므로 변수를 통해 준다.
let mockRouteParams: { openPicker?: boolean } | undefined
jest.mock('@react-navigation/native', () => ({
  // 통째로 갈아 끼우면 이 패키지가 내보내는 **컨텍스트까지** 사라진다. 셸이 라우트 이름을
  // 그것으로 읽으므로(최상단 이동 등록) 실물을 깔고 필요한 것만 덮는다.
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({ params: mockRouteParams }),
}))

const mockedUseThemeStore = jest.mocked(useThemeStore)
const mockedUseTrackingModeStore = jest.mocked(useTrackingModeStore)
const mockedUseSettingsNavigation = jest.mocked(useSettingsNavigation)
const mockedUseTrackedOcids = jest.mocked(useTrackedOcids)
const mockedRoster = mockGetRoster as unknown as jest.MockedFunction<typeof getCharacterPickerRoster>

const navigate = jest.fn()
const setParams = jest.fn()
const [첫테마, 다른테마] = THEME_NAMES
if (첫테마 === undefined || 다른테마 === undefined) throw new Error('테마가 둘 미만이다')

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

function rowOf(view: Rendered, label: string): AtomElement {
  let node: AtomElement | null = view.getByText(label)
  while (node !== null && node.props.role !== 'button') node = node.parent
  if (node === null) throw new Error(`행을 찾지 못했다: ${label}`)
  return node
}

/** 서브트리의 글자를 나온 순서대로. 웹 테스트의 `row.textContent` 자리다. */
function textsIn(node: AtomElement): string[] {
  const texts: string[] = []
  const walk = (current: AtomElement): void => {
    for (const child of current.children) {
      if (typeof child === 'string') texts.push(child)
      else walk(child)
    }
  }
  walk(node)
  return texts
}

function hasChevron(node: AtomElement): boolean {
  if (node.props.testID === 'settings-row-chevron') return true
  return node.children.some((child) => typeof child !== 'string' && hasChevron(child))
}

/** 카드 안에 선 행 라벨들. 순서가 곧 화면 순서다. */
// **소식이 맨 위다.** 이 페이지에서 유일하게 매일 바뀌는 것이고 나머지는 다 `가끔 한 번` 이라,
// 자주 바뀌는 것을 아래 두면 사용자가 스크롤을 배워야 한다.
// 더보기 머리의 톱니바퀴가 여는 화면. 값을 바꾸는 것만 모여 있다.
const ROW_LABELS = [
  // 맨 위에 혼자 선다. 이 화면에서 유일하게 밖으로 나가는 설정이라 성질이 다르다.
  '알림 설정',
  // 부계정을 등록해야 그 계정의 캐릭터를 고를 수 있어 `캐릭터 관리` 바로 위다(사용자 선택 2026-11-11).
  '계정 관리',
  '캐릭터 관리',
  // 스케줄러 하위 바에서 빠진 보스 관리. `캐릭터 관리` 바로 다음 줄이다(사용자 지정).
  '보스 관리',
  // `캐릭터 관리` **아래**. 이 자리가 계약이다.
  '테마',
  // 테마 바로 아래(사용자 지정). 둘 다 화면 모양을 바꾸는 행이다.
  '글자 크기',
  '하단 탭 순서',
  '스케줄 관리 방법',
  '앱 정보 및 계정',
]

/** 카드마다 달린 제목. 순서가 곧 화면 순서다(사용자 지정). */
const SECTION_TITLES = ['알림', '계정 · 캐릭터 · 보스', '테마 · 글자 크기 · 하단 탭', 'MVP 등급', '스케줄', '앱 데이터']

function mockThemeStore(overrides: Partial<ReturnType<typeof useThemeStore>> = {}): void {
  mockedUseThemeStore.mockReturnValue({
    theme: 첫테마,
    restoreFromStorage: jest.fn(),
    selectTheme: jest.fn(),
    ...overrides,
  })
}

function mockTrackingModeStore(
  overrides: Partial<ReturnType<typeof useTrackingModeStore>> = {},
): void {
  mockedUseTrackingModeStore.mockReturnValue({
    mode: 'auto',
    restoreFromStorage: jest.fn(),
    setMode: jest.fn(async () => ({ unseeded: 0 })),
    ...overrides,
  })
}

/** 화면이 캐시에서 읽는 것은 배지에 쓰는 추적 목록 하나다. */
function mockTrackedOcids(trackedOcids: string[] | null = ['ocid-1']): void {
  mockedUseTrackedOcids.mockReturnValue(trackedOcids)
}

beforeEach(() => {
  mockThemeStore()
  mockTrackingModeStore()
  mockTrackedOcids()
  mockRouteParams = undefined
  mockedUseSettingsNavigation.mockReturnValue({
    navigate,
    goBack: jest.fn(),
    setParams,
  } as unknown as ReturnType<typeof useSettingsNavigation>)
  // 로스터도 기본은 "영원히 조회 중"케이스가 필요할 때 `deferredRoster` 로 갈아 세운다.
  mockedRoster.mockReturnValue(new Promise(() => {}))
  mockPrefetchSchedules.mockResolvedValue(undefined)
  mockReloadContentLocal.mockResolvedValue(undefined)
  mockReloadBossLocal.mockResolvedValue(undefined)
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('AppSettingsScreen', () => {
  // 카드가 주제를 가른다. 내 캐릭터를 다루는 행과 앱의 모양을 바꾸는 행은 다른 카드다(사용자 지정).
  it('카드가 여섯이고 알림이 혼자 맨 위다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    const cards = view.getAllByTestId('app-settings-card')
    expect(cards).toHaveLength(6)

    const labelsIn = (card: AtomElement): string[] =>
      ROW_LABELS.filter((label) => {
        let node: AtomElement | null = view.getByText(label)
        while (node !== null && node !== card) node = node.parent
        return node === card
      })

    expect(labelsIn(cards[0])).toEqual(['알림 설정'])
    expect(labelsIn(cards[1])).toEqual(['계정 관리', '캐릭터 관리', '보스 관리'])
    expect(labelsIn(cards[2])).toEqual(['테마', '글자 크기', '하단 탭 순서'])
    // 구역 제목과 행 이름이 같아 `ROW_LABELS` 로는 못 찾는다. 카드 안에서 본다.
    expect(within(cards[3]).getByText('MVP 등급')).toBeTruthy()
    expect(labelsIn(cards[4])).toEqual(['스케줄 관리 방법'])
    expect(labelsIn(cards[5])).toEqual(['앱 정보 및 계정'])
  })

  it('카드 안의 행 사이에 선을 긋지 않는다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    expect(topLinesIn(view.toJSON())).toBe(0)
  })

  // 카드 경계만으로는 여기서 무리가 갈린다는 말밖에 못 한다. 그 무리가 무엇인지 알려면 행 이름을
  // 다 읽어야 했다(사용자 지정).
  it('카드마다 제목이 붙고 순서가 화면 순서다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    const texts = textsIn(view.getByTestId('screen-AppSettings'))
    // `MVP 등급` 은 제목과 행 이름이 같아 두 번 나온다. 처음 나온 자리로 순서를 본다.
    expect([...new Set(texts.filter((text) => SECTION_TITLES.includes(text)))]).toEqual(SECTION_TITLES)
    // 제목은 카드 **위**에 선다.
    expect(texts.indexOf('계정 · 캐릭터 · 보스')).toBeLessThan(texts.indexOf('계정 관리'))
  })

  it('"MVP 등급" 행을 누르면 SettingsMvpGrade 로 민다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(within(view.getAllByTestId('app-settings-card')[3]).getByRole('button'))

    expect(navigate).toHaveBeenCalledWith('SettingsMvpGrade')
  })

  it('"알림 설정" 행을 누르면 SettingsNoticeAlerts 로 민다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '알림 설정'))

    expect(navigate).toHaveBeenCalledWith('SettingsNoticeAlerts')
  })

  it.each([
    ['스케줄 관리 방법', '수동'],
    ['테마', 다른테마],
    ['글자 크기', '기본'],
  ])('"%s" 행에 현재값 배지와 chevron 이 함께 있다', async (label, value) => {
    mockTrackingModeStore({ mode: 'manual' })
    mockThemeStore({ theme: 다른테마 })
    const view = await renderOverlay(<AppSettingsScreen />)

    const row = rowOf(view, label)
    expect(textsIn(row)).toEqual([label, value])
    expect(hasChevron(row)).toBe(true)
  })

  it.each([
    ['테마', 'SettingsTheme'],
    ['글자 크기', 'SettingsTextSize'],
    ['하단 탭 순서', 'SettingsBarOrder'],
    ['앱 정보 및 계정', 'SettingsAbout'],
  ])('"%s"를 누르면 %s 페이지를 연다', async (label, route) => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, label))

    expect(navigate).toHaveBeenCalledWith(route)
  })

  // 순서는 짧은 말로 요약할 수 없어 값 배지를 달지 않는다.
  it('"하단 탭 순서" 행에는 값 배지 없이 chevron 만 있다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    const row = rowOf(view, '하단 탭 순서')
    expect(textsIn(row)).toEqual(['하단 탭 순서'])
    expect(hasChevron(row)).toBe(true)
  })

  it('"앱 정보 및 계정" 우측에 앱 버전을 표시한다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    expect(view.getAllByText(formatAppVersion(packageJson.version)).length).toBeGreaterThan(0)
  })

  it('"앱 정보 및 계정" 의 버전은 package.json 이 아니라 도는 번들의 버전이다', async () => {
    useLiveUpdateStore.setState({ currentVersion: '9.9.9' })
    try {
      const view = await renderOverlay(<AppSettingsScreen />)

      expect(view.getAllByText('9.9.9').length).toBeGreaterThan(0)
    } finally {
      await act(() => {
        useLiveUpdateStore.setState({ currentVersion: null })
      })
    }
  })

  it('패치 번호가 붙은 버전은 괄호로 보인다', async () => {
    useLiveUpdateStore.setState({ currentVersion: '9.9.9+2' })
    try {
      const view = await renderOverlay(<AppSettingsScreen />)

      expect(view.getAllByText('9.9.9(2)').length).toBeGreaterThan(0)
      expect(view.getByText('v9.9.9(2)')).toBeTruthy()
    } finally {
      await act(() => {
        useLiveUpdateStore.setState({ currentVersion: null })
      })
    }
  })

  // package.json 을 바로 읽으면 스토어 바이너리가 app.json 만 올렸을 때 옛 버전이 보인다.
  it('하단 버전은 package.json 이 아니라 도는 번들의 버전이다', async () => {
    useLiveUpdateStore.setState({ currentVersion: '9.9.9' })
    try {
      const view = await renderOverlay(<AppSettingsScreen />)

      expect(view.getByText('v9.9.9')).toBeTruthy()
    } finally {
      await act(() => {
        useLiveUpdateStore.setState({ currentVersion: null })
      })
    }
  })

  it('"스케줄 관리 방법"을 누르면 트래킹 모드 모달이 열린다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '스케줄 관리 방법'))

    expect(view.getByTestId('tracking-mode-modal-overlay')).toBeTruthy()
  })

  it('스케줄 관리 방법을 바꾸면 스케줄 회차를 미리 받고 컨텐츠·보스 스토어를 순차로 다시 읽힌다', async () => {
    const order: string[] = []
    let resolveContent: () => void = () => {}
    mockReloadContentLocal.mockImplementation(() => {
      order.push('content')
      return new Promise<void>((resolve) => {
        resolveContent = resolve
      })
    })
    mockReloadBossLocal.mockImplementation(() => {
      order.push('boss')
      return Promise.resolve()
    })
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '스케줄 관리 방법'))
    await press(view.getByText('수동'))
    await press(view.getByText('적용'))

    // 컨텐츠가 끝나기 전에는 다음이 시작되지 않는다. 모달은 그 둘을 기다리지 않고 닫힌다.
    expect(mockPrefetchSchedules).toHaveBeenCalled()
    expect(order).toEqual(['content'])
    expect(view.queryByTestId('tracking-mode-modal-overlay')).toBeNull()

    await act(async () => {
      resolveContent()
    })

    expect(order).toEqual(['content', 'boss'])
  })

describe('AppSettingsScreen: 캐릭터 관리', () => {
  // 파생·추정값이 아니라 저장된 목록의 길이다. **단위가 명 이 아니라 개** 인 것은 캐릭터가
  // 사람이 아니어서다.
  it('행 오른쪽에 추적 캐릭터 수 배지와 chevron 이 함께 있다', async () => {
    mockTrackedOcids(['a', 'b', 'c'])
    const view = await renderOverlay(<AppSettingsScreen />)

    const row = rowOf(view, '캐릭터 관리')
    expect(textsIn(row)).toEqual(['캐릭터 관리', '3', '개'])
    expect(hasChevron(row)).toBe(true)
  })

  // `null` 은 "0개"가 아니라 **"아직 안 읽었다"** 다. 모르는 사실을 단정하지 않는다.
  it('추적 목록이 null(미로드)이면 배지를 그리지 않는다', async () => {
    mockTrackedOcids(null)
    const view = await renderOverlay(<AppSettingsScreen />)

    expect(textsIn(rowOf(view, '캐릭터 관리'))).toEqual(['캐릭터 관리'])
  })

  it('0개면 "0개" 배지를 그린다. 미로드와 다른 상태다', async () => {
    mockTrackedOcids([])
    const view = await renderOverlay(<AppSettingsScreen />)

    expect(textsIn(rowOf(view, '캐릭터 관리'))).toEqual(['캐릭터 관리', '0', '개'])
  })

  // 모달이 아니라 화면 push 다. 로스터 조회·저장은 그 화면이 갖고, 여기 남은 것은 누르면
  // 그리로 간다 하나다.
  it('행을 누르면 캐릭터 관리 화면을 민다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '캐릭터 관리'))

    expect(navigate).toHaveBeenCalledWith('SettingsCharacters')
  })

  it('계정 관리 행을 누르면 계정 관리 목록을 민다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '계정 관리'))

    expect(navigate).toHaveBeenCalledWith('SettingsAccounts')
  })

  it('보스 관리 행을 누르면 보스 관리 화면을 민다', async () => {
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '보스 관리'))

    expect(navigate).toHaveBeenCalledWith('BossManage')
  })

  // 조회가 통째로 옮겨간 것이 이 개편의 요점이다. 설정 본화면은 이제 캐릭터 목록을 모른다.
  it('이 화면은 로스터를 조회하지 않는다', async () => {
    mockRouteParams = { openPicker: true }

    await renderOverlay(<AppSettingsScreen />)

    expect(mockedRoster).not.toHaveBeenCalled()
  })
})

})

describe('AppSettingsScreen: 태블릿', () => {
  const 창 = (width: number, height: number): void => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
  }
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['세로', 820, 1180],
    ['가로', 1180, 820],
  ])('%s: 카드가 두 열로 서고 고지는 두 열 아래에 선다', async (_name, width, height) => {
    창(width, height)
    const view = await renderOverlay(<AppSettingsScreen />)

    const titlesIn = (testID: string): string[] => [
      ...new Set(textsIn(view.getByTestId(testID)).filter((text) => SECTION_TITLES.includes(text))),
    ]
    expect(titlesIn('app-settings-left')).toEqual(['알림', '계정 · 캐릭터 · 보스', '스케줄'])
    expect(titlesIn('app-settings-right')).toEqual(['테마 · 글자 크기 · 하단 탭', 'MVP 등급', '앱 데이터'])
    expect(flattenStyle(view.getByTestId('app-settings-left').parent?.props.style).flexDirection).toBe('row')
    expect(within(view.getByTestId('app-settings-right')).queryByTestId('settings-footer')).toBeNull()
    expect(view.getByTestId('settings-footer')).toBeTruthy()
  })

  it('두 열의 행이 폰과 같은 화면과 창을 연다', async () => {
    창(820, 1180)
    const view = await renderOverlay(<AppSettingsScreen />)

    await press(rowOf(view, '캐릭터 관리'))
    expect(navigate).toHaveBeenCalledWith('SettingsCharacters')
    await press(rowOf(view, '스케줄 관리 방법'))
    expect(view.getByTestId('tracking-mode-modal-overlay')).toBeTruthy()
  })
})
