'use client'

import { useToastStore, type ToastItem, type ToastVariant } from '@maple-routine/core/features/toast/store'
import { AlertCircle, CheckCircle2, Info, RefreshCw, type LucideIcon } from 'lucide-react'

import { IconButton } from '../atoms/IconButton'

const VARIANTS: Record<ToastVariant, { readonly icon: LucideIcon; readonly box: string; readonly iconClass: string; readonly textClass: string }> = {
  success: { icon: CheckCircle2, box: 'bg-success-soft', iconClass: 'text-success', textClass: 'text-text' },
  error: { icon: AlertCircle, box: 'bg-rise-soft', iconClass: 'text-rise', textClass: 'text-rise' },
  info: { icon: Info, box: 'bg-fall-soft', iconClass: 'text-fall', textClass: 'text-text' },
}

/**
 * 페이지 아래 가운데에 쌓이는 토스트 묶음. 무엇을 띄우고 언제 지우는지는 core 의 `useToastStore` 가 정한다.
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
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={() => onDismiss(toast.id)} />
      ))}
    </div>
  )
}

function Toast({ toast, onDismiss }: { readonly toast: ToastItem; readonly onDismiss: () => void }) {
  const variant = VARIANTS[toast.variant]
  const Icon = variant.icon
  const ActionIcon = toast.action?.icon ?? RefreshCw
  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex max-w-[480px] items-center gap-2 rounded-[14px] py-2 pr-1.5 pl-2.5 shadow-[0_4px_8px_rgba(0,0,0,0.12)] ${variant.box}`}
    >
      <Icon size={16} strokeWidth={2} className={`shrink-0 ${variant.iconClass}`} aria-hidden="true" />
      <p className={`min-w-0 flex-1 truncate text-sm font-bold ${variant.textClass}`}>{toast.message}</p>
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
