import { useToastStore, type ToastItem } from '@maple-routine/core/features/toast/store'
import { gameRules } from '@maple-routine/core/lib/game-rules'

import { ToastList, ToastStack } from '../../../src/components/organisms/ToastStack'
import type { Cards } from '../../card'

const noop = () => undefined

/** Figma 의 토스트 넷. 성공 · 실패 · 안내와 다시 시도가 붙은 실패이고, 문구는 앱이 띄우는 그대로다 */
const TOASTS: ToastItem[] = [
  { id: 'success', variant: 'success', message: 'API 키를 확인했어요', duration: null },
  { id: 'error', variant: 'error', message: '넥슨 로그인에 실패했습니다', duration: null },
  { id: 'info', variant: 'info', message: `주간 ${gameRules().weeklyBossSelectionLimit}개를 모두 선택했어요`, duration: null },
  { id: 'retry', variant: 'error', message: '이 기간을 불러오지 못했습니다', duration: null, action: { label: '다시 시도', onClick: noop } },
]

export const cards = {
  ToastStack: {
    height: 160,
    render: () => {
      // 묶음은 store 의 토스트를 그린다. 카드 문서마다 store 가 따로라 다른 카드에는 닿지 않는다
      useToastStore.setState({ toasts: TOASTS.slice(0, 2) })
      return <ToastStack />
    },
  },
  ToastList: {
    height: 260,
    render: () => <ToastList toasts={TOASTS} onDismiss={noop} />,
  },
} satisfies Cards
