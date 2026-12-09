import { IconButton } from '../../../src/components/atoms/IconButton'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  IconButton: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-3">
        <IconButton label="닫기" icon="x" onClick={noop} />
        <IconButton label="이전 메이플 ID" icon="prev" filled disabled onClick={noop} />
        <IconButton label="다음 메이플 ID" icon="next" filled onClick={noop} />
      </div>
    ),
  },
} satisfies Cards
