import { useEffect, useRef } from 'react'

/** 누른 링크. `download` 는 그 속성이 있는지다 */
export interface LeaveLink {
  readonly href: string
  readonly target: string
  readonly download: boolean
}

/** 링크를 누른 단추와 보조 키 */
export interface LeaveClick {
  readonly button: number
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
}

/**
 * 확인 창으로 막을 링크 누름이면 갈 주소(경로 · 검색 · 꼬리), 아니면 `null`. 같은 사이트의 다른 페이지로 가는 왼쪽 누름만 막는다. 새 탭 ·
 * 새 창으로 여는 누름은 이 페이지가 남아 고른 것이 사라지지 않는다.
 *
 * @example const href = blockedHref({ href: anchor.href, target: anchor.target, download: anchor.hasAttribute('download') }, event, window.location)
 */
export function blockedHref(link: LeaveLink, click: LeaveClick, here: { readonly origin: string; readonly pathname: string }): string | null {
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null
  if (link.download || (link.target !== '' && link.target !== '_self')) return null
  const url = new URL(link.href, here.origin)
  if (url.origin !== here.origin || url.pathname === here.pathname) return null
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * 저장하지 않은 것이 있는 동안 페이지를 떠나는 누름을 막는 훅. 같은 사이트의 링크는 막고 갈 주소를 `onBlocked` 에 넘겨 확인 창을 띄우게
 * 하고, 탭을 닫거나 새로 고치면 브라우저의 떠나기 확인을 띄운다. Next 의 `Link` 가 누름을 받기 전에 문서의 잡기 단계에서 멈춘다.
 *
 * @example useLeaveGuard(manage.dirty, (href) => setLeaving({ kind: 'page', href }))
 */
export function useLeaveGuard(active: boolean, onBlocked: (href: string) => void): void {
  const blocked = useRef(onBlocked)
  useEffect(() => {
    blocked.current = onBlocked
  })
  useEffect(() => {
    if (!active) return
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(anchor instanceof HTMLAnchorElement)) return
      const href = blockedHref({ href: anchor.href, target: anchor.target, download: anchor.hasAttribute('download') }, event, window.location)
      if (href === null) return
      event.preventDefault()
      event.stopPropagation()
      blocked.current(href)
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [active])
}
