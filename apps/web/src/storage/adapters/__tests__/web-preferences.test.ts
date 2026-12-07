// 설정 저장소가 core 의 키를 웹이 따로 쓰는 키와 섞지 않는지 본다. 데이터 삭제가 `keys()` 에서 지울 키를 찾는다.
import { webPreferencesPort, type KeyValueStorage } from '../web-preferences'

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size
    },
  }
}

describe('webPreferencesPort', () => {
  it('core 의 키만 돌려주고, 웹이 따로 쓰는 키는 읽지도 지우지도 않는다', async () => {
    const storage = memoryStorage({ 'web-theme': 'dark' })
    const port = webPreferencesPort(() => storage)

    await port.set('apiKey', 'abc')
    await port.set('manual:1', 'x')
    await port.remove('web-theme')

    expect(await port.keys()).toEqual(['apiKey', 'manual:1'])
    expect(await port.get('apiKey')).toBe('abc')
    expect(await port.get('web-theme')).toBeNull()
    expect(storage.getItem('web-theme')).toBe('dark')
  })
})
