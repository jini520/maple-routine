// 월드 리프 안내 모달. 스토어를 모킹하지 않고 `setState` 로 몬다(이 패키지의 관례). 서버에 저장하는 `confirmWorldLeap` 만 갈아 끼운다.
// 그 저장이 무엇을 남기는지는 core 의 `schedule-sync/__tests__/save-routes.test.ts` 가, 캐릭터 수와 결과마다의 문구는 `world-leap-copy.spec.ts` 가 본다.
import { act, fireEvent } from '@testing-library/react-native'

import { useWorldLeapStore } from '@maple-routine/core/features/character-manage/world-leap-store'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'

import { renderOverlay } from '../../components/__tests__/render-atom'

jest.mock('@maple-routine/core/features/schedule-sync/save-tracked', () => ({ confirmWorldLeap: jest.fn() }))
const { confirmWorldLeap } = jest.requireMock('@maple-routine/core/features/schedule-sync/save-tracked') as { confirmWorldLeap: jest.Mock }
import { WorldLeapNoticeModal } from '../WorldLeapNoticeModal'

const 짚음: WorldLeapNotice = {
  kind: 'confirmed',
  from: { ocid: 'old', name: '지내우시', world: '챌린저스2', worldKey: 'challengers_2', jobClass: '레테', level: 285, imageUrl: null },
  to: { ocid: 'new', name: '지내우시', world: '엘리시움', worldKey: 'elysium', jobClass: '레테', level: 285 },
}
const 둘째: WorldLeapNotice = {
  kind: 'confirmed',
  from: { ...짚음.from, ocid: 'old-2', name: '낟낟', world: '챌린저스4', worldKey: 'challengers_4' },
  to: { ...짚음.to, ocid: 'new-2', name: '낟낟', world: '스카니아', worldKey: 'scania' },
}

beforeEach(() => {
  confirmWorldLeap.mockReset().mockResolvedValue(undefined)
  useWorldLeapStore.getState().reset()
})

const 그리기 = (...notices: readonly WorldLeapNotice[]) => {
  useWorldLeapStore.setState({ notices })
  return renderOverlay(<WorldLeapNoticeModal />)
}

it('물을 캐릭터가 없으면 아무것도 그리지 않는다', async () => {
  const { queryByTestId } = await 그리기()

  expect(queryByTestId('world-leap-notice-overlay')).toBeNull()
})

// 월드 글자는 월드 key 로 찾은 표 이름이다. 옛 스냅샷에 적힌 표기가 달라도 표 이름으로 선다.
it('1캐릭터면 옛 월드와 새 월드를 적는다', async () => {
  const { getByText, getByTestId } = await 그리기({ ...짚음, from: { ...짚음.from, world: '챌린저스 2' } })

  expect(getByText('챌린저스2')).toBeTruthy()
  expect(getByText('엘리시움')).toBeTruthy()
  expect(getByTestId('world-leap-notice-overlay-primary')).toHaveTextContent('변경')
})

it('2캐릭터부터 캐릭터마다 이름과 두 월드를 적는다', async () => {
  const { getByText, getByTestId } = await 그리기(짚음, 둘째)

  for (const text of ['지내우시', '챌린저스2', '엘리시움', '낟낟', '챌린저스4', '스카니아']) expect(getByText(text)).toBeTruthy()
  expect(getByTestId('world-leap-notice-overlay-primary')).toHaveTextContent('모두 변경')
})

// 서버가 받기 전에는 바뀐 것이 없다. 그동안 닫히면 사용자는 바뀐 줄 안다.
it('주 버튼을 누르면 저장하고, 답을 기다리는 동안 다시 누르거나 닫을 수 없다', async () => {
  let finish!: () => void
  confirmWorldLeap.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
  const { getByTestId } = await 그리기(짚음, 둘째)

  await fireEvent.press(getByTestId('world-leap-notice-overlay-primary'))

  expect(confirmWorldLeap).toHaveBeenCalledTimes(1)
  expect(getByTestId('world-leap-notice-overlay-primary').props.accessibilityState).toMatchObject({ disabled: true, busy: true })
  await fireEvent.press(getByTestId('world-leap-notice-overlay-close'))
  expect(useWorldLeapStore.getState().notices).toHaveLength(2)

  await act(async () => {
    finish()
  })
  expect(getByTestId('world-leap-notice-overlay-primary').props.accessibilityState).toMatchObject({ disabled: false, busy: false })
})

it('닫기 X 를 누르면 저장하지 않고 닫는다', async () => {
  const { getByTestId, queryByTestId } = await 그리기(짚음, 둘째)

  await fireEvent.press(getByTestId('world-leap-notice-overlay-close'))

  expect(queryByTestId('world-leap-notice-overlay')).toBeNull()
  expect(confirmWorldLeap).not.toHaveBeenCalled()
})
