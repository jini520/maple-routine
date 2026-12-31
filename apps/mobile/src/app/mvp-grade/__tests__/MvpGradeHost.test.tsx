/** 등급을 물을 것이 있으면 모달을 띄우는 자리. 스토어는 모킹하지 않고 `setState` 로 몬다. */
import { focusManager } from '@tanstack/react-query'
import { act, fireEvent } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'
import { useLiveUpdateStore } from '@maple-routine/core/features/live-update/store'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { useTaskRunnerStore } from '@maple-routine/core/features/resumable-task/store'
import { MvpGradeHost } from '../MvpGradeHost'

let evaluate: jest.Mock
let complete: jest.Mock

beforeEach(() => {
  evaluate = jest.fn(async () => {})
  complete = jest.fn(async () => {})
  useMvpAskStore.setState({ ask: null, accounts: [], weeklyOff: false, evaluate, complete })
  useLiveUpdateStore.setState({ justUpdated: false })
  // 끝나지 않은 작업을 확인했고 도는 작업이 없다
  useTaskRunnerStore.setState({ checked: true, running: false, resume: null, progress: null })
})

afterEach(() => {
  // 포커스 값은 싱글턴에 남는다. 앞 테스트의 값이 남으면 다음 복귀가 변화로 안 잡힌다.
  focusManager.setFocused(undefined)
})

describe('MvpGradeHost', () => {
  // 켜 둔 채 목요일을 넘긴 사용자에게 주간 확인이 떠야 한다.
  it('앱으로 돌아오면 다시 잰다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    await renderOverlay(<MvpGradeHost />)
    expect(evaluate).toHaveBeenCalledTimes(1)

    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    expect(evaluate).toHaveBeenCalledTimes(2)
  })

  it('끝나지 않은 작업을 확인하기 전이나 작업이 남아 있으면 재지 않고, 끝나면 잰다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    useTaskRunnerStore.setState({
      checked: true,
      resume: [{ name: '지난 기록 수수료 적용', done: 1, total: 2, unit: '건', waiting: false }],
    })
    await renderOverlay(<MvpGradeHost />)
    expect(evaluate).not.toHaveBeenCalled()

    await act(async () => {
      useTaskRunnerStore.setState({ resume: null, running: true })
    })
    expect(evaluate).not.toHaveBeenCalled()

    await act(async () => {
      useTaskRunnerStore.setState({ running: false })
    })
    expect(evaluate).toHaveBeenCalledTimes(1)
  })

  it('앱이 열리기 전에는 재지 않는다', async () => {
    useAppEntryStore.setState({ stage: 'characterSetup' })

    await renderOverlay(<MvpGradeHost />)

    expect(evaluate).not.toHaveBeenCalled()
  })

  it('앱이 열리면 재고, 물을 것이 생기면 모달을 띄워 답을 넘긴다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    const view = await renderOverlay(<MvpGradeHost />)
    expect(evaluate).toHaveBeenCalledTimes(1)
    expect(view.queryByText('MVP 등급을 알려주세요')).toBeNull()

    await act(async () => {
      useMvpAskStore.setState({
        ask: { kind: 'select', accountIds: ['A'], bulk: false },
        accounts: [{ accountId: 'A', summary: null, portraitUrl: null, currentGrade: null }],
      })
    })
    await fireEvent.press(view.getByText('다음'))
    await fireEvent.press(view.getByText('맞아요'))

    expect(complete).toHaveBeenCalledWith(
      expect.objectContaining({ choices: [expect.objectContaining({ accountId: 'A', grade: 'normal' })] }),
      expect.any(Date),
    )
  })

  // iOS 는 떠 있는 창 때문에 못 띄운 창을 그 창이 닫힌 뒤에도 다시 띄우지 않는다. 함께 그리면 이번 실행에서 등급을 묻지 못한다.
  it('업데이트 완료 안내가 서 있으면 그 안내를 닫은 뒤에 뜬다', async () => {
    useAppEntryStore.setState({ stage: 'ready' })
    useLiveUpdateStore.setState({ justUpdated: true })
    useMvpAskStore.setState({
      ask: { kind: 'select', accountIds: ['A'], bulk: false },
      accounts: [{ accountId: 'A', summary: null, portraitUrl: null, currentGrade: null }],
    })
    const view = await renderOverlay(<MvpGradeHost />)
    expect(view.queryByText('MVP 등급을 알려주세요')).toBeNull()

    await act(async () => useLiveUpdateStore.getState().dismissUpdated())
    expect(view.getByText('MVP 등급을 알려주세요')).toBeTruthy()
  })
})
