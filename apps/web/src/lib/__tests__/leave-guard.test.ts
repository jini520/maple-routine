// 저장하지 않은 것이 있는 페이지를 떠나는 링크 가운데 확인 창으로 막을 것을 고른다. 같은 사이트의 다른 페이지로 가는 누름만 막고,
// 새 탭에서 여는 누름과 지금 페이지 · 다른 사이트로 가는 링크는 막지 않는다.
import { blockedHref } from '../leave-guard'

const here = { origin: 'https://maple.test', pathname: '/boss/manage' }
const click = (overrides: Partial<Parameters<typeof blockedHref>[1]> = {}) => ({
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
})
const link = (href: string, overrides: Partial<Parameters<typeof blockedHref>[0]> = {}) => ({ href, target: '', download: false, ...overrides })

describe('떠나기 확인으로 막을 링크', () => {
  it('같은 사이트의 다른 페이지로 가는 링크는 막고 갈 주소를 낸다', () => {
    expect(blockedHref(link('https://maple.test/boss'), click(), here)).toBe('/boss')
    expect(blockedHref(link('https://maple.test/settings/app#characters'), click(), here)).toBe('/settings/app#characters')
  })

  it('지금 페이지 · 다른 사이트 · 새 탭 · 내려받기 링크는 막지 않는다', () => {
    expect(blockedHref(link('https://maple.test/boss/manage#top'), click(), here)).toBeNull()
    expect(blockedHref(link('https://openapi.nexon.com/'), click(), here)).toBeNull()
    expect(blockedHref(link('https://maple.test/boss', { target: '_blank' }), click(), here)).toBeNull()
    expect(blockedHref(link('https://maple.test/data.csv', { download: true }), click(), here)).toBeNull()
  })

  it('보조 키를 누르거나 왼쪽이 아닌 단추로 누른 링크는 새 탭 · 새 창으로 열려 막지 않는다', () => {
    expect(blockedHref(link('https://maple.test/boss'), click({ metaKey: true }), here)).toBeNull()
    expect(blockedHref(link('https://maple.test/boss'), click({ shiftKey: true }), here)).toBeNull()
    expect(blockedHref(link('https://maple.test/boss'), click({ button: 1 }), here)).toBeNull()
  })
})
