'use client'

import { KeyRound } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalFrame } from './ModalFrame'

/**
 * 호출 한도 알림의 `다른 키 입력` 이 여는 480 창. 앱의 `ApiKeySheet` 의 `다른 API 키로 바꾸기` 와 같다. 쓰는 중에 키만 바꾸는 자리라
 * `일부 기능 제한` 배지가 없다.
 *
 * @example
 * <ApiKeyReplaceWindow form={<ApiKeyForm submitting={busy} onSubmit={replace} />} onClose={close} />
 */
export function ApiKeyReplaceWindow({ form, onClose }: { readonly form: ReactNode; readonly onClose: () => void }) {
  const titleId = useId()
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="gap-4 rounded-[28px] p-[22px]">
      <div className="flex h-8 items-center gap-2.5">
        <IconBadge icon={KeyRound} tone="accent" size={32} />
        <h2 id={titleId} className="min-w-0 flex-1 text-base font-bold text-text">
          다른 API 키로 바꾸기
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      {form}
    </ModalFrame>
  )
}
