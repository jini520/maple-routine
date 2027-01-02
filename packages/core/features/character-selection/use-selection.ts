/**
 * 화면이 고른 캐릭터를 읽고 쓰는 훅.
 *
 * 페이지를 주면 그 페이지의 칸을 스토어에서 함께 쓴다. `null` 이면 화면 안에만 들어 열 때마다 첫 캐릭터에서 시작하고, 고른
 * 것을 스케줄러에 넘기지 않는다. 다른 곳에서 연 보스 관리와 주간 보스 수입 계산기가 그렇다.
 *
 * @example
 * const { selectedOcid, select } = useCharacterSelection('boss')
 */
import { useCallback } from 'react'

import { usePageState } from '../page-visit/page-state'
import { useCharacterSelectionStore, type SelectionPage } from './store'

export interface CharacterSelection {
  /** 고른 캐릭터. 고른 적이 없으면 `null` 이고 화면은 첫 캐릭터를 보인다. */
  selectedOcid: string | null
  select(ocid: string): void
}

/** @param page 함께 쓸 칸. 화면이 열릴 때 정한 값을 그대로 넘긴다. 도중에 바꾸면 다른 칸의 캐릭터로 넘어간다 */
export function useCharacterSelection(page: SelectionPage | null): CharacterSelection {
  const shared = useCharacterSelectionStore((state) => (page === null ? null : state.selectedOcidByPage[page]))
  const selectShared = useCharacterSelectionStore((state) => state.select)
  const [local, setLocal] = usePageState<string | null>(null)

  const select = useCallback(
    (ocid: string) => {
      if (page === null) setLocal(ocid)
      else selectShared(page, ocid)
    },
    [page, selectShared, setLocal],
  )

  return { selectedOcid: page === null ? local : shared, select }
}
