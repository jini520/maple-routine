'use client'

import { GUIDE_URL, NEXON_OPEN_API_URL } from '@maple-routine/core/constants/links'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../atoms/Button'
import { TextLink } from '../molecules/TextLink'

/**
 * API 키 입력 폼. 앱 `ApiKeyForm` 과 같은 칸 · 문구이고, 키는 이 폼이 저장하지 않고 `onSubmit` 으로 넘긴다.
 *
 * 두 링크는 다른 사람의 길이다. 넥슨 바로 가기는 키를 이미 가진 사람의 것이라 이름 줄에, 발급 안내는 키가 없는 사람의 것이라 확인
 * 아래에 둔다.
 *
 * @example
 * <ApiKeyForm initialApiKey={saved} submitting={verifying} onSubmit={signIn} />
 */
export function ApiKeyForm({
  initialApiKey,
  submitting,
  onSubmit,
}: {
  readonly initialApiKey?: string
  readonly submitting: boolean
  readonly onSubmit: (apiKey: string) => void
}) {
  const [apiKey, setApiKey] = useState(initialApiKey ?? '')
  const [revealed, setRevealed] = useState(false)
  const trimmed = apiKey.trim()

  const submit = () => {
    if (submitting || trimmed.length === 0) return
    onSubmit(trimmed)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-0.5">
          <label htmlFor="api-key" className="text-xs text-text-muted">
            Nexon Open API 키
          </label>
          <TextLink href={NEXON_OPEN_API_URL} size="xs">
            openapi.nexon.com에서 확인
          </TextLink>
        </div>
        <div className="relative flex items-center">
          <input
            id="api-key"
            type={revealed ? 'text' : 'password'}
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="발급받은 API 키를 입력하세요"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full rounded-[12px] bg-field pr-12 pl-3.5 text-base text-text outline-none placeholder:text-text-subtle"
          />
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? '키 숨기기' : '키 표시'}
            className="absolute right-3 text-text-muted"
          >
            {revealed ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {/* 채운 알약이 아니다. 키로 가는 길을 넥슨 로그인과 같은 무게로 보이지 않게 한다. */}
      <Button variant="tint" onClick={submit} disabled={trimmed.length === 0} busy={submitting} className="h-[43px] w-full">
        확인
      </Button>
      <TextLink href={GUIDE_URL} size="xs" className="self-center px-3 py-0.5">
        API 키 발급 방법 보기
      </TextLink>
    </form>
  )
}
