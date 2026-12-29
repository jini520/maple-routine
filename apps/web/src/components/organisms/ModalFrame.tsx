'use client'

import { holdTutorial } from '@maple-routine/core/features/tutorial/store'
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useInDemo } from '../../lib/demo-stage'

/** 창 폭. 내용이 몇 열인지로 셋 가운데 하나를 고른다 */
export type WebModalWidth = 400 | 480 | 720

const WIDTH_CLASS: Record<WebModalWidth, string> = {
  400: 'w-[400px]',
  480: 'w-[480px]',
  720: 'w-[720px]',
}

/** 튜토리얼의 데모 화면은 종료 줄(36) 아래에서 시작한다. 창의 막은 그 줄까지 덮어야 줄만 밝게 남지 않는다 */
export const DEMO_SCRIM_TOP = '-top-9'

/** 열린 창의 차례. Esc 는 맨 위 창 하나만 닫는다. 창 위에 창(FAQ 등)을 열었을 때 둘이 함께 닫히지 않게 하려는 것이다 */
const openFrames: string[] = []

/** 창이 하나라도 열려 있는 동안 `<html>` 에 거는 속성. `globals.css` 가 이 속성으로 뒤 페이지의 스크롤을 잠근다 */
export const MODAL_OPEN_ATTRIBUTE = 'data-modal-open'

/** 스크롤을 잠가 사라진 페이지 스크롤 막대의 폭. 잠긴 동안 본문과 오른쪽 끝이나 가운데에 붙는 고정 판이 그만큼 오른쪽을 비운다 */
export const SCROLLBAR_GAP_PROPERTY = '--scrollbar-gap'

/**
 * 화면을 덮는 판 하나가 열려 있는 동안의 일. 뒤 페이지의 스크롤을 잠그고, `onClose` 가 있으면 맨 위 판일 때 Esc 로 닫고, 판에 초점을
 * 옮겼다가 닫으면 연 자리로 돌린다. 열려 있는 동안 맨 위 판 밖으로 나간 초점은 데려온다. 가운데 창 · 메뉴 서랍 · 드롭 연출 · 튜토리얼 층이 함께
 * 쓴다. 판 위에 판을 열었을 때 Esc 가 둘을 함께 닫지 않게 차례를 하나로 둔다.
 *
 * 튜토리얼의 데모 화면 안에 그린 판은 아무 일도 하지 않는다.
 *
 * @param panel 열릴 때 초점을 받을 판
 * @param holdsTutorial 판이 열려 있는 동안 튜토리얼을 감추는가
 */
export function useModalLayer(onClose: (() => void) | undefined, panel: RefObject<HTMLElement | null>, holdsTutorial = true): void {
  const frameId = useId()
  const inDemo = useInDemo()

  useEffect(() => (inDemo || !holdsTutorial ? undefined : holdTutorial()), [inDemo, holdsTutorial])

  // 그리기 전에 잠근다. 그린 뒤에 잠그면 막대가 사라져 넓어진 화면의 가운데로 이 창이 한 번 옮겨 간다.
  useLayoutEffect(() => {
    if (inDemo) return
    const root = document.documentElement
    if (openFrames.length === 0) {
      // 막대는 첫 창이 잠글 때 사라지므로 그 전에만 잰다.
      root.style.setProperty(SCROLLBAR_GAP_PROPERTY, `${window.innerWidth - root.clientWidth}px`)
      root.setAttribute(MODAL_OPEN_ATTRIBUTE, '')
    }
    openFrames.push(frameId)
    return () => {
      openFrames.splice(openFrames.indexOf(frameId), 1)
      if (openFrames.length > 0) return
      root.removeAttribute(MODAL_OPEN_ATTRIBUTE)
      root.style.removeProperty(SCROLLBAR_GAP_PROPERTY)
    }
  }, [inDemo, frameId])

  useEffect(() => {
    if (inDemo || onClose === undefined) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openFrames.at(-1) === frameId) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [inDemo, onClose, frameId])

  useEffect(() => {
    if (inDemo) return
    // 연 자리로 초점을 돌려 둔다. 닫은 뒤 키보드 사용자가 페이지 처음으로 튀지 않게 한다.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    // 나간 채로 두면 Tab 과 Enter 로 판에 가려진 버튼이 눌린다.
    const keepInside = (event: FocusEvent) => {
      const frame = panel.current
      if (openFrames.at(-1) === frameId && frame !== null && !frame.contains(event.target as Node)) frame.focus()
    }
    document.addEventListener('focusin', keepInside)
    return () => {
      document.removeEventListener('focusin', keepInside)
      // 다른 판이 이미 초점을 받았으면 그대로 둔다.
      if (document.activeElement === document.body) opener?.focus()
    }
  }, [inDemo, panel, frameId])
}

/**
 * 가운데 창의 바탕. 어두운 막 · 창의 폭 · 둥근 판만 들고, 머리와 내용은 부르는 쪽이 채운다.
 *
 * `onClose` 를 주면 창 밖 누르기와 Esc 로 닫는다. 주지 않는 창은 잠금이나 골라야 지나가는 창이라 닫히지 않는다. 열려 있는 동안
 * 페이지는 스크롤하지 않는다. 창 안을 굴리다 끝에 닿으면 뒤 페이지가 따라 움직이기 때문이다. 화면이 좁으면 양옆 16 을 남기고 줄어든다.
 *
 * `phonePage` 를 주면 좁은 폭에서 어두운 막과 둥근 판 없이 화면 전체를 덮는 페이지로 선다. 로그인 · 온보딩처럼 앱에서 한 화면인 것이다.
 * 그때 판의 클래스는 `className` 대신 `pageClassName` 이다.
 *
 * @example
 * <ModalFrame width={400} label="서버 점검 중입니다">…</ModalFrame>
 */
export function ModalFrame({
  width,
  label,
  labelledBy,
  onClose,
  className = 'rounded-[28px] p-[22px]',
  phonePage = false,
  pageClassName = '',
  holdsTutorial,
  children,
}: {
  readonly width: WebModalWidth
  /** 창의 이름. 제목 요소가 있으면 `labelledBy` 로 그 id 를 준다 */
  readonly label?: string
  readonly labelledBy?: string
  readonly onClose?: () => void
  /** 판의 모서리 · 여백 · 높이 · 배치. 기본은 모서리 28 · 사방 22 */
  readonly className?: string
  /** 좁은 폭에서 화면 전체를 덮는 페이지로 서는가 */
  readonly phonePage?: boolean
  /** 페이지일 때 판의 배치. 여백과 바탕은 페이지가 정한다 */
  readonly pageClassName?: string
  /** 창이 서 있는 동안 튜토리얼을 감추는가. 열리면서 튜토리얼이 뜨는 창만 `false` 를 준다. 기본 `true` */
  readonly holdsTutorial?: boolean
  readonly children: ReactNode
}) {
  const dialog = useRef<HTMLDivElement>(null)
  const inDemo = useInDemo()
  useModalLayer(onClose, dialog, holdsTutorial)
  const page = useFrame() === 'phone' && phonePage

  if (page) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-bg">
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label={labelledBy === undefined ? label : undefined}
          aria-labelledby={labelledBy}
          tabIndex={-1}
          className={`flex min-h-0 flex-1 flex-col px-4 pt-3 pb-6 outline-none ${pageClassName}`}
        >
          {children}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-50 flex items-center justify-center bg-scrim/50 ${inDemo ? DEMO_SCRIM_TOP : 'top-0'}`}
      onMouseDown={(event) => {
        // 창 안에서 누르고 밖에서 뗀 끌기로 닫히지 않게 누른 자리로 가른다.
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy === undefined ? label : undefined}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`relative flex max-h-[82dvh] max-w-[calc(100%-32px)] flex-col bg-panel outline-none ${WIDTH_CLASS[width]} ${className}`}
      >
        {children}
      </div>
    </div>
  )
}
