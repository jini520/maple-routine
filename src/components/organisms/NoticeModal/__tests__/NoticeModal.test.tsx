// 배지를 이고 서는 모달의 골격.
//
// 이 파일이 지키는 것은 **영역의 유무와 자리**, 버튼의 무게다. 문구는 호출부 몫이라 여기서
// 안 본다. 세 호출부(`ApiKeyNoticeModal`·`DevelopmentStageKeyModal`·`UpdatePromptModal`)가
// 각자 그 문구를 단언한다.
import { fireEvent, within } from '@testing-library/react-native'
import { Text as RNText } from 'react-native'

import { flattenStyle, renderOverlay, 기본테마 } from '../../../__tests__/render-atom'
import { KeyRoundIcon } from '../../../atoms'
import { NoticeModal } from '../NoticeModal'

const noop = (): void => {}

function 기본프롭(): React.ComponentProps<typeof NoticeModal> {
  return {
    icon: KeyRoundIcon,
    tone: 'primary',
    title: '이 키로는 연결할 수 없습니다',
    action: { label: '다시 입력하기', onPress: noop },
    onClose: noop,
    testId: 'notice',
  }
}

describe('NoticeModal: 영역', () => {
  // 짧은 화면에서 카드가 상한에 닿아도 버튼은 늘 보여야 한다. 버튼 줄이 스크롤 밖에 선다.
  it('버튼 줄은 카드의 스크롤 밖에 서고 머리는 스크롤 안에 선다', async () => {
    const { getByTestId } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        secondaryAction={{ label: '자세히 보기', onPress: noop }}
        option={<RNText>옵션</RNText>}
      />,
    )

    const scroll = getByTestId('modal-card-scroll')
    expect(within(scroll).getByText('이 키로는 연결할 수 없습니다')).toBeTruthy()
    expect(within(scroll).getByText('옵션')).toBeTruthy()
    expect(within(scroll).queryByText('다시 입력하기')).toBeNull()
    expect(within(scroll).queryByText('자세히 보기')).toBeNull()
  })

  // 아래 칸이 무엇을 다루는지 보여 주는 확인은 배지 없이 제목만 둔다. 빈 원이 남으면 제목이 오른쪽으로 밀린다.
  it('아이콘을 안 주면 배지 자리가 없다', async () => {
    const 프롭 = 기본프롭()
    delete 프롭.icon
    const { queryByTestId, getByText } = await renderOverlay(<NoticeModal {...프롭} />)

    expect(queryByTestId('notice-badge')).toBeNull()
    expect(getByText('이 키로는 연결할 수 없습니다')).toBeTruthy()
  })

  // 나머지 다섯은 선택이다. 안 주면 그 자리가 아예 없어야 한다. 빈 `View` 로 남으면 위아래
  // 간격이 두 번 먹어 덩어리 사이가 벌어진다.
  it('나머지 영역은 안 주면 자리가 없다', async () => {
    const { queryByTestId, queryByText } = await renderOverlay(<NoticeModal {...기본프롭()} />)

    expect(queryByTestId('notice-content')).toBeNull()
    expect(queryByTestId('notice-description')).toBeNull()
    expect(queryByTestId('notice-option')).toBeNull()
    expect(queryByTestId('notice-link')).toBeNull()
    expect(queryByText('자세히 보기')).toBeNull()
  })

  // 설명은 제목보다 작다. 제목이 할 말을 이미 했고 설명은 그 아래 안내라, 둘이 같은 무게로 서면
  // 제목이 눌린다. 세 호출부가 각자 크기를 정하던 자리라 여기서 못박는다.
  it('설명을 주면 제목보다 작게 그린다', async () => {
    const { getByTestId, getByText } = await renderOverlay(
      <NoticeModal {...기본프롭()} description="키 입력 화면으로 이동합니다." />,
    )

    const 설명 = flattenStyle(getByTestId('notice-description').props.style).fontSize
    const 제목 = flattenStyle(getByText('이 키로는 연결할 수 없습니다').props.style).fontSize
    expect(설명).toBe(12)
    expect(제목).toBeGreaterThan(설명 as number)
  })

  // 설명은 머리 줄에서 제목 아래 붙고, 내용과 옵션은 머리 줄 밖에 칸으로 선다. 설명이 칸 사이로 내려가면
  // 무엇에 대한 설명인지가 흐려진다.
  it('설명은 머리 줄에 서고 내용 · 옵션은 그 밖이다', async () => {
    const { getByTestId } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        content={<RNText>v1.0.7</RNText>}
        description="설명"
        option={<RNText>펼침판</RNText>}
      />,
    )

    const 머리 = getByTestId('notice-header')
    expect(within(머리).getByText('설명')).toBeTruthy()
    expect(within(머리).queryByText('v1.0.7')).toBeNull()
    expect(within(머리).queryByText('펼침판')).toBeNull()
  })
})

describe('NoticeModal: 배선', () => {
  it('주 버튼을 누르면 그 핸들러만 불린다', async () => {
    const onPress = jest.fn()
    const onClose = jest.fn()
    const { getByText } = await renderOverlay(
      <NoticeModal {...기본프롭()} action={{ label: '확인', onPress }} onClose={onClose} />,
    )

    await fireEvent.press(getByText('확인'))

    expect(onPress).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('부 버튼을 누르면 그 핸들러만 불린다', async () => {
    const onPress = jest.fn()
    const 부동작 = jest.fn()
    const { getByText } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        action={{ label: '다운로드', onPress }}
        secondaryAction={{ label: '자세히 보기', onPress: 부동작 }}
      />,
    )

    await fireEvent.press(getByText('자세히 보기'))

    expect(부동작).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('링크를 누르면 그 핸들러만 불린다', async () => {
    const onPress = jest.fn()
    const 링크 = jest.fn()
    const { getByText } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        action={{ label: '확인', onPress }}
        link={{ label: '발급 방법 자세히 보기', onPress: 링크 }}
      />,
    )

    await fireEvent.press(getByText('발급 방법 자세히 보기'))

    expect(링크).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  // 글자 버튼이 큰 버튼보다 작아야 두 버튼의 무게가 갈린다(사용자 지적, 업데이트 모달).
  it('부 버튼은 주 버튼보다 작은 글자다', async () => {
    const { getByText } = await renderOverlay(
      <NoticeModal {...기본프롭()} secondaryAction={{ label: '자세히 보기', onPress: noop }} />,
    )

    const 주 = flattenStyle(getByText('다시 입력하기').props.style).fontSize as number
    const 부 = flattenStyle(getByText('자세히 보기').props.style).fontSize as number
    expect(부).toBeLessThan(주)
  })

  // **되돌릴 수 없는 확인에서는 주 버튼이 취소다.** 파괴 동작은 부 버튼에 `danger` 로 내린다.
  // 크기는 다른 글자 버튼과 **같고 글자색만** 갈린다(사용자 지정). 되돌릴 수 없는 것이 취소보다 커
  // 보이면 안 되고, 위험하다는 신호는 색 하나로 충분하다.
  it('danger 부 버튼은 크기가 그대로고 글자색만 error 다', async () => {
    const 위험 = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        action={{ label: '취소', onPress: noop }}
        secondaryAction={{ label: '삭제', onPress: noop, danger: true }}
      />,
    )
    const 평범 = await renderOverlay(
      <NoticeModal {...기본프롭()} secondaryAction={{ label: '자세히 보기', onPress: noop }} />,
    )

    const 삭제 = flattenStyle(위험.getByText('삭제').props.style)
    const 자세히 = flattenStyle(평범.getByText('자세히 보기').props.style)
    expect(삭제.color).toBe(기본테마.errorInk)
    expect(자세히.color).not.toBe(기본테마.errorInk)
    expect(삭제.fontSize).toBe(자세히.fontSize)
  })

  it('두 버튼 다 대기와 비활성을 받는다', async () => {
    const { getByText } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        action={{ label: '취소', onPress: noop, disabled: true }}
        secondaryAction={{ label: '삭제', onPress: noop, danger: true, busy: true, disabled: true }}
      />,
    )

    expect(getByText('취소').parent?.props.accessibilityState).toMatchObject({ disabled: true })
    expect(getByText('삭제').parent?.props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    })
  })

  // 닫을 수 있는가는 `onClose` 하나가 정한다. 못 닫는 잠금은 `onClose` 를 넘기지 않는다.
  it('오버레이를 누르면 onClose 로 간다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(<NoticeModal {...기본프롭()} onClose={onClose} />)

    await fireEvent.press(getByTestId('notice'))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('안드로이드 뒤로가기도 onClose 로 간다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(<NoticeModal {...기본프롭()} onClose={onClose} />)

    await fireEvent(getByTestId('notice-modal'), 'requestClose')

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('NoticeModal: 닫기 X', () => {
  // 닫을 수 있는 모달은 모두 오른쪽 위 X 가 있다. 닫을 수 있는가와 X 를 한 프롭이 정해서, 닫히는데 X 가 없는 모달이 생기지 않는다.
  it('onClose 를 주면 서고, 카드가 굴러도 남게 구르는 칸 밖에 선다', async () => {
    const { getByTestId } = await renderOverlay(<NoticeModal {...기본프롭()} />)

    const 닫기 = getByTestId('notice-close')
    expect(닫기.props.accessibilityLabel ?? 닫기.props['aria-label']).toBe('닫기')
    expect(within(getByTestId('modal-card-scroll')).queryByTestId('notice-close')).toBeNull()
  })

  // 큰 버튼이 `취소` 인 삭제 확인도 같다. 큰 버튼과 X 가 같은 일을 해도 닫는 자리는 모달마다 같아야 한다.
  it('주 버튼이 취소인 삭제 확인에도 선다', async () => {
    const { getByTestId } = await renderOverlay(
      <NoticeModal
        {...기본프롭()}
        title="계정을 삭제할까요?"
        action={{ label: '취소', onPress: noop }}
        secondaryAction={{ label: '계정 삭제', onPress: noop, danger: true }}
      />,
    )

    expect(getByTestId('notice-close')).toBeTruthy()
  })

  // 잠금은 닫으면 앱을 쓸 수 없다. `onClose` 를 안 주면 X 가 없고 바깥 탭 · 뒤로 가기도 닫지 않는다.
  it('onClose 를 안 주면 X 가 없고 오버레이 · 뒤로가기도 닫지 않는다', async () => {
    const 프롭 = 기본프롭()
    delete 프롭.onClose
    const onPress = jest.fn()
    const { getByTestId, queryByTestId } = await renderOverlay(
      <NoticeModal {...프롭} action={{ label: '스토어로 이동', onPress }} />,
    )

    expect(queryByTestId('notice-close')).toBeNull()
    await fireEvent.press(getByTestId('notice'))
    await fireEvent(getByTestId('notice-modal'), 'requestClose')
    expect(onPress).not.toHaveBeenCalled()
    expect(queryByTestId('notice-modal')).toBeTruthy()
  })

  // X 는 바깥 탭 · 뒤로 가기와 같은 길이다. 다른 핸들러를 받으면 세 길이 서로 다른 일을 할 수 있다.
  it('누르면 onClose 만 불린다', async () => {
    const onClose = jest.fn()
    const onPress = jest.fn()
    const { getByTestId } = await renderOverlay(
      <NoticeModal {...기본프롭()} action={{ label: '확인', onPress }} onClose={onClose} />,
    )

    await fireEvent.press(getByTestId('notice-close'))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  // 처리하는 동안 닫히면 그만둔 것처럼 보이지만 하던 일은 끝까지 돈다. 세 길을 함께 막는다.
  it('closeDisabled 면 X · 오버레이 · 뒤로가기가 모두 닫지 않는다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(
      <NoticeModal {...기본프롭()} onClose={onClose} closeDisabled />,
    )

    expect(getByTestId('notice-close').props.accessibilityState).toMatchObject({ disabled: true })
    await fireEvent.press(getByTestId('notice-close'))
    await fireEvent.press(getByTestId('notice'))
    await fireEvent(getByTestId('notice-modal'), 'requestClose')

    expect(onClose).not.toHaveBeenCalled()
  })
})
