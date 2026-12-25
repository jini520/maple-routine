// 웹 가계부의 기록 추가 · 고치기 창. 앱과 같은 값(core `etc-income-form` · `item-sale-form`)을 480 창의 칸에 펼칠 때 웹에서 정한 것을 본다.
// 기록 추가 버튼, 분류 고르기의 아직 못 여는 분류, 칸 아래에 뜨는 금액 팝오버와 아이템 이름 목록, 고치기 창의 바닥 버튼이다.
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import { incomePickerCategories } from '@maple-routine/core/lib/cashbook/categories'
import { Coins } from 'lucide-react'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { AmountFigure } from '../../molecules/AmountFigure'
import { AmountPopover } from '../../molecules/AmountPopover'
import { ItemSuggest } from '../../molecules/ItemSuggest'
import { AddMenu } from '../AddMenu'
import { CashbookCategoryPicker } from '../CashbookCategoryPicker'
import { WEB_INCOME_KEYS } from '../CashbookModal'
import { EtcIncomeForm } from '../EtcForms'
import { ItemSaleForm } from '../ItemSaleForm'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)

const characters = [{ ocid: 'ocid-eunho', name: '강은호', level: 287, worldKey: 'scania' }]

function income(over: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: 'income-1',
    recordedAt: '2026-11-26T03:00:00Z',
    ocid: 'ocid-eunho',
    earnedOn: '2026-11-26',
    category: 'etc',
    item: null,
    itemKey: null,
    mesoAmount: null,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    ...over,
  }
}

/** `data-cashbook-category` 칸 하나의 마크업 */
function tile(markup: string, key: string): string {
  const start = markup.lastIndexOf('<button', markup.indexOf(`data-cashbook-category="${key}"`))
  return markup.slice(start, markup.indexOf('</button>', start))
}

describe('기록 추가 버튼', () => {
  // 웹은 머리 줄의 버튼이 기록을 더하는 곳이다. 아이콘만 두면 무엇을 더하는지 모른다.
  it('글자를 주면 ＋ 와 글자가 함께 선 알약이고, 메뉴가 열리는 버튼으로 읽힌다', () => {
    const markup = html(<AddMenu label="기록 추가" triggerLabel="기록 추가" items={[{ key: 'income', label: '수입', description: '설명', icon: Coins }]} onSelect={noop} />)
    expect(markup).toContain('aria-haspopup="menu"')
    expect(markup).toMatch(/<svg[^>]*>.*<\/svg>기록 추가<\/button>/)
  })
})

describe('분류 고르기', () => {
  // 웹에 아직 폼이 없는 분류를 누르면 아무 일이 없다. 숨기면 그 분류가 있다는 것이 안 보여 흐리게 잠근다.
  it('웹이 여는 분류만 누를 수 있고 나머지는 흐리게 잠근다', () => {
    const markup = html(<CashbookCategoryPicker categories={incomePickerCategories()} openKeys={['item_sale', 'etc']} onSelect={noop} />)
    expect(tile(markup, 'item_sale')).not.toContain('disabled')
    expect(tile(markup, 'hunting')).toContain('disabled')
    expect(tile(markup, 'hunting')).toContain('opacity-40')
  })

  // 수입은 분류마다 웹 폼이 있다. 고르기에 서는 분류가 하나라도 잠기면 그 수입은 웹에서 못 적는다.
  it('수입 분류 고르기의 분류는 모두 웹에서 열린다', () => {
    const markup = html(<CashbookCategoryPicker categories={incomePickerCategories()} openKeys={WEB_INCOME_KEYS} onSelect={noop} />)
    for (const category of incomePickerCategories()) expect(tile(markup, category.key)).not.toContain('disabled')
  })
})

describe('금액 팝오버', () => {
  it('메소 칸은 읽기 · 단위 · 메소 칩을, 개수 칸은 +10 · +1 만 보인다', () => {
    const meso = html(
      <AmountPopover
        reading="34억 7400만"
        unitWord="메소"
        unit={{ selected: 'base', onSelect: noop }}
        chips={[
          { label: '+100만', value: 1_000_000 },
          { label: '+100억', value: 10_000_000_000 },
        ]}
        onChip={noop}
      />,
    )
    expect(meso).toContain('34억 7400만')
    expect(meso).toContain('aria-label="금액 단위"')
    expect(meso).toContain('+100억')
    expect(meso).toContain('Enter 로 넣기 · Esc 로 되돌리기')
    const count = html(
      <AmountPopover
        reading={null}
        chips={[
          { label: '+10', value: 10 },
          { label: '+1', value: 1 },
        ]}
        onChip={noop}
      />,
    )
    expect(count).toContain('+10')
    expect(count).not.toContain('금액 단위')
  })

  // 아이폰의 숫자 키보드에는 Enter 도 Esc 도 없다
  it('키 안내는 손가락으로 누르는 기기에서 숨긴다', () => {
    const markup = html(<AmountPopover reading={null} chips={[]} onChip={noop} />)
    expect(markup).toMatch(/<p class="[^"]*pointer-coarse:hidden[^"]*">Enter 로 넣기 · Esc 로 되돌리기<\/p>/)
  })
})

describe('아이템 이름 목록', () => {
  // 위아래 키로 고르는 줄이 하나 늘 강조돼 있어야 Enter 가 무엇을 고를지 안다.
  it('맞는 아이템 줄의 첫 줄을 강조하고, 더 있는 수를 바닥에 적는다', () => {
    const rows = ['귀고리', '눈장식', '벨트'].map((part) => ({ key: part, name: `익셉셔널 해머(${part})`, icon: null }))
    const markup = html(<ItemSuggest typed="익셉셔널" rows={rows} more={2} active={0} onPick={noop} onTypeOwn={noop} />)
    expect(markup.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(markup.indexOf('aria-selected="true"')).toBeLessThan(markup.indexOf('익셉셔널 해머(귀고리)'))
    // 키 안내만 손가락으로 누르는 기기에서 숨기고, 더 있는 수는 남긴다.
    expect(markup).toMatch(/2개 더 있어요<span class="pointer-coarse:hidden"> · 위아래 키로 고르고 Enter<\/span>/)
  })

  it('맞는 아이템이 없으면 친 이름을 그대로 쓰는 줄 하나다', () => {
    const markup = html(<ItemSuggest typed="크로노스 망토" rows={[]} more={0} active={0} onPick={noop} onTypeOwn={noop} />)
    expect(markup).toContain('‘크로노스 망토’ 직접 입력')
  })
})

describe('큰 숫자', () => {
  // 앱과 같다. 조 · 억 · 만 · 천 은 한 단계 작게 서고, 0 은 흐린 글자다.
  it('한국어 단위로 접고 단위 글자만 작게, 0 은 흐리게 선다', () => {
    const markup = html(<AmountFigure value={3_369_780_000} unit="메소" />)
    expect(markup).toContain('33<span class="text-lg">억</span>')
    expect(html(<AmountFigure value={0} unit="메소" />)).toContain('text-text-subtle')
  })
})

describe('수입 폼', () => {
  // 고치기 창은 주 버튼이 `수정` 이고 그 아래 빨간 `삭제` 다. 새 기록은 다 채우기 전까지 `저장` 을 못 누른다.
  it('아이템 판매를 고쳐 열면 친 판매 대금과 수정 · 삭제가 선다', () => {
    const record = income({
      category: 'item_sale',
      item: '몽환의 벨트',
      itemKind: 'equipment',
      mesoAmount: 3_369_780_000,
      saleFeePercent: 3,
      saleFeeMeso: 104_220_000,
    })
    const markup = html(<ItemSaleForm editing={record} dateKey="2026-11-26" characters={characters} onSave={noop} onDelete={noop} onClose={noop} />)
    expect(markup).toContain('value="3,474,000,000"')
    expect(markup).toContain('>수정<')
    expect(markup).toContain('>삭제<')
    expect(markup).toContain('33<span class="text-lg">억</span>')
  })

  it('새 기타 수입은 저장을 못 누르고, 메포를 고르면 시세 줄이 선다', () => {
    const fresh = html(<EtcIncomeForm dateKey="2026-11-26" characters={characters} accounts={[]} lastPointRate={null} onSave={noop} onClose={noop} />)
    expect(fresh).toMatch(/<button[^>]*disabled=""[^>]*>저장/)
    expect(fresh).not.toContain('시세 · 1억당')
    const point = html(
      <EtcIncomeForm
        editing={income({ pointAmount: 3000, pointPer100mMeso: 2500, quantity: 1 })}
        dateKey="2026-11-26"
        characters={characters}
        accounts={[]}
        lastPointRate={null}
        onSave={noop}
        onClose={noop}
      />,
    )
    expect(point).toContain('시세 · 1억당')
    expect(point).toContain('value="2,500"')
  })
})
