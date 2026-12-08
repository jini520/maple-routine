import { ProgressMeter } from '../../../src/components/molecules/ProgressMeter'
import type { Cards } from '../../card'

export const cards = {
  ProgressMeter: {
    height: 120,
    render: () => (
      <div className="flex w-[356px] flex-col gap-6">
        <ProgressMeter label="자동 수수료를 다시 계산하고 있어요" done={812} total={1240} unit="건" />
        <ProgressMeter label="기록을 받고 있어요" done={0} total={0} unit="건" />
      </div>
    ),
  },
} satisfies Cards
