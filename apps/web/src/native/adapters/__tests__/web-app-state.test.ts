// 탭이 보이는지를 앱의 앞 · 뒤로 옮기는지 본다. core 는 뒤로 가면 화면의 조회를 멈추고, 돌아오면 다시 받는다.
import { webAppStatePort, type VisibilityDocument } from '../web-app-state'

function fakeDocument(): VisibilityDocument & { hide(): void; show(): void; listeners: number } {
  let state: DocumentVisibilityState = 'visible'
  const listeners = new Set<() => void>()
  return {
    get visibilityState() {
      return state
    },
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    hide() {
      state = 'hidden'
      for (const listener of listeners) listener()
    },
    show() {
      state = 'visible'
      for (const listener of listeners) listener()
    },
    get listeners() {
      return listeners.size
    },
  }
}

describe('webAppStatePort', () => {
  it('탭을 가리면 뒤로, 다시 보이면 앞으로 알린다', () => {
    const doc = fakeDocument()
    const port = webAppStatePort(() => doc)
    const seen: string[] = []

    const stop = port.subscribe((next) => seen.push(next))
    doc.hide()
    expect(port.current()).toBe('background')
    doc.show()

    expect(seen).toEqual(['background', 'active'])
    expect(port.current()).toBe('active')
    stop()
    expect(doc.listeners).toBe(0)
  })
})
