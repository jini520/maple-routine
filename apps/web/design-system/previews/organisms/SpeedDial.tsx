import { ShoppingCart } from 'lucide-react'
import type { ReactNode } from 'react'

import { ProfitIcon } from '../../../src/components/atoms/icons'
import { SpeedDial } from '../../../src/components/organisms/SpeedDial'
import type { Cards } from '../../card'

const noop = () => undefined

const ITEMS = [
  { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', icon: ProfitIcon },
  { key: 'spend', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', icon: ShoppingCart },
] as const

/** 화면 구실을 하는 상자. ＋ 가 이 상자의 오른쪽 아래에 서고, 펼치면 막이 이 상자를 덮는다 */
function Screen({ children }: { readonly children: ReactNode }) {
  return <div className="relative h-[290px] w-[300px] translate-x-0 overflow-hidden rounded-2xl bg-bg">{children}</div>
}

export const cards = {
  SpeedDial: {
    height: 320,
    render: () => (
      <div className="flex gap-4">
        <Screen>
          <SpeedDial label="기록 추가" items={ITEMS} onSelect={noop} />
        </Screen>
        <Screen>
          <SpeedDial label="기록 추가" items={ITEMS} onSelect={noop} opened />
        </Screen>
      </div>
    ),
  },
} satisfies Cards
