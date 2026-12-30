/**
 * 토스트 · 남은 시간 링 · 토스트 스택 organism 의 브라우저 판. 들어오는 움직임과 밀어 닫기는 그리지 않고, 다 들어온 한 장면을 그린다.
 * 남은 시간 링은 줄어드는 움직임 대신 남은 몫에 멈춘 링이다.
 *
 * 스택은 브라우저 판이 그리는 기기(`device.ts`)의 바 몫과 하단 안전영역 위에 선다. `place="top"` 이면 위 안전영역 아래에 선다. 앱은 시트 ·
 * 가운데 창 · 입력 카드가 열려 있을 때 그 자리에 그린다. 브라우저 판은 무엇이 열려 있는지 읽지 않고 받은 자리에 그린다
 */
import { useToastStore, type ToastItem } from '@maple-routine/core/features/toast/store'
import { boxShadowOf, DROPDOWN_SHADOW } from '@maple-routine/core/lib/shadow'

import type { TimerRingProps } from '../../../src/components/organisms/Toast/TimerRing'
import type { ToastProps } from '../../../src/components/organisms/Toast/Toast'
import type { ToastList as AppToastList, ToastStackProps } from '../../../src/components/organisms/Toast/ToastStack'
import { RING_CIRCUMFERENCE, RING_RADIUS, RING_SIZE, RING_STROKE, STACK_GAP, TOP_GAP } from '../../../src/components/organisms/Toast/toast-metrics'
import { TOAST_ICON_CLASSES, TOAST_ICONS, TOAST_TONE_CLASSES } from '../../../src/components/organisms/Toast/toast-tone'
import { resolveBottomBarSpace } from '../../../src/lib/bottom-bar-metrics'
import { DESIGN_BAR_EDGE, DESIGN_BOTTOM_SAFE_AREA_PX, DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { RefreshCwIcon, XIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/**
 * 앱의 props 에 남은 몫(0~1)을 더한 것. 카드가 줄어드는 도중의 링을 그릴 때 쓰고, 안 주면 막 뜬 토스트의 꽉 찬 링이다
 */
type BrowserTimerRingProps = TimerRingProps & { readonly remaining?: number }

/**
 * 닫기 버튼을 두르는 남은 시간 링. 12시에서 시작하고 색은 `className` 의 글자색이다
 * @example <TimerRing durationMs={2500} className="text-info-ink" />
 */
export function TimerRing(props: BrowserTimerRingProps): React.JSX.Element {
  const remaining = props.remaining ?? 1
  return (
    <svg
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      className={props.className}
      // SVG 원의 경로는 3시에서 시작한다
      style={{ display: 'block', transform: 'rotate(270deg)' }}
    >
      <circle
        cx={RING_SIZE / 2}
        cy={RING_SIZE / 2}
        r={RING_RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth={RING_STROKE}
        strokeLinecap="round"
        strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
        strokeDashoffset={RING_CIRCUMFERENCE * (1 - remaining)}
      />
    </svg>
  )
}

/**
 * 토스트 한 장. 아이콘 · 문구 · 액션 · 닫기와, 스스로 사라지는 토스트의 남은 시간 링
 * @example <Toast toast={toast} onDismiss={() => dismiss(toast.id)} />
 */
export function Toast(props: ToastProps): React.JSX.Element {
  const { toast, onDismiss } = props
  const { definition } = useThemeAppearance()
  const Icon = TOAST_ICONS[toast.variant]
  const ActionIcon = toast.action?.icon ?? RefreshCwIcon
  return (
    <View testID="toast" role={toast.variant === 'error' ? 'alert' : 'status'}>
      <View
        className={`flex-row items-center gap-2 rounded-[14px] px-2.5 py-2 ${TOAST_TONE_CLASSES[toast.variant]}`}
        style={{ boxShadow: boxShadowOf(definition.shadowColor, DROPDOWN_SHADOW) }}
      >
        <Icon className={`h-4 w-4 shrink-0 ${TOAST_ICON_CLASSES[toast.variant]}`} strokeWidth={2} aria-hidden />
        <Text numberOfLines={1} className={`min-w-0 flex-1 text-sm font-semibold ${toast.variant === 'error' ? 'text-error-ink' : 'text-text'}`}>
          {toast.message}
        </Text>

        {toast.action !== undefined && (
          <Pressable
            role="button"
            aria-label={toast.action.label}
            onPress={() => {
              toast.action?.onClick()
              onDismiss()
            }}
            className="h-6 w-6 shrink-0 items-center justify-center"
          >
            <ActionIcon className="h-3.5 w-3.5 text-primary-ink" strokeWidth={2} aria-hidden />
          </Pressable>
        )}

        <Pressable role="button" aria-label="닫기" onPress={onDismiss} className="h-6 w-6 shrink-0 items-center justify-center">
          {toast.duration !== null && (
            <View testID="toast-timer" pointerEvents="none" className="absolute inset-0">
              <TimerRing durationMs={toast.duration} className={TOAST_ICON_CLASSES[toast.variant]} />
            </View>
          )}
          <XIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden />
        </Pressable>
      </View>
    </View>
  )
}

/**
 * 앱의 props 에 처음 그릴 토스트 목록을 더한 것. 카드가 토스트가 쌓인 장면을 그릴 때 쓰고, 안 주면 앱처럼 토스트 스토어의 목록이다
 */
type BrowserToastStackProps = ToastStackProps & { readonly toasts?: readonly ToastItem[] }

/**
 * 가장 가까운 자리 잡은 상자 바닥에서 하단 바 위로, `place="top"` 이면 상자 위에서 위 안전영역 아래로 토스트를 쌓는 층
 * @example <ToastStack />
 * @example <ToastStack place="top" toasts={[failed]} />
 */
export function ToastStack(props: BrowserToastStackProps): React.JSX.Element | null {
  const store = useToastStore()
  const toasts = props.toasts ?? store.toasts
  if (toasts.length === 0) return null
  return <ToastList toasts={toasts} place={props.place} hasTabBar={props.hasTabBar} onDismiss={store.dismiss} />
}

/**
 * 받은 토스트 목록을 그 위치에 쌓는 부분
 * @example <ToastList toasts={toasts} onDismiss={dismiss} />
 */
export function ToastList(props: Parameters<typeof AppToastList>[0]): React.JSX.Element {
  const hasTabBar = props.hasTabBar ?? true
  // 하단 바 몫
  const barSpacePx = resolveBottomBarSpace(useDesignLayout(), DESIGN_BAR_EDGE).spacePx
  return (
    <View
      testID="toast-stack"
      className="absolute left-0 right-0 gap-2 px-4"
      style={
        props.place === 'top'
          ? { top: DESIGN_TOP_SAFE_AREA_PX + TOP_GAP }
          : { bottom: (hasTabBar ? barSpacePx : 0) + DESIGN_BOTTOM_SAFE_AREA_PX + STACK_GAP }
      }
    >
      {props.toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={() => props.onDismiss(toast.id)} />
      ))}
    </View>
  )
}
