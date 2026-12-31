import { Plus, Users } from 'lucide-react'
import type { ReactNode } from 'react'

import { FLOATING_BUTTON_ICON, FloatingButton } from '../../../src/components/atoms/FloatingButton'
import type { Cards } from '../../card'

const noop = () => undefined

/** 화면 구실을 하는 상자. 단추가 이 상자의 오른쪽 아래에 선다 */
function Screen({ children }: { readonly children: ReactNode }) {
  return <div className="relative h-[180px] w-[160px] translate-x-0 rounded-2xl bg-bg">{children}</div>
}

export const cards = {
  FloatingButton: {
    height: 210,
    render: () => (
      <div className="flex gap-4">
        <Screen>
          <FloatingButton label="아이템 넣기" onClick={noop}>
            <Plus {...FLOATING_BUTTON_ICON} />
          </FloatingButton>
        </Screen>
        <Screen>
          <FloatingButton label="파티 시간 정하기, 시간 미정 2개" upper count={2} onClick={noop}>
            <Users {...FLOATING_BUTTON_ICON} />
          </FloatingButton>
        </Screen>
      </div>
    ),
  },
} satisfies Cards
