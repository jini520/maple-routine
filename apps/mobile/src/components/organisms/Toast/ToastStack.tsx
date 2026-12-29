/**
 * 토스트 스택. 스토어의 목록을 아래에서부터 쌓아 그린다.
 *
 * 스택은 하나이고 자리가 셋이다. 하단 바 위(`bar`), 화면 위쪽(`top`), 가운데 창 안의 위쪽(`top` + `modal`). 자리마다 이 부품을
 * 하나씩 두고, 지금 열려 있는 것에 맞는 한 곳만 그린다. 시트나 입력 카드가 열려 있으면 `top`, 가운데 창이 열려 있으면 맨 위 창의
 * 안이다. 하단 바 위의 토스트는 시트 · 키보드에 가려지고, 창 밖의 토스트는 창을 덮지 못한다.
 */
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { useToastStore, type ToastItem } from '@maple-routine/core/features/toast/store'

import { useBarBottomEdge } from '../../../hooks/useBarBottomEdge'
import { resolveBottomBarSpace } from '../../../lib/bottom-bar-metrics'
import { useOpenOverlays } from '../../../lib/open-overlays'
import { useBottomSafeAreaPx } from '../../../lib/safe-area'
import { useScreenLayout } from '../../../lib/screen-layout'
import { Toast } from './Toast'
import { STACK_GAP, TOP_GAP } from './toast-metrics'

export interface ToastStackProps {
  /** 하단 탭바가 떠 있는 화면인지. 기본 true. */
  hasTabBar?: boolean
  /** 이 스택의 자리. 기본 `bar` */
  place?: 'bar' | 'top'
  /** 이 스택을 품은 가운데 창의 표. 그 창이 맨 위일 때만 그린다 */
  modal?: object
}

export function ToastStack(props: ToastStackProps): React.JSX.Element | null {
  const place = props.place ?? 'bar'
  const open = useOpenOverlays()
  const cardOpen = useInputCardStore((state) => state.request !== null)
  const { toasts, dismiss } = useToastStore()

  /** 지금 그릴 자리. 가운데 창이 열려 있으면 그 창의 표다 */
  const drawing = open.topModal ?? (open.sheet || cardOpen ? 'top' : 'bar')
  if (drawing !== (props.modal ?? place) || toasts.length === 0) return null

  return <ToastList toasts={toasts} place={place} hasTabBar={props.hasTabBar} onDismiss={dismiss} />
}

/** 토스트 목록을 그리는 부분. 튜토리얼의 데모 화면이 스토어 없이 그린다 */
export function ToastList(
  props: Pick<ToastStackProps, 'hasTabBar' | 'place'> & { toasts: readonly ToastItem[]; onDismiss: (id: string) => void },
): React.JSX.Element {
  const hasTabBar = props.hasTabBar ?? true
  // 상태바를 안 가리는 값이라 인셋 그대로다. 화면 상단의 리듬에 쓰는 하한 깔린 값이 아니다.
  const insets = useSafeAreaInsets()
  // **인셋이 아니라 하한이 깔린 값이다**. 토스트는 바 **위에** 쌓이므로 바와
  // 같은 자리에서 출발해야 한다. 여기만 인셋으로 두면 안드로이드 제스처 기기에서 바는 34 에
  // 뜨는데 토스트는 15 + 바 높이에 서서 캡슐 안으로 7px 들어간다.
  const bottomSafeAreaPx = useBottomSafeAreaPx()
  // 바 높이는 창 폭에 따라 바뀌고 3버튼 내비게이션 바 위에서는 더 뜬다. 바와 같은 함수를 봐야 토스트가 바에 겹치지 않는다.
  // 오른쪽 레일 화면은 바가 옆에 서서 몫이 0 이고, 토스트는 콘텐츠 폭 안에 선다.
  const layout = useScreenLayout()
  const barSpacePx = resolveBottomBarSpace(layout, useBarBottomEdge()).spacePx

  return (
    <View
      testID="toast-stack"
      pointerEvents="box-none"
      className="absolute left-0 gap-2 px-4"
      style={
        props.place === 'top'
          ? { right: layout.railWidthPx, top: insets.top + TOP_GAP }
          : { right: layout.railWidthPx, bottom: (hasTabBar ? barSpacePx : 0) + bottomSafeAreaPx + STACK_GAP }
      }
    >
      {props.toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={() => props.onDismiss(toast.id)} />
      ))}
    </View>
  )
}
