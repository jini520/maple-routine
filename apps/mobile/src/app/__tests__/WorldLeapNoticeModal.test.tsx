// 월드 리프 안내 모달. 갈린 것 셋이고 그 셋이 이 파일의 실질이다.
//
// 스토어를 모킹하지 않고 `setState` 로 몬다(이 패키지의 관례). 실물 리듀서를 쓰므로 `notice` 가
// 실제로 그 값을 가질 수 있는지까지 함께 검사된다. 서버에 저장하는 `confirmWorldLeap` 만 갈아 끼운다.
// 그 저장이 무엇을 남기는지는 core 의 `schedule-sync/__tests__/save-routes.test.ts` 가 본다.
import { act, fireEvent } from '@testing-library/react-native'

import { useWorldLeapStore } from '@maple-routine/core/features/character-manage/world-leap-store'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'

import { renderOverlay } from '../../components/__tests__/render-atom'

jest.mock('@maple-routine/core/features/schedule-sync/save-tracked', () => ({ confirmWorldLeap: jest.fn() }))
const { confirmWorldLeap } = jest.requireMock('@maple-routine/core/features/schedule-sync/save-tracked') as { confirmWorldLeap: jest.Mock }
import { WorldLeapNoticeModal } from '../WorldLeapNoticeModal'

const 옛것 = { ocid: 'old', name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285 }

const 짚음: WorldLeapNotice = {
  kind: 'confirmed',
  from: 옛것,
  to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
}

const 모름: WorldLeapNotice = { kind: 'unknown', from: 옛것 }

/** 옮겨간 캐릭터를 이미 관리 중이다. 목적지는 아는데 바꿀 일이 없다. */
const 이미관리중: WorldLeapNotice = { ...짚음, kind: 'alreadyTracked' }

let dismiss: jest.Mock
let onOpenCharacterManage: jest.Mock

beforeEach(() => {
  dismiss = jest.fn()
  confirmWorldLeap.mockReset().mockResolvedValue(undefined)
  onOpenCharacterManage = jest.fn()
  useWorldLeapStore.setState({ notice: null, dismiss })
})

const 그리기 = () =>
  renderOverlay(<WorldLeapNoticeModal onOpenCharacterManage={onOpenCharacterManage} />)

it('들고 있는 것이 없으면 아무것도 그리지 않는다', async () => {
  const { queryByTestId } = await 그리기()

  expect(queryByTestId('world-leap-notice-overlay')).toBeNull()
})

describe('목적지를 짚었을 때', () => {
  beforeEach(() => {
    useWorldLeapStore.setState({ notice: 짚음 })
  })

  // 월드 글자는 월드 key 로 찾은 표 이름이다. 옛 스냅샷에 적힌 표기가 달라도 표 이름으로 선다.
  it('월드 글자는 월드 key 로 찾은 표 이름이다', async () => {
    useWorldLeapStore.setState({ notice: { ...짚음, from: { ...옛것, world: '챌린저스 2' } } })
    const { getByText } = await 그리기()

    expect(getByText('챌린저스2')).toBeTruthy()
  })

  it('변경을 누르면 저장한다', async () => {
    const { getByText } = await 그리기()

    await fireEvent.press(getByText('변경'))

    expect(confirmWorldLeap).toHaveBeenCalledTimes(1)
  })

  // 서버가 받기 전에는 바뀐 것이 없다. 그동안 닫히면 사용자는 바뀐 줄 안다.
  it('서버의 답을 기다리는 동안 변경의 글자 자리에 스피너가 돌고, 다시 누르거나 닫을 수 없다', async () => {
    let finish!: () => void
    confirmWorldLeap.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    const { getByTestId } = await 그리기()

    await fireEvent.press(getByTestId('world-leap-notice-overlay-primary'))

    expect(getByTestId('world-leap-notice-overlay-primary').props.accessibilityState).toMatchObject({ disabled: true, busy: true })
    await fireEvent.press(getByTestId('world-leap-notice-overlay-close'))
    expect(dismiss).not.toHaveBeenCalled()

    await act(async () => {
      finish()
    })
    expect(getByTestId('world-leap-notice-overlay-primary').props.accessibilityState).toMatchObject({ disabled: false, busy: false })
  })
})

// 사용자가 리프 뒤에 새 캐릭터를 직접 추가한 경우. 새 것은 이미 목록에 있으므로 할 일은
// 조회할 수 없는 옛 것을 빼는 하나다.
describe('옮겨간 캐릭터를 이미 관리 중일 때', () => {
  beforeEach(() => {
    useWorldLeapStore.setState({ notice: 이미관리중 })
  })

  it('목적지를 아는 대로 그린다', async () => {
    const { getByText, queryByText } = await 그리기()

    expect(getByText('챌린저스2')).toBeTruthy()
    expect(getByText('엘리시움')).toBeTruthy()
    expect(queryByText('?')).toBeNull()
  })

  it('목록에서 빼기 를 누르면 저장한다', async () => {
    const { getByText, queryByText } = await 그리기()

    expect(queryByText('변경')).toBeNull()
    await fireEvent.press(getByText('목록에서 빼기'))

    expect(confirmWorldLeap).toHaveBeenCalledTimes(1)
    expect(onOpenCharacterManage).not.toHaveBeenCalled()
  })
})

// 닉네임을 바꾸고 리프하면 앱이 두 ocid 를 못 잇는다. 옮겼다는 사실만 알고 어디로 갔는지는
// 모르므로, 바꿀 대상이 없어 `변경` 이 설 수 없다.
describe('목적지를 모를 때', () => {
  beforeEach(() => {
    useWorldLeapStore.setState({ notice: 모름 })
  })

  it('아는 이름으로 묻고 목적지를 물음표로 비운다', async () => {
    const { getByText, queryByText } = await 그리기()

    expect(getByText('지내우시 님이 월드를 옮긴 것 같아요')).toBeTruthy()
    expect(getByText('챌린저스2')).toBeTruthy()
    expect(getByText('?')).toBeTruthy()
    expect(queryByText('엘리시움')).toBeNull()
  })

  it('변경 대신 캐릭터 관리로 보낸다', async () => {
    const { getByText, queryByText } = await 그리기()

    expect(queryByText('변경')).toBeNull()
    fireEvent.press(getByText('캐릭터 관리로 이동'))

    expect(onOpenCharacterManage).toHaveBeenCalled()
    expect(confirmWorldLeap).not.toHaveBeenCalled()
  })

  // 안 닫으면 방금 보낸 그 화면을 이 모달이 그대로 덮는다. 거절 목록에 넣는 것도 같은 이유다.
  // 그 화면에 닿는 순간 로스터가 돌아 같은 판정이 곧바로 다시 선다.
  it('보내면서 닫는다', async () => {
    const { getByText } = await 그리기()

    fireEvent.press(getByText('캐릭터 관리로 이동'))

    expect(dismiss).toHaveBeenCalled()
  })
})

it('닫기 X 는 어느 쪽이든 닫기만 한다', async () => {
  useWorldLeapStore.setState({ notice: 모름 })
  const { getByTestId, queryByText } = await 그리기()

  expect(queryByText('나중에')).toBeNull()
  fireEvent.press(getByTestId('world-leap-notice-overlay-close'))

  expect(dismiss).toHaveBeenCalled()
  expect(onOpenCharacterManage).not.toHaveBeenCalled()
})
