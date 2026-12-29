'use client'

import { useToastStore, type ToastItem, type ToastVariant } from '@maple-routine/core/features/toast/store'
import { AlertCircle, CheckCircle2, Info, RefreshCw, type LucideIcon } from 'lucide-react'

import { IconButton } from '../atoms/IconButton'

const VARIANTS: Record<ToastVariant, { readonly icon: LucideIcon; readonly badge: string }> = {
  success: { icon: CheckCircle2, badge: 'bg-success-soft text-success' },
  error: { icon: AlertCircle, badge: 'bg-rise-soft text-rise' },
  info: { icon: Info, badge: 'bg-fall-soft text-fall' },
}

/**
 * 화면 위 가운데에 쌓이는 토스트 묶음. 무엇을 띄우고 언제 지우는지는 core 의 `useToastStore` 가 정한다.
 *
 * 새 토스트는 아래에 붙는다. 위에 끼우면 이미 읽던 토스트가 밀려 내려간다.
 *
 * 창(`ModalFrame` 의 `z-50`)보다 위에 선다. 로그인 창에서 키 확인에 실패한 것처럼 창 안의 일이 알리는 말이 창에 가리면 안 된다.
 *
 * @example
 * <ToastStack />
 */
export function ToastStack() {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)
  return <ToastList toasts={toasts} onDismiss={dismiss} />
}

/** 토스트 목록을 그리는 부분. 스토어 없이 그려 보려고 나눴다 */
export function ToastList({ toasts, onDismiss }: { readonly toasts: readonly ToastItem[]; readonly onDismiss: (id: string) => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 pr-[calc(1rem+var(--scrollbar-gap))] pl-4">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={() => onDismiss(toast.id)} />
      ))}
    </div>
  )
}

/** 팝오버와 같은 판 · 그림자에 상태마다 색이 다른 아이콘 원을 단 토스트 한 장 */
function Toast({ toast, onDismiss }: { readonly toast: ToastItem; readonly onDismiss: () => void }) {
  const variant = VARIANTS[toast.variant]
  const Icon = variant.icon
  const ActionIcon = toast.action?.icon ?? RefreshCw
  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex max-w-[480px] min-w-[min(320px,100%)] items-center gap-2.5 rounded-[14px] bg-popover py-2 pr-1.5 pl-2 shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
    >
      <span aria-hidden="true" className={`flex size-7 shrink-0 items-center justify-center rounded-full ${variant.badge}`}>
        <Icon size={16} strokeWidth={2} />
      </span>
      <p className="min-w-0 flex-1 break-keep text-sm font-semibold text-text">{toast.message}</p>
      {toast.action === undefined ? null : (
        <button
          type="button"
          aria-label={toast.action.label}
          onClick={() => {
            toast.action?.onClick()
            onDismiss()
          }}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-accent-ink hover:bg-field"
        >
          <ActionIcon size={14} />
        </button>
      )}
      <IconButton label="닫기" icon="x" onClick={onDismiss} />
    </div>
  )
}
