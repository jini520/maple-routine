'use client'

import { useState } from 'react'

import type { WebTheme } from '../../theme/theme-boot'
import { Switch } from '../atoms/Switch'
import { ModalActions } from '../molecules/ModalActions'
import { ThemeTile } from '../molecules/ThemeTile'
import { WebModal } from './WebModal'

/** 테마 창이 고른 것 */
export interface ThemeChoice {
  readonly theme: WebTheme
  readonly overFrame: boolean
}

/** 칸의 차례와 이름. 앱의 직업 테마 대신 라이트 · 다크 둘이다 */
export const WEB_THEME_LABELS: Record<WebTheme, string> = { light: '라이트', dark: '다크' }

const THEMES: readonly WebTheme[] = ['light', 'dark']

/**
 * 설정의 `테마` 창(480). 위는 오버 프레임 스위치 줄, 아래는 라이트 · 다크 칸 둘, 맨 아래 `적용` 이다.
 *
 * 앱의 테마 페이지처럼 고르는 것만으로는 바뀌지 않고 `적용` 을 눌러야 남는다. 둘 다 지금과 같으면 누를 것이 없어 `적용` 이 꺼진다.
 *
 * @example <ThemeModal current={theme} overFrame={overFrame} onApply={apply} onClose={close} />
 */
export function ThemeModal({
  current,
  overFrame,
  onApply,
  onClose,
}: {
  readonly current: WebTheme
  readonly overFrame: boolean
  readonly onApply: (choice: ThemeChoice) => void
  readonly onClose: () => void
}) {
  const [theme, setTheme] = useState(current)
  const [overFrameDraft, setOverFrameDraft] = useState(overFrame)
  const unchanged = theme === current && overFrameDraft === overFrame

  return (
    <WebModal
      title="테마"
      width={480}
      onClose={onClose}
      footer={
        <ModalActions action={{ label: '적용', onClick: () => onApply({ theme, overFrame: overFrameDraft }), disabled: unchanged }} />
      }
    >
      <div className="flex flex-col gap-4">
        <button
          type="button"
          role="switch"
          aria-checked={overFrameDraft}
          onClick={() => setOverFrameDraft(!overFrameDraft)}
          className="flex items-center gap-2 rounded-[10px] bg-field px-3.5 py-3 text-left hover:bg-hover"
        >
          <span className="min-w-0 flex-1 text-sm font-semibold text-text">오버 프레임</span>
          <Switch on={overFrameDraft} size="md" />
        </button>
        <div role="radiogroup" aria-label="테마" className="flex gap-3">
          {THEMES.map((one) => (
            <ThemeTile key={one} theme={one} label={WEB_THEME_LABELS[one]} selected={theme === one} onSelect={() => setTheme(one)} />
          ))}
        </div>
      </div>
    </WebModal>
  )
}
