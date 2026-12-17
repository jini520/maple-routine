// 새로 깐 앱이 이전 기기보다 먼저 로그인했을 때 로그인 화면 위에 세우는 안내 카드.
//
// 여기서 막는 사고는 셋이다. 카드가 닫혀 기존 사용자가 새 사용자처럼 캐릭터를 다시 고르는 것, 누르지 않은 사용자에게 아직이라는
// 안내를 띄워 실패처럼 보이는 것, 이전 기기를 잃은 사람이 나갈 길이 없는 것이다.
jest.mock('@maple-routine/core/features/server-sync/phone-first-sync-guide', () => ({
  ...jest.requireActual<typeof import('@maple-routine/core/features/server-sync/phone-first-sync-guide')>(
    '@maple-routine/core/features/server-sync/phone-first-sync-guide',
  ),
  __esModule: true,
  recheckPhoneFirstSync: jest.fn(async () => {}),
}))

import { focusManager } from '@tanstack/react-query'
import { act, fireEvent } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { keepWords } from '@maple-routine/core/lib/keep-words'
import {
  recheckPhoneFirstSync,
  resetPhoneFirstSyncGuide,
  usePhoneFirstSyncGuideStore,
  type PhoneFirstSyncGuideState,
} from '@maple-routine/core/features/server-sync/phone-first-sync-guide'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { FirstSyncGuide } from '../FirstSyncGuide'

const NOT_YET = keepWords('아직 이전 기기의 기록이 올라오지 않았어요. 이전 기기에서 동기화가 끝났는지 확인해 주세요.')

function show(patch: Partial<PhoneFirstSyncGuideState> = {}): void {
  usePhoneFirstSyncGuideStore.setState({ view: 'guide', checking: false, notYet: false, ...patch })
}

afterEach(() => {
  resetPhoneFirstSyncGuide()
  focusManager.setFocused(undefined)
  jest.clearAllMocks()
})

describe('FirstSyncGuide', () => {
  // 묻는 동안 카드를 먼저 세우면 답이 기다리지 않는다로 오면 번쩍이고 캐릭터 설정으로 넘어간다.
  it.each(['idle', 'asking', 'pulling', 'characterSetup'] as const)('%s 에는 그리지 않는다', async (view) => {
    usePhoneFirstSyncGuideStore.setState({ view })

    const screen = await renderOverlay(<FirstSyncGuide />)

    expect(screen.queryByTestId('first-sync-guide')).toBeNull()
  })

  // 캐릭터 설정처럼 마쳐야 넘어가는 자리라 X 가 없다. 줄은 하는 차례라 번호를 붙인다.
  it('머리와 번호 줄 셋, 다시 확인과 나가는 길을 보이고 X 는 없다', async () => {
    show()

    const screen = await renderOverlay(<FirstSyncGuide />)

    expect(screen.getByText('동기화할 수 있는 데이터가 있어요')).toBeTruthy()
    const steps = [
      '이전 기기에서 메이플 루틴을 열어주세요.',
      '기록 동기화가 끝날 때까지 기다려 주세요.',
      '이 기기로 돌아와 주세요.',
    ]
    steps.forEach((label, index) => {
      expect(screen.getByTestId(`first-sync-guide-step-${index + 1}`)).toHaveTextContent(`${index + 1}${label}`)
    })
    expect(screen.getByText('다시 확인')).toBeTruthy()
    expect(screen.getByText('이전 기기 없이 시작하기')).toBeTruthy()
    expect(screen.queryByText(NOT_YET)).toBeNull()
    expect(screen.queryByLabelText('닫기')).toBeNull()
  })

  // 버튼은 카드 폭으로 늘어난다. 가운데 정렬이 없으면 글자가 버튼 왼쪽 끝에 붙는다
  it('다시 확인 버튼은 카드 폭에서 글자를 가운데에 세운다', async () => {
    show()

    const screen = await renderOverlay(<FirstSyncGuide />)

    expect(StyleSheet.flatten(screen.getByRole('button', { name: '다시 확인' }).props.style)).toMatchObject({
      alignItems: 'center',
      justifyContent: 'center',
    })
  })

  it('다시 확인은 다시 묻고, 묻는 동안 단추가 대기한다', async () => {
    show()
    const screen = await renderOverlay(<FirstSyncGuide />)

    await act(async () => {
      fireEvent.press(screen.getByText('다시 확인'))
    })
    expect(recheckPhoneFirstSync).toHaveBeenCalledWith('button')

    await act(async () => {
      show({ checking: true })
    })
    expect(screen.getByTestId('button-busy')).toBeTruthy()
  })

  it('누른 답이 아직이면 다시 확인 위에 안쪽 안내를 띄운다', async () => {
    show({ notYet: true })

    const screen = await renderOverlay(<FirstSyncGuide />)

    expect(screen.getByText(NOT_YET)).toBeTruthy()
  })

  // 이전 기기를 보러 다른 앱으로 갔다 온 사람은 누르지 않아도 넘어가야 한다. 정해진 간격으로는 묻지 않는다.
  it('앱이 다시 앞으로 오면 저절로 다시 묻는다', async () => {
    show()
    await renderOverlay(<FirstSyncGuide />)

    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    expect(recheckPhoneFirstSync).toHaveBeenCalledWith('return')
  })

  // 이전 기기를 잃었거나 지운 사람이 나갈 길이다. 확인 창 없이 캐릭터 설정으로 간다.
  it('이전 기기 없이 시작하면 캐릭터 설정으로 간다', async () => {
    show({ notYet: true })
    const screen = await renderOverlay(<FirstSyncGuide />)

    await act(async () => {
      fireEvent.press(screen.getByText('이전 기기 없이 시작하기'))
    })

    expect(usePhoneFirstSyncGuideStore.getState()).toMatchObject({ view: 'characterSetup', notYet: false })
    expect(screen.queryByTestId('first-sync-guide')).toBeNull()
  })
})
