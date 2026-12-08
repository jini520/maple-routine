// 주소 그림을 기기 디스크에 남겨 그리고, 못 받았으면 다시 받는다.
//
// 넥슨 캐릭터 그림 응답에는 캐시 헤더가 없다. HTTP 캐시에 맡기면 그릴 때마다 서버에 다시 요청하고, 그 요청이 실패하면
// 빈 칸이 남는다. 다시 받는 때는 `useRetryAfterFailure` 테스트가 본다. 여기서는 그 때가 오면 그림을 새로 받는지 본다.
import { focusManager } from '@tanstack/react-query'
import { act, fireEvent } from '@testing-library/react-native'

import { renderAtom } from '../../../__tests__/render-atom'
import { RETRY_DELAY_MS } from '../../../../hooks/useRetryAfterFailure'
import { DiskCachedImage } from '../DiskCachedImage'

const 주소 = 'https://open.api.nexon.com/static/maplestory/character/look/ABC'

async function 포그라운드로돌아온다(): Promise<void> {
  await act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  focusManager.setFocused(true)
})

afterEach(() => {
  focusManager.setFocused(undefined)
  jest.useRealTimers()
})

describe('DiskCachedImage', () => {
  it('그림을 디스크 캐시에 남긴다', async () => {
    const { getByTestId } = await renderAtom(<DiskCachedImage testID="그림" uri={주소} />)

    expect(getByTestId('그림').props.cachePolicy).toBe('memory-disk')
  })

  it('못 받으면 다시 받는 때에 그림을 새로 받는다', async () => {
    const { getByTestId } = await renderAtom(<DiskCachedImage testID="그림" uri={주소} />)
    const 처음 = getByTestId('그림')

    await fireEvent(처음, 'error', { nativeEvent: { error: 'The network connection was lost.' } })
    await act(() => jest.advanceTimersByTime(RETRY_DELAY_MS))

    expect(getByTestId('그림')).not.toBe(처음)
  })

  it('받은 그림은 포그라운드로 돌아와도 새로 받지 않는다', async () => {
    const { getByTestId } = await renderAtom(<DiskCachedImage testID="그림" uri={주소} />)
    const 처음 = getByTestId('그림')

    await fireEvent(처음, 'load', { nativeEvent: { cacheType: 'disk', source: { url: 주소, width: 300, height: 300 } } })
    await 포그라운드로돌아온다()

    expect(getByTestId('그림')).toBe(처음)
  })
})
