import type { Cards } from '../../card'
import { InsetNote, InsetRow } from '../../parts/molecules/InsetRow'

export const cards: Cards = {
  InsetRow: {
    height: 170,
    render: () => (
      <div className="flex w-[352px] flex-col gap-4 rounded-[14px] bg-surface p-4">
        <InsetRow label="다운로드 크기" sub="보조 줄" value="12.3MB" />
        <InsetNote>들어간 줄에 적는 안내</InsetNote>
      </div>
    ),
  },
}
