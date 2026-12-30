// 웹 인벤토리 창. 칸 · 메뉴 · 저장할 기록은 앱과 같은 core `inventory` 가 내고(그쪽 시험은 core `cells.spec` · `forms.spec`), 여기서는 웹이
// 정한 모양을 본다. 칸의 글자, 여섯 줄로 정한 판과 접은 창, 판매 · 삭제 · 넣기 창의 줄이다.
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { InventoryCellButton } from '../../molecules/InventoryCell'
import { InventoryAddModal, InventoryDeleteConfirm, InventorySaleModal } from '../InventoryModals'
import { InventoryWindow } from '../InventoryWindow'

const noop = () => {}
const save = async () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

function itemCell(over: Partial<InventoryItemCell['item']> & { itemKindKey?: InventoryItemCell['itemKindKey']; tag?: InventoryItemCell['tag'] } = {}): InventoryItemCell {
  const { itemKindKey = 'consumable', tag = null, ...item } = over
  const stored = {
    id: 'item-1',
    accountId: 'maple-a',
    worldKey: 'scania',
    itemKey: 'soul_ether_1',
    itemKindKey,
    quantity: 5,
    used: 0,
    purchased: 0,
    remaining: 5,
    ringLevel: null,
    ...item,
  }
  return { kind: 'item', item: stored, itemKey: stored.itemKey, itemKindKey, count: stored.remaining, ringLevel: stored.ringLevel, faceOcid: 'ocid-face', tag }
}

const ring = itemCell({ id: 'item-2', itemKey: 'risk_taker_ring', itemKindKey: 'equipment', remaining: 1, ringLevel: 4 })
const fragment = itemCell({ id: 'item-3', itemKey: 'sol_erda_fragment', itemKindKey: 'etc', worldKey: 'bera', remaining: 12, tag: '기타' })

function windowOf(cells: readonly InventoryCell[], collapsed = false): string {
  return html(
    <InventoryWindow
      cells={cells}
      faces={{}}
      tab="all"
      onSelectTab={noop}
      collapsed={collapsed}
      onCollapse={noop}
      position={{ x: 100, y: 80 }}
      onMove={noop}
      menuCellKey={null}
      onPressCell={noop}
      onAdd={noop}
      onClose={noop}
    />,
  )
}

describe('인벤토리 칸', () => {
  // 칸에는 그림만 크게 서고 글자는 작게 붙어서, 읽어 주는 이름이 그 칸이 무엇인지 모두 말해야 한다.
  it('읽어 주는 이름이 아이템 · 경로 · 반지 레벨 · 개수이고, 장비는 개수를 적지 않는다', () => {
    const consumable = html(<InventoryCellButton cell={fragment} face={null} expanded={false} onPress={noop} />)
    const equipment = html(<InventoryCellButton cell={ring} face={null} expanded={false} onPress={noop} />)

    expect(consumable).toContain('aria-label="솔 에르다 조각 기타 12개"')
    expect(consumable).toMatch(/>12<\/span>/)
    expect(equipment).toMatch(/aria-label="[^"]+ 4레벨"/)
    expect(equipment).toContain('>lv4<')
    expect(equipment).not.toMatch(/>1<\/span>/)
  })
})

describe('인벤토리 창', () => {
  // 판은 시안의 여섯 줄 높이로 정해 두고 빈 자리를 빈 칸으로 채운다. 칸이 서른을 넘으면 줄이 늘고 판 안에서 굴린다.
  it('판은 서른 자리를 빈 칸으로 채우고, 칸이 서른을 넘으면 다섯 칸씩 줄이 는다', () => {
    const few = windowOf([itemCell(), ring, fragment])
    const many = windowOf(Array.from({ length: 32 }, (_unused, index) => itemCell({ id: `item-${index}` })))

    expect(few.match(/<li[ >]/g)).toHaveLength(30)
    expect(many.match(/<li[ >]/g)).toHaveLength(35)
    expect(few).toContain('아이템 넣기')
  })

  it('접으면 머리 한 줄만 남아 탭 · 판 · 넣기 버튼이 없고, 접기 버튼은 펼치기가 된다', () => {
    const collapsed = windowOf([itemCell()], true)

    expect(collapsed).not.toContain('role="tablist"')
    expect(collapsed).not.toMatch(/<li[ >]/)
    expect(collapsed).not.toContain('아이템 넣기')
    expect(collapsed).toContain('aria-label="펼치기"')
    expect(windowOf([itemCell()])).toContain('aria-label="접기"')
  })
})

describe('인벤토리 판매 창', () => {
  // 기타 조각은 앱처럼 개당 가격 · 개수 줄이 아이템 블록 안에 선다. 블록 밖의 칸 줄은 다른 아이템의 단가 · 수량이다.
  it('기타 조각은 개당 가격 · 개수 줄이 블록 안에 서고, 블록 오른쪽에 남은 개수가 선다', () => {
    const markup = html(<InventorySaleModal cell={fragment} owner="메이플ID-a · 베라" onSave={save} onClose={noop} />)

    expect(markup).toContain('기타 조각 판매')
    expect(markup).toContain('메이플ID-a · 베라')
    expect(markup).toContain('>12개<')
    expect(markup).toMatch(/<label class="flex min-h-7 cursor-maple-text[^"]*"><span[^>]*>개당 가격<\/span>/)
    expect(markup).toMatch(/<label class="flex min-h-7 cursor-maple-text[^"]*"><span[^>]*>개수<\/span>/)
  })

  it('장비는 판매 대금 줄 하나이고 수량 줄과 남은 개수가 없다', () => {
    const markup = html(<InventorySaleModal cell={ring} owner="메이플ID-a · 스카니아" onSave={save} onClose={noop} />)

    expect(markup).toContain('판매 대금')
    expect(markup).not.toContain('>수량<')
    expect(markup).not.toContain('>1개<')
  })
})

describe('인벤토리 삭제 확인', () => {
  // 다른 칸을 눌렀으면 지우기 전에 알 수 있게 아이템 · 주인 · 남은 개수를 보인다.
  it('제목 아래에 지울 아이템 · 주인 · 남은 개수가 서고, 장비는 개수가 없다', () => {
    const markup = html(<InventoryDeleteConfirm cell={itemCell()} owner="메이플ID-a · 스카니아" onDelete={noop} onClose={noop} />)
    const equipment = html(<InventoryDeleteConfirm cell={ring} owner="메이플ID-a · 스카니아" onDelete={noop} onClose={noop} />)

    expect(markup).toContain('아이템을 삭제할까요?')
    expect(markup).toContain('메이플ID-a · 스카니아')
    expect(markup).toContain('>5개<')
    expect(markup).toMatch(/>취소<\/span><\/button><button[^>]*text-rise[^>]*><span>삭제<\/span><\/button>/)
    expect(equipment).not.toMatch(/>\d+개</)
  })
})

describe('인벤토리 넣기 창', () => {
  // 종류는 고른 아이템의 종류라 칸이 없고, 수량은 고른 아이템이 개수를 세는 종류일 때만 선다.
  it('주인 · 아이템 줄로 시작하고 종류 줄이 없으며, 아이템을 고르기 전에는 수량 줄이 없다', () => {
    const markup = html(<InventoryAddModal owners={[]} onSave={save} onClose={noop} />)

    expect(markup).toContain('아이템 넣기')
    expect(markup).toContain('메이플 ID · 월드 선택')
    expect(markup).toContain('placeholder="아이템 명"')
    expect(markup).not.toContain('>종류<')
    expect(markup).not.toContain('>수량<')
  })

  // 창은 저장소를 읽지 않고 배선이 넘긴 보기를 그린다. 화면 캔버스는 다 고른 창을 처음 값으로 연다
  it('배선이 넘긴 메이플 ID · 월드 보기에서 처음 값의 주인 · 아이템 · 수량을 그린다', () => {
    const owners = [{ accountId: 'maple-a', worldKey: 'scania', mapleIdName: '메이플ID-a', characterName: '낮잠곰', label: '메이플ID-a · 스카니아' }]
    const item = { key: 'life_whetstone', itemKey: 'life_whetstone', name: '생명의 연마석', kind: 'consumable', ringLevel: null } as const
    const markup = html(<InventoryAddModal owners={owners} initial={{ ownerKey: 'maple-a|scania', item, quantityText: '10' }} onSave={save} onClose={noop} />)

    expect(markup).toContain('메이플ID-a · 스카니아')
    expect(markup).toContain('생명의 연마석')
    expect(markup).toContain('>수량<')
    expect(markup).not.toContain('메이플 ID · 월드 선택')
  })
})
