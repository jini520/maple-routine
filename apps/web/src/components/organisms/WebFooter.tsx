import {
  APP_STORE_URL,
  CONTACT_EMAIL,
  GUIDE_URL,
  OPEN_CHAT_WEB_URL,
  PLAY_STORE_URL,
  PRIVACY_URL,
} from '@maple-routine/core/constants/links'
import { Mail } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { FAQ_LIST_PATH, NOTICE_LIST_PATH, RELEASE_NOTE_LIST_PATH } from '../../navigation/post-paths'
import { KakaoTalkIcon, MapleLeaf } from '../atoms/icons'
import { BrandLogo } from '../molecules/BrandLogo'

/**
 * 아래 칸에 흩뿌린 단풍잎. `x` · `y` 는 잎 왼쪽 위 꼭짓점, `size` 는 폭, `turn` 은 시계 방향 각도(도), `opacity` 는 불투명도다.
 * 칸 높이 120 안에 놓이고, 칸 밖으로 나간 부분은 자른다.
 */
const LEAVES = [
  { x: 40, y: 70, size: 18, turn: 20, opacity: 0.25 },
  { x: 120, y: 30, size: 28, turn: -15, opacity: 0.35 },
  { x: 210, y: 82, size: 14, turn: -40, opacity: 0.2 },
  { x: 300, y: 48, size: 36, turn: 35, opacity: 0.5 },
  { x: 420, y: 88, size: 20, turn: -10, opacity: 0.3 },
  { x: 520, y: 20, size: 44, turn: -25, opacity: 0.6 },
  { x: 640, y: 72, size: 24, turn: 50, opacity: 0.35 },
  { x: 740, y: 36, size: 16, turn: -60, opacity: 0.25 },
  { x: 830, y: 64, size: 52, turn: 15, opacity: 0.8 },
  { x: 950, y: 24, size: 22, turn: -35, opacity: 0.4 },
  { x: 1030, y: 80, size: 30, turn: 30, opacity: 0.55 },
  { x: 1120, y: 40, size: 18, turn: -20, opacity: 0.3 },
  { x: 1160, y: 92, size: 12, turn: 60, opacity: 0.2 },
  { x: 580, y: 100, size: 12, turn: 0, opacity: 0.2 },
  { x: 880, y: 6, size: 12, turn: -45, opacity: 0.25 },
] as const

const LINK_CLASS = 'flex items-center gap-1.5 text-sm whitespace-nowrap text-text-muted hover:text-text'

/** 링크 하나. 바깥 주소는 새 탭에서 열어 웹을 떠나지 않게 하고, 웹의 페이지는 같은 탭에서 페이지만 바꾼다 */
function FooterLink({ href, icon, children }: { readonly href: string; readonly icon?: ReactNode; readonly children: ReactNode }) {
  if (href.startsWith('/')) {
    return (
      <Link href={href} className={LINK_CLASS}>
        {icon}
        {children}
      </Link>
    )
  }
  const external = href.startsWith('http')
  return (
    <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} className={LINK_CLASS}>
      {icon}
      {children}
    </a>
  )
}

function LinkColumn({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-xs font-bold whitespace-nowrap text-text-subtle">{title}</p>
      {children}
    </div>
  )
}

/**
 * 모든 페이지 끝에 붙는 footer. 로고 · 안내와 문의 링크 · 저작 고지와 흩뿌린 단풍잎이다. 좁은 폭은 세 열을 두 열로 접고 로고 아래에 두며,
 * 저작 고지를 두 줄로 쌓는다. 중간 폭은 넓은 폭과 같고, 한 줄에 들어가지 않으면 링크 열을 로고 아래로 내린다.
 *
 * `안내` 칸의 개발 노트 · NOTICE · 자주 묻는 질문은 웹의 페이지다. 모든 페이지에 서는 이 링크를 따라 크롤러가 세 페이지를 찾는다.
 *
 * @example
 * <WebFooter />
 */
export function WebFooter() {
  return (
    <footer className="flex w-full flex-col gap-6 phone:px-4">
      <div className="h-px bg-line" />
      <div className="flex flex-wrap items-start justify-between gap-y-6 phone:flex-col">
        <div className="flex flex-col items-start gap-2">
          <BrandLogo />
          <p className="text-sm whitespace-nowrap text-text-muted">메이플 수입 · 지출, 자동으로 기록하세요</p>
        </div>
        <div className="flex items-start gap-16 phone:grid phone:grid-cols-2 phone:gap-x-4 phone:gap-y-6">
          <LinkColumn title="안내">
            <FooterLink href={RELEASE_NOTE_LIST_PATH}>개발 노트</FooterLink>
            <FooterLink href={NOTICE_LIST_PATH}>NOTICE</FooterLink>
            <FooterLink href={FAQ_LIST_PATH}>자주 묻는 질문</FooterLink>
            <FooterLink href={GUIDE_URL}>API 키 발급</FooterLink>
            <FooterLink href={PRIVACY_URL}>개인정보 처리방침</FooterLink>
          </LinkColumn>
          <LinkColumn title="문의 · 버그 제보">
            <FooterLink href={`mailto:${CONTACT_EMAIL}`} icon={<Mail size={16} strokeWidth={2} aria-hidden="true" />}>
              메일
            </FooterLink>
            <FooterLink href={OPEN_CHAT_WEB_URL} icon={<KakaoTalkIcon size={16} />}>
              카카오톡 오픈채팅
            </FooterLink>
          </LinkColumn>
          <LinkColumn title="앱 받기">
            <FooterLink href={APP_STORE_URL}>App Store</FooterLink>
            <FooterLink href={PLAY_STORE_URL}>Google Play</FooterLink>
          </LinkColumn>
        </div>
      </div>
      <div className="h-px bg-line" />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 text-xs whitespace-nowrap text-text-subtle phone:flex-col phone:whitespace-normal">
        <p>© 2026 메이플 루틴</p>
        <p>Data based on NEXON Open API · Maple Routine is not associated with NEXON Korea</p>
      </div>
      <div className="relative h-[120px] overflow-clip" aria-hidden="true">
        {LEAVES.map((leaf) => (
          <MapleLeaf
            key={`${leaf.x}-${leaf.y}`}
            size={leaf.size}
            className="absolute origin-top-left text-accent"
            style={{ left: leaf.x, top: leaf.y, opacity: leaf.opacity, transform: `rotate(${leaf.turn}deg)` }}
          />
        ))}
      </div>
    </footer>
  )
}
