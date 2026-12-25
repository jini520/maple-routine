// 캐릭터 설정 화면. 앱이 관리할 캐릭터를 고른다.
//
// **옛 파일을 갱신하지 않고 다시 썼다**. 계약이 뒤집혔다. 이 화면은 더 이상 **고른 계정 하나의
// 3열 그리드** 가 아니라 설정 하위 페이지와 **같은 두 층 본문**이고, 그래서 옛 케이스가 보던 것
// (`emptyAction` 탈출구· 그리드 토글· 로스터 로딩 분기)은 여기서 검사할 대상이 아니게 됐다.
// 같은 이름을 남겨 두면 **검사했다** 로 오독된다.
//
// 그래서 이 파일이 보는 것은 **갈리는 것** 뿐이다
//
// 본문(`CharacterManageBody` + `useCharacterManage`)의 계약. 두 층의 범위· 이동· 별· TTL·
// 드롭다운· 실패 표현. 은 `../../settings/__tests__/SettingsCharactersScreen.test.tsx` 가 이미
// 본다. 같은 컴포넌트를 두 곳에서 다시 검사하면 이 **머리와 CTA 만 갈린다** 로
// 묶어 둔 것이 테스트에서 두 벌이 된다. 여기서 보는 것은 제목· CTA 게이트· 저장 배선· 대기 두 단·
// **429 만 넘기는 배선** 다섯과 헤더 줄의 FAQ 입구다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { getCharacterPickerRoster } from '@maple-routine/core/features/schedule-sync/schedule-sync'
import { fetchCharacterList } from '@maple-routine/core/nexon/character'
import { NexonAuthError, NexonRateLimitError } from '@maple-routine/core/nexon/errors'
import { getAuthConfig } from '@maple-routine/core/storage/api-key'
import {
  clearRepresentativeCharacter,
  getRepresentativeCharacter,
  setRepresentativeCharacter,
} from '@maple-routine/core/storage/character-selection'
import { getScheduleProbeLedger } from '@maple-routine/core/storage/schedule-probe-ledger'
import { queryClient } from '@maple-routine/core/features/query/client'
import { queryKeys } from '@maple-routine/core/features/query/keys'
import { useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import { useContentSchedulerStore, type ContentSchedulerStore } from '@maple-routine/core/features/content-scheduler/store'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { faqsTable } from '@maple-routine/core/lib/faq/faqs'
import type { CachedCharacterBasicEntry } from '@maple-routine/core/storage/character-basic-cache'
import type { CharacterPickerEntry, MapleAccount, MapleCharacter } from '@maple-routine/core/types'

import { renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { CharacterSetupScreen } from '../CharacterSetupScreen'

// 팩토리 밖 변수를 참조하려면 이름이 `mock` 으로 시작해야 한다(babel-jest 규칙).
const mockGetRoster = jest.fn()
const mockNoticeApiKeyIssue = jest.fn()
const mockLeaveEmptyNexonLogin = jest.fn()
const mockCompleteCharacterSetup = jest.fn()
const mockNavigate = jest.fn()
const mockGoBack = jest.fn()

jest.mock('@maple-routine/core/nexon/character', () => ({ fetchCharacterList: jest.fn() }))
jest.mock('@maple-routine/core/storage/api-key', () => ({ getAuthConfig: jest.fn() }))

// FAQ 시트는 바텀시트다. 열린 내용을 재려고 모달을 평범한 View 로 바꾼다.
jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, { testID: 'sheet-backdrop', ...props }),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: React.ReactNode }) => props.children,
  }
})
jest.mock('@maple-routine/core/storage/character-selection', () => ({
  getRepresentativeCharacter: jest.fn(),
  setRepresentativeCharacter: jest.fn(),
  clearRepresentativeCharacter: jest.fn(),
}))
jest.mock('@maple-routine/core/storage/schedule-probe-ledger', () => ({ getScheduleProbeLedger: jest.fn() }))
// 추적 목록은 쿼리 캐시에서 온다. 이 하네스에는 쿼리 클라이언트가 없어 훅을 세운다. 이름 · 레벨 · 얼굴은 같은 캐시를
// `queryClient` 로 직접 읽으므로 `setQueryData` 로 심는다.
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({ useTrackedOcids: jest.fn() }))

// `toScheduleSyncError` 는 실물을 쓴다(문구가 원인에서 나온다). `...requireActual` 을
// 통째로 쓰면 순환 참조가 아직 구성 중인 모듈을 `undefined` 로 만난다. 부분 모킹이 그 처방이다.
jest.mock('@maple-routine/core/features/schedule-sync/schedule-sync', () => ({
  toScheduleSyncError: jest.requireActual<typeof import('@maple-routine/core/features/schedule-sync/errors')>(
    '@maple-routine/core/features/schedule-sync/errors',
  ).toScheduleSyncError,
  getCharacterPickerRoster: (...args: unknown[]) => mockGetRoster(...args),
}))

jest.mock('@maple-routine/core/features/content-scheduler/store', () => ({ useContentSchedulerStore: jest.fn() }))

// 429 는 키 재입력 진입점으로 간다.
// **`useApiKeyNotice` 는 실물을 쓴다**. 이 파일이 보려는 것이 "무엇을 그 훅에 넘기는가"라,
// 훅을 목으로 세우면 검사 대상이 사라진다. 그래서 그 끝인 스토어만 세운다.
jest.mock('@maple-routine/core/features/auth/store', () => ({
  useAuthStore: {
    getState: () => ({ noticeApiKeyIssue: mockNoticeApiKeyIssue, leaveEmptyNexonLogin: mockLeaveEmptyNexonLogin }),
  },
}))

// 진입 게이트는 저장의 끝이다. 이 파일이 보는 것은 **무엇을 넘기는가** 라 그 함수만 세운다
// (저장·시드·단계 전이의 계약은 `features/app-entry/__tests__/store.spec.ts` 가 본다).
jest.mock('@maple-routine/core/features/app-entry/store', () => ({
  useAppEntryStore: (selector: (state: unknown) => unknown) =>
    selector({ completeCharacterSetup: mockCompleteCharacterSetup }),
}))
jest.mock('../../../hooks/useScreenNavigation', () => ({
  useScreenNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
}))

const mockedFetchCharacterList = jest.mocked(fetchCharacterList)
const mockedGetAuthConfig = jest.mocked(getAuthConfig)
const mockedUseTrackedOcids = jest.mocked(useTrackedOcids)
const mockedGetRepresentative = jest.mocked(getRepresentativeCharacter)
const mockedSetRepresentative = jest.mocked(setRepresentativeCharacter)
const mockedClearRepresentative = jest.mocked(clearRepresentativeCharacter)
const mockedGetLedger = jest.mocked(getScheduleProbeLedger)
const mockedContentStore = jest.mocked(useContentSchedulerStore)
const mockedRoster = mockGetRoster as unknown as jest.MockedFunction<typeof getCharacterPickerRoster>

// 픽스처
function 캐릭터(ocid: string, name: string, level: number): MapleCharacter {
  return { ocid, name, world: '스카니아', worldKey: 'scania', jobClass: '아크메이지(썬, 콜)', level }
}

const 낟낟 = 캐릭터('a1', '낟낟', 294)
const 달의아이 = 캐릭터('a2', '달의아이', 260)
const 계정A: MapleAccount = { accountId: 'account-a', characters: [낟낟, 달의아이] }

function 후보(character: MapleCharacter): CharacterPickerEntry {
  return {
    ocid: character.ocid,
    name: character.name,
    level: character.level,
    imageUrl: null,
    world: character.world,
    jobClass: character.jobClass,
  }
}

function 캐시(character: MapleCharacter): CachedCharacterBasicEntry {
  return {
    profile: {
      name: character.name,
      level: character.level,
      imageUrl: `https://example.test/${character.ocid}.png`,
      accessFlag: true,
      world: character.world,
      jobClass: character.jobClass,
    },
    cachedAt: '2026-08-17T00:00:00.000Z',
  }
}

const 캐시된캐릭터 = new Map([낟낟, 달의아이].map((c) => [c.ocid, 캐시(c)]))

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

function pressableOf(node: AtomElement): AtomElement {
  let current: AtomElement | null = node
  while (current !== null && current.props.role !== 'button') current = current.parent
  if (current === null) throw new Error('누를 수 있는 요소를 찾지 못했다')
  return current
}

function stateOf(node: AtomElement): { disabled?: boolean; busy?: boolean } {
  return (node.props.accessibilityState ?? {}) as { disabled?: boolean; busy?: boolean }
}

function button(view: Rendered, label: string | RegExp): AtomElement {
  return pressableOf(view.getByText(label))
}

/** 화면을 그리는 도우미. 마운트 직후 계정 조회 → 후보 조회가 연달아 돌아 여러 번 흘려보낸다. */
async function renderStep(): Promise<{ view: Rendered }> {
  const view = await renderOverlay(<CharacterSetupScreen />)
  for (let i = 0; i < 4; i += 1) await act(async () => {})
  return { view }
}

let rosterFailure: unknown
let accountsFailure: unknown

beforeEach(() => {
  rosterFailure = undefined
  accountsFailure = undefined

  mockedGetAuthConfig.mockResolvedValue({ login: null, mainKeyId: 'account-key', apiKeys: [{ type: 'key' as const, id: 'account-key', label: '', value: 'key', loginId: null }] })
  mockedFetchCharacterList.mockImplementation(async () => {
    if (accountsFailure !== undefined) throw accountsFailure
    return [계정A]
  })
  // `character/list` 가 5분 동안 쿼리 캐시에 남는다. 앞 케이스의 응답을 물려받지 않게 비우고 다시 심는다.
  queryClient.clear()
  for (const [ocid, entry] of 캐시된캐릭터) queryClient.setQueryData(queryKeys.characterBasic(ocid), entry)
  mockedUseTrackedOcids.mockReturnValue([])
  mockedGetRepresentative.mockResolvedValue(null)
  mockedSetRepresentative.mockResolvedValue(undefined)
  mockedClearRepresentative.mockResolvedValue(undefined)
  mockCompleteCharacterSetup.mockResolvedValue(undefined)
  mockedGetLedger.mockResolvedValue({ unavailable: false, dates: {} })
  mockedRoster.mockImplementation(async (onUpdate) => {
    if (rosterFailure !== undefined) throw rosterFailure
    onUpdate([후보(낟낟), 후보(달의아이)])
  })
  mockedContentStore.mockReturnValue({
    trackedOcids: [],
    saveTrackedOcids: jest.fn(async () => {}),
  } as unknown as ContentSchedulerStore)
  useCharacterSelectionStore.setState({
    selectedOcidByPage: { content: null, boss: null },
    representativeOcid: null,
    isRepresentativeHydrated: false,
  })
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('CharacterSetupScreen: FAQ', () => {
  // 진입 전 화면은 헤더 줄 오른쪽 끝의 글자 버튼이 FAQ 를 연다. 설정의 캐릭터 관리와 같은 일을 해서 같은 묶음이다.
  it('헤더 줄의 자주 묻는 질문은 설정과 같은 캐릭터 관리 묶음의 시트를 연다', async () => {
    const before = faqsTable.get()
    faqsTable.set({
      ...before,
      faqItems: [
        ...before.faqItems,
        {
          sheetId: before.faqSheets.find((sheet) => sheet.key === 'settings-characters')!.id,
          question: '캐릭터가 목록에 없어요.',
          answer: '답',
        },
      ],
    })
    try {
      const { view } = await renderStep()

      await press(view.getByText('자주 묻는 질문'))

      expect(view.getByText('캐릭터 관리')).toBeTruthy()
      expect(view.getByText('캐릭터가 목록에 없어요.')).toBeTruthy()
    } finally {
      await act(() => {
        faqsTable.set(before)
      })
    }
  })
})

describe('CharacterSetupScreen: 머리와 CTA', () => {
  // 0개는 화면을 빈 상태로 만들 뿐 어떤 의도도 표현하지 않는다.
  it('아무도 고르지 않으면 `계속하기`가 비활성이다', async () => {
    const { view } = await renderStep()

    expect(stateOf(button(view, '계속하기')).disabled).toBe(true)
  })

  it('하나라도 고르면 `계속하기`가 활성이 된다', async () => {
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('낟낟')))

    expect(stateOf(button(view, '계속하기')).disabled).toBe(false)
  })

  // 진입 단계만 되돌리면 같은 온보딩 스택이라 이 화면이 로그인 화면 위에 남는다.
  it('메이플 ID 가 없는 넥슨 로그인을 떼고 남은 수단이 없으면 로그인 화면으로 돌아간다', async () => {
    mockedGetAuthConfig.mockResolvedValue({ login: { type: 'login' as const, id: 'login-id', session: '빈세션' }, mainKeyId: null, apiKeys: [] })
    mockedFetchCharacterList.mockResolvedValue([])
    mockLeaveEmptyNexonLogin.mockResolvedValue(false)
    const { view } = await renderStep()

    await press(view.getByText('다른 넥슨 ID 로 로그인'))

    expect(mockLeaveEmptyNexonLogin).toHaveBeenCalledTimes(1)
    expect(mockGoBack).toHaveBeenCalled()
  })

  // 온보딩은 뒤로 갈 수 있는 한 스택이다.
  it('머리 줄의 뒤로가기는 로그인으로 돌아간다', async () => {
    const { view } = await renderStep()

    await press(view.getByLabelText('뒤로'))

    expect(mockGoBack).toHaveBeenCalled()
  })

  it('등급을 물을 메이플 ID 가 있으면 계속하기 뒤 MVP 등급 화면을 민다', async () => {
    mockCompleteCharacterSetup.mockResolvedValue('mvpGrade')
    const { view } = await renderStep()
    await press(pressableOf(view.getByText('낟낟')))

    await press(button(view, '계속하기'))

    expect(mockNavigate).toHaveBeenCalledWith('MvpGradePick')
  })

  it('MVP 등급을 건너뛰고 기록 시작일을 물으면 계속하기 뒤 기록 시작일 화면을 민다', async () => {
    mockCompleteCharacterSetup.mockResolvedValue('dataStartDate')
    const { view } = await renderStep()
    await press(pressableOf(view.getByText('낟낟')))

    await press(button(view, '계속하기'))

    expect(mockNavigate).toHaveBeenCalledWith('DataStartDate')
  })

  // 대기의 첫 단. 저장이 도는 동안에는 CTA 만 스피너다.
  it('저장 중에는 `계속하기`에 스피너가 겹치고 비활성이 된다', async () => {
    let release: () => void = () => {}
    mockCompleteCharacterSetup.mockImplementation(
      async () =>
        await new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    const { view } = await renderStep()
    await press(pressableOf(view.getByText('낟낟')))

    await press(button(view, '계속하기'))

    const cta = button(view, '계속하기')
    expect(stateOf(cta).disabled).toBe(true)
    expect(stateOf(cta).busy).toBe(true)

    await act(async () => {
      release()
    })
  })

  // 대기의 둘째 단. 시드는 고른 캐릭터 수만큼 걸려서 CTA 스피너로는 멈춘 것처럼 보인다.
  it('시드가 시작되면 화면 전체가 대기로 바뀐다', async () => {
    let startSeed: () => void = () => {}
    let release: () => void = () => {}
    mockCompleteCharacterSetup.mockImplementation(
      async (_ocids: string[], onSeedStart: () => void) => {
        startSeed = onSeedStart
        await new Promise<void>((resolve) => {
          release = resolve
        })
      },
    )
    const { view } = await renderStep()
    await press(pressableOf(view.getByText('낟낟')))
    await press(button(view, '계속하기'))

    await act(async () => {
      startSeed()
    })

    expect(view.getByText('체크리스트를 준비하고 있어요')).toBeTruthy()
    expect(view.getByTestId('spinner', { includeHiddenElements: true })).toBeTruthy()
    expect(view.queryByText('계속하기')).toBeNull()

    await act(async () => {
      release()
    })
  })
})

// 설정 하위 페이지의 `저장` 과 같은 액션 바다.
// 본문이 그 화면과 같은 두 층이라 캐릭터가 많으면 본문 끝의 CTA 는 화면 밖에 있게 된다.
describe('CharacterSetupScreen: `계속하기`는 하단에 고정된다', () => {
  // 바 높이를 상수로 적지 않는다. 잰 값만큼 비워야 글자 크기·안전영역이 다른 기기에서도
  // 마지막 행이 바 뒤로 숨지 않는다.
  it('잰 바 높이만큼 콘텐츠 아래를 비운다', async () => {
    const { view } = await renderStep()

    await act(async () => {
      fireEvent(view.getByTestId('entry-action-bar'), 'layout', {
        nativeEvent: { layout: { height: 96 } },
      })
    })

    expect(view.getByTestId('entry-scroll').props.contentContainerStyle).toMatchObject({
      paddingBottom: 96,
    })
  })
})

describe('CharacterSetupScreen: 저장 배선', () => {
  // 고른 순서가 곧 저장 순서다. 새로 고른 것은 배열 끝에 붙는다.
  it('고른 순서 그대로 ocid 를 넘긴다', async () => {
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('달의아이')))
    await press(pressableOf(view.getByText('낟낟')))
    await press(button(view, '계속하기'))

    expect(mockCompleteCharacterSetup).toHaveBeenCalledWith(['a2', 'a1'], expect.any(Function))
  })

  // 본문이 별을 그리므로 이 화면에서도 대표를 고를 수 있다. 안 쓰면 그 선택이 조용히 사라진다.
  //
  // **목록 저장 뒤여야 한다.** 순서가 뒤집히면 목록 저장의 참조 무결성이 아직 목록에 없는
  // 대표를 지운다.
  it('고른 대표 캐릭터를 목록 저장 뒤에 쓴다', async () => {
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('낟낟')))
    await press(pressableOf(view.getByText('달의아이')))
    await press(view.getByLabelText('달의아이 대표 캐릭터'))
    await press(button(view, '계속하기'))

    expect(mockedSetRepresentative).toHaveBeenCalledWith('a2')
    expect(mockCompleteCharacterSetup.mock.invocationCallOrder[0]).toBeLessThan(
      mockedSetRepresentative.mock.invocationCallOrder[0],
    )
  })

  // 설정을 마치면 today 가 선다. 그 화면은 선택 스토어의 대표를 그린다.
  it('고른 대표를 today 가 구독하는 선택 스토어에도 쓴다', async () => {
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('낟낟')))
    await press(pressableOf(view.getByText('달의아이')))
    await press(view.getByLabelText('달의아이 대표 캐릭터'))
    await press(button(view, '계속하기'))

    expect(useCharacterSelectionStore.getState().representativeOcid).toBe('a2')
  })

  it('대표를 안 고르면 저장된 대표를 지운다', async () => {
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('낟낟')))
    await press(button(view, '계속하기'))

    expect(mockedClearRepresentative).toHaveBeenCalled()
    expect(mockedSetRepresentative).not.toHaveBeenCalled()
  })

  // 여기 도달했다는 것은 목록이 이미 저장돼 설정이 끝났다는 뜻이다. 대표는 표식뿐이라 없어도
  // 화면이 성립하고, 되던지면 호출부가 void 라 미처리 rejection 이 된다.
  it('대표 쓰기가 실패해도 던지지 않는다', async () => {
    mockedSetRepresentative.mockRejectedValue(new Error('disk full'))
    const { view } = await renderStep()

    await press(pressableOf(view.getByText('낟낟')))
    await press(view.getByLabelText('낟낟 대표 캐릭터'))

    await expect(press(button(view, '계속하기'))).resolves.toBeUndefined()
  })
})

describe('CharacterSetupScreen: 키 재입력 진입점은 429 만 탄다', () => {
  // 로스터가 429 로 비면 출구가 전부 막힌다(CTA 영구 비활성· 재시도는 같은 키로 또 429·
  // 이 화면에서 뒤로 갈 곳이 없다). 그 자리를 여는 것이 이 배선이다.
  it('후보 조회 429 는 키 재입력 진입점으로 넘어간다', async () => {
    rosterFailure = new NexonRateLimitError('429')
    await renderStep()

    // 로스터 경로는 자격을 안쪽에서 고르므로 어느 키였는지 모른다. 그때는 안 싣는다.
    expect(mockNoticeApiKeyIssue).toHaveBeenCalledWith('rateLimited', undefined)
  })

  it('계정 목록 429 도 같은 진입점으로 넘어간다', async () => {
    accountsFailure = new NexonRateLimitError('429')
    await renderStep()

    expect(mockNoticeApiKeyIssue).toHaveBeenCalledWith('rateLimited', expect.anything())
  })

  // 미배선이라는 선택이다. 이 자리의 401 은 방금 넣은 키가 나쁘다 는 뜻이라 폼 자체의 실패로
  // 남고, 화면의 다시 시도 가 처방이다. 설정 하위 페이지는 같은 401 을 진입점으로 넘긴다.
  // 두 화면은 여기서만 갈리고 그래서 문구도 갈린다. 화면이 안 옮겨가는데 키 입력 화면으로
  // 이동합니다 를 쓰면 거짓인 데다 액션까지 없어 401 이 하드 잠금이 된다.
  it('401 은 넘기지 않는다. 폼 자체의 실패로 남고 `다시 시도`가 그 처방이다', async () => {
    rosterFailure = new NexonAuthError('401')
    const { view } = await renderStep()

    expect(mockNoticeApiKeyIssue).not.toHaveBeenCalled()
    expect(view.getByTestId('error-state-description')).toHaveTextContent('API 키를 다시 확인해주세요')
    expect(view.getByText('다시 시도')).toBeTruthy()
  })

  it('계정 목록 401 도 넘기지 않는다', async () => {
    accountsFailure = new NexonAuthError('401')
    await renderStep()

    expect(mockNoticeApiKeyIssue).not.toHaveBeenCalled()
  })
})

// 두 열의 계약은 설정의 캐릭터 관리 테스트가 본다. 여기서는 온보딩 화면에서도 두 열로 고르고 넘어갈 수 있는지를 본다.
describe('CharacterSetupScreen: 태블릿', () => {
  const 창 = (width: number, height: number): void => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
  }
  afterEach(() => jest.restoreAllMocks())

  it('오른쪽 열의 후보를 고르면 왼쪽 열에 서고 `계속하기` 가 그것을 저장한다', async () => {
    창(820, 1180)
    const { view } = await renderStep()

    await press(within(view.getByTestId('character-manage-candidates-column')).getByText('낟낟'))
    expect(within(view.getByTestId('character-manage-selected-column')).getByText('낟낟')).toBeTruthy()

    await press(button(view, '계속하기'))
    expect(mockCompleteCharacterSetup).toHaveBeenCalledWith(['a1'], expect.any(Function))
  })
})
