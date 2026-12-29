// 기록과 상관없는 화면(공지 · 시세 · 계산기 · 기기 설정)에서 앱으로 돌아왔을 때 미룬 일을, 다른 종류의 화면으로 옮겨 갈 때 한다.
import { focusManager } from '@tanstack/react-query'

jest.mock('../../server-waiting-room/store', () => ({ __esModule: true, askDeferredWaitingRoom: jest.fn() }))
jest.mock('../../schedule-sync/schedule-query', () => ({ __esModule: true, refetchRoundSkippedOnReturn: jest.fn(async () => undefined) }))

import { refetchRoundSkippedOnReturn } from '../../schedule-sync/schedule-query'
import { askDeferredWaitingRoom } from '../../server-waiting-room/store'
import { setScreenKind } from '../kind'
import { startScreenKindRules } from '../rules'

const 회차 = refetchRoundSkippedOnReturn as jest.MockedFunction<typeof refetchRoundSkippedOnReturn>
const 대기실 = askDeferredWaitingRoom as jest.MockedFunction<typeof askDeferredWaitingRoom>
let stop: () => void = () => undefined

/** 앱이 백그라운드에 갔다 돌아온다 */
function 돌아옴(): void {
  focusManager.setFocused(false)
  focusManager.setFocused(true)
}

beforeEach(() => {
  jest.clearAllMocks()
  setScreenKind(null)
  focusManager.setFocused(true)
  stop = startScreenKindRules()
})

afterEach(() => {
  stop()
  setScreenKind(null)
  focusManager.setFocused(undefined)
})

// 돌아오는 것은 지금 상태를 보겠다는 뜻이다. 공지를 보다 돌아온 사람이 기록 화면으로 가면 그때가 지금 상태를 볼 때다.
it('기록과 상관없는 화면에서 돌아온 뒤 다른 종류의 화면으로 처음 옮겨 갈 때 회차를 한 번 받고, 그 뒤로는 옮겨도 받지 않는다', () => {
  setScreenKind('other')
  돌아옴()
  돌아옴()
  const onOther = 회차.mock.calls.length

  setScreenKind('record')
  setScreenKind('other')
  setScreenKind('view')

  expect([onOther, 회차.mock.calls.length]).toEqual([0, 1])
})

// 기다리라는 답이면 서버로 가는 요청이 멈춰 선다. 회차가 먼저 나가면 그 요청은 줄을 서지 않는다.
it('옮겨 갈 때 미룬 대기실 묻기를 회차보다 먼저 부른다', () => {
  setScreenKind('other')
  돌아옴()

  setScreenKind('view')

  expect(대기실.mock.invocationCallOrder[0]).toBeLessThan(회차.mock.invocationCallOrder[0])
})

it('기록을 적는 화면이나 보기만 하는 화면에서 돌아온 것은 미루지 않는다. 그때는 회차가 돌아올 때 받는다', () => {
  setScreenKind('record')
  돌아옴()

  setScreenKind('view')
  setScreenKind('other')
  setScreenKind('record')

  expect(회차).not.toHaveBeenCalled()
})
