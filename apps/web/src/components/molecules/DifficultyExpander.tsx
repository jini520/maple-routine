'use client'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import type { BossDifficulty } from '@maple-routine/core/types'
import { useEffect, useRef, useState } from 'react'

import { useInDemo } from '../../lib/demo-stage'
import { DifficultyBadge } from '../atoms/DifficultyBadge'

/**
 * 난이도 고르개. 앱의 `DifficultyExpander` 와 같다. 고른 배지 하나에 오른쪽 화살표가 붙어 있고, 누르면 그 자리에서 모든 난이도 배지가 펼쳐진다.
 * 하나를 고르면 접힌다. 고르지 않은 난이도도 제 색을 흐리게 띤다. 회색으로 두면 어느 난이도가 무엇인지 글자를 읽어야 안다.
 *
 * 팝오버가 아니라 줄 안에서 펼친다. 바로 옆에 글자를 둔 부모(보스 관리 줄)는 `onOpenChange` 로 펼친 동안 그 글자를 감춘다. 배지 밖을 누르거나
 * Esc 를 누르면 고르지 않고 접힌다.
 *
 * @example <DifficultyExpander label="스우" difficulties={['normal', 'hard', 'extreme']} value="hard" onChange={setDifficulty} />
 */
export function DifficultyExpander({
  label,
  difficulties,
  value,
  onChange,
  onOpenChange,
  initialOpen = false,
}: {
  /** 읽어 줄 보스 이름 */
  readonly label: string
  readonly difficulties: readonly BossDifficulty[]
  readonly value: BossDifficulty
  readonly onChange: (difficulty: BossDifficulty) => void
  readonly onOpenChange?: (open: boolean) => void
  /** 처음부터 펼쳐 두는가. 튜토리얼의 데모 화면이 준다 */
  readonly initialOpen?: boolean
}) {
  const [open, setOpen] = useState(initialOpen)
  const inDemo = useInDemo()
  const box = useRef<HTMLDivElement | null>(null)

  function toggle(next: boolean): void {
    setOpen(next)
    onOpenChange?.(next)
  }

  useEffect(() => {
    if (!open || inDemo) return
    const onPointerDown = (event: PointerEvent) => {
      if (box.current?.contains(event.target as Node) !== true) toggle(false)
    }
    // 창의 Esc 보다 먼저 받아 고르개만 접는다.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      toggle(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 펼친 동안 한 번 건다. `toggle` 은 그릴 때마다 새로 만들어진다.
  }, [open, inDemo])

  // 고를 것이 하나뿐이면 펼칠 것이 없다.
  if (difficulties.length <= 1) return <DifficultyBadge difficulty={value} size="card" />
  if (!open) {
    return (
      <button
        type="button"
        aria-label={`${label} 난이도 ${DIFFICULTY_NAME[value]}`}
        aria-expanded={false}
        onClick={(event) => {
          event.stopPropagation()
          toggle(true)
        }}
        className="relative shrink-0 rounded-full"
      >
        <DifficultyBadge difficulty={value} size="card" chevron />
      </button>
    )
  }
  return (
    <div ref={box} role="radiogroup" aria-label={`${label} 난이도`} className="relative flex shrink-0 items-center gap-0.5">
      {difficulties.map((difficulty) => (
        <button
          key={difficulty}
          type="button"
          role="radio"
          aria-checked={difficulty === value}
          onClick={(event) => {
            event.stopPropagation()
            toggle(false)
            if (difficulty !== value) onChange(difficulty)
          }}
          className={`rounded-full transition-opacity ${difficulty === value ? '' : 'opacity-35 hover:opacity-70'}`}
        >
          <DifficultyBadge difficulty={difficulty} size="card" />
        </button>
      ))}
    </div>
  )
}
