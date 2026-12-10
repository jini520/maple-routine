// 빌드할 때 넣는 AdSense 값 읽기. 빈 값은 광고를 싣지 않는 것이고, 틀린 값은 광고가 조용히 수익 없이 나가지 않게 빌드를 멈추는지 본다.
import { adConfigFrom, adScriptUrl, adsTxt } from '../ad-config'

const CLIENT = 'ca-pub-1234567890123456'
const FILLED = { client: CLIENT, top: '1111111111', left: '2222222222', right: '3333333333' }

describe('AdSense 값', () => {
  it('게시자 ID 와 자리마다의 광고 단위 ID 를 읽는다. 앞뒤 공백은 지운다', () => {
    expect(adConfigFrom({ ...FILLED, top: ' 1111111111 ' }, 'production')).toEqual({
      client: CLIENT,
      slots: { top: '1111111111', left: '2222222222', right: '3333333333' },
      test: false,
    })
  })

  it('비었거나 넣지 않은 광고 단위 ID 의 자리는 광고가 없다', () => {
    expect(adConfigFrom({ client: CLIENT, top: '', left: undefined, right: '  ' }, 'production').slots).toEqual({
      top: null,
      left: null,
      right: null,
    })
  })

  it('게시자 ID 가 비면 광고 단위 ID 가 있어도 어느 자리에도 광고가 없다', () => {
    expect(adConfigFrom({ ...FILLED, client: '' }, 'production')).toEqual({
      client: null,
      slots: { top: null, left: null, right: null },
      test: false,
    })
  })

  it('개발 서버와 테스트는 실제 ID 가 있어도 테스트 광고다', () => {
    expect(adConfigFrom(FILLED, 'development').test).toBe(true)
    expect(adConfigFrom(FILLED, 'test').test).toBe(true)
  })

  it('틀린 꼴의 ID 는 어느 환경 변수인지 적고 빌드를 멈춘다', () => {
    expect(() => adConfigFrom({ ...FILLED, client: 'pub-1234567890123456' }, 'production')).toThrow('NEXT_PUBLIC_ADSENSE_CLIENT')
    expect(() => adConfigFrom({ ...FILLED, left: 'ca-pub-1/2' }, 'production')).toThrow('NEXT_PUBLIC_ADSENSE_SLOT_LEFT')
  })
})

describe('광고 스크립트 주소', () => {
  it('Google 광고 스크립트에 게시자 ID 를 붙인다', () => {
    expect(adScriptUrl(CLIENT)).toBe(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`)
  })
})

describe('ads.txt', () => {
  it('게시자 ID 를 Google 의 직접 판매자로 적는다. 게시자 ID 의 `ca-` 는 뺀다', () => {
    expect(adsTxt(CLIENT).split('\n').filter((line) => line !== '' && !line.startsWith('#'))).toEqual([
      'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0',
    ])
  })

  it('게시자 ID 가 없으면 판매자를 적지 않는다', () => {
    expect(adsTxt(null).split('\n').filter((line) => line !== '' && !line.startsWith('#'))).toEqual([])
  })
})
