/**
 * 토스트 변형마다의 아이콘 · 바탕 · 아이콘 색. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값
 *
 * 톤 배경은 `*-tint` 토큰이다. Tailwind 투명도 접미사(`bg-secondary/10`)를 쓰면 투명과 섞여 배경이 거의 안 보인다.
 */
import type { ToastVariant } from '@maple-routine/core/features/toast/store'

import { AlertCircleIcon, CheckCircle2Icon, InfoIcon } from '../../atoms/Icon'

export const TOAST_ICONS: Record<ToastVariant, typeof CheckCircle2Icon> = {
  success: CheckCircle2Icon,
  error: AlertCircleIcon,
  info: InfoIcon,
}

export const TOAST_TONE_CLASSES: Record<ToastVariant, string> = {
  success: 'bg-secondary-tint',
  error: 'bg-error-tint',
  info: 'bg-info-tint',
}

/** 아이콘과 남은 시간 링의 색 */
export const TOAST_ICON_CLASSES: Record<ToastVariant, string> = {
  success: 'text-secondary-ink',
  error: 'text-error-ink',
  info: 'text-info-ink',
}
