/** 목록을 좁히는 입력 칸. 상자는 44 인데 입력 칸은 20 이라, 상자 전체가 초점을 넘긴다. */
import { fireEvent } from '@testing-library/react-native'

import { clearFocusedInput, lastFocusedInput, renderAtom } from '../../../__tests__/render-atom'
import { SearchField } from '../SearchField'

describe('SearchField', () => {
  beforeEach(clearFocusedInput)

  it('상자의 여백을 누르면 입력 칸에 초점이 간다', async () => {
    const view = await renderAtom(
      <SearchField value="" onChange={jest.fn()} placeholder="아이템 검색" testID="search" />,
    )

    fireEvent.press(view.getByTestId('search-box'))

    expect(lastFocusedInput()?.testID).toBe('search')
  })
})
