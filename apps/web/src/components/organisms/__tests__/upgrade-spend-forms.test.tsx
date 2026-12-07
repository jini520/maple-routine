// 웹 가계부 창의 지출 심볼 강화 · 헥사 매트릭스 폼. 값과 저장할 기록은 앱과 같은 core 훅이 내고(그쪽 시험은 core
// `upgrade-spend-forms.spec` · `level-range.test`), 여기서는 웹이 480 창의 칸에 펼칠 때 정한 것을 본다. 레벨 격자의 탭 · 칸, 심볼 ·
// 코어 줄의 그림과 이름, 필요 조각 줄, 보관 체크와 가격 칸의 잠금이다.
import { hexaSkillRecordName } from '@maple-routine/core/lib/cashbook/hexa-matrix'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { HexaMatrixForm } from '../HexaMatrixForm'
import { SymbolForm } from '../SymbolForm'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const loadRememberedLevels = async () => ({})
const loadHexaStorages = async () => null

const characters = [{ ocid: 'ocid-ren', name: '렌캐릭', level: 285, worldKey: 'scania', jobClass: '렌' }]

function spend(over: Partial<SpendRecord>): SpendRecord {
  return {
    id: 'spend-1',
    recordedAt: '2026-10-01T03:00:00Z',
    ocid: 'ocid-ren',
    spentOn: '2026-10-01',
    category: 'symbol',
    item: null,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: null,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    ...over,
  }
}

/** `aria-label="Lv.n"` 칸 버튼의 여는 태그 */
function cell(markup: string, level: number): string {
  const at = markup.indexOf(`aria-label="Lv.${level}"`)
  return markup.slice(markup.lastIndexOf('<button', at), markup.indexOf('>', at) + 1)
}

describe('심볼 강화 폼', () => {
  const shared = { dateKey: '2026-10-01', characters, loadRememberedLevels, onSave: noop, onClose: noop }

  // 심볼마다 만렙이 달라 격자를 그릴 수 없다. 칸은 흐리게 서고 누를 수 없으며, 무엇을 먼저 할지 레벨 줄이 말한다.
  it('새 기록은 레벨 줄이 심볼을 먼저 고르라 하고, 격자의 탭 · 칸이 흐리게 잠기며 저장을 못 누른다', () => {
    const markup = html(<SymbolForm {...shared} />)
    expect(markup).toContain('심볼을 먼저 고르세요')
    expect(markup).toMatch(/role="tab"[^>]*aria-label="강화 전 -"[^>]*disabled=""/)
    for (const level of [1, 20]) expect(cell(markup, level)).toContain('disabled=""')
    expect(markup).not.toContain('aria-label="Lv.21"')
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>저장/)
  })

  // 고쳐 열면 강화 전 탭부터 고른다. 강화 전은 만렙을 못 고른다. 올릴 단계가 없다.
  it('고쳐 열면 심볼 그림 · 이름과 강화 전 · 강화 후 탭이 서고, 강화 전 탭이 골라져 만렙 칸만 막힌다', () => {
    const record = spend({ item: '소멸의 여로 Lv.3 → 7', itemKey: 'road_of_vanishing', levelFrom: 3, levelTo: 7, mesoAmount: 7_700_000 })
    const markup = html(<SymbolForm {...shared} editing={record} onDelete={noop} />)
    expect(markup).toMatch(/aria-label="심볼 고르기"[\s\S]*?<img[^>]*>[\s\S]*?>소멸의 여로</)
    expect(markup).toMatch(/role="tab" aria-selected="true" aria-label="강화 전 Lv.3"/)
    expect(markup).toMatch(/role="tab" aria-selected="false" aria-label="강화 후 Lv.7"/)
    expect(cell(markup, 19)).not.toContain('disabled')
    expect(cell(markup, 20)).toContain('disabled=""')
    expect(markup).not.toContain('심볼을 먼저 고르세요')
    expect(markup).toContain('770<span class="text-lg">만</span>')
    expect(markup).toContain('>수정<')
  })
})

describe('헥사 매트릭스 폼', () => {
  const shared = {
    dateKey: '2026-10-01',
    characters,
    hexaStorageChecks: { useStorage: false, storageAsSpend: false },
    loadRememberedLevels,
    loadHexaStorages,
    onSave: noop,
    onClose: noop,
  }
  const 선참 = '매화검 본초 : 선참 VI'

  // 코어를 고르기 전에는 필요 조각이 없어 곱할 개수도 없다. 가격을 받으면 저장하려고 아무 값이나 넣게 된다.
  it('새 기록은 코어 줄이 캐릭터를 먼저 고르라 하고, 필요 조각이 - 이며 개당 가격 칸이 잠긴다', () => {
    const markup = html(<HexaMatrixForm {...shared} />)
    expect(markup).toMatch(/aria-label="코어 고르기"[^>]*disabled=""/)
    expect(markup).toContain('캐릭터를 먼저 고르세요')
    expect(markup).toMatch(/aria-label="강화 종류"[\s\S]*?aria-checked="true"[^>]*>헥사 스킬</)
    expect(markup).toMatch(/필요 조각[\s\S]*?>-</)
    expect(markup).toMatch(/aria-label="개당 가격"[^>]*disabled=""/)
    // 헥사 격자는 0 부터 30 까지 한 줄에 여덟 칸이다.
    expect(cell(markup, 0)).toContain('width:12.5%')
    expect(markup).toContain('aria-label="Lv.30"')
  })

  // 보관을 안 쓴 기록은 교환 불가만 뺀다. 줄인 수 옆에 원래 수가 취소선으로 남아야 무엇을 뺐는지 읽힌다.
  it('헥사 스킬 기록을 고쳐 열면 코어 종류와 이름이 한 줄에 서고, 필요 조각은 교환 불가를 뺀 수와 원래 수다', () => {
    const record = spend({
      category: 'hexa_matrix',
      item: hexaSkillRecordName(선참, 25, 28),
      itemKey: 선참,
      levelFrom: 25,
      levelTo: 28,
      mesoAmount: 300 * 7_200_000,
      hexa: { fragmentCount: 345, untradableFragmentCount: 45, fragmentPrice: 7_200_000, activation: null, useStorage: false, storageAsSpend: false, storageUses: [] },
    })
    const markup = html(<HexaMatrixForm {...shared} editing={record} onDelete={noop} />)
    expect(markup).toMatch(/aria-label="강화 종류"[^>]*aria-disabled="true"/)
    expect(markup).toMatch(/aria-label="코어 고르기"[\s\S]*?>마스터리 코어<[\s\S]*?>매화검 본초 : 선참 VI</)
    expect(markup).toMatch(/role="tab" aria-selected="true" aria-label="강화 전 Lv.25"/)
    expect(markup).toMatch(/>300<\/span><span[^>]*line-through[^>]*>345</)
    expect(markup).toMatch(/aria-label="교환 불가"[^>]*value="45"/)
    expect(markup).toMatch(/aria-label="개당 가격"[^>]*value="7,200,000"/)
    expect(markup).not.toMatch(/aria-label="개당 가격"[^>]*disabled=""/)
    // 보관을 읽기 전이라 가져올 개수를 모른다. 보관을 안 쓰는 기록이라 지출 체크도 없다.
    expect(markup).toMatch(/role="checkbox" aria-checked="false" aria-label="보관 중인 조각 사용"[\s\S]*?>-</)
    expect(markup).not.toContain('지출로 기록하기')
    expect(markup).toContain('21<span class="text-lg">억</span> 6<span class="text-lg">천</span><span class="text-lg">만</span>')
  })

  // 헥사 스탯은 강화마다 조각 수가 달라 강화 조각을 직접 친다. 활성화 몫을 둘째 줄에 갈라 적어야 친 수와 필요 조각이 맞는지 보인다.
  it('활성화를 포함한 헥사 스탯 기록을 고쳐 열면 활성화 체크 · 강화에 쓴 조각과 필요 조각의 둘째 줄이 선다', () => {
    const record = spend({
      category: 'hexa_matrix',
      item: '헥사 스탯 Ⅱ',
      itemKey: 'hexa_stat_2',
      mesoAmount: 340 * 7_200_000,
      hexa: { fragmentCount: 340, untradableFragmentCount: 0, fragmentPrice: 7_200_000, activation: true, useStorage: true, storageAsSpend: false, storageUses: [] },
    })
    const markup = html(<HexaMatrixForm {...shared} editing={record} />)
    expect(markup).toMatch(/aria-label="강화 종류"[\s\S]*?aria-checked="true"[^>]*>헥사 스탯</)
    expect(markup).toMatch(/aria-label="스탯 고르기"[\s\S]*?>헥사 스탯 Ⅱ</)
    expect(markup).toMatch(/role="checkbox" aria-checked="true" aria-label="이번 기록에 활성화 포함"[\s\S]*?>\+200개</)
    expect(markup).toMatch(/aria-label="강화에 쓴 조각"[^>]*value="140"/)
    expect(markup).toContain('활성화 200 + 강화 140')
    // 보관을 쓴 기록은 가격 줄에 보관 몫도 지출로 넣을지 고르는 체크가 선다. 체크는 가격 칸 앞에 선다.
    expect(markup).toMatch(/role="checkbox" aria-checked="false" aria-label="보관 중인 조각도 지출로 기록하기"[\s\S]*?aria-label="개당 가격"/)
  })
})
