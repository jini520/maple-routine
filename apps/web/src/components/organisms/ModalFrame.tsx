'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

/** 창 폭. 내용이 몇 열인지로 셋 가운데 하나를 고른다 */
export type WebModalWidth = 400 | 480 | 720

const WIDTH_CLASS: Record<WebModalWidth, string> = {
  400: 'w-[400px]',
  480: 'w-[480px]',
  720: 'w-[720px]',
}

/** 열린 창의 차례. Esc 는 맨 위 창 하나만 닫는다. 창 위에 창(FAQ 등)을 열었을 때 둘이 함께 닫히지 않게 하려는 것이다 */
const openFrames: string[] = []

/**
 * 가운데 창의 바탕. 어두운 막 · 창의 폭 · 둥근 판만 들고, 머리와 내용은 부르는 쪽이 채운다.
 *
 * `onClose` 를 주면 창 밖 누르기와 Esc 로 닫는다. 주지 않는 창은 잠금이나 골라야 지나가는 창이라 닫히지 않는다. 열려 있는 동안
 * 페이지는 스크롤하지 않는다. 창 안을 굴리다 끝에 닿으면 뒤 페이지가 따라 움직이기 때문이다.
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
  children,
}: {
  readonly width: WebModalWidth
  /** 창의 이름. 제목 요소가 있으면 `labelledBy` 로 그 id 를 준다 */
  readonly label?: string
  readonly labelledBy?: string
  readonly onClose?: () => void
  /** 판의 모서리 · 여백 · 높이 · 배치. 기본은 모서리 28 · 사방 22 */
  readonly className?: string
  readonly children: ReactNode
}) {
  const frameId = useId()
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    openFrames.push(frameId)
    return () => {
      openFrames.splice(openFrames.indexOf(frameId), 1)
    }
  }, [frameId])

  useEffect(() => {
    if (onClose === undefined) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openFrames.at(-1) === frameId) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, frameId])

  useEffect(() => {
    // 연 자리로 초점을 돌려 둔다. 닫은 뒤 키보드 사용자가 페이지 처음으로 튀지 않게 한다.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    dialog.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      opener?.focus()
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50"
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
        className={`relative flex max-h-[82dvh] flex-col bg-panel outline-none ${WIDTH_CLASS[width]} ${className}`}
      >
        {children}
      </div>
    </div>
  )
}
