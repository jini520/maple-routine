'use client'

import { Lock, Menu, Moon, Settings, Sun } from 'lucide-react'
import Link from 'next/link'
import { useState, type FocusEvent, type ReactNode } from 'react'

import { locateMenu, subMenuRow, WEB_MENU, type WebMenuGroup } from '../../navigation/menu'
import type { WebTheme } from '../../theme/theme-boot'
import { SubTabs, SubTabsFold } from '../molecules/SubTabs'
import { BrandLogo } from '../molecules/BrandLogo'
import { GROUP_ICONS, WebMenuDrawer } from './WebMenuDrawer'

export interface WebTopBarProps {
  readonly pathname: string
  readonly signedIn: boolean
  /** 저장된 로그인을 아직 읽지 않았다. 오른쪽 단추 자리를 비운다 */
  readonly restoring?: boolean
  /** 문서에 걸린 테마. 다크 모드 단추가 그 반대를 그린다 */
  readonly theme: WebTheme
  /** 다크 모드 단추를 눌렀을 때. 지금 테마의 반대로 바꾼다 */
  readonly onToggleTheme: () => void
  /** 비로그인이 로그인 단추나 잠긴 묶음을 눌렀을 때. 둘 다 같은 로그인 창을 연다 */
  readonly onSignInPress: () => void
  /** 로그인했을 때 오른쪽 끝에 두는 것(캐릭터 관리로 가는 얼굴) */
  readonly accountActions?: ReactNode
  /** 좁은 폭의 접는 2차 메뉴를 편 채로 그리는가. 튜토리얼의 데모 화면이 준다 */
  readonly subMenuOpened?: boolean
}

/** 오른쪽 단추의 원. 얼굴 칸과 같은 지름이라 세 칸이 한 줄로 읽힌다 */
const RIGHT_BUTTON_CLASS = 'flex size-9 shrink-0 items-center justify-center rounded-full bg-panel text-text-muted hover:bg-field'

/**
 * 웹 상단 바. 넓은 폭은 첫 줄이 로고 · 1차 메뉴 캡슐 · 오른쪽 단추이고, 둘째 줄은 2차 메뉴다. 오른쪽은 다크 모드 · 설정 · 얼굴이고, 비로그인은
 * 다크 모드 · 로그인이다. 설정은 로그인해야 여는 페이지라 비로그인에게 두지 않는다. 2차가 없는 페이지에서도 둘째 줄 자리를 비워 두어
 * 높이가 늘 86 이다. 페이지마다 높이가 달라지면 메뉴를 오갈 때 본문이 위아래로 튄다.
 *
 * 중간 폭은 캡슐을 로고 줄 아래 줄로 내려 높이가 140 이다. 좁은 폭은 캡슐 대신 오른쪽 끝의 ≡ 가 메뉴 서랍을 열고, 머리 56 아래에 하위
 * 페이지를 보고 있을 때만 접는 2차 메뉴 줄(`SubTabsFold`)을 둔다. 고른 하위 페이지가 없는 묶음의 첫 페이지(`/utility`)는 줄이 없다. 접힌
 * 줄에 묶음 이름만 서면 지금 페이지를 말해 주지 못하기 때문이다. 서랍은 다른 페이지로 옮기면 닫힌다.
 *
 * 다른 묶음에 커서를 올리면 둘째 줄이 그 묶음의 2차 메뉴로 바뀌고, 상단 바를 벗어나면 지금 묶음으로 돌아온다.
 *
 * @example
 * <WebTopBar pathname={pathname} signedIn={false} theme={theme} onToggleTheme={toggleTheme} onSignInPress={openSignIn} />
 */
export function WebTopBar({
  pathname,
  signedIn,
  restoring = false,
  theme,
  onToggleTheme,
  onSignInPress,
  accountActions,
  subMenuOpened,
}: WebTopBarProps) {
  const [hovered, setHovered] = useState<WebMenuGroup | null>(null)
  // 서랍을 연 페이지. 다른 페이지로 옮기면 주소가 달라져 서랍이 닫힌다.
  const [drawerAt, setDrawerAt] = useState<string | null>(null)
  const location = locateMenu(pathname)
  const row = subMenuRow(location, hovered, signedIn)

  const leaveIfOutside = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHovered(null)
  }

  return (
    <header
      className="flex h-[86px] w-full flex-col gap-2 mid:h-[140px] phone:h-auto phone:gap-0"
      onMouseLeave={() => setHovered(null)}
      onBlur={leaveIfOutside}
    >
      <div className="flex h-[46px] items-center mid:h-auto mid:flex-wrap phone:h-14 phone:gap-2.5 phone:px-4">
        <div className="flex w-[280px] items-center mid:h-[46px] mid:w-auto mid:flex-1 phone:w-auto phone:flex-1">
          <Link href={signedIn ? '/today' : '/'} aria-label="메이플 루틴 처음으로">
            <BrandLogo large />
          </Link>
        </div>
        <nav aria-label="메뉴" className="flex flex-1 justify-center mid:order-last mid:mt-2 mid:basis-full phone:hidden">
          <ul className="flex items-center gap-0.5 rounded-full bg-panel p-[3px]">
            {WEB_MENU.map((group) => (
              <li key={group.id} onMouseEnter={() => setHovered(group)} onFocus={() => setHovered(group)}>
                <GroupItem
                  group={group}
                  selected={group === location.group}
                  locked={group.locked && !signedIn}
                  onLockedPress={onSignInPress}
                />
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex w-[280px] items-center justify-end gap-1.5 mid:w-auto phone:w-auto">
          {restoring ? null : (
            <>
              <ThemeToggle theme={theme} onPress={onToggleTheme} />
              {signedIn ? (
                <>
                  <Link href="/settings/app" aria-label="설정" className={RIGHT_BUTTON_CLASS}>
                    <Settings size={20} strokeWidth={2} aria-hidden="true" />
                  </Link>
                  {accountActions}
                </>
              ) : (
                <button
                  type="button"
                  onClick={onSignInPress}
                  className="flex h-9 items-center rounded-full bg-accent px-4 text-xs font-semibold text-on-accent"
                >
                  로그인
                </button>
              )}
            </>
          )}
          <button
            type="button"
            aria-label="메뉴 열기"
            aria-expanded={drawerAt === pathname}
            onClick={() => setDrawerAt(pathname)}
            className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-panel text-text-muted hover:bg-field phone:ml-1 phone:flex"
          >
            <Menu size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className={`flex h-8 justify-center phone:h-auto phone:px-4 phone:pt-1 phone:pb-2 ${row === null || row.selected === null ? 'phone:hidden' : ''}`}>
        {row === null ? null : (
          <>
            <SubTabs row={row} />
            <SubTabsFold row={row} opened={subMenuOpened} />
          </>
        )}
      </div>
      {drawerAt === pathname ? (
        <WebMenuDrawer pathname={pathname} signedIn={signedIn} onClose={() => setDrawerAt(null)} onSignInPress={onSignInPress} />
      ) : null}
    </header>
  )
}

/** 다크 모드 단추. 누르면 갈 테마의 아이콘을 그린다(라이트에서 달, 다크에서 해) */
function ThemeToggle({ theme, onPress }: { readonly theme: WebTheme; readonly onPress: () => void }) {
  const Icon = theme === 'dark' ? Sun : Moon
  return (
    <button type="button" aria-label={theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'} onClick={onPress} className={RIGHT_BUTTON_CLASS}>
      <Icon size={20} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

interface GroupItemProps {
  readonly group: WebMenuGroup
  readonly selected: boolean
  readonly locked: boolean
  readonly onLockedPress: () => void
}

/** 1차 칸 하나. 잠긴 묶음은 페이지로 가지 않고 로그인 창을 여는 단추라 링크가 아니다 */
function GroupItem({ group, selected, locked, onLockedPress }: GroupItemProps) {
  const Icon = locked ? Lock : GROUP_ICONS[group.id]
  const className = `flex items-center gap-1.5 rounded-full py-2.5 pr-4 pl-3.5 text-sm whitespace-nowrap ${
    selected ? 'bg-accent font-bold text-on-accent' : 'font-normal text-text-muted hover:bg-field'
  }`
  const content = (
    <>
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
      {group.label}
    </>
  )

  if (locked) {
    return (
      <button type="button" onClick={onLockedPress} className={className} aria-label={`${group.label} (로그인 필요)`}>
        {content}
      </button>
    )
  }
  return (
    <Link href={group.path} aria-current={selected ? 'true' : undefined} className={className}>
      {content}
    </Link>
  )
}
