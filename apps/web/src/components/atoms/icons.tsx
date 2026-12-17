/**
 * lucide 에 없는 그림 아이콘. 단풍잎 · 배낭 · 카카오톡 · 수익 · 원 없는 물음표의 좌표는 앱과 같은 `@maple-routine/tokens/icon-paths` 다.
 *
 * 화면 읽기 도구가 읽지 않는 꾸밈 그림이라 모두 `aria-hidden` 이다. 뜻은 곁의 글자가 전한다.
 */
import {
  BACKPACK_BODY_PATH,
  BACKPACK_HANDLE_PATH,
  KAKAOTALK_ICON,
  LEAF_RATIO,
  LEAF_VIEW_BOX,
  MAPLE_LEAF_PATH,
  PROFIT_ICON,
  QUESTION_MARK_ICON,
} from '@maple-routine/tokens/icon-paths'
import type { CSSProperties } from 'react'

interface IconProps {
  /** 폭(px). 단풍잎은 정사각이 아니라 높이가 폭보다 조금 크다 */
  readonly size: number
  readonly className?: string
  readonly style?: CSSProperties
}

/**
 * 브랜드 마크인 채운 단풍잎. 색은 `className` 의 글자 색(`text-accent`)을 따른다.
 *
 * @example
 * <MapleLeaf size={24} className="text-accent" />
 */
export function MapleLeaf({ size, className, style }: IconProps) {
  return (
    <svg
      width={size}
      height={size * LEAF_RATIO}
      viewBox={LEAF_VIEW_BOX}
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <path d={MAPLE_LEAF_PATH} fill="currentColor" />
    </svg>
  )
}

/**
 * 인벤토리를 가리키는 채운 배낭. 앞주머니는 몸통 면의 구멍(`evenodd`)이다.
 *
 * @example
 * <BackpackIcon size={20} className="text-text" />
 */
export function BackpackIcon({ size, className, style }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <path d={BACKPACK_BODY_PATH} fill="currentColor" fillRule="evenodd" />
      <path d={BACKPACK_HANDLE_PATH} fill="currentColor" />
    </svg>
  )
}

/**
 * 수익을 가리키는 동전 더미 선 그림. lucide 와 같은 24 격자 · 둥근 선이라 lucide 아이콘 자리에 그대로 선다. 앱의 `ProfitIcon` 과 같은
 * 그림이다. lucide `coins` 로 바꾸지 않는다. 사용자가 고른 그림이 lucide 에 없어 직접 그렸다.
 *
 * @example <IconBadge icon={ProfitIcon} tone="accent" size={48} />
 */
export function ProfitIcon({ size = 24, strokeWidth = 2 }: { readonly size?: number | string; readonly strokeWidth?: number | string }) {
  const { top, lines, coin } = PROFIT_ICON
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx={top.cx} cy={top.cy} rx={top.rx} ry={top.ry} />
      {lines.map((d) => (
        <path key={d} d={d} />
      ))}
      <circle cx={coin.cx} cy={coin.cy} r={coin.r} />
    </svg>
  )
}

/**
 * 카카오톡 원형 아이콘. 카카오 운영정책이 상표의 수정 · 변형을 금지해서 색을 받지 않는다.
 *
 * @example
 * <KakaoTalkIcon size={16} />
 */
export function KakaoTalkIcon({ size }: Pick<IconProps, 'size'>) {
  return (
    <svg width={size} height={size} viewBox={KAKAOTALK_ICON.viewBox} aria-hidden="true" focusable="false">
      <rect width={48} height={48} rx={24} fill={KAKAOTALK_ICON.circle} />
      <path d={KAKAOTALK_ICON.bubblePath} fill={KAKAOTALK_ICON.bubble} />
    </svg>
  )
}

/**
 * 원 없는 물음표. 앱의 `QuestionMarkIcon` 과 같은 좌표다. 격자가 물음표에 맞춰 12 라 선이 굵게 그려져 lucide 아이콘과 같은 줄에 세우지 않는다.
 *
 * @example <QuestionMarkGlyph size={8} className="text-accent-ink" />
 */
export function QuestionMarkGlyph({ size, className }: Pick<IconProps, 'size' | 'className'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={QUESTION_MARK_ICON.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {QUESTION_MARK_ICON.paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
