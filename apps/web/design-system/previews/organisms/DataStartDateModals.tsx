import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'

import { DataStartAskModal, DataStartDateRow, DataStartSettingsModal } from '../../../src/components/organisms/DataStartDateModals'
import type { Cards } from '../../card'

const noop = () => undefined
const saved = async () => undefined
const asked = async () => true
const TODAY = '2026-12-08'
/** 처음 값. 고른 적이 없는 사람처럼 18개월 하한이다 */
const FLOOR = historyFloorDateKey(TODAY)
/** 손으로 적은 기록이 없는 사람처럼 이번 주 목요일까지 고른다 */
const RANGE = dataStartChoiceRange(TODAY, { cashbookDateKey: null, bossDateKey: null })

export const cards = {
  DataStartDateRow: {
    height: 80,
    render: () => (
      <div style={{ width: 436 }}>
        <DataStartDateRow dateKey={FLOOR} range={RANGE} onAskRange={asked} onChange={noop} />
      </div>
    ),
  },
  DataStartAskModal: {
    height: 380,
    render: () => (
      <DataStartAskModal selected={FLOOR} range={RANGE} failed={false} onAskRange={asked} onSelect={noop} busy={false} onConfirm={noop} />
    ),
  },
  DataStartSettingsModal: {
    height: 440,
    render: () => (
      <DataStartSettingsModal
        current={FLOOR}
        selected={FLOOR}
        range={RANGE}
        onAskRange={asked}
        onSelect={noop}
        onApply={saved}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
