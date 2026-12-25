/**
 * @jest-environment jsdom
 */
// iOS Safari 는 글자가 16 보다 작은 입력칸에 들어가면 화면을 키우고 키보드를 내려도 되돌리지 않는다. 그 기기에만 `maximum-scale=1` 을 적은
// `viewport` 를 다는지 본다. 안드로이드 Chrome 은 이 값을 따라 두 손가락 확대까지 막으므로 달면 안 된다.
import { IOS_VIEWPORT_SCRIPT } from '../ios-viewport'

const BAKED = 'width=device-width, initial-scale=1'

const DEVICES = {
  iphone: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 },
  // 아이패드의 Safari 는 처음 설정에서 맥이라고 알린다. 맥에는 손가락으로 누르는 화면이 없다.
  ipad: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 },
  mac: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 },
  android: { userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36', platform: 'Linux armv81', maxTouchPoints: 5 },
} as const

/** 구운 `viewport` 하나가 든 문서에서 스크립트를 돌린 뒤의 `viewport` 들 */
function viewportsOn(device: keyof typeof DEVICES): string[] {
  document.head.innerHTML = `<meta name="viewport" content="${BAKED}">`
  new Function('navigator', IOS_VIEWPORT_SCRIPT)(DEVICES[device])
  return [...document.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]')].map((meta) => meta.content)
}

describe('아이폰 · 아이패드의 viewport', () => {
  // 구운 것을 고치면 React 가 하이드레이션 때 원래 값을 뒤에 다시 넣고, 브라우저는 뒤의 것을 따른다.
  it('구운 것은 그대로 두고 확대를 1 로 묶은 것을 그 뒤에 하나 더 단다', () => {
    const expected = [BAKED, `${BAKED}, maximum-scale=1`]
    expect(viewportsOn('iphone')).toEqual(expected)
    expect(viewportsOn('ipad')).toEqual(expected)
  })

  it('안드로이드와 맥에는 달지 않는다', () => {
    expect(viewportsOn('android')).toEqual([BAKED])
    expect(viewportsOn('mac')).toEqual([BAKED])
  })
})
