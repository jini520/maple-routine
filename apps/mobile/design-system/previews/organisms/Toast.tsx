import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { formatScheduleSyncError } from '@maple-routine/core/features/schedule-sync/format'
import { SAVE_FAILED } from '@maple-routine/core/features/manual-save/copy'
import { TOAST_DURATIONS, type ToastItem } from '@maple-routine/core/features/toast/store'

import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { TimerRing, Toast, ToastStack } from '../../parts/organisms/Toast'

/** 앱이 띄우는 문구로 만든 세 변형. 실패는 동기화 실패 토스트처럼 `다시 시도` 액션이 붙는다 */
const SUCCESS: ToastItem = { id: 'toast-success', variant: 'success', message: '결과를 저장했어요', duration: TOAST_DURATIONS.success }
const ERROR: ToastItem = {
  id: 'toast-error',
  variant: 'error',
  message: formatScheduleSyncError({ kind: 'network' }),
  duration: TOAST_DURATIONS.error,
  action: { label: '다시 시도', onClick: noop },
}
/** 시트 · 창을 연 채 저장이 실패했을 때의 토스트. 닫을 때까지 남는다 */
const SAVE_ERROR: ToastItem = { id: 'toast-save-failed', variant: 'error', message: SAVE_FAILED, duration: null }
const INFO: ToastItem = { id: 'toast-info', variant: 'info', message: `주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`, duration: TOAST_DURATIONS.info }

/** 스택이 서는 장면 상자. 휴대폰 폭이고, 스택은 바닥에서 하단 바 몫과 하단 안전영역 위에 선다 */
const SCENE = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 220 }
/** 토스트 한 장의 폭. Figma 토스트와 같다 */
const TOAST_WIDTH = 358
/** 링이 줄어드는 차례로 보이는 남은 몫 */
const REMAINING = [1, 2 / 3, 1 / 3] as const

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

export const cards: Cards = {
  Toast: {
    height: 810,
    width: cardWidth(SCENE.width),
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Label>Toast · success · error · info</Label>
          <div className="flex flex-col gap-3" style={{ width: TOAST_WIDTH }}>
            {[SUCCESS, ERROR, INFO].map((toast) => (
              <Toast key={toast.id} toast={toast} onDismiss={noop} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>TimerRing</Label>
          <div className="flex flex-row gap-3">
            {REMAINING.map((remaining) => (
              <TimerRing key={remaining} durationMs={TOAST_DURATIONS.info} className="text-info-ink" remaining={remaining} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>ToastStack</Label>
          <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
            <ToastStack toasts={[SUCCESS, INFO]} />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>ToastStack · place top(시트 · 가운데 창 · 입력 카드가 열려 있을 때)</Label>
          <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
            <ToastStack place="top" toasts={[SAVE_ERROR]} />
          </div>
        </div>
      </div>
    ),
  },
}
