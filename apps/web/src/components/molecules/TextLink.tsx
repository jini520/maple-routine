import { ExternalLink } from 'lucide-react'

/**
 * 다른 사이트를 새 탭으로 여는 글자 링크. 주황 진한 글자(600) 뒤에 바깥 링크 아이콘이 선다.
 *
 * @example
 * <TextLink href={GUIDE_URL} size="xs">API 키 발급 방법 보기</TextLink>
 */
export function TextLink({
  href,
  size,
  className = '',
  children,
}: {
  readonly href: string
  readonly size: 'xs' | 'sm'
  readonly className?: string
  readonly children: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center gap-1 font-semibold text-accent-ink hover:underline ${size === 'xs' ? 'text-xs' : 'text-sm'} ${className}`}
    >
      {children}
      <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
    </a>
  )
}
