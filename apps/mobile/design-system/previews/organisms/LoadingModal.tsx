import type { ReactNode } from 'react'

import type { Cards } from '../../card'
import { DEMO_CHARACTERS } from '../../demo'
import { LoadingModal } from '../../parts/organisms/LoadingModal'

/** 모달 층이 덮는 장면 상자. 앱의 화면 한 장 자리 */
function Scene(props: { label: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-xl" style={{ width: 360, height: 200 }}>
        {props.children}
      </div>
    </div>
  )
}

/** 데모 캐릭터 여섯의 체크리스트를 둘째까지 읽은 장면과, 분모가 오기 전의 장면. 문구는 오늘 화면과 가계부 층의 것이다 */
export const cards: Cards = {
  LoadingModal: {
    height: 260,
    width: 776,
    render: () => (
      <div className="flex flex-row items-start gap-6">
        <Scene label="done / total">
          <LoadingModal title="체크리스트를 불러오고 있어요" done={2} total={DEMO_CHARACTERS.length} />
        </Scene>
        <Scene label="total 0 · 분모 모름">
          <LoadingModal title="기록을 불러오고 있어요" />
        </Scene>
      </div>
    ),
  },
}
