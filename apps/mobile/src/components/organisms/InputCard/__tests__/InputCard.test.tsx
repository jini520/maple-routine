/**
 * 입력 카드. 시트의 칸 하나를 키보드 위에서 받는다.
 *
 * 여기서 지키는 것은 **값이 언제 나가고 언제 안 나가는가**다. 카드가 어디에 앉는지(키보드 높이를
 * 따라가는 것)는 `keyboard-offset` 의 훅이 지고 이 테스트는 안 본다.
 */
import { act, fireEvent, within } from '@testing-library/react-native'
import { Keyboard } from 'react-native'

import { clearFocusedInput, flattenStyle, lastFocusedInput, renderOverlay } from '../../../__tests__/render-atom'
import { InputCard, type InputCardProps } from '../InputCard'

const 메소칩 = [
  { label: '+1억', value: 100_000_000 },
  { label: '+100만', value: 1_000_000 },
] as const

async function 그리기(props: Partial<InputCardProps> = {}) {
  const onConfirm = jest.fn()
  const onCancel = jest.fn()
  const view = await renderOverlay(
    <InputCard
      label="조각 가격"
      value=""
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />,
  )
  return { view, onConfirm, onCancel }
}

type 화면 = Awaited<ReturnType<typeof renderOverlay>>

/** 상태가 한 번 흐른 뒤에 다음 줄을 읽게 한다. 안 감싸면 누르기가 옛 값을 들고 나간다. */
async function 치기(view: 화면, text: string): Promise<void> {
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), text)
  })
}

async function 누르기(view: 화면, 대상: string): Promise<void> {
  await act(async () => {
    fireEvent.press(대상.startsWith('input-card-') ? view.getByTestId(대상) : view.getByText(대상))
  })
}

/** 분배 비율 % 칸에 친다. */
async function 치기퍼센트(view: 화면, text: string): Promise<void> {
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-share-percent'), text)
  })
}

describe('InputCard', () => {
  it('시트가 든 지금 값을 씨앗으로 받는다. 숫자는 콤마로 끊어 보인다', async () => {
    const { view } = await 그리기({ value: '12000000' })

    expect(view.getByTestId('input-card-value').props.value).toBe('12,000,000')
  })

  /** 들고 있는 값은 숫자만이다. 콤마는 보이는 자리에서만 붙고 확인할 때는 안 나간다. */
  it('콤마가 섞여 들어와도 값은 숫자만 나간다', async () => {
    const { view, onConfirm } = await 그리기()

    await 치기(view, '12,000,000')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('12000000')
  })

  /** 빈 칸과 0 은 뜻이 다르다. 사냥의 조각 가격에서 빈 칸은 보관이고 0 은 0 메소에 판 것이다. */
  it('0 은 빈 칸으로 접지 않는다', async () => {
    const { view } = await 그리기({ value: '0' })

    expect(view.getByTestId('input-card-value').props.value).toBe('0')
  })

  it('확인을 누르면 친 값이 나간다', async () => {
    const { view, onConfirm } = await 그리기({ value: '12000000' })

    await 치기(view, '34000000')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('34000000')
  })

  it('닫기를 누르면 값이 안 나가고 취소만 알린다', async () => {
    const { view, onConfirm, onCancel } = await 그리기({ value: '12000000' })

    await 치기(view, '34000000')
    await 누르기(view, 'input-card-close')

    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalled()
  })

  /**
   * 카드를 닫는 것은 ✕ 뿐이다(사용자 지정). 스크림은 판의 빈 자리와 같은 일을 해서 카드 안팎이
   * 한 규칙이다. 키보드만 내리고 치던 값은 남는다.
   */
  it('스크림을 누르면 키보드만 내린다. 안 닫히고 치던 값도 남는다', async () => {
    const 내리기 = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined)
    const { view, onConfirm, onCancel } = await 그리기({ value: '12000000' })

    await 치기(view, '34000000')
    await 누르기(view, 'input-card-scrim')

    expect(내리기).toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(view.getByTestId('input-card-value').props.value).toBe('34,000,000')
    내리기.mockRestore()
  })

  it('숫자 칸은 숫자만 남긴다', async () => {
    const { view, onConfirm } = await 그리기()

    await 치기(view, '1,200만')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('1200')
  })

  it('칩을 누르면 값이 그 눈금만큼 오른다', async () => {
    const { view, onConfirm } = await 그리기({ value: '1000000', chips: 메소칩 })

    await 누르기(view, '+1억')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('101000000')
  })

  it('빈 칸에서 칩을 누르면 그 눈금이 곧 값이다', async () => {
    const { view, onConfirm } = await 그리기({ chips: 메소칩 })

    await 누르기(view, '+100만')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('1000000')
  })

  // `모두` 처럼 값을 정하는 칩은 더하지 않고 바꾼다.
  it('set 칩을 누르면 친 값이 그 값으로 바뀐다', async () => {
    const { view, onConfirm } = await 그리기({ value: '5', chips: [{ label: '모두', value: 120, set: true }] })

    await 누르기(view, '모두')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('120')
  })

  it('읽기를 켜면 한국어 단위를 보조로 적는다', async () => {
    const { view } = await 그리기({ value: '12000000', reading: true })

    expect(view.getByTestId('input-card-reading')).toHaveTextContent('1200만')
  })

  it('읽기를 켜도 값이 비면 그 자리는 비운다', async () => {
    const { view } = await 그리기({ reading: true })

    expect(view.getByTestId('input-card-reading')).toHaveTextContent('')
  })

  it('글자 칸은 친 글자를 그대로 내고 칩이 없다', async () => {
    const { view, onConfirm } = await 그리기({ label: '내용', text: true, chips: 메소칩 })

    await 치기(view, '펜살리르 장갑')
    await 누르기(view, 'input-card-confirm')

    expect(onConfirm).toHaveBeenCalledWith('펜살리르 장갑')
    expect(view.queryByText('+1억')).toBeNull()
  })

  it('글자 칸은 글자판을 부른다. 숫자 칸은 숫자판이다', async () => {
    const { view: 글자 } = await 그리기({ text: true })
    expect(글자.getByTestId('input-card-value').props.keyboardType).toBeUndefined()

    const { view: 숫자 } = await 그리기()
    expect(숫자.getByTestId('input-card-value').props.keyboardType).toBe('number-pad')
  })

  // 사냥 기록의 조각 개수처럼 더 줄일 수 없는 경계가 있는 칸. 시트의 저장을 누르기 전에 카드에서 막는다.
  it('min 보다 적은 값이면 확인이 안 눌리고, 같거나 크면 눌린다', async () => {
    const { view, onConfirm } = await 그리기({ label: '조각 개수', unit: '개', value: '100', min: 60 })

    await 치기(view, '')
    await 누르기(view, 'input-card-confirm')
    await 치기(view, '59')
    await 누르기(view, 'input-card-confirm')
    expect(onConfirm).not.toHaveBeenCalled()
    expect(view.getByTestId('input-card-confirm').props.accessibilityState?.disabled).toBe(true)

    await 치기(view, '60')
    await 누르기(view, 'input-card-confirm')
    expect(onConfirm).toHaveBeenCalledWith('60')
  })

  it('필수 칸은 값이 차도 별표가 남는다', async () => {
    const { view } = await 그리기({ label: '시세 · 1억당', required: true, value: '1350' })

    expect(view.getByTestId('input-card-required')).toBeTruthy()
  })

  /**
   * 손에 익은 동작이다. 판이 누르개가 아니면 RN 은 터치가 닿은 가장 위 뷰에서 멈추고 뒤의
   * 스크림으로 흘려보내지 않아, 아무 일도 안 일어난다(사용자가 실기에서 물었다).
   */
  it('판의 빈 자리를 누르면 키보드만 내린다. 카드는 안 닫힌다', async () => {
    const 내리기 = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined)
    const { view, onConfirm, onCancel } = await 그리기({ value: '84' })

    await 누르기(view, 'input-card-panel')

    expect(내리기).toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(view.getByTestId('input-card-value').props.value).toBe('84')
    내리기.mockRestore()
  })

  /**
   * 드롭 판매가의 모양. 가격 입력 시트가 없어지면서 그 시트가 들던 분배 인원과 기록 안함이
   * 카드로 왔다. 부품은 도메인 낱말을 모르고 라벨은 호출부가 준다.
   */
  describe('한 아이템의 한 기록을 받는 모양', () => {
    // 어느 쪽으로 열릴지는 **적힌 방식**이 정한다. 숫자로 되짚으면 비율 1:3 이 기본 3인으로 열린다.
    // 인원과 비율은 **칸이 다르다**. 픽스처도 따로 준다 - 한 칸에서 둘을 뿌리면 비율에서 고친
    // 합이 기본의 인원을 덮는다.
    const 균등 = {
      label: '분배 비율',
      mode: 'even' as const,
      partySize: 3,
      myShare: 2,
      sharesTotal: 3,
      maxPartySize: 6,
    }
    const 비율 = {
      label: '분배 비율',
      mode: 'ratio' as const,
      partySize: 3,
      myShare: 2,
      sharesTotal: 3,
      maxPartySize: 6,
    }

    it('방식이 기본이면 파티 인원 스테퍼가 서고 % 칸은 없다', async () => {
      const { view } = await 그리기({ share: 균등 })

      expect(view.getByText('파티 인원')).toBeTruthy()
      expect(view.getByText('최대 6명')).toBeTruthy()
      expect(view.queryByTestId('input-card-share-percent')).toBeNull()
    })

    it('기본에서 인원을 올리면 확인이 1/N 을 준다', async () => {
      const { view, onConfirm } = await 그리기({ share: 균등, value: '100' })

      await act(async () => {
        fireEvent.press(view.getByLabelText('분배 비율 파티원 수 증가'))
      })
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })

      expect(onConfirm).toHaveBeenCalledWith('100', {
        mode: 'even',
        partySize: 4,
        // 비율 칸은 안 건드렸으므로 씨앗 그대로다. 이것이 **둘이 각자 기억한다** 의 뜻이다.
        myShare: 2,
        sharesTotal: 3,
      })
    })

    // 값 줄의 높이가 방식마다 다르면 세그먼트를 누를 때마다 아래 줄과 버튼이 뛴다.
    it('기본과 비율의 값 줄 높이가 같다', async () => {
      const { view } = await 그리기({ share: 균등 })
      const 기본높이 = flattenStyle(view.getByTestId('input-card-split-value').props.style).height

      await 누르기(view, '비율')

      expect(기본높이).toBeDefined()
      expect(flattenStyle(view.getByTestId('input-card-split-value').props.style).height).toBe(기본높이)
    })

    it('비율로 바꾸면 % 칸이 서고 인원 스테퍼가 사라진다', async () => {
      const { view } = await 그리기({ share: 균등 })

      await 누르기(view, '비율')

      expect(view.getByTestId('input-card-share-percent').props.value).toBe('66.667')
      expect(view.queryByText('파티 인원')).toBeNull()
    })

    /**
     * 인원과 비율은 같은 자리에 서지만 세는 것이 다르다. 인원은 몇 명이 나누나이고 비율은 내 몫이다.
     * 한 값을 나눠 쓰면 한쪽을 고친 것이 다른 쪽을 덮는다(사용자 지정).
     */
    it('비율에서 % 를 고쳐도 기본의 인원은 그대로다. 둘이 각자 기억한다', async () => {
      const { view, onConfirm } = await 그리기({ share: 균등, value: '100' })

      await act(async () => {
        fireEvent.press(view.getByLabelText('분배 비율 파티원 수 증가'))
      })
      await 누르기(view, '비율')
      await 치기퍼센트(view, '85')
      await 누르기(view, '기본')
      await 누르기(view, 'input-card-confirm')

      expect(onConfirm).toHaveBeenCalledWith('100', {
        mode: 'even',
        partySize: 4,
        myShare: 85_000,
        sharesTotal: 100_000,
      })
    })

    it('기본에 다녀와도 비율은 제 % 를 기억한다', async () => {
      const { view } = await 그리기({ share: 균등 })

      await 누르기(view, '비율')
      await 치기퍼센트(view, '33.333')
      await 누르기(view, '기본')
      await 누르기(view, '비율')

      expect(view.getByTestId('input-card-share-percent').props.value).toBe('33.333')
    })

    it('방식이 비율이면 % 칸에 적힌 비율을 셋째 자리까지 적는다', async () => {
      const { view } = await 그리기({ share: 비율 })

      expect(view.getByTestId('input-card-share-percent').props.value).toBe('66.667')
      expect(view.queryByText('파티 인원')).toBeNull()
    })

    /** 친 값과 같이 **카드가 든다**. 그래야 확인 한 번에 둘이 함께 나간다. */
    it('친 % 는 % × 1000 · 100000 으로 확인이 친 값과 함께 내보낸다', async () => {
      const { view, onConfirm } = await 그리기({ share: 비율 })

      await 치기퍼센트(view, '100')
      await 치기(view, '3250000000')
      await 누르기(view, 'input-card-confirm')

      expect(onConfirm).toHaveBeenCalledWith('3250000000', {
        mode: 'ratio',
        partySize: 3,
        myShare: 100_000,
        sharesTotal: 100_000,
      })
    })

    it('넷째 자리와 100 을 넘는 값은 % 칸에 들어가지 않는다', async () => {
      const { view } = await 그리기({ share: 비율 })

      await 치기퍼센트(view, '33.333')
      await 치기퍼센트(view, '33.3333')
      expect(view.getByTestId('input-card-share-percent').props.value).toBe('33.333')

      await 치기퍼센트(view, '101')
      expect(view.getByTestId('input-card-share-percent').props.value).toBe('33.333')
    })

    /**
     * **친 값이 있나에 따라 확인이 다른 말을 한다.** 저장과 다음을 두 버튼으로 두었더니 어느
     * 쪽이 값을 쓰는지가 안 읽혔다(사용자 지적). 버튼은 하나이고 글자가 지금 누르면 무슨 일이
     * 나는가를 말한다.
     */
    it('빈 칸이면 빈 칸용 라벨이 선다', async () => {
      const { view } = await 그리기({ confirmLabel: '저장 후 다음(3/3)', confirmEmptyLabel: '다음(3/3)' })

      expect(view.getByText('다음(3/3)')).toBeTruthy()

      await 치기(view, '100')
      expect(view.getByText('저장 후 다음(3/3)')).toBeTruthy()
      expect(view.queryByText('다음(3/3)')).toBeNull()
    })

    /** 셋 다 지금 아이템을 처리하고 넘어가는 길이라 한 줄에 선다. */
    it('기록 안함과 이전을 확인과 한 줄에 세운다', async () => {
      const onExclude = jest.fn()
      const onPrev = jest.fn()
      const { view } = await 그리기({
        confirmLabel: '저장 후 다음(3/3)',
        exclude: { label: '기록 안함', onPress: onExclude },
        prev: { label: '이전(1/3)', onPress: onPrev },
      })

      await 누르기(view, 'input-card-exclude')
      expect(onExclude).toHaveBeenCalled()

      await 누르기(view, 'input-card-prev')
      expect(onPrev).toHaveBeenCalled()
    })

    /** 확인이 더 넓다. 앞뒤로 오가는 동안 손이 가는 자리가 안 흔들린다. */
    it('확인이 이전보다 넓다', async () => {
      const { view } = await 그리기({
        confirmLabel: '저장 후 다음(3/3)',
        prev: { label: '이전(1/3)', onPress: jest.fn() },
      })

      const 이전 = flattenStyle(view.getByTestId('input-card-prev').props.style)
      const 확인 = flattenStyle(view.getByTestId('input-card-confirm').parent?.props.style)
      expect(Number(확인.flexGrow)).toBeGreaterThan(Number(이전.flexGrow))
    })

    /**
     * 이전도 친 값을 내보낸다(사용자 지정). 앞뒤로 오가는 동안 값이 안 날아간다. 그래서 확인과
     * **같은 것을 넘긴다**. 쓸지 말지는 받는 쪽이 정한다.
     */
    it('이전도 친 값과 비율을 함께 넘긴다', async () => {
      const onPrev = jest.fn()
      const { view } = await 그리기({
        share: 비율,
        prev: { label: '이전(1/3)', onPress: onPrev },
      })

      await 치기(view, '3250000000')
      await 누르기(view, 'input-card-prev')

      expect(onPrev).toHaveBeenCalledWith('3250000000', {
        mode: 'ratio',
        partySize: 3,
        myShare: 2,
        sharesTotal: 3,
      })
    })

    // 드롭은 경매장에 팔 때 한 번, 파티원에게 보낼 때 한 번 수수료를 문다.
    describe('판매 · 분배 수수료', () => {
      const 수수료 = {
        autoFee: { grade: 'diamond' as const, percent: 3 },
        sale: { auto: true, percent: null },
        split: { auto: true, percent: null },
      }

      /** 수수료 줄 둘은 `변경` 을 누르면 뜨는 팝오버 안에 있다. */
      async function 수수료열기(view: 화면): Promise<void> {
        await act(async () => {
          fireEvent.press(view.getByLabelText('수수료 변경'))
        })
      }

      // 두 줄을 늘 펼쳐 두면 카드가 키보드 위로 너무 커진다. 평소에는 한 줄로 접는다.
      it('수수료는 고른 요율을 한 줄로 적고, 없으면 `없음` 이다', async () => {
        const { view } = await 그리기({ share: 비율, fees: { ...수수료, split: { auto: false, percent: null } } })

        expect(view.getByTestId('input-card-fee-summary')).toHaveTextContent('판매 3% · 분배 없음')
        expect(view.queryByTestId('input-card-sale-fee')).toBeNull()
      })

      it('`변경` 을 누르면 판매 · 분배 수수료 줄이 팝오버로 뜬다', async () => {
        const { view } = await 그리기({ share: 비율, fees: 수수료 })

        await 수수료열기(view)

        expect(view.getByTestId('input-card-sale-fee')).toBeTruthy()
        expect(view.getByTestId('input-card-split-fee')).toBeTruthy()
        expect(view.getAllByLabelText('MVP 다이아')).toHaveLength(2)
      })

      /**
       * 줄을 없애면 그 줄이 원래 있다는 것이 안 보인다. 그래서 쓸 수 없는 줄은 세워 두고 잠근다(사용자 지정).
       */
      const 잠김 = (view: 화면, testID: string): boolean =>
        Number(flattenStyle(view.getByTestId(testID).props.style).opacity) < 1

      it('내 몫이 100% 면 분배 수수료만 잠긴다', async () => {
        const { view } = await 그리기({ share: { ...비율, myShare: 3, sharesTotal: 3 }, fees: 수수료 })
        await 수수료열기(view)

        expect(잠김(view, 'input-card-sale-fee')).toBe(false)
        expect(잠김(view, 'input-card-split-fee')).toBe(true)
      })

      // 받는 돈이 없으면 경매장에 떼일 것도 파티원에게 보낼 것도 없다.
      it('내 몫이 0 이면 두 줄 다 잠긴다', async () => {
        const { view } = await 그리기({ share: { ...비율, myShare: 0, sharesTotal: 3 }, fees: 수수료 })
        await 수수료열기(view)

        expect(잠김(view, 'input-card-sale-fee')).toBe(true)
        expect(잠김(view, 'input-card-split-fee')).toBe(true)
      })

      it('나눠 가지면 두 줄 다 열린다', async () => {
        const { view } = await 그리기({ share: 비율, fees: 수수료 })
        await 수수료열기(view)

        expect(잠김(view, 'input-card-sale-fee')).toBe(false)
        expect(잠김(view, 'input-card-split-fee')).toBe(false)
      })

      it('확인이 자동이면 등급 요율을, 손으로 고르면 그 요율을 수수료와 함께 내보낸다', async () => {
        const { view, onConfirm } = await 그리기({ share: 비율, fees: 수수료 })
        await 치기(view, '1000000000')
        await 수수료열기(view)

        // 분배 수수료만 끄고 5% 를 고른다
        await act(async () => {
          fireEvent.press(within(view.getByTestId('input-card-split-fee')).getByRole('checkbox'))
        })
        await act(async () => {
          fireEvent.press(within(view.getByTestId('input-card-split-fee')).getByLabelText('5%'))
        })
        expect(view.getByTestId('input-card-fee-summary')).toHaveTextContent('판매 3% · 분배 5%')
        await 누르기(view, 'input-card-confirm')

        expect(onConfirm).toHaveBeenCalledWith('1000000000', { mode: 'ratio', partySize: 3, myShare: 2, sharesTotal: 3 }, {
          saleFeePercent: 3,
          saleFeeAuto: true,
          splitFeePercent: 5,
          splitFeeAuto: false,
        })
      })
    })

    // 금액 · 분배 · 수수료로 센 결과를 카드에서 바로 본다. 시트로 돌아가야 보이면 고르는 동안 맞게 골랐는지 모른다.
    describe('받는 금액', () => {
      const 셈 = jest.fn((meso: number, share: { myShare: number; sharesTotal: number; mode: string; partySize: number }) =>
        share.mode === 'even' ? Math.floor(meso / share.partySize) : Math.floor((meso * share.myShare) / share.sharesTotal),
      )
      const 받는금액 = { label: '받는 금액', of: 셈 }

      it('금액 · 분배를 고칠 때마다 다시 센다', async () => {
        const { view } = await 그리기({ share: 균등, payout: 받는금액 })

        await 치기(view, '900')
        expect(view.getByTestId('input-card-payout')).toHaveTextContent('300 메소')

        await 누르기(view, '비율')
        await 치기퍼센트(view, '50')
        expect(view.getByTestId('input-card-payout')).toHaveTextContent('450 메소')
      })

      // 줄이 사라졌다 생기면 카드 높이가 뛴다.
      it('금액 칸이 비면 금액 자리만 비고 줄은 남는다', async () => {
        const { view } = await 그리기({ share: 균등, payout: 받는금액 })

        expect(view.getByText('받는 금액')).toBeTruthy()
        expect(view.getByTestId('input-card-payout')).toHaveTextContent('')
      })
    })

    it('안 넘기면 곁들이 버튼도 비율 칸도 안 선다', async () => {
      const { view } = await 그리기()

      expect(view.queryByTestId('input-card-split-value')).toBeNull()
      expect(view.queryByTestId('input-card-exclude')).toBeNull()
      expect(view.queryByTestId('input-card-prev')).toBeNull()
    })
  })
})

describe('InputCard: 칸 안 아이템 목록', () => {
  const 아이템 = [
    { key: 'low', name: '하급 아이템 결정', icon: null },
    { key: 'top', name: '최상급 아이템 결정', icon: null },
  ]
  const 찾기 = (draft: string) => (draft === '' ? [] : 아이템.filter((item) => item.name.includes(draft)))

  it('아직 안 쳤어도 목록 자리는 빈 채로 서고, 치면 맞는 아이템이 선다', async () => {
    const { view } = await 그리기({ text: true, suggestions: { itemsOf: 찾기, onPick: jest.fn() } })

    expect(view.getByTestId('input-card-suggestions')).toBeTruthy()
    expect(view.queryByTestId('input-card-suggestion-low')).toBeNull()

    await 치기(view, '아이템 결')
    expect(view.getByTestId('input-card-suggestion-low')).toBeTruthy()
    expect(view.getByTestId('input-card-suggestion-top')).toBeTruthy()
  })

  it('한 줄을 누르면 그 아이템을 고르고 이름으로 확인한다', async () => {
    const onPick = jest.fn()
    const { view, onConfirm } = await 그리기({ text: true, suggestions: { itemsOf: 찾기, onPick } })
    await 치기(view, '최상급')

    await 누르기(view, 'input-card-suggestion-top')

    expect(onPick).toHaveBeenCalledWith('top')
    expect(onConfirm).toHaveBeenCalledWith('최상급 아이템 결정')
  })

  it('목록에서만 받는 카드는 친 글자가 목록의 이름과 같을 때만 확인이 눌린다', async () => {
    const onPick = jest.fn()
    const { view, onConfirm } = await 그리기({ text: true, suggestions: { itemsOf: 찾기, onPick, pickOnly: true } })

    await 치기(view, '아이템 결')
    await 누르기(view, 'input-card-confirm')
    expect(onConfirm).not.toHaveBeenCalled()

    await 치기(view, '하급 아이템 결정')
    await 누르기(view, 'input-card-confirm')
    expect(onPick).toHaveBeenCalledWith('low')
    expect(onConfirm).toHaveBeenCalledWith('하급 아이템 결정')
  })

  // 목록에 없는 이름도 받는 카드는, 맞는 아이템이 없을 때 목록 자리가 비지 않게 친 이름을 한 줄로 보인다.
  it('맞는 아이템이 없으면 ‘친 글자’ 직접 입력 한 줄이 서고, 누르면 입력과 같다', async () => {
    const onPick = jest.fn()
    const { view, onConfirm } = await 그리기({ text: true, suggestions: { itemsOf: 찾기, onPick } })

    await 치기(view, '아이템 결')
    expect(view.queryByTestId('input-card-suggestion-typed')).toBeNull()

    await 치기(view, '만병통치약')
    expect(view.getByTestId('input-card-suggestion-typed')).toHaveTextContent('‘만병통치약’ 직접 입력')
    await 누르기(view, 'input-card-suggestion-typed')

    expect(onPick).not.toHaveBeenCalled()
    expect(onConfirm).toHaveBeenCalledWith('만병통치약')
  })

  it('목록에서만 받는 카드와 아직 안 친 카드에는 직접 입력 줄이 없다', async () => {
    const { view } = await 그리기({ text: true, suggestions: { itemsOf: 찾기, onPick: jest.fn(), pickOnly: true } })
    expect(view.queryByTestId('input-card-suggestion-typed')).toBeNull()

    await 치기(view, '만병통치약')
    expect(view.queryByTestId('input-card-suggestion-typed')).toBeNull()
  })
})

// 값 칸 상자는 56 인데 입력 칸은 36 이라, 가장자리를 누르면 카드의 빈 곳을 누른 것이 되어 키보드가 내려갔다.
describe('값 칸 상자 전체가 누르는 자리다', () => {
  const 균등 = { label: '분배 비율', mode: 'even' as const, partySize: 3, myShare: 1, sharesTotal: 3, maxPartySize: 6 }
  const 비율 = { label: '분배 비율', mode: 'ratio' as const, partySize: 3, myShare: 2, sharesTotal: 3, maxPartySize: 6 }
  let 내리기: jest.SpyInstance
  beforeEach(() => {
    clearFocusedInput()
    내리기 = jest.spyOn(Keyboard, 'dismiss')
  })
  afterEach(() => {
    내리기.mockRestore()
  })

  it('값 칸 상자의 여백을 누르면 값 칸에 초점을 주고 키보드를 내리지 않는다', async () => {
    const { view } = await 그리기()

    await 누르기(view, 'input-card-field')

    expect(lastFocusedInput()?.testID).toBe('input-card-value')
    expect(내리기).not.toHaveBeenCalled()
  })

  it('`비율` 값 줄의 이름을 누르면 % 칸에 초점을 준다', async () => {
    const { view } = await 그리기({ share: 비율 })

    await 누르기(view, '분배 비율')

    expect(lastFocusedInput()?.testID).toBe('input-card-share-percent')
    expect(내리기).not.toHaveBeenCalled()
  })

  // 받을 입력이 없는 줄이라 카드의 빈 곳과 같다.
  it('`기본` 값 줄의 빈 곳을 누르면 카드의 빈 곳처럼 키보드만 내린다', async () => {
    const { view } = await 그리기({ share: 균등 })

    await 누르기(view, 'input-card-split-value')

    expect(내리기).toHaveBeenCalledTimes(1)
    expect(lastFocusedInput()).toBeUndefined()
  })
})

// 서버 답을 기다리는 저장이면 카드는 열려 있고, 누른 버튼이 스피너를 그린다. 카드를 세우는 자리가 `waiting` 을 준다.
describe('InputCard: 저장을 기다리는 동안', () => {
  const 버튼들 = { exclude: { label: '기록 안함', onPress: jest.fn() }, prev: { label: '이전(1/3)', onPress: jest.fn() } }

  it('누른 버튼의 글자를 가리고 그 자리에 스피너를 그린다', async () => {
    const { view } = await 그리기({ ...버튼들, waiting: 'confirm' })

    expect(view.getByTestId('input-card-confirm').props.accessibilityState).toMatchObject({ busy: true })
    expect(view.getByTestId('input-card-confirm-busy')).toBeTruthy()
    expect(view.queryByTestId('input-card-exclude-busy')).toBeNull()
    expect(view.queryByTestId('input-card-prev-busy')).toBeNull()
  })

  it('`기록 안함` 을 기다리면 스피너는 그 버튼에 선다', async () => {
    const { view } = await 그리기({ ...버튼들, waiting: 'exclude' })

    expect(view.getByTestId('input-card-exclude-busy')).toBeTruthy()
    expect(view.queryByTestId('input-card-confirm-busy')).toBeNull()
  })

  // 같은 저장이 두 번 가거나, 답이 오기 전에 카드가 닫혀 실패 문구가 무엇에 대한 것인지 모르게 되는 것을 막는다.
  it('버튼 셋과 닫기를 모두 받지 않는다', async () => {
    const exclude = { label: '기록 안함', onPress: jest.fn() }
    const prev = { label: '이전(1/3)', onPress: jest.fn() }
    const { view, onConfirm, onCancel } = await 그리기({ exclude, prev, value: '100', waiting: 'prev' })

    await 누르기(view, 'input-card-confirm')
    await 누르기(view, 'input-card-prev')
    await 누르기(view, 'input-card-exclude')
    await 누르기(view, 'input-card-close')

    expect(onConfirm).not.toHaveBeenCalled()
    expect(prev.onPress).not.toHaveBeenCalled()
    expect(exclude.onPress).not.toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
  })
})

