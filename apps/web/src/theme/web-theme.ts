'use client'

import { useSyncExternalStore } from 'react'

import { THEME_STORAGE_KEY, type WebTheme } from './theme-boot'

/**
 * 설정의 테마 창이나 상단 바의 다크 모드 단추가 고른 테마를 이 브라우저에 남기고 지금 문서에 거는 함수.
 *
 * 저장소에만 쓰면 다른 탭은 `storage` 이벤트로 바뀌지만 쓴 탭에는 그 이벤트가 오지 않아, 이 탭이 새로 열 때까지 옛 테마로 남는다.
 * 저장소를 쓸 수 없는 브라우저(사생활 보호 창 등)에서도 지금 문서에는 건다.
 */
export function applyWebTheme(theme: WebTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 남기지 못해도 이번 방문에는 고른 테마를 보인다
  }
  document.documentElement.dataset.theme = theme
}

function readDocumentTheme(): WebTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function subscribeDocumentTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

/** 문서에 걸린 테마. 기기 설정 · 다른 탭 · 테마 창 · 상단 바의 다크 모드 단추가 바꿔도 따라가는 훅 */
export function useDocumentTheme(): WebTheme {
  return useSyncExternalStore(subscribeDocumentTheme, readDocumentTheme, () => 'light')
}
