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
import { useState } from 'react'
import { Dimensions, Linking, Platform, Pressable } from 'react-native'

import { INITIAL_GAME_DATA, SECTIONS as GAME_DATA_SECTIONS } from '@maple-routine/core/lib/game-data/sections'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { __resetTutorialForTest, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { useThemeStore } from '../../../features/theme/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { resetNexonMaintenanceForTest, useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { useContentSchedulerStore, type ContentSchedulerStore } from '@maple-routine/core/features/content-scheduler/store'
import { getCharacterPickerRoster } from '@maple-routine/core/features/schedule-sync/schedule-sync'
import { THEME_NAMES } from '../../../lib/theme/theme-registry'

import { __resetToastsForTest, useToastStore } from '@maple-routine/core/features/toast/store'
import packageJson from '../../../../package.json'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { setHapticsPort } from '@maple-routine/core/native/ports'
import { columnsOf, findAllOfType, flattenStyle, renderOverlay, 기본테마, type AtomElement } from '../../../components/__tests__/render-atom'
import { resolveCardInset } from '../../../theme/theme-vars'
import { topLinesIn } from './row-lines'
import { SettingsScreen } from '../SettingsScreen'
import { useSettingsNavigation } from '../../../hooks/useSettingsNavigation'
import { refreshNoticeKinds, useNotices, type NoticesByKind } from '@maple-routine/core/features/notice/notice-query'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useRefetchStaleOnFocus } from '../../../hooks/useRefetchStaleOnFocus'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데
// 그 접두사만 예외로 통과시킨다(스케줄러 화면 테스트와 같은 규칙).
const mockGetRoster = jest.fn()
const mockLoadContentTracked = jest.fn()
const mockLoadBossTracked = jest.fn()

jest.mock('../../../features/theme/store', () => ({ useThemeStore: jest.fn() }))
jest.mock('@maple-routine/core/features/tracking-mode/store', () => ({ useTrackingModeStore: jest.fn() }))
jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('../../../hooks/useSettingsNavigation', () => ({ useSettingsNavigation: jest.fn() }))
// 소식은 쿼리 캐시에 든 목록을 그린다. 쿼리가 받고 실패에 든 값을 지키는 것은 `notice-query.spec` 이 본다.
jest.mock('@maple-routine/core/features/notice/notice-query', () => ({
  __esModule: true,
  useNotices: jest.fn(),
  refreshNoticeKinds: jest.fn(),
}))
// 들어올 때 만료된 쿼리를 받는 훅. 쿼리 클라이언트 없이 그리므로 어느 열쇠로 불렸는지만 본다.
jest.mock('../../../hooks/useRefetchStaleOnFocus', () => ({ useRefetchStaleOnFocus: jest.fn() }))
// 저장은 컨텐츠 스케줄러 스토어의 액션을 그대로 부른다(세 번째 사본 금지).
// 훅으로도(배지·저장) `getState` 로도 만지므로 둘 다 세운다.
jest.mock('@maple-routine/core/features/content-scheduler/store', () => {
  const hook = jest.fn()
  return {
    useContentSchedulerStore: Object.assign(hook, {
      getState: () => ({ loadTrackedOcids: mockLoadContentTracked }),
    }),
  }
})
// 저장 뒤 다시 읽히는 보스 스케줄러. 화면은 `getState` 로만 만진다(구독하지 않는다).
jest.mock('@maple-routine/core/features/boss-scheduler/store', () => ({
  useBossSchedulerStore: { getState: () => ({ loadTrackedOcids: mockLoadBossTracked }) },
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
  // `useFocusEffect` 는 내비게이션 컨텍스트를 요구한다. 마운트를 첫 포커스로 흉내 낸다.
  useFocusEffect: (callback: () => void | (() => void)) => {
    const react = require('react') as typeof import('react')
    react.useEffect(callback, [callback])
  },
}))

const mockedUseThemeStore = jest.mocked(useThemeStore)
const mockedUseTrackingModeStore = jest.mocked(useTrackingModeStore)
const mockedUseSettingsNavigation = jest.mocked(useSettingsNavigation)
const mockedContentStore = jest.mocked(useContentSchedulerStore)
const mockedRoster = mockGetRoster as unknown as jest.MockedFunction<typeof getCharacterPickerRoster>

const navigate = jest.fn()
const setParams = jest.fn()
const [첫테마, 다른테마] = THEME_NAMES
if (첫테마 === undefined || 다른테마 === undefined) throw new Error('테마가 둘 미만이다')

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

/** 스켈레톤은 스스로 숨는 장식이라 숨은 요소까지 훑어야 보인다. */
const HIDDEN = { includeHiddenElements: true } as const

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

function rowOf(view: Rendered, label: string): AtomElement {
  let node: AtomElement | null = view.getByText(label)
  // 응원 행은 `role="link"` 다. 앱을 떠나므로 버튼이 아니다.
  while (node !== null && node.props.role !== 'button' && node.props.role !== 'link')
    node = node.parent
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

/** 서브트리의 testID 를 나온 순서대로. 컴포넌트와 그것이 그린 뷰가 같은 값을 들어 하나로 접는다. */
function testIdsIn(node: AtomElement): string[] {
  const ids: string[] = []
  const walk = (current: AtomElement): void => {
    const id: unknown = current.props.testID
    if (typeof id === 'string' && ids[ids.length - 1] !== id) ids.push(id)
    for (const child of current.children) if (typeof child !== 'string') walk(child)
  }
  walk(node)
  return ids
}

/** 카드 안에 선 행 라벨들. 순서가 곧 화면 순서다. 소식은 행이 아니라 분류별로 펼친다. */
const ROW_LABELS = [
  '튜토리얼 다시 보기',
  '개발 노트',
  // 둘 다 앱을 떠나는 줄이다. 문의는 응원보다 자주 써서 위다.
  '문의 · 버그 제보',
  // 평생 한 번 누르는 것이라 맨 아래다.
  '개발자 응원하기(앱 리뷰)',
]

/** 소식 분류의 이름과 `kind`. 순서는 사용자가 정했다. */
const SECTIONS: readonly [string, NoticeKind][] = [
  ['NOTICE', 'app'],
  ['진행 중인 이벤트', 'event'],
  // 넥슨 캐시샵 공지는 캐시아이템 업데이트 소식이다.
  ['캐시샵 업데이트', 'cashshop'],
  ['공지 사항', 'game'],
  ['업데이트', 'update'],
]

function notice(id: string, kind: NoticeKind, patch: Partial<Notice> = {}): Notice {
  return { id, kind, title: `제목 ${id}`, body: '', publishedAt: '2026-09-15T00:00:00.000Z', ...patch }
}

const mockedUseNotices = jest.mocked(useNotices)
const mockedRefreshKinds = jest.mocked(refreshNoticeKinds)

/** 쿼리 캐시에 든 목록. 적지 않은 분류는 `missing` 이다. `null` 은 아직 모른다, 빈 배열은 받아 봤는데 없다. */
function cacheNotices(byKind: Partial<Record<NoticeKind, Notice[] | null>>, missing: Notice[] | null = []): void {
  mockedUseNotices.mockImplementation(
    (kinds) =>
      Object.fromEntries(
        kinds.map((kind) => [kind, kind in byKind ? (byKind[kind] as Notice[] | null) : missing]),
      ) as NoticesByKind,
  )
}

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
    setMode: jest.fn(),
    ...overrides,
  })
}

/**
 * 화면이 컨텐츠 스케줄러 스토어에서 읽는 것은 배지에 쓰는 `trackedOcids` 하나다. 나머지 필드는 이 화면이 만지지 않으므로
 * 세우지 않는다.
 */
function mockContentStore(overrides: Partial<ContentSchedulerStore> = {}): ContentSchedulerStore {
  const base = { trackedOcids: ['ocid-1'], ...overrides } as ContentSchedulerStore
  mockedContentStore.mockReturnValue(base)
  return base
}

// 응원 행이 앱을 떠나는 것을 재려면 이 호출을 봐야 한다. 실제로 스토어를 열 수는 없다.
const openURL = jest.spyOn(Linking, 'openURL')
const 원래플랫폼 = Platform.OS

beforeEach(() => {
  openURL.mockResolvedValue(true)
  mockThemeStore()
  mockTrackingModeStore()
  mockContentStore()
  resetNexonMaintenanceForTest()
  mockRouteParams = undefined
  mockedUseSettingsNavigation.mockReturnValue({
    navigate,
    goBack: jest.fn(),
    setParams,
  } as unknown as ReturnType<typeof useSettingsNavigation>)
  // 로스터도 기본은 "영원히 조회 중"케이스가 필요할 때 `deferredRoster` 로 갈아 세운다.
  mockedRoster.mockReturnValue(new Promise(() => {}))
  mockLoadContentTracked.mockResolvedValue(undefined)
  mockLoadBossTracked.mockResolvedValue(undefined)
  // 기본은 "아직 모른다". 받은 결과가 필요한 케이스만 따로 세운다.
  cacheNotices({}, null)
  mockedRefreshKinds.mockResolvedValue({ allFailed: false })
})

afterEach(() => {
  // 플랫폼을 갈아 끼운 케이스가 뒤 케이스로 새면 안 된다.
  Platform.OS = 원래플랫폼
  __resetToastsForTest()
  jest.clearAllMocks()
})

describe('SettingsScreen', () => {
  // 문서 스크롤에 얹혀 있던 **마지막 탭 화면**이 자기 스크롤을 소유하게
  // 됐다. RN 에서는 그것이 기본값이지만, 셸을 안 쓰고 직접 그리면 다시 잃는다.
  it('자기 스크롤 컨테이너를 소유한다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getByTestId('screen-scroll')).toBeTruthy()
  })

  it('네 행이 가이드 → 문의 · 응원 순으로 선다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    for (const label of ROW_LABELS) expect(view.getByText(label)).toBeTruthy()
    // 문의 · 응원 행만 오른쪽이 chevron 이 아니다. chevron 을 쓰면 다른 이동 행과 같은 약속을 하고는
    // 앱을 떠나 버린다.
    expect(view.getAllByTestId('settings-row-chevron')).toHaveLength(2)
    expect(view.getAllByTestId('settings-row-external')).toHaveLength(2)
  })

  // 카드를 갈라 두던 근거가 사라졌다 - 응원이 맨 아래여야 한다는 것이었는데, 고지 네 줄이 설정
  // 화면으로 가면서 아래 카드가 곧 화면 끝이 됐다.
  it('네 행이 한 카드에 선다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    const cards = view.getAllByTestId('settings-card')
    expect(cards).toHaveLength(1)

    const labelsIn = (card: AtomElement): string[] =>
      ROW_LABELS.filter((label) => {
        let node: AtomElement | null = view.getByText(label)
        while (node !== null && node !== card) node = node.parent
        return node === card
      })

    expect(labelsIn(cards[0])).toEqual(ROW_LABELS)
  })

  // 튜토리얼과 개발 노트가 가이드이고 뒤 둘이 문의다(사용자 지정).
  it('그 카드의 제목은 `가이드 및 문의` 이고 카드 바로 위에 선다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    const texts = textsIn(view.getByTestId('screen-Settings'))
    expect(texts.indexOf('가이드 및 문의')).toBeLessThan(texts.indexOf('개발 노트'))
    // 소식 분류 제목이 아니므로 `전체` 를 안 단다 - 열 목록이 없다.
    expect(view.queryByLabelText('가이드 및 문의 전체')).toBeNull()
  })

  describe('튜토리얼 다시 보기', () => {
    const run = () => useTutorialStore.getState().run

    async function openList(): Promise<Rendered> {
      const view = await renderOverlay(<SettingsScreen />)
      await press(rowOf(view, '튜토리얼 다시 보기'))
      return view
    }

    beforeEach(() => {
      installFakePreferences()
      __resetTutorialForTest()
    })

    it('볼 수 있는 튜토리얼 일곱을 모달로 띄우고, 고르면 모달을 닫고 그 자리에서 재생한다', async () => {
      const view = await openList()
      const names = textsIn(view.getByTestId('tutorial-list'))
      expect(names).toEqual(['today', '보스 관리', '보스 수입', '주간 보스 수입 계산기', '파티 스케줄', '사냥 수입', '계정 관리'])
      expect(run()).toBeNull()

      await press(rowOf(view, '파티 스케줄'))
      expect(view.queryByTestId('tutorial-list')).toBeNull()
      expect(run()?.page).toBe('party-schedule')
      expect(useTutorialStore.getState().holds).toBe(0)
      expect(navigate).not.toHaveBeenCalled()
    })

    it('재생하는 동안 더보기를 떠나면 닫는다', async () => {
      const view = await openList()
      await press(rowOf(view, '사냥 수입'))
      await view.unmount()
      expect(run()).toBeNull()
    })

    it('데모를 그릴 표를 받은 적이 없으면 토스트로 알린다', async () => {
      GAME_DATA_SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
      const view = await openList()
      await press(rowOf(view, '보스 수입'))
      GAME_DATA_SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)

      expect(run()).toBeNull()
      expect(useToastStore.getState().toasts.map(({ message }) => message)).toEqual(['튜토리얼을 불러오지 못했습니다'])
    })
  })

  it('"개발 노트" 행을 누르면 SettingsReleaseNotes 로 민다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    await press(rowOf(view, '개발 노트'))

    expect(navigate).toHaveBeenCalledWith('SettingsReleaseNotes')
  })

  // 후원 수단을 아직 안 정했다. 누를 수 있게 그려 놓고 아무 일도 안 하는 행은 고장으로 읽힌다.
  it('커피 행을 두지 않는다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.queryByText('커피 한 잔 사주기')).toBeNull()
  })

  // 앱 안 리뷰 팝업을 안 쓴다. 네이티브 의존을 들이면 런타임 지문이 바뀌고, 그러면 이미 스토어에
  // 나간 바이너리가 OTA 를 못 받는다. 링크는 JS 라 OTA 로 나간다.
  it.each([
    ['ios', 'itms-apps://apps.apple.com/app/id6797579391?action=write-review'],
    ['android', 'market://details?id=com.mapleroutine.app'],
  ])('%s 에서 응원 행은 스토어 리뷰 주소를 연다', async (os, url) => {
    Platform.OS = os as typeof Platform.OS

    const view = await renderOverlay(<SettingsScreen />)
    await press(rowOf(view, '개발자 응원하기(앱 리뷰)'))

    expect(openURL).toHaveBeenCalledWith(url)
  })

  // 바로 메일을 열지 않고 메일 · 오픈채팅 중에서 고르는 모달을 연다. 두 칸의 동작은 `ContactModal` 테스트가 본다.
  it('문의 · 버그 제보 행은 주소를 열지 않고 문의 모달을 연다', async () => {
    const view = await renderOverlay(<SettingsScreen />)
    expect(view.queryByText('카카오톡 오픈채팅')).toBeNull()

    await press(rowOf(view, '문의 · 버그 제보'))

    expect(view.getByText('카카오톡 오픈채팅')).toBeTruthy()
    expect(openURL).not.toHaveBeenCalled()
  })

  // 서버로 보내지 않고 메일 앱을 연다. 받는 사람 · 제목 · 기기 정보가 채워진다.
  it('문의 모달의 메일 칸은 앱 버전이 든 문의 메일을 열고 모달을 닫는다', async () => {
    Platform.OS = 'ios'

    const view = await renderOverlay(<SettingsScreen />)
    await press(rowOf(view, '문의 · 버그 제보'))
    await press(rowOf(view, '메일'))

    const url = String(openURL.mock.calls[0]?.[0])
    expect(url.startsWith('mailto:support.mapleroutine@gmail.com?')).toBe(true)
    expect(new URLSearchParams(url.slice(url.indexOf('?') + 1)).get('body')).toContain(
      `앱 ${formatAppVersion(packageJson.version)} / iOS`,
    )
    expect(view.queryByText('카카오톡 오픈채팅')).toBeNull()
  })

  // 설정은 본문이 아니라 머리에 산다. 본문에 두면 매일 보는 소식이 가끔 쓰는 설정에 밀린다.
  it('머리의 톱니바퀴가 설정을 연다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    await press(view.getByLabelText('설정'))

    expect(navigate).toHaveBeenCalledWith('AppSettings')
  })

  // 들어가지 않고도 안을 짐작하게 하는 값 하나.

  // 조회 전에도 값과 같은 자리를 잡는다(빈 문자열이면 값이 툭 나타나며 행이 밀린다).

  // 조회 실패도 같은 자리표시로 남는다. 설정을 못 여는 실패가 아니다.

  // 후보가 전부 틀린 말을 한다. "최신 버전"은 아래 `앱 정보` 행과 중복이고 "n개"는
  // 뜻이 없다. 없는 대표값을 지어내지 않는다.
  it('"개발 노트" 행에는 대표값을 두지 않는다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    // 행 안에 남는 글자는 라벨 하나뿐이다(chevron 은 글자가 아니다).
    expect(textsIn(rowOf(view, '개발 노트'))).toEqual(['개발 노트'])
  })

  // 버전 · 출처 표기는 설정 화면 맨 아래로 갔다. 소식 분류로 길어진 이 화면 끝에 두면 멀리 밀린다.
  // 값을 바꾸는 행은 전부 설정 화면에 산다. 같은 값을 바꾸는 행이 두 화면에 있으면 어느 쪽이
  // 기준인지 화면이 말을 못 한다(사용자 결정).
  it.each(['테마', '캐릭터 관리', '스케줄 관리 방법'])('"%s" 행을 두지 않는다', async (label) => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.queryByText(label)).toBeNull()
  })

  it('고지 블록을 두지 않는다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.queryByTestId('settings-footer')).toBeNull()
    expect(view.queryByText('Data based on NEXON Open API')).toBeNull()
  })
})

// 제목 줄을 본문에 두면 머리글 바로 아래에 서는 점검 배너가 제목 위로 올라간다(실기기). 다른 탭과 같게
// 제목 줄을 머리글에 둔다.
describe('SettingsScreen: 머리글과 점검 배너', () => {
  // 이 훅은 화면이 언마운트되기 전에 돌아서, 되돌린 값으로 배너가 다시 그려진다.
  afterEach(async () => {
    await act(() => {
      useNexonMaintenanceStore.setState({ scope: null })
    })
  })

  it('제목 줄은 머리글 안에 선다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(within(view.getByTestId('page-header')).getByText('더보기')).toBeTruthy()
  })

  it('점검 배너는 머리글 다음, 소식 영역 앞에 선다', async () => {
    useNexonMaintenanceStore.setState({ scope: 'game' })
    const view = await renderOverlay(<SettingsScreen />)

    const blocks = ['page-header', 'settings-maintenance-banner', 'screen-Settings']
    const order = testIdsIn(view.getByTestId('screen-scroll')).filter((id) => blocks.includes(id))
    expect(order).toEqual(blocks)
  })
})

describe('SettingsScreen: 소식 분류', () => {
  it('분류 다섯이 앱 공지 → 진행 중인 이벤트 → 캐시샵 업데이트 → 게임 공지 → 업데이트 순이다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getAllByTestId('notice-section').map((section) => textsIn(section)[0])).toEqual(
      SECTIONS.map(([label]) => label),
    )
  })

  // 분류 이름이 목록 화면의 제목이자 빈 문구다.
  it.each(SECTIONS)('"%s" 의 전체는 그 분류로 목록을 연다', async (label, kind) => {
    const view = await renderOverlay(<SettingsScreen />)

    await press(view.getByLabelText(`${label} 전체`))

    expect(navigate).toHaveBeenCalledWith('SettingsNotices', { kinds: [kind], title: label })
  })

  // 받아 보기 전에 `없습니다` 라고 말하는 것은 거짓이고, 빈 문구 카드와 배너는 높이가 달라
  // 도착할 때마다 아래가 밀렸다. 분류가 다섯이라 그 밀림이 다섯 번 따로 일어난다.
  it('받아 보기 전에는 분류마다 스켈레톤이 선다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    // 글로 보이는 분류 셋 · 배너로 보이는 분류 둘.
    expect(view.getAllByTestId('notice-lines-skeleton', HIDDEN)).toHaveLength(3)
    expect(view.getAllByTestId('notice-banner-skeleton', HIDDEN)).toHaveLength(2)
    expect(view.queryByText('아직 받은 NOTICE가 없습니다')).toBeNull()
    expect(view.queryByText('아직 받은 진행 중인 이벤트가 없습니다')).toBeNull()
  })

  // 분류를 숨기면 화면 순서가 바뀐다.
  it('받아 보고 없으면 그때 빈 문구로 바뀐다', async () => {
    cacheNotices({})

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getByText('아직 받은 NOTICE가 없습니다')).toBeTruthy()
    expect(view.getByText('아직 받은 진행 중인 이벤트가 없습니다')).toBeTruthy()
    expect(view.getByText('아직 받은 업데이트가 없습니다')).toBeTruthy()
    expect(view.getByText('아직 받은 캐시샵 업데이트가 없습니다')).toBeTruthy()
    expect(view.queryAllByTestId('notice-lines-skeleton', HIDDEN)).toHaveLength(0)
  })

  it('넥슨이 점검 중이면 빈 넥슨 분류만 점검이 끝나면 갱신된다고 말한다', async () => {
    useNexonMaintenanceStore.setState({ active: true })
    cacheNotices({ update: [notice('update-1', 'update')] }, [])

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getByText('아직 받은 NOTICE가 없습니다')).toBeTruthy()
    expect(view.getByText('API 점검이 끝나면 진행 중인 이벤트가 갱신됩니다')).toBeTruthy()
    expect(view.getByText('API 점검이 끝나면 캐시샵 업데이트가 갱신됩니다')).toBeTruthy()
    expect(view.queryByText('API 점검이 끝나면 업데이트가 갱신됩니다')).toBeNull()
  })

  // 보여줄 것이 있으면 기다리게 하지 않는다. 캐시가 빈 분류만 스켈레톤으로 남는다.
  it('캐시에 글이 있는 분류는 스켈레톤을 건너뛴다', async () => {
    cacheNotices({ app: [notice('app-1', 'app')] }, null)

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getByText('제목 app-1')).toBeTruthy()
    // NOTICE 는 캐시가 섰고 나머지 글로 보이는 분류 둘만 스켈레톤이다.
    expect(view.getAllByTestId('notice-lines-skeleton', HIDDEN)).toHaveLength(2)
  })

  // 들어올 때마다 만료된 쿼리를 받는다. 다섯 분류를 다 보므로 열쇠는 공지 전체다.
  it('들어오면 다섯 분류를 보고 만료된 공지 쿼리를 다시 받는다', async () => {
    await renderOverlay(<SettingsScreen />)

    expect([...mockedUseNotices.mock.calls[0][0]].sort()).toEqual(['app', 'cashshop', 'event', 'game', 'update'])
    expect(useRefetchStaleOnFocus).toHaveBeenCalledWith(queryKeys.allNotices())
  })

  it('글로 보이는 분류는 최근 글을 앱 공지 3 · 게임 공지 3 · 업데이트 2 줄만 보인다', async () => {
    cacheNotices({
      app: [1, 2, 3, 4].map((n) => notice(`app-${n}`, 'app')),
      game: [1, 2, 3, 4].map((n) => notice(`game-${n}`, 'game')),
      update: [1, 2, 3].map((n) => notice(`update-${n}`, 'update')),
    })

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getAllByTestId('notice-row')).toHaveLength(8)
    expect(view.queryByText('제목 app-4')).toBeNull()
    expect(view.queryByText('제목 update-3')).toBeNull()
  })

  it('글 줄과 읽는 행은 card-inset 칸이고 그 사이에 선을 긋지 않는다', async () => {
    cacheNotices({ app: [1, 2, 3].map((n) => notice(`app-${n}`, 'app')) })

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getAllByTestId('notice-row')).toHaveLength(3)
    for (const row of view.getAllByTestId('notice-row')) {
      expect(flattenStyle(row.props.style).backgroundColor).toBe(resolveCardInset(기본테마))
    }
    expect(topLinesIn(view.toJSON())).toBe(0)
  })

  it('이벤트 · 캐시샵은 배너 줄이고 누르면 상세를 연다', async () => {
    cacheNotices({
      event: [notice('event-1', 'event', { thumbnailUrl: 'https://file.nexon.com/1' })],
      cashshop: [notice('cashshop-1', 'cashshop', { thumbnailUrl: 'https://file.nexon.com/2' })],
    })

    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getAllByTestId('notice-banner-slide')).toHaveLength(2)
    await press(view.getByLabelText('제목 event-1'))
    expect(navigate).toHaveBeenCalledWith('SettingsNoticeDetail', { noticeId: 'event-1' })
  })

  it('글 줄을 누르면 상세를 연다', async () => {
    cacheNotices({ app: [notice('notice-20260915-1', 'app')] })

    const view = await renderOverlay(<SettingsScreen />)

    await press(view.getByLabelText('제목 notice-20260915-1'))
    expect(navigate).toHaveBeenCalledWith('SettingsNoticeDetail', { noticeId: 'notice-20260915-1' })
  })
})

// 이 탭은 소식을 받는 화면이 되고도 재조회하는 문이 없었다. 갱신 수단이 탭을 떠났다 돌아오는 것
// 하나뿐이라, 더보기를 열어 둔 채로는 새 공지가 안 나타났다.
//
// 인디케이터 조립은 `ScreenScroll` 이 진다. 화면이 지는 것은 **무엇을 부르는가** 와
// **실패를 말하는가** 둘이다.
describe('SettingsScreen: 당겨서 새로고침', () => {
  async function pull(view: Rendered): Promise<void> {
    await act(async () => {
      view.getByTestId('screen-scroll').props.refreshControl.props.onRefresh()
    })
  }

  // 들어올 때의 재조회는 만료된 것만 받는 훅이 한다. 당김만이 신선해도 다시 받는 조회다.
  it('당기면 다섯 분류를 신선해도 다시 받는다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    await pull(view)

    expect(mockedRefreshKinds).toHaveBeenCalledTimes(1)
    expect([...mockedRefreshKinds.mock.calls[0][0]].sort()).toEqual(['app', 'cashshop', 'event', 'game', 'update'])
  })

  // 당김은 사용자가 명시적으로 요청한 행동이다. 아무 일도 안 일어나면 고장으로 읽힌다.
  it('전부 실패하면 토스트로 말한다', async () => {
    mockedRefreshKinds.mockResolvedValue({ allFailed: true })
    const view = await renderOverlay(<SettingsScreen />)

    await pull(view)

    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual(['소식을 불러오지 못했습니다'])
  })

  // 키가 없으면 넥슨 분류 넷이 언제나 실패다. 그때마다 말하면 앱 공지를 제대로 받고도 토스트가 뜬다.
  it('하나라도 성공하면 조용하다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    await pull(view)

    expect(useToastStore.getState().toasts).toEqual([])
  })
})

// 보스 수익의 `캐릭터 선택하러 가기` 와 두 스케줄러의 빈 상태 CTA 가 캐릭터 관리를 열어 둔 채로
// 이 탭에 보낸다. 설정이 머리로 옮겨 가도 그 계약은 더보기가 그대로 진다.
describe('SettingsScreen: openPicker 로 들어올 때', () => {
  it('openPicker 파라미터로 진입하면 캐릭터 관리 화면을 밀고 파라미터를 지운다', async () => {
    mockRouteParams = { openPicker: true }

    await renderOverlay(<SettingsScreen />)

    expect(navigate).toHaveBeenCalledWith('SettingsCharacters')
    expect(setParams).toHaveBeenCalledWith({ openPicker: undefined })
  })

  // 더보기는 한 번 열면 마운트된 채다. 마운트할 때만 읽으면 두 번째부터는 캐릭터 관리가 안 열린다.
  it('이미 연 적이 있어도 캐릭터 관리 화면을 민다', async () => {
    function Screen(): React.JSX.Element {
      const [, render] = useState(0)
      return (
        <>
          <Pressable testID="rerender" onPress={() => render((count) => count + 1)} />
          <SettingsScreen />
        </>
      )
    }
    const view = await renderOverlay(<Screen />)
    expect(navigate).not.toHaveBeenCalled()

    mockRouteParams = { openPicker: true }
    await press(view.getByTestId('rerender'))

    expect(navigate).toHaveBeenCalledWith('SettingsCharacters')
    expect(setParams).toHaveBeenCalledWith({ openPicker: undefined })
  })

  it('파라미터 없이 진입하면 아무 데도 밀지 않는다', async () => {
    await renderOverlay(<SettingsScreen />)

    expect(navigate).not.toHaveBeenCalled()
    expect(setParams).not.toHaveBeenCalled()
  })
})

// 설정 하위 화면으로 가는 버튼이다. 화면이 바뀌므로 이동 촉각이다.
describe('설정 버튼의 촉각', () => {
  const tap = jest.fn(async () => undefined)

  beforeEach(() => {
    tap.mockClear()
    setHapticsPort({ tap, select: async () => {} })
  })

  afterEach(installNoopNativePorts)

  it('누르면 한 번 난다', async () => {
    const view = await renderOverlay(<SettingsScreen />)

    await press(view.getByLabelText('설정'))

    expect(tap).toHaveBeenCalledTimes(1)
  })
})

describe('SettingsScreen: 태블릿', () => {
  const 창 = (width: number, height: number): void => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
  }
  afterEach(() => jest.restoreAllMocks())

  const 배너_소식 = {
    event: [notice('event-1', 'event', { thumbnailUrl: 'https://file.nexon.com/1' })],
    cashshop: [notice('cashshop-1', 'cashshop', { thumbnailUrl: 'https://file.nexon.com/2' })],
  }

  it.each([
    ['세로', 820, 1180, 'column'],
    ['가로', 1180, 820, 'row'],
  ])('%s: 글 소식 셋 → 배너 둘 → 읽는 행 순서이고, 글 소식은 가로에서만 나란히 선다', async (_name, width, height, direction) => {
    창(width, height)
    const view = await renderOverlay(<SettingsScreen />)

    expect(view.getAllByTestId('notice-section').map((section) => textsIn(section)[0])).toEqual([
      'NOTICE',
      '공지 사항',
      '업데이트',
      '진행 중인 이벤트',
      '캐시샵 업데이트',
    ])
    const texts = textsIn(view.getByTestId('screen-Settings'))
    expect(texts.indexOf('캐시샵 업데이트')).toBeLessThan(texts.indexOf('가이드 및 문의'))
    expect(flattenStyle(view.getByTestId('settings-notice-lines').props.style).flexDirection ?? 'column').toBe(direction)
    expect(flattenStyle(view.getByTestId('settings-notice-banners').props.style).flexDirection).toBe('row')
    const guideCells = view.getAllByTestId('settings-guide-cell')
    expect(guideCells.map(columnsOf)).toEqual(ROW_LABELS.map(() => 2))
    ROW_LABELS.forEach((label, index) => expect(within(guideCells[index]!).getByText(label)).toBeTruthy())
  })

  // 두 그림의 가로세로 비율이 달라 반씩 나누면 높이가 어긋난다.
  it.each([
    ['세로', 820, 1180, 772],
    ['가로', 1180, 820, 1040],
  ])('%s: 두 배너가 본문 폭을 채우고 그림의 높이가 같다', async (_name, width, height, bodyWidth) => {
    창(width, height)
    cacheNotices(배너_소식)
    const view = await renderOverlay(<SettingsScreen />)

    const slides = view.getAllByTestId('notice-banner-slide').map((slide) => Number(flattenStyle(slide.props.style).width))
    expect(slides[0]! + slides[1]! + 16).toBe(bodyWidth)
    const heights = findAllOfType(view.toJSON(), 'RCTScrollView')
      .filter((node) => node.props.horizontal === true)
      .map((node) => Number(flattenStyle(node.props.style).height))
    expect(heights).toHaveLength(2)
    expect(Math.abs(heights[0]! - heights[1]!)).toBeLessThan(1)
  })

  // 다시 마운트되면 넘겨 둔 배너가 첫 장으로 돌아간다.
  it('돌려도 배너 줄이 다시 마운트되지 않는다', async () => {
    const 원래_창 = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }
    const 돌리기 = (width: number, height: number): Promise<void> => {
      const size = { width, height, scale: 2, fontScale: 1 }
      return act(async () => Dimensions.set({ window: size, screen: size }))
    }
    await 돌리기(820, 1180)
    cacheNotices(배너_소식)
    const view = await renderOverlay(<SettingsScreen />)
    const [before] = view.getAllByTestId('notice-banner-slide')

    await 돌리기(1180, 820)

    expect(flattenStyle(view.getByTestId('settings-notice-lines').props.style).flexDirection).toBe('row')
    expect(view.getAllByTestId('notice-banner-slide')[0]).toBe(before)
    await act(async () => Dimensions.set(원래_창))
  })

  it('배너를 누르면 상세를 연다', async () => {
    창(820, 1180)
    cacheNotices(배너_소식)
    const view = await renderOverlay(<SettingsScreen />)

    await press(view.getByLabelText('제목 cashshop-1'))

    expect(navigate).toHaveBeenCalledWith('SettingsNoticeDetail', { noticeId: 'cashshop-1' })
  })
})
