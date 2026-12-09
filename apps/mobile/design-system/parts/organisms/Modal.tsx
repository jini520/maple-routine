/**
 * 가운데 모달 organism 의 브라우저 판. 앱의 RN `Modal` 창 자리에, 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는 층을 깔고 그 위에
 * 스크림과 패널을 그린다. 브라우저에는 안전영역과 오른쪽 레일이 없어 층의 위아래 끝이 한계다.
 *
 * 패널 안의 구르는 칸은 넘치는 몫만 구른다. 가려진 쪽 끝의 페이드는 그리지 않는다. 카드의 장면은 패널이 넘치지 않는 높이로 잡기 때문이다
 */
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'

import { MODAL_TOP_GAP_PX, resolveModalMaxHeight } from '../../../src/lib/modal-max-height'
import type { Modal as AppModal, ModalProps, ModalSurface as AppModalSurface } from '../../../src/components/organisms/Modal/Modal'
import { buildSheetScopeVariables } from '../../../src/theme/theme-vars'
import { DESIGN_INSETS } from '../../device'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { XIcon } from '../atoms/Icon'

/** 패널의 앱 props. 앱은 두 패널을 `Modal.Card` · `Modal.Panel` 로만 내보낸다 */
type ModalCardProps = Parameters<(typeof AppModal)['Card']>[0]
type ModalPanelProps = Parameters<(typeof AppModal)['Panel']>[0]

/** 안쪽을 누른 것이 바깥 층으로 올라가 모달이 닫히지 않게 막는 처리. 앱의 패널이 터치를 가져가는 자리 */
function claimClick(event: MouseEvent): void {
  event.stopPropagation()
}

/** 패널이 가질 수 있는 높이. 층이 자기 높이와 정렬에서 내려 준다 */
const MaxHeightContext = createContext<number | undefined>(undefined)

/** 상한 안에서 넘치는 몫만 구르는 칸 */
function CapScroll(props: { children: ReactNode; testId: string }): React.JSX.Element {
  return (
    <View testID={props.testId} style={{ flexShrink: 1, minHeight: 0, overflowY: 'auto' }}>
      {props.children}
    </View>
  )
}

/**
 * 가운데 모달의 패널 껍데기. 테두리 없이 바탕색 차이로만 스크림과 갈린다. 다크에서 한 칸 올린 표면 계열은 앱의 `buildSheetScopeVariables` 를
 * 고른 테마로 불러 바깥 상자의 CSS 변수로 준다
 * @example <ModalSurface maxWidth="max-w-full" padding="p-4">{children}</ModalSurface>
 */
export function ModalSurface(props: Parameters<typeof AppModalSurface>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const close = props.close
  return (
    <View style={buildSheetScopeVariables(definition) as CSSProperties} className={`w-full ${props.maxWidth ?? 'max-w-sm'}`}>
      <div
        data-testid={props.testID}
        onClick={props.claimsTouch === true ? claimClick : undefined}
        className={`rn-view rounded-[14px] bg-surface ${props.padding ?? 'p-6'}`}
        style={{ maxHeight: props.maxHeight }}
      >
        {props.children}
        {close !== undefined && (
          <Pressable
            testID={close.testID}
            role="button"
            aria-label="닫기"
            onPress={close.onPress}
            disabled={close.disabled}
            className={`absolute right-2 top-2 h-11 w-11 items-center justify-center${close.disabled === true ? ' opacity-50' : ''}`}
          >
            <XIcon className="h-5 w-5 text-text-muted" aria-hidden />
          </Pressable>
        )}
      </div>
    </View>
  )
}

/** 모달 대부분이 쓰는 패널. 내용은 상한 안에서 구르고 버튼 줄은 바닥에 고정된다 */
function ModalCard(props: ModalCardProps): React.JSX.Element {
  const maxHeight = useContext(MaxHeightContext)
  return (
    <ModalSurface testID="modal-card" claimsTouch maxWidth={props.maxWidth} maxHeight={maxHeight} close={props.close}>
      <CapScroll testId="modal-card-scroll">{props.children}</CapScroll>
      {props.footer}
    </ModalSurface>
  )
}

/** 껍데기 없이 위치만 잡는 패널. 판의 색은 자식이 `ModalSurface` 와 같게 직접 칠한다 */
function ModalPanel(props: ModalPanelProps): React.JSX.Element {
  const maxHeight = useContext(MaxHeightContext)
  return (
    <div
      data-testid="modal-panel"
      onClick={claimClick}
      className={`rn-view w-full ${props.maxWidth ?? 'max-w-sm'}`}
      style={{ maxHeight }}
    >
      <CapScroll testId="modal-panel-scroll">{props.children}</CapScroll>
    </div>
  )
}

/**
 * 장면 상자를 덮는 모달 층. 스크림을 누르면 `onClose` 를 부르고, 패널 안을 누른 것은 층으로 올라가지 않는다
 * @example <Modal onClose={close} align="center"><Modal.Card>{children}</Modal.Card></Modal>
 */
export function Modal(props: ModalProps): React.JSX.Element {
  const align = props.align ?? 'top'
  const layer = useRef<HTMLDivElement>(null)
  // 층의 높이. 앱의 창 높이 자리다. 카드를 HTML 로 그리는 node 에서는 재지 못해 상한이 없다
  const [height, setHeight] = useState<number | null>(null)
  useEffect(() => {
    const node = layer.current
    if (node === null) return
    const observer = new ResizeObserver(() => setHeight(node.clientHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const maxHeight = height === null ? undefined : resolveModalMaxHeight({ windowHeightPx: height, insetTopPx: DESIGN_INSETS.top, insetBottomPx: DESIGN_INSETS.bottom, align })

  return (
    <div
      ref={layer}
      data-testid={props.testId === undefined ? undefined : `${props.testId}-modal`}
      className="rn-view"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Pressable
        testID={props.testId}
        onPress={props.onClose}
        className={`flex-1 items-center bg-scrim px-4 ${align === 'center' ? 'justify-center' : ''}`}
        style={align === 'center' ? undefined : { paddingTop: MODAL_TOP_GAP_PX }}
      >
        <MaxHeightContext.Provider value={maxHeight}>{props.children}</MaxHeightContext.Provider>
      </Pressable>
    </div>
  )
}

Modal.Card = ModalCard
Modal.Panel = ModalPanel
