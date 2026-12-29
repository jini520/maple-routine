/**
 * 카드가 서는 자리(`InputCardHost`)와 껍데기.
 *
 * 여기서 지키는 것은 **카드를 여는 동작과 닫는 동작**이다. 카드가 키보드 높이를 따라가는지는 jest 가 못 본다
 * (키보드 이벤트도 레이아웃도 안 온다). 그것은 실기기에서 재고 고른다.
 */
import { act, fireEvent } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import { renderOverlay } from '../../../__tests__/render-atom'
import { openInputCard, useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'

// 카드가 서는 자리는 **하네스가 앱 셸처럼 세워 둔다**. 여기서 또 세우면 카드가 둘이 된다.
async function 열기() {
  const onConfirm = jest.fn()
  const view = await renderOverlay(<></>)
  await act(async () => {
    openInputCard({ label: '조각 개수', value: '', onConfirm })
  })
  return { view, onConfirm }
}

describe('InputCardHost', () => {
  // 마지막 카드가 아직 서 있어 부탁을 비우면 호스트가 다시 그려진다. 그 갱신도 `act` 안에서 한다.
  afterEach(async () => {
    await act(() => {
      useInputCardStore.setState({ request: null })
    })
  })

  it('확인은 값을 넘기고 카드를 닫는다', async () => {
    const { view, onConfirm } = await 열기()

    await fireEvent.changeText(view.getByTestId('input-card-value'), '84')
    await fireEvent.press(view.getByTestId('input-card-confirm'))

    expect(onConfirm).toHaveBeenCalledWith('84')
    expect(view.queryByTestId('input-card')).toBeNull()
  })

  it('닫기는 값을 안 넘기고 카드를 닫는다', async () => {
    const { view, onConfirm } = await 열기()

    await fireEvent.changeText(view.getByTestId('input-card-value'), '84')
    await fireEvent.press(view.getByTestId('input-card-close'))

    expect(onConfirm).not.toHaveBeenCalled()
    expect(view.queryByTestId('input-card')).toBeNull()
  })

  it('안드로이드 뒤로가기는 친 값을 버리고 거기서 끊는다', async () => {
    const 등록 = jest.spyOn(BackHandler, 'addEventListener')
    const { view, onConfirm } = await 열기()

    await fireEvent.changeText(view.getByTestId('input-card-value'), '84')
    const 뒤로 = 등록.mock.calls.at(-1)?.[1] as () => boolean
    let 끊었나 = false
    await act(async () => {
      끊었나 = 뒤로()
    })

    expect(onConfirm).not.toHaveBeenCalled()
    expect(view.queryByTestId('input-card')).toBeNull()
    // 안 끊으면 카드와 시트가 함께 닫힌다.
    expect(끊었나).toBe(true)
    등록.mockRestore()
  })

  /**
   * 드롭 판매가가 아이템을 잇따라 받는다. 한 건을 끝내고 다음 건의 카드를 여는데, 앞 건에 치던
   * 값이 남으면 안 친 값이 저장된다.
   */
  describe('잇따라 여는 것', () => {
    async function 이어열기(second: Record<string, unknown> = {}) {
      const view = await renderOverlay(<></>)
      await act(async () => {
        openInputCard({
          label: '창세의 뱃지',
          value: '',
          onConfirm: () =>
            openInputCard({
              label: '루즈 컨트롤 머신 마크',
              value: '',
              onConfirm: jest.fn(),
              ...second,
            }),
        })
      })
      return view
    }

    it('확인 안에서 연 카드가 그대로 선다', async () => {
      const view = await 이어열기()

      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByText('루즈 컨트롤 머신 마크')).toBeTruthy()
    })

    it('앞 카드에 친 값을 물고 오지 않는다', async () => {
      const view = await 이어열기()

      await fireEvent.changeText(view.getByTestId('input-card-value'), '3250000000')
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByTestId('input-card-value').props.value).toBe('')
    })

    /**
     * **카드를 다시 세우지 않는다**(사용자 지적). 다시 세우면 칸이 `autoFocus` 를 다시 걸어
     * 키보드가 닫혔다 열린다. 값만 다시 심으면 칸이 살아 있어 키보드가 그대로 있는다.
     *
     * 다시 세우는지는 직접 볼 수 없어서 **상태가 살아남나**로 잰다. 다시 세우면 카드가
     * 든 것이 전부 프롭에서 다시 시작한다.
     */
    it('같은 부탁이 그대로면 치던 값이 안 흔들린다', async () => {
      const view = await renderOverlay(<></>)
      await act(async () => {
        openInputCard({ label: '창세의 뱃지', value: '', onConfirm: jest.fn() })
      })

      await fireEvent.changeText(view.getByTestId('input-card-value'), '100')
      // 스크림을 눌러 다시 그리게 한다. 부탁은 그대로다.
      await fireEvent.press(view.getByTestId('input-card-scrim'))

      expect(view.getByTestId('input-card-value').props.value).toBe('100')
    })

    /**
     * 글자 칸은 아톰이 `defaultValue` 로 심는다(한글 조합이 깨져서다). 그 값은 이미 선 칸에서는
     * 안 갈리므로 **글자 칸만 다시 세운다**. 지금 잇따라 여는 흐름은 숫자 칸뿐이지만, 글자 칸이
     * 그 흐름에 들면 안 친 글자가 저장된다.
     */
    it('글자 칸도 다음 카드의 씨앗으로 다시 심는다', async () => {
      const view = await renderOverlay(<></>)
      await act(async () => {
        openInputCard({
          label: '내용',
          text: true,
          value: '앞',
          onConfirm: () => openInputCard({ label: '내용', text: true, value: '뒤', onConfirm: jest.fn() }),
        })
      })
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByTestId('input-card-value').props.defaultValue).toBe('뒤')
    })

    it('비율 % 칸도 다음 카드의 씨앗으로 다시 심는다', async () => {
      // 내 비율이 1 이 아니라 카드가 `비율` 로 열린다(1 이면 인원 스테퍼가 선다).
      const 비율 = { label: '분배 비율', mode: 'ratio' as const, myShare: 2, sharesTotal: 3 }
      const view = await renderOverlay(<></>)
      await act(async () => {
        openInputCard({
          label: '창세의 뱃지',
          value: '',
          share: 비율,
          onConfirm: () =>
            openInputCard({ label: '루즈 컨트롤 머신 마크', value: '', share: 비율, onConfirm: jest.fn() }),
        })
      })

      await fireEvent.changeText(view.getByTestId('input-card-share-percent'), '85')
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByTestId('input-card-share-percent').props.value).toBe('66.667')
    })
  })

  // 가격 카드의 저장은 서버 답을 기다린다. 먼저 닫으면 실패했을 때 친 값이 사라지고, 이어 넣기는 답이 올 때마다 카드와 키보드가 사라졌다 다시 뜬다.
  describe('처리기가 약속을 돌려주면', () => {
    /** 풀 때까지 끝나지 않는 저장 */
    function held(): { run: jest.Mock; release: () => Promise<void>; fail: (error: Error) => Promise<void> } {
      let release: () => void = () => undefined
      let fail: (error: Error) => void = () => undefined
      const run = jest.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            release = resolve
            fail = reject
          }),
      )
      return { run, release: () => act(async () => release()), fail: (error) => act(async () => fail(error)) }
    }

    async function 약속카드(request: Partial<Parameters<typeof openInputCard>[0]>) {
      const view = await renderOverlay(<></>)
      await act(async () => {
        openInputCard({ label: '창세의 뱃지', value: '100', onConfirm: jest.fn(), ...request })
      })
      return view
    }

    it('확인은 끝날 때까지 카드를 연 채 스피너를 그리고, 끝나면 닫는다', async () => {
      const save = held()
      const view = await 약속카드({ onConfirm: save.run })

      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByTestId('input-card-confirm-busy')).toBeTruthy()

      await save.release()

      expect(view.queryByTestId('input-card')).toBeNull()
    })

    it('약속이 던지면 카드가 친 값을 든 채 남고 다시 누를 수 있다', async () => {
      const save = held()
      const view = await 약속카드({ onConfirm: save.run })
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      await save.fail(new ManualSaveError('failed'))
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByTestId('input-card-value').props.value).toBe('100')
      expect(save.run).toHaveBeenCalledTimes(2)
    })

    // 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
    it('다른 기기 때문에 거절되면 카드를 닫는다', async () => {
      const save = held()
      const view = await 약속카드({ onConfirm: save.run })
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      await save.fail(new ManualSaveError('rejected', 'record_deleted'))

      expect(view.queryByTestId('input-card')).toBeNull()
    })

    it('기다리는 동안 안드로이드 뒤로가기는 카드를 닫지 않고 거기서 끊는다', async () => {
      const 등록 = jest.spyOn(BackHandler, 'addEventListener')
      const save = held()
      const view = await 약속카드({ onConfirm: save.run })
      await fireEvent.press(view.getByTestId('input-card-confirm'))

      const 뒤로 = 등록.mock.calls.at(-1)?.[1] as () => boolean
      let 끊었나 = false
      await act(async () => {
        끊었나 = 뒤로()
      })

      expect(view.getByTestId('input-card')).toBeTruthy()
      expect(끊었나).toBe(true)
      등록.mockRestore()
    })

    // 이어 넣기는 저장이 끝난 자리에서 다음 건의 카드를 연다. 끝났다고 닫으면 방금 연 카드를 닫는다.
    it('약속 안에서 다음 카드를 열면 그 카드가 그대로 선다', async () => {
      const view = await 약속카드({
        onConfirm: async () => {
          await Promise.resolve()
          openInputCard({ label: '루즈 컨트롤 머신 마크', value: '', onConfirm: jest.fn() })
        },
      })

      await fireEvent.press(view.getByTestId('input-card-confirm'))

      expect(view.getByText('루즈 컨트롤 머신 마크')).toBeTruthy()
      expect(view.queryByTestId('input-card-confirm-busy')).toBeNull()
    })

    // 곁들이 버튼은 카드를 닫지 않는다. 남은 것이 없으면 부르는 쪽이 닫는다.
    it('`기록 안함` 은 끝날 때까지 스피너를 그리고, 끝나도 카드를 닫지 않는다', async () => {
      const save = held()
      const view = await 약속카드({ exclude: { label: '기록 안함', onPress: save.run } })

      await fireEvent.press(view.getByTestId('input-card-exclude'))

      expect(view.getByTestId('input-card-exclude-busy')).toBeTruthy()

      await save.release()

      expect(view.getByTestId('input-card')).toBeTruthy()
      expect(view.queryByTestId('input-card-exclude-busy')).toBeNull()
    })
  })
})
