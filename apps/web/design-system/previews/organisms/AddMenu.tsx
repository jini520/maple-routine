import { CalendarPlus, Repeat, ShoppingCart } from 'lucide-react'

import { ProfitIcon } from '../../../src/components/atoms/icons'
import { AddMenu } from '../../../src/components/organisms/AddMenu'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  AddMenu: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-6">
        <AddMenu
          label="스케줄 추가"
          items={[
            { key: 'weekly', label: '매주 반복', description: '고정 파티 등록', icon: Repeat },
            { key: 'once', label: '한 번만', description: '일회성 파티 등록', icon: CalendarPlus },
          ]}
          onSelect={noop}
        />
        <AddMenu
          label="기록 추가"
          triggerLabel="기록 추가"
          items={[
            { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', icon: ProfitIcon },
            { key: 'spend', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', icon: ShoppingCart },
          ]}
          onSelect={noop}
        />
      </div>
    ),
  },
} satisfies Cards
