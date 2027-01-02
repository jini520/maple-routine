// 이 화면이 지키는 것을 적는다. 넥슨 로그인 하나가 앞에 서고, API 키는 경고 모달을 거쳐 상단 시트에서 받는다.
//
// 화면이 라우트가 되면서 이 파일에서 단계 switch 가 사라졌다. 캐릭터 설정 화면이 어느 상태에서
// 서는지는 이제 `RootNavigator` 가 정하므로 그쪽 테스트가 본다.
//
// 스토어 목이 **셀렉터를 받는다**. 같은 훅을 셀렉터와 함께 부르는 자리가 있어 목 하나가 두
// 쓰임을 다 받아야 한다.
import { act, fireEvent } from '@testing-library/react-native'
import { Linking } from 'react-native'

import { useAuthStore } from '@maple-routine/core/features/auth/store'
import {
  askPhoneFirstSyncInApp,
  resetPhoneFirstSyncGuide,
  usePhoneFirstSyncGuideStore,
  type PhoneFirstSyncGuideState,
} from '@maple-routine/core/features/server-sync/phone-first-sync-guide'
import { keepWords } from '@maple-routine/core/lib/keep-words'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { openInAppBrowser } from '../../../native/in-app-browser'
import { SignInScreen } from '../SignInScreen'

jest.mock('../../../native/in-app-browser', () => ({ openInAppBrowser: jest.fn() }))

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

jest.mock('@maple-routine/core/features/auth/store', () => ({
  useAuthStore: jest.fn(),
}))
jest.mock('@maple-routine/core/features/auth/saved-key', () => ({ loadSavedApiKey: jest.fn(async () => mockSavedKey) }))
jest.mock('../../../hooks/useScreenNavigation', () => ({
  useScreenNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}))
// 온보딩 스택의 진입 단계. 셀렉터 훅과 `getState` 를 한 상태로 받는다.
jest.mock('@maple-routine/core/features/app-entry/store', () => {
  const hook = (selector: (state: unknown) => unknown) => selector(mockEntry)
  hook.getState = () => mockEntry
  return { useAppEntryStore: hook }
})

// 캐릭터 설정으로 가기 전에 이전 기기를 묻는 답. 스토어는 진짜를 쓰고 묻기만 정한 답으로 바꾼다.
jest.mock('@maple-routine/core/features/server-sync/phone-first-sync-guide', () => {
  const actual = jest.requireActual<typeof import('@maple-routine/core/features/server-sync/phone-first-sync-guide')>(
    '@maple-routine/core/features/server-sync/phone-first-sync-guide',
  )
  return {
    ...actual,
    __esModule: true,
    askPhoneFirstSyncInApp: jest.fn(async () => actual.usePhoneFirstSyncGuideStore.setState({ view: mockGuideAnswer })),
    recheckPhoneFirstSync: jest.fn(async () => {}),
  }
})

// 스토어 빌드는 꺼진 값으로 나간다. 켜진 화면과 꺼진 화면을 둘 다 잰다.
jest.mock('@maple-routine/core/features/auth/nexon-login-enabled', () => ({
  get NEXON_LOGIN_ENABLED() {
    return mockNexonLoginEnabled
  },
}))

// 서버에 이 화면의 문항이 없으면 `null` 이다. 나머지 테스트는 fixture 의 묶음을 쓴다.
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => {
  const actual = jest.requireActual<typeof import('@maple-routine/core/features/faq/use-faq-sheet')>(
    '@maple-routine/core/features/faq/use-faq-sheet',
  )
  return {
    useFaqSheet: (key: Parameters<typeof actual.useFaqSheet>[0]) => {
      const sheet = actual.useFaqSheet(key)
      return mockFaqEmpty ? null : sheet
    },
  }
})

var mockFaqEmpty = false
var mockNexonLoginEnabled = true
var mockGuideAnswer: PhoneFirstSyncGuideState['view'] = 'characterSetup'
var mockSavedKey: string | null = null
var mockNavigate: jest.Mock = jest.fn()
var mockEntry: { stage: string; resumeTo: string | null; consumeResume: jest.Mock } = {
  stage: 'signIn',
  resumeTo: null,
  consumeResume: jest.fn(),
}

beforeEach(() => {
  mockFaqEmpty = false
  mockNexonLoginEnabled = true
  mockGuideAnswer = 'characterSetup'
  mockSavedKey = null
  mockNavigate = jest.fn()
  mockEntry = { stage: 'signIn', resumeTo: null, consumeResume: jest.fn() }
})

const mockedUseAuthStore = jest.mocked(useAuthStore)

type View = Awaited<ReturnType<typeof renderOverlay>>

/** 상단 시트의 스크림은 첫 렌더의 불투명도 0 이 jest 에 남아 숨은 요소로 잡힌다. */
const 숨김포함 = { includeHiddenElements: true }

/** 첫 화면의 `API 키로 시작하기` 를 눌러 경고 모달을 띄운다. */
async function openWarning(view: View): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByText('API 키로 시작하기'))
  })
}

/** 경고를 넘겨 키 입력 시트까지 연다. */
async function openKeySheet(view: View): Promise<void> {
  await openWarning(view)
  await act(async () => {
    fireEvent.press(view.getByText('그래도 API 키로 시작하기'))
  })
}

type StoreState = ReturnType<typeof useAuthStore>

function mockStore(overrides: Partial<StoreState>): void {
  const state = {
    status: 'signedOut',
    accounts: [],
    error: null,
    apiKeyNotice: null,
    developmentStageBlocked: false,
    restoreFromStorage: jest.fn(),
    signIn: jest.fn(),
    acknowledgeDevelopmentStageKey: jest.fn(),
    noticeApiKeyIssue: jest.fn(),
    confirmApiKeyNotice: jest.fn(),
    signOut: jest.fn(),
    signInWithNexonAccount: jest.fn(),
    ...overrides,
  } as unknown as StoreState

  // 셀렉터 없는 호출과 있는 호출을 한 목이 함께 받는다. zustand 의 오버로드가 타입으로는 갈려
  // 있어 여기서만 넓혀 준다(런타임 계약은 하나다).
  const implementation = (selector?: (state: StoreState) => unknown): unknown =>
    selector === undefined ? state : selector(state)
  mockedUseAuthStore.mockImplementation(implementation as typeof useAuthStore)
}

afterEach(() => {
  resetPhoneFirstSyncGuide()
  jest.clearAllMocks()
})

const GUIDE_TITLE = '동기화할 수 있는 데이터가 있어요'

/** 부팅이 찾은 단계. 스토어처럼 다시 놓은 뒤 지운다. 안 지우면 다시 그릴 때마다 또 쌓는다. */
function resumeAt(stage: string): void {
  mockEntry = {
    stage,
    resumeTo: stage,
    consumeResume: jest.fn(() => {
      mockEntry.resumeTo = null
    }),
  }
}

describe('SignInScreen: 첫 화면', () => {
  it('넥슨 로그인만 앞에 두고, 키 입력칸은 첫 화면에 없다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.getByLabelText('넥슨ID 로그인')).toBeTruthy()
    expect(view.getByText('API 키로 시작하기')).toBeTruthy()
    expect(view.queryByLabelText('Nexon Open API 키')).toBeNull()
  })

  // 머리는 스플래시의 잎과 이름 묶음이고 앱 아이콘은 없다. 이름은 그림이라 접근성 이름으로 읽힌다.
  it('머리에 앱 이름과, 넥슨 로그인으로 무엇을 불러오는지를 적는다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.getByLabelText('메이플 루틴')).toBeTruthy()
    expect(view.queryByTestId('app-icon')).toBeNull()
    expect(view.getByText('넥슨 Open API의 메이플스토리 스케줄러와 강화 기록을')).toBeTruthy()
    expect(view.getByText('불러오려면 넥슨 로그인이 필요해요.')).toBeTruthy()
  })

  // 설명 다섯 문장을 앱이 싣지 않는다. 넥슨이 문구를 고치면 앱을 안 고쳐도 따라간다.
  it('소개 링크는 인앱 브라우저로 넥슨 페이지를 연다', async () => {
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByText('게임 데이터 활용 로그인이란?'))
    })

    expect(openInAppBrowser).toHaveBeenCalledWith('https://openapi.nexon.com/ko/data-util/introduction/')
  })

  it('부팅이 온보딩 중간을 찾으면 그 단계까지 스택을 다시 놓는다', async () => {
    resumeAt('mvpGrade')
    mockStore({ status: 'signedIn' })

    await renderOverlay(<SignInScreen />)

    expect(mockNavigate.mock.calls).toEqual([['CharacterSetup'], ['MvpGradePick']])
    expect(mockEntry.consumeResume).toHaveBeenCalled()
    // 캐릭터 설정을 이미 저장했다.
    expect(askPhoneFirstSyncInApp).not.toHaveBeenCalled()
  })

  // 로그인하고 캐릭터 설정 전에 앱을 끈 새 기기다. 켤 때도 묻지 않으면 다시 켜는 것만으로 안내를 건너뛴다.
  it('부팅이 캐릭터 설정 단계를 찾으면 먼저 이전 기기를 묻고, 기다리지 않으면 캐릭터 설정을 민다', async () => {
    resumeAt('characterSetup')
    mockStore({ status: 'signedIn' })

    await renderOverlay(<SignInScreen />)

    expect(askPhoneFirstSyncInApp).toHaveBeenCalledTimes(1)
    expect(mockNavigate.mock.calls).toEqual([['CharacterSetup']])
    expect(mockEntry.consumeResume).toHaveBeenCalled()
  })

  it('부팅이 캐릭터 설정 단계를 찾았는데 이전 기기를 기다리면 밀지 않고 안내 카드를 띄운다', async () => {
    mockGuideAnswer = 'guide'
    resumeAt('characterSetup')
    mockStore({ status: 'signedIn' })

    const view = await renderOverlay(<SignInScreen />)

    expect(mockNavigate).not.toHaveBeenCalled()
    expect(view.getByText(GUIDE_TITLE)).toBeTruthy()
  })
})

describe('SignInScreen: 이전 기기 기록 먼저 올리기', () => {
  function signInTo(stage: string): jest.Mock {
    return jest.fn(async () => {
      mockEntry.stage = stage
      return true
    })
  }

  // 1.0.14 기록이 있는 이전 기기가 아직 올리지 않았다. 캐릭터 설정을 밀면 기존 사용자가 새 사용자처럼 캐릭터를 다시 고른다.
  it('캐릭터 설정으로 가는 로그인은 먼저 이전 기기를 묻고, 기다리면 밀지 않고 안내 카드를 띄운다', async () => {
    mockGuideAnswer = 'guide'
    mockStore({ status: 'signedOut', signInWithNexonAccount: signInTo('characterSetup') })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('넥슨ID 로그인'))
    })

    expect(askPhoneFirstSyncInApp).toHaveBeenCalledTimes(1)
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(view.getByText(GUIDE_TITLE)).toBeTruthy()
  })

  it('안내에서 이전 기기 없이 시작하면 카드를 내리고 캐릭터 설정을 민다', async () => {
    mockGuideAnswer = 'guide'
    mockStore({ status: 'signedOut', signInWithNexonAccount: signInTo('characterSetup') })
    const view = await renderOverlay(<SignInScreen />)
    await act(async () => {
      fireEvent.press(view.getByLabelText('넥슨ID 로그인'))
    })

    await act(async () => {
      fireEvent.press(view.getByText('이전 기기 없이 시작하기'))
    })

    expect(mockNavigate.mock.calls).toEqual([['CharacterSetup']])
    expect(view.queryByText(GUIDE_TITLE)).toBeNull()
    // 캐릭터 설정에서 뒤로 돌아와 다시 로그인하면 다시 묻도록 안내를 걷어 둔다.
    expect(usePhoneFirstSyncGuideStore.getState().view).toBe('idle')
  })

  // 추적 목록을 받았으면 캐릭터 설정을 이미 저장한 사람이다.
  it('MVP 등급으로 이어지는 로그인은 묻지 않고 캐릭터 설정을 민다', async () => {
    mockStore({ status: 'signedOut', signInWithNexonAccount: signInTo('mvpGrade') })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('넥슨ID 로그인'))
    })

    expect(askPhoneFirstSyncInApp).not.toHaveBeenCalled()
    expect(mockNavigate.mock.calls).toEqual([['CharacterSetup']])
  })

  // 올라온 기록을 받아 앱이 열리는 사이에 캐릭터 설정을 밀면, 바뀌는 스택 위에 온보딩 화면이 한 번 밀린다.
  it('안내가 캐릭터 설정으로 넘어갈 때 앱이 이미 열렸으면 밀지 않는다', async () => {
    mockStore({ status: 'signedIn' })
    await renderOverlay(<SignInScreen />)

    await act(async () => {
      mockEntry.stage = 'ready'
      usePhoneFirstSyncGuideStore.setState({ view: 'characterSetup' })
    })

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  // 받은 뒤 진입 단계를 저장된 값에서 다시 정하면 부팅처럼 이어 갈 단계가 적힌다. 그 값으로 다시 물으면 서버에 한 번 더 묻고,
  // 늦게 온 답이 캐릭터 설정을 한 번 더 민다.
  it('안내가 받은 뒤 진입 단계를 다시 정해 캐릭터 설정이 적혀도 다시 묻지 않고 한 번만 민다', async () => {
    mockStore({ status: 'signedIn' })
    await renderOverlay(<SignInScreen />)
    await act(async () => {
      usePhoneFirstSyncGuideStore.setState({ view: 'pulling' })
    })

    await act(async () => {
      resumeAt('characterSetup')
      usePhoneFirstSyncGuideStore.setState({ view: 'characterSetup' })
    })

    expect(askPhoneFirstSyncInApp).not.toHaveBeenCalled()
    expect(mockNavigate.mock.calls).toEqual([['CharacterSetup']])
  })

  // 앱이 열려 이 화면이 내려간 뒤 늦게 온 답이 다음 로그인의 안내를 정하지 않게 한다.
  it('화면이 내려가면 안내를 걷는다', async () => {
    mockStore({ status: 'signedIn' })
    const view = await renderOverlay(<SignInScreen />)
    await act(async () => {
      usePhoneFirstSyncGuideStore.setState({ view: 'guide' })
    })

    await act(async () => {
      view.unmount()
    })

    expect(usePhoneFirstSyncGuideStore.getState().view).toBe('idle')
  })
})

describe('SignInScreen: 넥슨 로그인', () => {
  /** 성공하면 진입 단계가 캐릭터 설정이 되는 로그인. 처음 쓰는 사용자는 고른 캐릭터가 없어 앱이 열리지 않는다. */
  function succeedingSignIn(): jest.Mock {
    return jest.fn(async () => {
      mockEntry.stage = 'characterSetup'
      return true
    })
  }

  // 앱이 열리지 않으면 스택이 바뀌지 않는다. 화면이 밀지 않으면 로그인이 됐는데도 이 화면에 머문다.
  it('성공하면 다음 온보딩 화면을 민다', async () => {
    mockStore({ status: 'signedOut', signInWithNexonAccount: succeedingSignIn() })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('넥슨ID 로그인'))
    })

    expect(mockNavigate).toHaveBeenCalledWith('CharacterSetup')
  })

  it('경고 모달의 넥슨 버튼도 성공하면 다음 온보딩 화면을 민다', async () => {
    mockStore({ status: 'signedOut', signInWithNexonAccount: succeedingSignIn() })
    const view = await renderOverlay(<SignInScreen />)
    await openWarning(view)

    const buttons = view.getAllByLabelText('넥슨ID 로그인')
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1])
    })

    expect(mockNavigate).toHaveBeenCalledWith('CharacterSetup')
  })

  it('실패하거나 취소하면 밀지 않는다', async () => {
    mockStore({ status: 'signedOut', signInWithNexonAccount: jest.fn(async () => false) })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('넥슨ID 로그인'))
    })

    expect(mockNavigate).not.toHaveBeenCalled()
  })
})

describe('SignInScreen: FAQ', () => {
  // 머리 제목 줄이 없는 화면이라 왼쪽 위의 글자 버튼이 이 화면의 FAQ 를 연다. 문구는 서버 묶음 `sign-in` 이다.
  it('자주 묻는 질문은 로그인 묶음의 FAQ 시트를 연다', async () => {
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByText('자주 묻는 질문'))
    })

    expect(view.getByText('로그인')).toBeTruthy()
    expect(view.getByText('로그인은 왜 필요한가요?')).toBeTruthy()
  })
})

// 로그인하지 못한 사람은 더보기를 열 수 없다. 이 버튼이 앱에서 문의하는 유일한 방법이다. 두 칸의 동작은 `ContactModal` 테스트가 본다.
describe('SignInScreen: 문의', () => {
  it('문의 · 버그 제보는 주소를 열지 않고 문의 모달을 열고, 닫으면 첫 화면으로 돌아온다', async () => {
    const openURL = jest.spyOn(Linking, 'openURL')
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)
    expect(view.queryByText('카카오톡 오픈채팅')).toBeNull()

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: '문의 · 버그 제보' }))
    })

    expect(view.getByText('메일')).toBeTruthy()
    expect(view.getByText('카카오톡 오픈채팅')).toBeTruthy()
    expect(openURL).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.press(view.getByTestId('contact-modal-close'))
    })

    expect(view.queryByText('카카오톡 오픈채팅')).toBeNull()
  })

  it('서버에 로그인 묶음의 문항이 없어 자주 묻는 질문이 사라져도 남는다', async () => {
    mockFaqEmpty = true
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.queryByText('자주 묻는 질문')).toBeNull()
    expect(view.getByRole('button', { name: '문의 · 버그 제보' })).toBeTruthy()
  })
})

describe('SignInScreen: 경고 모달', () => {
  // 키로 가려는 사용자에게 먼저 경고한다. 앞으로 일부 기능은 넥슨 로그인으로만 쓸 수 있다.
  it('API 키로 시작하기는 시트가 아니라 경고 모달을 먼저 연다', async () => {
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)

    await openWarning(view)

    expect(view.getByText('API 키로 시작할까요?')).toBeTruthy()
    expect(view.getByText(keepWords('일부 기능은 넥슨 로그인으로만 쓸 수 있어요'))).toBeTruthy()
    expect(view.queryByLabelText('Nexon Open API 키')).toBeNull()
  })

  it('모달의 넥슨 로그인은 모달을 닫고 로그인을 시작한다', async () => {
    const signInWithNexonAccount = jest.fn()
    mockStore({ status: 'signedOut', signInWithNexonAccount })
    const view = await renderOverlay(<SignInScreen />)
    await openWarning(view)

    const buttons = view.getAllByLabelText('넥슨ID 로그인')
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1])
    })

    expect(signInWithNexonAccount).toHaveBeenCalledTimes(1)
    expect(view.queryByText('API 키로 시작할까요?')).toBeNull()
    expect(view.queryByLabelText('Nexon Open API 키')).toBeNull()
  })

  it('그래도 API 키로 시작하기는 모달을 닫고 키 입력 시트를 연다', async () => {
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)

    await openKeySheet(view)

    expect(view.queryByText('API 키로 시작할까요?')).toBeNull()
    expect(view.getByLabelText('Nexon Open API 키')).toBeTruthy()
    expect(view.getByText('일부 기능 제한')).toBeTruthy()
  })
})

describe('SignInScreen: 키 입력 시트', () => {
  it('verifying 이면 시트가 그대로 서고 제출 버튼만 대기 상태가 된다', async () => {
    mockStore({ status: 'verifying' })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)

    expect(view.getByLabelText('Nexon Open API 키')).toBeTruthy()
    expect(view.getByText('확인')).toBeTruthy()
  })

  // 막기만 하고 길을 안 주면 하드 잠금이 된다. 모달 뒤에 시트가 그대로 남아 닫는 것이 곧 다시 넣는 것이다.
  it('개발 단계 키로 막히면 모달이 시트 위에 덮이고 시트는 뒤에 남는다', async () => {
    mockStore({ status: 'signedOut', developmentStageBlocked: true })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)

    expect(view.getByTestId('development-stage-key-title')).toBeTruthy()
    expect(view.getByLabelText('Nexon Open API 키', 숨김포함)).toBeTruthy()
  })

  // 429 는 단계를 판정하지 못한 실패다. 그 자리에 단계를 단정하는 모달을 세우면 서비스 단계 사용자가
  // 개발 단계 키라는 말을 듣는다.
  it('다른 실패에는 그 모달이 서지 않고 시트가 남는다', async () => {
    mockStore({ status: 'signedOut', error: { kind: 'rateLimited' } })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)

    expect(view.queryByTestId('development-stage-key-title')).toBeNull()
    expect(view.getByLabelText('Nexon Open API 키')).toBeTruthy()
  })

  // 온보딩은 뒤로 갈 수 있는 한 스택이다. 앞으로 가는 것은 이 화면이 민다.
  it('로그인이 성공하면 다음 온보딩 화면을 민다', async () => {
    const signIn = jest.fn(async () => {
      mockEntry.stage = 'characterSetup'
      return true
    })
    mockStore({ status: 'signedOut', signIn })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)

    await act(async () => {
      fireEvent.changeText(view.getByLabelText('Nexon Open API 키'), 'key-1')
    })
    await act(async () => {
      fireEvent.press(view.getByText('확인'))
    })

    expect(signIn).toHaveBeenCalledWith('key-1')
    expect(mockNavigate).toHaveBeenCalledWith('CharacterSetup')
  })

  it('로그인이 실패하면 안 밀고 시트를 그대로 둔다', async () => {
    mockStore({ status: 'signedOut', signIn: jest.fn(async () => false) })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)

    await act(async () => {
      fireEvent.changeText(view.getByLabelText('Nexon Open API 키'), 'bad')
    })
    await act(async () => {
      fireEvent.press(view.getByText('확인'))
    })

    expect(mockNavigate).not.toHaveBeenCalled()
    expect(view.getByLabelText('Nexon Open API 키')).toHaveDisplayValue('bad')
  })

  it('저장된 키가 있으면 시트 입력칸에 채워 둔다', async () => {
    mockSavedKey = 'saved-key'
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)
    await act(async () => {})

    await openKeySheet(view)

    expect(view.getByLabelText('Nexon Open API 키')).toHaveDisplayValue('saved-key')
  })

  // 시트를 닫는 것은 키 경로를 그만두는 것이다. 다시 열었을 때 반쯤 친 키가 남아 있으면 이어서 제출하기 쉽다.
  it('시트를 닫으면 친 키를 버린다', async () => {
    jest.useFakeTimers()
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)
    await openKeySheet(view)
    await act(async () => {
      fireEvent.changeText(view.getByLabelText('Nexon Open API 키'), 'half-typed')
    })

    await act(async () => {
      fireEvent.press(view.getByTestId('api-key-sheet-scrim', 숨김포함))
    })
    await act(async () => {
      jest.advanceTimersByTime(1000)
    })
    expect(view.queryByLabelText('Nexon Open API 키')).toBeNull()

    await openKeySheet(view)
    expect(view.getByLabelText('Nexon Open API 키')).toHaveDisplayValue('')
    jest.useRealTimers()
  })
})

// 프로덕션 승인 전에는 테스트 사용자만 로그인된다. 그때 빌드는 진입점을 끈 채로 나가고 승인이 나면 상수만 켜는 OTA 로 연다.
describe('SignInScreen: 넥슨 로그인이 꺼져 있을 때', () => {
  beforeEach(() => {
    mockNexonLoginEnabled = false
  })

  it('넥슨 버튼 · 소개 링크 · 맨 아래 글자 버튼을 세우지 않는다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.queryByLabelText('넥슨ID 로그인')).toBeNull()
    expect(view.queryByText('게임 데이터 활용 로그인이란?')).toBeNull()
    expect(view.queryByText('API 키로 시작하기')).toBeNull()
  })

  it('문의 · 버그 제보는 그대로 있다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.getByRole('button', { name: '문의 · 버그 제보' })).toBeTruthy()
  })

  // 로그인을 말하면 없는 수단을 찾게 된다.
  it('머리 둘째 줄은 키만 말한다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.getByText('불러오려면 API 키 입력이 필요해요.')).toBeTruthy()
    expect(view.queryByText('불러오려면 넥슨 로그인이 필요해요.')).toBeNull()
  })

  // 입구를 켰을 때와 같은 자리에 같은 모양의 버튼이 선다. 입력칸을 펼치면 입구를 켤 때 첫 화면 배치가 바뀐다.
  it('키 입력칸을 첫 화면에 펼치지 않고, 넥슨 버튼 자리에 API 키로 로그인을 둔다', async () => {
    mockStore({ status: 'signedOut' })

    const view = await renderOverlay(<SignInScreen />)

    expect(view.getByRole('button', { name: 'API 키로 로그인' })).toBeTruthy()
    expect(view.queryByLabelText('Nexon Open API 키')).toBeNull()
  })

  // 경고 모달은 넥슨 로그인을 한 번 더 권하는 창이고, 알약은 넥슨 로그인보다 제한된 경로라는 표시다.
  // 넥슨 로그인이 없으면 둘 다 말이 되지 않는다.
  it('API 키로 로그인은 경고 모달 없이 시트를 열고, 시트 머리에 일부 기능 제한이 없다', async () => {
    mockStore({ status: 'signedOut' })
    const view = await renderOverlay(<SignInScreen />)

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'API 키로 로그인' }))
    })

    expect(view.queryByText('API 키로 시작할까요?')).toBeNull()
    expect(view.getByLabelText('Nexon Open API 키')).toBeTruthy()
    expect(view.queryByText('일부 기능 제한')).toBeNull()
  })
})
