// 화면이 고른 캐릭터를 읽고 쓰는 훅.
//
// 칸을 받은 화면(스케줄러와 그 위에 연 관리 화면)은 같은 캐릭터를 본다. 칸이 없는 화면(다른 곳에서 연 보스 관리 · 주간 보스
// 수입 계산기)은 화면 안에만 들어, 스케줄러의 선택을 바꾸지도 이어받지도 않는다.
import { act, renderHook } from '@testing-library/react-native'

import { useCharacterSelectionStore } from '../store'
import { useCharacterSelection } from '../use-selection'

beforeEach(() => {
  useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
})

it('같은 칸을 받은 두 화면은 한쪽에서 고른 캐릭터를 함께 본다', async () => {
  const { result: scheduler } = await renderHook(() => useCharacterSelection('boss'))
  const { result: manage } = await renderHook(() => useCharacterSelection('boss'))

  await act(async () => {
    manage.current.select('ocid-2')
  })

  expect(scheduler.current.selectedOcid).toBe('ocid-2')
  expect(useCharacterSelectionStore.getState().selectedOcidByPage.boss).toBe('ocid-2')
})

it('칸이 없는 화면은 스케줄러의 선택과 상관없이 처음 캐릭터에서 시작하고, 고른 것을 스토어에 쓰지 않는다', async () => {
  useCharacterSelectionStore.getState().select('boss', 'ocid-3')
  const { result } = await renderHook(() => useCharacterSelection(null))

  expect(result.current.selectedOcid).toBeNull()

  await act(async () => {
    result.current.select('ocid-2')
  })

  expect(result.current.selectedOcid).toBe('ocid-2')
  expect(useCharacterSelectionStore.getState().selectedOcidByPage).toEqual({ content: null, boss: 'ocid-3' })
})
