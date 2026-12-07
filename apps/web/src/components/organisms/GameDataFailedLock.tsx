'use client'

import { ErrorState } from '../molecules/ErrorState'
import { ModalFrame } from './ModalFrame'

/**
 * 게임 데이터를 받지 못했을 때 페이지를 가리는 400 잠금 창. 앱 `GameDataLock` 의 실패 패널과 같은 문구다.
 *
 * 받는 중에는 창이 없다. 웹은 그림을 내려받지 않아 받는 양이 작고, 앱의 진행 패널을 그리면 페이지를 열 때마다 깜빡인다.
 *
 * @example
 * <GameDataFailedLock onRetry={() => void retryGameData()} />
 */
export function GameDataFailedLock({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <ModalFrame width={400} label="게임 데이터를 받지 못했습니다" className="rounded-[28px] p-[22px]">
      <ErrorState
        title="게임 데이터를 받지 못했습니다"
        description="네트워크 연결을 확인한 뒤 다시 시도해주세요."
        action={{ label: '다시 시도', onClick: onRetry }}
      />
    </ModalFrame>
  )
}
