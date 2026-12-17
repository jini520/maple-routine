// 떠 있는 인벤토리 창의 자리. 창이 화면 밖으로 나가면 머리를 잡을 수 없어 다시 옮기지 못한다.
import { useInventoryWindowStore } from '../window-store'
import { placeInventoryWindow } from '../window-place'

const VIEWPORT = { width: 1440, height: 946 }

describe('인벤토리 창의 자리', () => {
  // 시안의 처음 자리와 접힘이다. 옮기기 전에는 오른쪽 아래에 붙어 접으면 머리가 아래로 내려간다.
  it('옮기기 전에는 오른쪽 아래 24 에 붙고, 접으면 머리가 아래에 붙는다', () => {
    expect(placeInventoryWindow(null, false, VIEWPORT)).toEqual({ x: 1104, y: 452 })
    expect(placeInventoryWindow(null, true, VIEWPORT)).toEqual({ x: 1104, y: 882 })
  })

  it('옮긴 자리는 왼쪽 위를 지키고, 화면 밖으로 끌어도 화면 안에 갇힌다', () => {
    expect(placeInventoryWindow({ x: 640, y: 296 }, false, VIEWPORT)).toEqual({ x: 640, y: 296 })
    expect(placeInventoryWindow({ x: 640, y: 296 }, true, VIEWPORT)).toEqual({ x: 640, y: 296 })
    expect(placeInventoryWindow({ x: -80, y: -30 }, false, VIEWPORT)).toEqual({ x: 0, y: 0 })
    expect(placeInventoryWindow({ x: 1400, y: 900 }, false, VIEWPORT)).toEqual({ x: 1128, y: 476 })
  })

  // 접은 채 아래 끝으로 옮긴 뒤 펼치면 판이 화면 밖으로 자란다. 펼친 높이로 다시 가둔다.
  it('아래 끝에 접어 둔 창을 펼치거나 화면이 작아지면 안으로 다시 든다', () => {
    expect(placeInventoryWindow({ x: 200, y: 906 }, true, VIEWPORT)).toEqual({ x: 200, y: 906 })
    expect(placeInventoryWindow({ x: 200, y: 906 }, false, VIEWPORT)).toEqual({ x: 200, y: 476 })
    expect(placeInventoryWindow({ x: 1104, y: 452 }, false, { width: 1024, height: 700 })).toEqual({ x: 712, y: 230 })
  })
})

describe('인벤토리 창의 상태', () => {
  beforeEach(() => useInventoryWindowStore.getState().reset())

  // 가방을 누른 것은 칸을 보려는 것이라 다시 열면 펼친 채 선다. 끌어 놓은 자리는 남는다.
  it('가방을 다시 누르면 닫히고, 다시 열면 옮긴 자리는 남고 펼친 채 선다', () => {
    const store = useInventoryWindowStore.getState()
    store.toggle()
    store.moveTo({ x: 300, y: 200 })
    store.setCollapsed(true)
    store.toggle()
    expect(useInventoryWindowStore.getState().open).toBe(false)

    useInventoryWindowStore.getState().toggle()
    expect(useInventoryWindowStore.getState()).toMatchObject({ open: true, collapsed: false, moved: { x: 300, y: 200 } })
  })

  it('로그아웃하면 닫히고 처음 자리로 돌아간다', () => {
    const store = useInventoryWindowStore.getState()
    store.toggle()
    store.moveTo({ x: 300, y: 200 })
    store.reset()

    expect(useInventoryWindowStore.getState()).toMatchObject({ open: false, collapsed: false, moved: null })
  })
})
