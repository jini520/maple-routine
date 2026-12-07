'use client'

import { fitToBytes } from '@maple-routine/core/lib/text-bytes'
import { Pencil } from 'lucide-react'
import { useId, useRef } from 'react'

/**
 * 메이플 ID 이름 칸 하나. 위에 `대표 캐릭터 {이름}` 라벨, 칸 오른쪽에 연필이다. 앱의 계정 상세의 이름 칸과 같다.
 *
 * 글자는 `maxBytes` 까지만 받는다(한글 2 · 영문 1). 한글을 조합하는 동안에는 자르지 않고, 조합이 끝난 글자를 조합 전의 값에 견줘 자른다.
 * 브라우저의 칸은 조합 중에 값을 갈아 끼우면 조합이 깨진다.
 *
 * @example <MapleIdNameField label="강은호 메이플 ID 이름" representative="강은호" value={draft} placeholder="메이플ID-4f1c08ab" maxBytes={16} onChange={setDraft} />
 */
export function MapleIdNameField({
  label,
  representative,
  value,
  placeholder,
  maxBytes,
  onChange,
}: {
  /** 칸을 읽는 이름 */
  readonly label: string
  /** 대표 캐릭터 이름. 목록을 받아 둔 적이 없으면 `null` 이고 라벨이 서지 않는다 */
  readonly representative: string | null
  readonly value: string
  /** 비어 있을 때의 흐린 글자. 바꾼 적 없는 메이플 ID 의 기본 이름이다 */
  readonly placeholder: string
  readonly maxBytes: number
  readonly onChange: (value: string) => void
}) {
  const inputId = useId()
  /** 조합 중인가와 조합을 시작하기 전의 값. 조합이 끝나면 이 값에 견줘 넘는 글자를 뗀다 */
  const composing = useRef<{ readonly before: string } | null>(null)

  return (
    <div className="flex flex-col gap-1.5">
      {representative === null ? null : (
        <label htmlFor={inputId} className="px-0.5 text-xs text-text-muted">{`대표 캐릭터 ${representative}`}</label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          aria-label={label}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onCompositionStart={() => {
            composing.current = { before: value }
          }}
          onCompositionEnd={(event) => {
            const before = composing.current?.before ?? value
            composing.current = null
            onChange(fitToBytes(before, event.currentTarget.value, maxBytes).text)
          }}
          onChange={(event) => {
            const next = event.target.value
            onChange(composing.current === null ? fitToBytes(value, next, maxBytes).text : next)
          }}
          className="h-12 w-full rounded-[10px] bg-field pr-11 pl-3.5 text-base text-text outline-none placeholder:text-text-subtle"
        />
        <Pencil size={16} strokeWidth={2} aria-hidden="true" className="pointer-events-none absolute right-3.5 text-text-muted" />
      </div>
    </div>
  )
}
