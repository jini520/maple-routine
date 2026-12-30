'use client'

import { formatWaitEta } from '@maple-routine/core/features/server-waiting-room/eta'
import { Users } from 'lucide-react'
import { useId } from 'react'

import { ModalHeader } from '../molecules/ModalHeader'
import { ModalFrame } from './ModalFrame'

/**
 * 서버가 바빠 차례를 기다리는 동안 페이지를 덮는 400 창. 앱의 `WaitingRoomLock` 과 같은 문구다.
 *
 * 로그인 층을 내리지 않고 그 위에 선다. 차례가 오면 열려 있던 창과 적던 입력이 그대로 있다. 버튼도 닫기 X 도 없다. 차례는 core 의
 * `features/server-waiting-room/store` 가 다시 물어 정한다.
 *
 * @example
 * <WaitingRoomLock ahead={12} etaSeconds={20} />
 */
export function WaitingRoomLock({ ahead, etaSeconds }: { readonly ahead: number; readonly etaSeconds: number }) {
  const titleId = useId()
  return (
    <ModalFrame width={400} labelledBy={titleId} className="gap-4 rounded-[28px] p-[22px]">
      <ModalHeader
        icon={Users}
        tone="accent"
        title="차례를 기다리고 있어요"
        description="사람이 많아 잠시 기다려주세요. 차례가 오면 자동으로 열려요"
        titleId={titleId}
      />
      <div className="flex flex-col items-center gap-0.5 rounded-[10px] bg-field px-3 py-2.5 tabular-nums">
        <span className="text-xs text-text-muted">앞에</span>
        <span className="flex items-baseline gap-0.5">
          <span className="text-2xl font-bold text-text">{ahead.toLocaleString()}</span>
          <span className="text-xs text-text">명</span>
        </span>
        <span className="text-xs text-text-muted">{formatWaitEta(etaSeconds)}</span>
      </div>
    </ModalFrame>
  )
}
