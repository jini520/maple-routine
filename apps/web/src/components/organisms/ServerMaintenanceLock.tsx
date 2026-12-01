'use client'

import { formatMaintenanceUntil } from '@maple-routine/core/features/server-maintenance/format'
import { Wrench } from 'lucide-react'
import { useId } from 'react'

import { InsetRow } from '../molecules/InsetRow'
import { ModalHeader } from '../molecules/ModalHeader'
import { ModalFrame } from './ModalFrame'

/**
 * 우리 서버를 점검하는 동안 페이지를 가리는 400 잠금 창. 앱의 `ServerMaintenanceLock` 과 같은 문구다.
 *
 * 버튼도 닫기 X 도 없다. 점검은 눌러서 풀리는 실패가 아니고, 풀리는 것은 core 의 `features/server-maintenance/store` 가 다시 물어
 * 정한다.
 *
 * @example
 * <ServerMaintenanceLock until={until} />
 */
export function ServerMaintenanceLock({ until }: { readonly until: number | null }) {
  const titleId = useId()
  return (
    <ModalFrame width={400} labelledBy={titleId} className="gap-4 rounded-[28px] p-[22px]">
      <ModalHeader
        icon={Wrench}
        tone="accent"
        title="서버 점검 중입니다"
        description="점검이 끝나면 자동으로 다시 열립니다"
        titleId={titleId}
      />
      {until === null ? null : (
        <InsetRow label="종료 예정" value={formatMaintenanceUntil(until)} valueClassName="font-bold text-text" />
      )}
    </ModalFrame>
  )
}
