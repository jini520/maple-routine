/**
 * 입력 카드가 OS 키보드 대신 앱이 그린 판으로 받는 경로.
 *
 * 판정은 **카드를 잰 뒤에** 난다(`onLayout`). 테스트 환경에는 레이아웃이 없어 실제로는 안 오므로
 * 여기서 손으로 흘려 보낸다. 잰 높이를 크게 주면 어떤 창에서도 판 쪽으로 판정되어, 창 크기를
 * 흉내 내지 않고도 그 경로를 돌릴 수 있다.
 */
import { act, fireEvent } from '@testing-library/react-native'
import { Keyboard, Platform, type KeyboardEvent } from 'react-native'

import { getThemeDefinition } from '../../../../lib/theme/theme-registry'
import { __resetThemeAppearanceForTest, setThemeAppearance } from '../../../../theme/appearance-store'
import { buildSheetScopeVariables } from '../../../../theme/theme-vars'
import { flattenStyle, renderOverlay, 기본테마 } from '../../../__tests__/render-atom'
import { InputCard, type InputCardProps } from '../InputCard'

/**
 * OS 키보드를 진짜로 올리고 내린다. 카드가 커서를 보일지 정하는 재료다.
 *
 * `Keyboard.addListener` 를 목으로 가로채는 대신 내부 `_emitter` 를 거친다. 목은 카드가 **어느
 * 이벤트 이름을 구독했는지**를 안 보므로, 플랫폼별 이름(`will`/`did`)이 어긋나도 초록이 된다.
 */
function 키보드(up: boolean): void {
  const 이름 = Platform.OS === 'ios' ? (up ? 'keyboardWillShow' : 'keyboardWillHide') : up ? 'keyboardDidShow' : 'keyboardDidHide'
  const emitter = (Keyboard as unknown as { _emitter?: { emit?: unknown } })._emitter
  if (typeof emitter?.emit !== 'function') {
    throw new Error('Keyboard._emitter.emit 이 없습니다. RN 내부 구조가 바뀌었습니다.')
  }
  ;(emitter as { emit(name: string, event: KeyboardEvent): void }).emit(이름, {
    duration: 0,
    easing: 'keyboard',
    // 뜰 때는 실제 키보드처럼 높이를 준다. 높이 0 인 show 는 키보드가 뜬 것으로 보지 않는다(`useKeyboardShown`).
    endCoordinates: { screenX: 0, screenY: 0, width: 0, height: up ? 300 : 0 },
  } as unknown as KeyboardEvent)
}

/** 어떤 창에서도 OS 키보드로는 안 들어가는 높이. */
const 안_들어가는_카드 = 2000

/** 어떤 창에서도 OS 키보드로 들어가는 높이. */
const 들어가는_카드 = 1

async function 그리기(props: Partial<InputCardProps> = {}) {
  const onConfirm = jest.fn()
  const onCancel = jest.fn()
  const view = await renderOverlay(
    <InputCard label="조각 가격" value="" onConfirm={onConfirm} onCancel={onCancel} {...props} />,
  )
  return { view, onConfirm, onCancel }
}

type 화면 = Awaited<ReturnType<typeof renderOverlay>>

/** 값 칸을 누른다. 판은 **눌러야** 올라온다(카드가 열릴 때는 안 뜬다). */
async function 값칸누르기(view: 화면): Promise<void> {
  await act(async () => {
    fireEvent(view.getByTestId('input-card-value'), 'pressIn')
  })
}

/** 카드를 잰 셈 친다. 이 값이 판정의 재료다. */
async function 재기(view: 화면, height: number): Promise<void> {
  await act(async () => {
    fireEvent(view.getByTestId('input-card-panel'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 336, height } },
    })
  })
}

describe('판으로 받는가', () => {
  it('재기 전에는 OS 키보드를 막는다. 모르면 판 쪽으로 기운다', async () => {
    // 여기서 키보드를 띄우면 카드가 밀려 올라가 값 칸과 판이 함께 화면 밖으로 나간다.
    const { view } = await 그리기()

    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(view.getByTestId('input-card-value').props.showSoftInputOnFocus).toBe(false)
  })

  it('카드가 열릴 때는 판이 안 뜬다. 값 칸을 눌러야 올라온다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)
    expect(view.queryByTestId('input-card-pad')).toBeNull()

    await 값칸누르기(view)
    expect(view.getByTestId('input-card-pad')).toBeTruthy()
  })

  it('판이 서면 OS 키보드를 안 띄운다. 물리 키보드 타건이 살아야 해서 초점은 그대로다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)

    expect(view.getByTestId('input-card-value').props.showSoftInputOnFocus).toBe(false)
  })

  it('들어가면 판이 안 서고 OS 키보드를 다시 연다', async () => {
    const { view } = await 그리기()

    await 재기(view, 들어가는_카드)

    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(view.getByTestId('input-card-value').props.showSoftInputOnFocus).toBe(true)
  })

  it('한 번 판으로 정해지면 창이 커져도 안 돌아간다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)
    await 재기(view, 들어가는_카드)
    await 값칸누르기(view)

    expect(view.getByTestId('input-card-pad')).toBeTruthy()
  })

  it('OS 키보드가 받는 칸만 자동으로 초점을 받는다', async () => {
    // 그 카드는 열리는 순간부터 키보드 위에 서서 자리가 한 번도 안 움직인다.
    const { view } = await 그리기()

    await 재기(view, 들어가는_카드)

    expect(view.getByTestId('input-card-value').props.autoFocus).toBe(true)
  })

  /**
   * 초점이 없으면 커서도 없어 **칠 자리가 화면에 안 남는다**(사용자 지적 2026-10-05). OS 키보드는
   * `showSoftInputOnFocus` 가 막으므로 판은 그대로 눌러야 올라온다.
   */
  it('판이 받는 칸도 판정이 나면 초점을 받는다. 키보드는 안 뜬다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)

    expect(view.getByTestId('input-card-value').props.autoFocus).toBe(true)
    expect(view.getByTestId('input-card-value').props.showSoftInputOnFocus).toBe(false)
  })

  it('초점을 받아도 판은 안 올라온다. 지금 값을 먼저 봐야 한다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)

    expect(view.queryByTestId('input-card-pad')).toBeNull()
  })

  it('재기 전에도 초점을 안 준다. 판정이 나야 어느 쪽인지 안다', async () => {
    const { view } = await 그리기()

    expect(view.getByTestId('input-card-value').props.autoFocus).toBe(false)
  })

  it('글자 칸은 재기 전부터 초점을 받는다. 판정을 기다릴 것이 없다', async () => {
    const { view } = await 그리기({ text: true })

    expect(view.getByTestId('input-card-value').props.autoFocus).toBe(true)
  })

  it('글자 칸은 판을 안 쓴다. 한글 조합은 IME 가 해야 한다', async () => {
    const { view } = await 그리기({ text: true })

    await 재기(view, 안_들어가는_카드)
    await 값칸누르기(view)

    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(view.getByTestId('input-card-value').props.showSoftInputOnFocus).toBe(true)
  })
})

describe('숫자 칸의 커서', () => {
  /**
   * 칸이 든 것은 숫자만이고 보이는 것은 콤마가 낀 글자다. 한 자마다 길이가 달라지므로 커서를
   * 글자 인덱스로 두면 어긋난다. **숫자 개수로 되짚어** 돌려놓는다.
   */
  it('가운데에 쳐도 친 자리에 들어간다', async () => {
    const { view } = await 그리기({ value: '1000000000' })
    const 칸 = view.getByTestId('input-card-value')

    // `1,000|,000,000` 에 커서를 두고
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 5, end: 5 } } })
    })
    // `34` 를 친다. 칸이 내는 것은 그 자리에 끼워진 날 글자다.
    await act(async () => {
      fireEvent.changeText(칸, '1,00034,000,000')
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('100,034,000,000')
    // 친 `34` 바로 뒤. 여섯째 숫자 뒤다.
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 7, end: 7 })
  })

  it('끝에 치면 끝에 선다', async () => {
    const { view } = await 그리기({ value: '1200' })
    const 칸 = view.getByTestId('input-card-value')

    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 5, end: 5 } } })
    })
    await act(async () => {
      fireEvent.changeText(칸, '1,2003')
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('12,003')
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 6, end: 6 })
  })

  it('칩은 값을 더하는 것이라 커서가 끝으로 간다', async () => {
    const { view } = await 그리기({ value: '1000', chips: [{ label: '+1억', value: 100_000_000 }] })

    await act(async () => {
      fireEvent.press(view.getByText('+1억'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('100,001,000')
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 11, end: 11 })
  })

  /**
   * 값이 갈리는 순간 네이티브 칸은 콤마가 없는 날 글자를 들고 있다. 그 인덱스가 뒤늦게
   * `selectionChange` 로 오는데 받아 두면 고른 자리가 콤마 하나분 되돌아간다.
   */
  it('콤마가 늘 때 네이티브가 내는 옛 자리에 커서를 안 내준다', async () => {
    const { view } = await 그리기({ value: '100' })
    const 칸 = view.getByTestId('input-card-value')

    // `100|` 에서 `0` 을 친다. 칸이 내는 것은 콤마 없는 날 글자다.
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 3, end: 3 } } })
    })
    await act(async () => {
      fireEvent.changeText(칸, '1000')
    })
    expect(view.getByTestId('input-card-value').props.value).toBe('1,000')
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 5, end: 5 })

    // 네이티브가 날 글자 `1000` 의 4 를 뒤늦게 낸다. 받으면 `1,00|0` 이 된다.
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 4, end: 4 } } })
    })

    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 5, end: 5 })
  })

  it('버리는 것은 한 번이다. 다시 누르면 그 자리로 간다', async () => {
    const { view } = await 그리기({ value: '100' })
    const 칸 = view.getByTestId('input-card-value')

    await act(async () => {
      fireEvent.changeText(칸, '1000')
    })
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 4, end: 4 } } })
    })
    // 손으로 그 자리를 누른다.
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 4, end: 4 } } })
    })

    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 4, end: 4 })
  })

  /**
   * 콤마는 우리가 넣은 것이라 지울 대상이 아니다. 지우면 값이 안 갈려 한 번 헛돈다.
   */
  it('콤마 뒤에서 지우면 콤마를 건너뛰고 그 앞 숫자를 지운다', async () => {
    const { view } = await 그리기({ value: '1000000000' })
    const 칸 = view.getByTestId('input-card-value')

    // `1,000,000,|000` 에 커서를 두고 지운다. 칸이 내는 것은 콤마가 빠진 날 글자다.
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 10, end: 10 } } })
    })
    await act(async () => {
      fireEvent.changeText(칸, '1,000,000000')
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('100,000,000')
    // 지운 숫자 자리. 여섯째 숫자 뒤다.
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 7, end: 7 })
  })

  it('숫자를 지우는 것은 그대로다', async () => {
    const { view } = await 그리기({ value: '1234' })
    const 칸 = view.getByTestId('input-card-value')

    // `1,23|4` 에서 `3` 을 지운다.
    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 4, end: 4 } } })
    })
    await act(async () => {
      fireEvent.changeText(칸, '1,24')
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('124')
    expect(view.getByTestId('input-card-value').props.selection).toEqual({ start: 2, end: 2 })
  })

  it('자리가 그대로면 커서를 다시 안 세운다. 깜빡임이 끊긴다', async () => {
    const { view } = await 그리기({ value: '1000' })
    const 칸 = view.getByTestId('input-card-value')

    await act(async () => {
      fireEvent(칸, 'selectionChange', { nativeEvent: { selection: { start: 5, end: 5 } } })
    })
    const 앞 = view.getByTestId('input-card-value').props.selection

    // 상한에 걸려 값이 안 갈리는 타건. 되짚은 자리는 그대로다.
    await act(async () => {
      fireEvent.changeText(칸, '1,00099999999999')
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('1,000')
    // 같은 객체다. 새 객체를 주면 네이티브가 커서를 다시 세운다.
    expect(view.getByTestId('input-card-value').props.selection).toBe(앞)
  })

  it('글자 칸은 커서를 안 붙든다. 이름은 가운데를 고칠 수 있어야 한다', async () => {
    const { view } = await 그리기({ text: true, value: '칠흑의 보스 반지' })

    expect(view.getByTestId('input-card-value').props.selection).toBeUndefined()
  })
})

describe('빈 숫자 칸의 자리표시자', () => {
  /**
   * 오른쪽 정렬 칸이 비어 있으면 안드로이드가 커서를 `hint` 의 **왼쪽**에 세운다(`|0 메소`).
   * 치면 값은 오른쪽으로 자라는데 커서는 왼쪽에 있어 어디에 들어가는지가 거꾸로 읽힌다.
   * 그래서 칸에는 `hint` 를 안 주고 우리가 커서 왼쪽에 덧그린다.
   */
  it('숫자 칸은 `hint` 를 안 쓰고 카드가 덧그린다', async () => {
    const { view } = await 그리기()

    expect(view.getByTestId('input-card-value').props.placeholder).toBeUndefined()
    expect(view.getByTestId('input-card-hint')).toHaveTextContent('0')
  })

  it('값이 들어오면 사라진다', async () => {
    const { view } = await 그리기({ value: '1200' })

    expect(view.queryByTestId('input-card-hint')).toBeNull()
  })

  it('글자 칸은 그대로 `hint` 를 쓴다. 왼쪽 정렬이라 커서가 이미 글자 앞이다', async () => {
    const { view } = await 그리기({ text: true, placeholder: '아이템 명' })

    expect(view.getByTestId('input-card-value').props.placeholder).toBe('아이템 명')
    expect(view.queryByTestId('input-card-hint')).toBeNull()
  })
})

describe('판으로 친다', () => {
  async function 판이_선_카드(props: Partial<InputCardProps> = {}) {
    const 결과 = await 그리기(props)
    await 재기(결과.view, 안_들어가는_카드)
    await 값칸누르기(결과.view)
    return 결과
  }

  it('숫자를 누르면 값이 자란다. 콤마는 보이는 자리에서만 붙는다', async () => {
    const { view } = await 판이_선_카드()

    for (const 글자 of ['1', '2', '3', '4', '5', '6', '7']) {
      await act(async () => {
        fireEvent.press(view.getByLabelText(글자))
      })
    }

    expect(view.getByTestId('input-card-value').props.value).toBe('1,234,567')
  })

  it('판도 커서 자리에 끼운다. 칸과 같은 규칙이다', async () => {
    const { view } = await 판이_선_카드({ value: '1000000000' })

    // `1,000|,000,000`
    await act(async () => {
      fireEvent(view.getByTestId('input-card-value'), 'selectionChange', {
        nativeEvent: { selection: { start: 5, end: 5 } },
      })
    })
    await act(async () => {
      fireEvent.press(view.getByLabelText('7'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('10,007,000,000')
  })

  it('판의 지우개도 커서 앞 한 자리를 지운다', async () => {
    const { view } = await 판이_선_카드({ value: '1234' })

    // `1,2|34`
    await act(async () => {
      fireEvent(view.getByTestId('input-card-value'), 'selectionChange', {
        nativeEvent: { selection: { start: 3, end: 3 } },
      })
    })
    await act(async () => {
      fireEvent.press(view.getByLabelText('한 자리 지우기'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('134')
  })

  it('지우개는 한 자리만 지운다', async () => {
    const { view } = await 판이_선_카드({ value: '1200' })

    await act(async () => {
      fireEvent.press(view.getByLabelText('한 자리 지우기'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('120')
  })

  it('판의 확인은 판만 내린다. 카드는 값을 안 내보낸다', async () => {
    const { view, onConfirm } = await 판이_선_카드()

    await act(async () => {
      fireEvent.press(view.getByLabelText('확인'))
    })

    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('판 바깥을 누르면 판이 내려간다. 카드는 안 닫힌다', async () => {
    const { view, onCancel } = await 판이_선_카드()

    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-scrim'))
    })

    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('내린 판은 값 칸을 다시 눌러 올린다', async () => {
    const { view } = await 판이_선_카드()

    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-scrim'))
    })
    await 값칸누르기(view)

    expect(view.getByTestId('input-card-pad')).toBeTruthy()
  })

  it('카드의 확인은 그대로 값을 내보낸다. 판과 하는 일이 다르다', async () => {
    const { view, onConfirm } = await 판이_선_카드({ value: '500' })

    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-confirm'))
    })

    expect(onConfirm).toHaveBeenCalledWith('500')
  })
})

describe('패널과 값 칸의 표시', () => {
  const 검은마법사 = getThemeDefinition('검은마법사')

  const 표면 = (view: 화면) => flattenStyle(view.getByTestId('input-card-surface').props.style)
  const 그림자 = (view: 화면) => flattenStyle(view.getByTestId('input-card-field').props.style).boxShadow

  beforeEach(__resetThemeAppearanceForTest)
  afterEach(__resetThemeAppearanceForTest)

  // 테두리가 되살아나면 떠 있는 패널이 다시 두 모양으로 갈린다.
  it('패널과 값 칸에 테두리가 없다', async () => {
    const { view } = await 그리기()

    expect(표면(view).borderWidth ?? 0).toBe(0)
    expect(flattenStyle(view.getByTestId('input-card-field').props.style).borderWidth ?? 0).toBe(0)
  })

  // 테두리가 없으면 다크의 표면이 스크림에 묻힌다.
  it('다크에서는 패널 표면을 올리고 라이트에서는 그대로 둔다', async () => {
    const { view } = await 그리기()
    expect(표면(view).backgroundColor).toBe(기본테마.surface)

    await act(async () => {
      setThemeAppearance('검은마법사', 검은마법사)
    })

    const 올린값 = buildSheetScopeVariables(검은마법사)['--color-surface']
    expect(표면(view).backgroundColor).toBe(올린값)
    expect(올린값).not.toBe(검은마법사.surface)
  })

  // 칸은 키보드가 내려가도 초점을 쥐고 있다. 초점을 따르면 칠 수 없는 칸에 표시가 남는다.
  it('OS 키보드를 내리면 그림자가 사라지고 다시 올리면 돌아온다', async () => {
    const { view } = await 그리기()

    await 재기(view, 들어가는_카드)
    expect(그림자(view)).toContain(기본테마.primary)

    await act(async () => {
      키보드(true)
    })
    expect(그림자(view)).toContain(기본테마.primary)

    await act(async () => {
      키보드(false)
    })
    expect(그림자(view)).toBeUndefined()

    await act(async () => {
      키보드(true)
    })
    expect(그림자(view)).toContain(기본테마.primary)
  })

  it('판을 내리면 그림자가 사라지고 다시 올리면 돌아온다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)
    await 값칸누르기(view)
    expect(그림자(view)).toContain(기본테마.primary)

    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-scrim'))
    })
    expect(그림자(view)).toBeUndefined()

    await 값칸누르기(view)
    expect(그림자(view)).toContain(기본테마.primary)
  })
})

describe('커서는 칠 수 있을 때만 보인다', () => {
  /**
   * 칸은 초점을 쥔 채로 키보드만 내려가는 자리가 있다. 판은 바깥 탭에 내려가고 OS 키보드는
   * 스크림 탭이 `Keyboard.dismiss()` 를 부른다. 그때 커서만 남아 깜빡이면 칠 수 있는 것처럼
   * 보여서 누르는데 아무 일도 안 난다.
   */
  it('진입 직후에는 판이 없어도 커서가 보인다. 칠 자리를 알린다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)

    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)
  })

  it('판이 서면 커서가 보인다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)
    await 값칸누르기(view)

    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)
  })

  it('판을 내리면 커서도 사라진다', async () => {
    const { view } = await 그리기()

    await 재기(view, 안_들어가는_카드)
    await 값칸누르기(view)
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-scrim'))
    })

    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(true)
  })

  // iOS 는 `caretHidden` 이 바뀌어도 커서를 다시 그리지 않는다. 숨긴 채로 서면 키보드가 올라와도
  // 한 글자를 칠 때까지 커서가 안 보인다.
  it('OS 키보드 쪽은 키보드가 오기 전에도 커서를 보이고, 내린 뒤에만 숨긴다', async () => {
    const { view } = await 그리기()

    await 재기(view, 들어가는_카드)
    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)

    await act(async () => {
      키보드(true)
    })
    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)

    await act(async () => {
      키보드(false)
    })
    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(true)
  })

  it('글자 칸도 같은 규칙이다. 판정을 기다릴 것이 없다', async () => {
    const { view } = await 그리기({ text: true })

    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)

    await act(async () => {
      키보드(true)
    })
    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(false)

    await act(async () => {
      키보드(false)
    })
    expect(view.getByTestId('input-card-value').props.caretHidden).toBe(true)
  })
})

// 낮은 화면에서는 % 도 판으로 친다. 판은 % 줄 아래에 덮여야 친 숫자가 안 가린다.
describe('비율 % 를 판으로 치기', () => {
  const 비율 = { label: '분배 비율', mode: 'ratio' as const, partySize: 2, myShare: 2, sharesTotal: 3, maxPartySize: 6 }

  async function 퍼센트누르기(view: 화면): Promise<void> {
    await act(async () => {
      fireEvent(view.getByTestId('input-card-share-percent'), 'pressIn')
    })
  }

  async function 키(view: 화면, label: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByLabelText(label))
    })
  }

  it('% 칸을 누르면 % 줄 아래의 판이 뜨고 금액 칸의 판은 안 뜬다', async () => {
    const { view } = await 그리기({ unitKey: 'dropPrice', share: 비율 })
    await 재기(view, 안_들어가는_카드)

    await 퍼센트누르기(view)

    expect(view.getByTestId('input-card-share-pad')).toBeTruthy()
    expect(view.queryByTestId('input-card-pad')).toBeNull()
    expect(view.getByTestId('input-card-share-percent').props.showSoftInputOnFocus).toBe(false)
  })

  it('판의 키는 % 칸에 들어가고 금액은 그대로다', async () => {
    const { view, onConfirm } = await 그리기({ unitKey: 'dropPrice', share: 비율, value: '100' })
    await 재기(view, 안_들어가는_카드)
    await 퍼센트누르기(view)

    // 씨앗 66.667 을 다 지우고 33.5 를 친다.
    for (let 번 = 0; 번 < 6; 번 += 1) await 키(view, '한 자리 지우기')
    for (const label of ['3', '3', '소수점', '5']) await 키(view, label)
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-confirm'))
    })

    expect(onConfirm).toHaveBeenCalledWith('100', { mode: 'ratio', partySize: 2, myShare: 33_500, sharesTotal: 100_000 })
  })
})

// 판은 값 칸을 눌러야 올라온다. 값 칸 상자의 여백도 값 칸이다.
describe('판으로 받는 카드의 값 칸 상자', () => {
  const 비율 = { label: '분배 비율', mode: 'ratio' as const, partySize: 2, myShare: 2, sharesTotal: 3, maxPartySize: 6 }

  it('값 칸 상자의 여백을 누르면 금액의 판이 뜬다', async () => {
    const { view } = await 그리기()
    await 재기(view, 안_들어가는_카드)

    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-field'))
    })

    expect(view.getByTestId('input-card-pad')).toBeTruthy()
  })

  it('`비율` 값 줄의 이름을 누르면 % 줄 아래의 판이 뜬다', async () => {
    const { view } = await 그리기({ unitKey: 'dropPrice', share: 비율 })
    await 재기(view, 안_들어가는_카드)

    await act(async () => {
      fireEvent.press(view.getByText('분배 비율'))
    })

    expect(view.getByTestId('input-card-share-pad')).toBeTruthy()
    expect(view.queryByTestId('input-card-pad')).toBeNull()
  })
})
