import { worldLeapCopyOf } from '../copy'
import type { WorldLeapNotice } from '../world-leap'

const notice = (kind: WorldLeapNotice['kind'], name: string): WorldLeapNotice => ({
  kind,
  from: { ocid: `old-${name}`, name, world: '챌린저스', worldKey: 'challengers', jobClass: '렌', level: 280, imageUrl: null },
  to: { ocid: `new-${name}`, name, world: '스카니아', worldKey: 'scania', jobClass: '렌', level: 280 },
})

const 바꿈 = '관리 캐릭터를 옮긴 월드 기준으로 바꿀까요? 지난 기록은 그대로 남습니다.'
const 뺌 = '옮겨간 캐릭터는 이미 관리 중이에요. 조회할 수 없는 옛 캐릭터를 목록에서 뺄까요? 지난 기록은 그대로 남습니다.'

it.each<[string, readonly WorldLeapNotice[], { title: string; description: string; action: string }]>([
  ['1캐릭터', [notice('confirmed', '강은호')], { title: '강은호 님이 월드를 옮긴 것 같아요', description: 바꿈, action: '변경' }],
  [
    '이미 관리 중인 1캐릭터',
    [notice('alreadyTracked', '강은호')],
    { title: '강은호 님이 월드를 옮긴 것 같아요', description: 뺌, action: '목록에서 빼기' },
  ],
  [
    '2캐릭터부터',
    [notice('confirmed', '강은호'), notice('confirmed', '아델')],
    { title: '2캐릭터가 월드를 옮긴 것 같아요', description: 바꿈, action: '모두 변경' },
  ],
  // 바꿀 캐릭터가 하나라도 있으면 바꾸는 말을 쓴다. 빼는 말을 쓰면 바뀌는 캐릭터를 빼는 것으로 읽힌다.
  [
    '일부만 이미 관리 중',
    [notice('alreadyTracked', '강은호'), notice('confirmed', '아델')],
    { title: '2캐릭터가 월드를 옮긴 것 같아요', description: 바꿈, action: '모두 변경' },
  ],
  [
    '모두 이미 관리 중',
    [notice('alreadyTracked', '강은호'), notice('alreadyTracked', '아델')],
    { title: '2캐릭터가 월드를 옮긴 것 같아요', description: 뺌, action: '목록에서 빼기' },
  ],
])('%s', (_경우, notices, copy) => {
  expect(worldLeapCopyOf(notices)).toEqual(copy)
})
