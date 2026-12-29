'use client'

import type { GroupId } from '@maple-routine/core/navigation/bar-groups'
import { CalendarCheck, LayoutDashboard, Lock, Menu, Wallet, Wrench, X, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useRef } from 'react'

import { locateMenu, WEB_MENU } from '../../navigation/menu'
import { BrandLogo } from '../molecules/BrandLogo'
import { useInDemo } from '../../lib/demo-stage'
import { DEMO_SCRIM_TOP, useModalLayer } from './ModalFrame'

/** 1차 묶음의 아이콘. 앱 하단 바의 묶음 아이콘과 같은 그림이다 */
export const GROUP_ICONS: Record<GroupId, LucideIcon> = {
  today: LayoutDashboard,
  schedule: CalendarCheck,
  ledger: Wallet,
  utility: Wrench,
  settings: Menu,
}

export interface WebMenuDrawerProps {
  readonly pathname: string
  readonly signedIn: boolean
  readonly onClose: () => void
  /** 비로그인이 잠긴 묶음을 눌렀을 때. 서랍을 닫고 로그인 창을 연다 */
  readonly onSignInPress: () => void
}

/**
 * 좁은 폭 상단 바의 ≡ 가 여는 오른쪽 서랍. 폭 300 이고 밖은 어두운 막이 덮는다. 1차 묶음 다섯과 그 아래 하위 페이지를 모두 편다. 지금 묶음은
 * `accent` 알약, 지금 페이지는 굵은 `accent-ink` 글자에 밑줄이다. 비로그인에게 잠긴 묶음은 자물쇠이고 하위 페이지를 펴지 않는다.
 *
 * 닫기 X 는 ≡ 가 있던 자리에 서서 연 자리를 그대로 눌러 닫는다. 막 · X · Esc 로 닫히고, 열려 있는 동안 뒤 페이지는 스크롤하지 않는다.
 *
 * @example
 * <WebMenuDrawer pathname={pathname} signedIn={signedIn} onClose={close} onSignInPress={onSignInPress} />
 */
export function WebMenuDrawer({ pathname, signedIn, onClose, onSignInPress }: WebMenuDrawerProps) {
  const panel = useRef<HTMLDivElement>(null)
  const inDemo = useInDemo()
  useModalLayer(onClose, panel)
  const location = locateMenu(pathname)

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-50 bg-scrim/50 ${inDemo ? DEMO_SCRIM_TOP : 'top-0'}`}
      onMouseDown={(event) => {
        // 서랍 안에서 누르고 밖에서 뗀 끌기로 닫히지 않게 누른 자리로 가른다.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="메뉴"
        tabIndex={-1}
        className={`absolute right-0 bottom-0 ${inDemo ? 'top-9' : 'top-0'} flex w-[300px] max-w-full flex-col bg-panel shadow-[0_8px_24px_rgba(11,11,14,0.18)] outline-none`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <BrandLogo />
          <button
            type="button"
            aria-label="메뉴 닫기"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full text-text-muted hover:bg-field"
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="전체 메뉴" className="overflow-y-auto px-3 pt-2 pb-6">
          <ul className="flex flex-col gap-1">
            {WEB_MENU.map((group) => {
              const locked = group.locked && !signedIn
              const selected = group === location.group
              const Icon = locked ? Lock : GROUP_ICONS[group.id]
              const className = `flex h-11 items-center gap-2.5 rounded-full px-3.5 text-sm font-bold ${
                selected ? 'bg-accent text-on-accent' : 'text-text hover:bg-field'
              }`
              const content = (
                <>
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />
                  {group.label}
                </>
              )
              return (
                <li key={group.id} className="flex flex-col">
                  {locked ? (
                    <button
                      type="button"
                      aria-label={`${group.label} (로그인 필요)`}
                      onClick={() => {
                        onClose()
                        onSignInPress()
                      }}
                      className={className}
                    >
                      {content}
                    </button>
                  ) : (
                    <Link href={group.path} aria-current={selected ? 'true' : undefined} onClick={onClose} className={className}>
                      {content}
                    </Link>
                  )}
                  {locked || group.subs.length === 0 ? null : (
                    <ul>
                      {group.subs.map((sub) => {
                        const current = sub.path === location.sub?.path
                        return (
                          <li key={sub.path}>
                            <Link
                              href={sub.path}
                              aria-current={current ? 'page' : undefined}
                              onClick={onClose}
                              className={`flex h-10 items-center pl-11 text-sm ${
                                current ? 'font-bold text-accent-ink' : 'font-normal text-text-muted hover:text-accent-ink'
                              }`}
                            >
                              <span className="flex flex-col gap-1 pt-1.5">
                                {sub.label}
                                <span className={`h-0.5 w-full rounded-[1px] ${current ? 'bg-accent' : ''}`} />
                              </span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </div>
  )
}
