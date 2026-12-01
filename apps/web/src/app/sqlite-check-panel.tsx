'use client'

import { useEffect, useState } from 'react'

import type { SqliteCheck } from '../storage/check-sqlite'

type State = { kind: 'loading' } | { kind: 'done'; check: SqliteCheck } | { kind: 'failed'; message: string }

/** 브라우저 SQLite 를 열어 잰 값을 보이는 칸. core 의 저장소 코드는 첫 그림 뒤에 따로 받는다 */
export function SqliteCheckPanel() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [{ setSqlitePort }, { browserSqlitePort }, { checkSqlite }] = await Promise.all([
          import('@maple-routine/core/storage/ports'),
          import('../storage/adapters/web-sqlite'),
          import('../storage/check-sqlite'),
        ])
        setSqlitePort(browserSqlitePort())
        const check = await checkSqlite()
        if (!cancelled) setState({ kind: 'done', check })
      } catch (error: unknown) {
        if (!cancelled) setState({ kind: 'failed', message: error instanceof Error ? error.message : String(error) })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (state.kind === 'loading') return <p data-testid="sqlite-check">SQLite 여는 중</p>
  if (state.kind === 'failed') return <p data-testid="sqlite-check">SQLite 실패: {state.message}</p>
  const { check } = state
  return (
    <p data-testid="sqlite-check" data-check={JSON.stringify(check)}>
      SQLite 열기 {check.openMs}ms · 표 {check.tables} · 트리거 {check.triggers} · 쓰기 한 줄이 대기 표에 넣은 줄 {check.queuedByWrite}
    </p>
  )
}
