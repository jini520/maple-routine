'use client'

import {
  signInPullCountOf,
  signInPullPercentOf,
  signInPullRowsOf,
  type SignInPullState,
} from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { CloudDownload } from 'lucide-react'

import { IconButton } from '../atoms/IconButton'
import { ErrorState } from '../molecules/ErrorState'
import { ModalHeader } from '../molecules/ModalHeader'
import { ProgressMeter } from '../molecules/ProgressMeter'
import { StepRow } from '../molecules/StepRow'
import { ModalFrame } from './ModalFrame'

const TITLE = '기록을 받고 있어요'
const FAILED_TITLE = '기록을 받지 못했습니다'

/**
 * 로그인 뒤 기록을 다 받을 때까지의 480 창. 앱의 `SignInPullLock` 과 같은 내용이다. 첫 줄은 로그인 확인이고, 그 뒤로 받는 기록을 묶음
 * 넷으로 보인다. 로그인 창 자리에 같은 폭으로 선다.
 *
 * 받는 동안은 닫을 수 없다. 받다가 멈추면 같은 창이 실패 패널로 바뀌고 그때만 X 가 선다. 창 밖 누르기와 Esc 로는 닫지 않는다. 닫으면 받은
 * 데까지로 페이지를 열어서, 모르고 누른 손에 맡기지 않는다.
 *
 * @example <SignInPullWindow state={state} onRetry={retrySignInPull} onClose={closeSignInPull} />
 */
export function SignInPullWindow({
  state,
  onRetry,
  onClose,
}: {
  readonly state: SignInPullState
  /** 실패 패널의 `다시 시도` */
  readonly onRetry: () => void
  /** 실패 패널의 X */
  readonly onClose: () => void
}) {
  if (state.phase === 'failed') {
    return (
      <ModalFrame width={480} label={FAILED_TITLE} className="rounded-[28px] p-[22px]">
        <ErrorState
          title={FAILED_TITLE}
          description="네트워크 연결을 확인한 뒤 다시 시도해주세요. 닫으면 페이지를 열고 뒤에서 이어 받습니다."
          action={{ label: '다시 시도', onClick: onRetry }}
        />
        <IconButton label="닫기" icon="x" onClick={onClose} className="absolute top-[18px] right-[18px]" />
      </ModalFrame>
    )
  }

  const count = signInPullCountOf(state)
  return (
    <ModalFrame width={480} label={TITLE} className="gap-4 rounded-[28px] p-[22px]">
      <ModalHeader icon={CloudDownload} tone="accent" title={TITLE} description="다 받으면 창이 닫혀요" />
      <div className="flex flex-col gap-1.5">
        {signInPullRowsOf(state).map((row) => (
          <StepRow key={row.label} label={row.label} state={row.status} value={row.detail ?? undefined} />
        ))}
      </div>
      {/* 전체를 알기 전에는 전체를 0 으로 주어 숫자 자리를 `-` 로 둔다. */}
      <ProgressMeter
        label={TITLE}
        done={count?.received ?? 0}
        total={count?.total ?? 0}
        unit="건"
        percent={signInPullPercentOf(state)}
      />
    </ModalFrame>
  )
}
