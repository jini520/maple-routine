'use client'

import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** 창 폭. 내용이 몇 열인지로 셋 가운데 하나를 고른다 */
export type WebModalWidth = 400 | 480 | 720

const WIDTH_CLASS: Record<WebModalWidth, string> = {
  400: 'w-[400px]',
  480: 'w-[480px]',
  720: 'w-[720px]',
}

/**
 * 가운데 모달. 제목 · 오른쪽 위 닫기 X · 내용이고, X · 창 밖 누르기 · Esc 로 닫는다.
 *
 * 창은 화면 높이의 82% 를 넘지 않고, 넘치는 내용은 창 안에서 스크롤한다. 스크롤 막대는 오른쪽 여백에 선다. 열려 있는 동안
 * 페이지는 스크롤하지 않는다. 창 안을 굴리다 끝에 닿으면 뒤 페이지가 따라 움직이기 때문이다.
 *
 * @example
 * <WebModal title="NOTICE" width={720} onClose={close}>…</WebModal>
 */
export function WebModal({
  title,
  width,
  onClose,
  children,
}: {
  readonly title: string
  readonly width: WebModalWidth
  readonly onClose: () => void
  readonly children: ReactNode
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-[82dvh] flex-col gap-[19px] rounded-[28px] bg-panel p-[22px] outline-none ${WIDTH_CLASS[width]}`}
      >
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            {title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-field"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="-mr-4 min-h-0 overflow-y-auto pr-4">{children}</div>
      </div>
    </div>
  )
}
