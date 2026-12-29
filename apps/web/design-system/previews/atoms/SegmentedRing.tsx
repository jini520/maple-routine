import { SegmentedRing } from '../../../src/components/atoms/SegmentedRing'
import type { Cards } from '../../card'

/** 링은 둘러싼 상자를 채우는 절대 배치라 초상과 같은 44 상자에 앉힌다 */
function Ring(props: Parameters<typeof SegmentedRing>[0]) {
  return (
    <span className="relative block size-11 shrink-0">
      <SegmentedRing {...props} />
    </span>
  )
}

export const cards = {
  SegmentedRing: {
    height: 80,
    render: () => (
      <div className="flex items-center gap-5">
        <Ring cleared={0} total={12} label="주간" />
        <Ring cleared={7} total={12} label="주간" />
        <Ring cleared={12} total={12} label="주간" />
        <Ring cleared={1} total={1} label="월간" />
      </div>
    ),
  },
} satisfies Cards
