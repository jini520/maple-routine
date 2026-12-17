// 넥슨 로그인의 짝을 탭에 두는 저장소. 손상되거나 옛 모양의 값을 짝으로 읽지 않고, 읽지 못한 값도 지우는지 본다.
import { nexonPendingStore, type TabStorage } from '../nexon-sign-in'

function memory(initial: Record<string, string> = {}): TabStorage & { readonly values: Map<string, string> } {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

describe('nexonPendingStore', () => {
  it('둔 짝을 한 번만 꺼낸다', () => {
    const tab = memory()
    const store = nexonPendingStore(() => tab)

    store.save({ redeemKey: '열쇠', fresh: true, returnTo: '/utility' })

    expect(store.take()).toEqual({ redeemKey: '열쇠', fresh: true, returnTo: '/utility' })
    expect(store.take()).toBeNull()
  })

  // 남기면 새로 고침이 같은 값을 다시 읽어 실패를 되풀이한다.
  it.each([
    ['JSON 이 아닌 값', '{열쇠'],
    ['열쇠가 없는 값', JSON.stringify({ fresh: true, returnTo: '/' })],
  ])('%s 은 짝이 아니고, 꺼내면서 지운다', (_name, raw) => {
    const tab = memory({ 'nexon-sign-in': raw })

    expect(nexonPendingStore(() => tab).take()).toBeNull()
    expect(tab.values.size).toBe(0)
  })

  it('돌아올 주소가 없으면 비로그인 홈이다', () => {
    const tab = memory({ 'nexon-sign-in': JSON.stringify({ redeemKey: '열쇠' }) })

    expect(nexonPendingStore(() => tab).take()).toEqual({ redeemKey: '열쇠', fresh: false, returnTo: '/' })
  })
})
