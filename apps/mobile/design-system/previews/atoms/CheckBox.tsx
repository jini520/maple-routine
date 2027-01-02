import type { Cards } from '../../card'
import { CheckBox } from '../../parts/atoms/CheckBox'

/** 꺼짐 · 켜짐 */
function Row({ onMedia }: { onMedia: boolean }) {
  return (
    <div className="flex flex-row items-center gap-4">
      {[false, true].map((checked) => (
        <CheckBox key={String(checked)} checked={checked} onMedia={onMedia} />
      ))}
    </div>
  )
}

export const cards: Cards = {
  CheckBox: {
    height: 140,
    render: () => (
      <div className="flex flex-col items-start gap-3">
        <Row onMedia={false} />
        {/* 그림 카드 위. 바탕이 라이트에서도 어두워 그림 위 글자색으로 채운다 */}
        <div className="rounded-[14px] bg-media-surface p-3">
          <Row onMedia />
        </div>
      </div>
    ),
  },
}
