// 핫픽스는 main 에서 따므로 develop 에서 쓴 번호가 그 브랜치에 보이지 않는다. 여러 출처를 함께 보는 판정이 틀리면
// 겹친 번호가 main 에 들어가고, 그때는 이미 출시한 ADR 파일의 이름을 바꿔야 한다.
import { parseMoves, planAdrNumber, readWorktreeSources } from '../adr-number.mjs'

describe('planAdrNumber', () => {
  it('+ 로 이은 번호 목록의 뒤쪽 번호까지 세어 다음 번호를 낸다', () => {
    const plan = planAdrNumber([
      { name: 'origin/main', files: ['ADR-011+190_live-update_protocol.md', 'ADR-187_game-data_item-catalog.md'] },
    ])

    expect(plan.next).toBe(191)
  })

  it('모든 출처 중 가장 큰 번호의 다음을 내고, 그 번호가 어느 출처에 있는지 알려 준다', () => {
    const worktree = '/repo/.claude/worktrees/branch-strategy'
    const plan = planAdrNumber([
      { name: 'origin/main', files: ['ADR-187_game-data_item-catalog.md'] },
      { name: 'origin/docs/multi-account', files: ['ADR-101+186_character_multi-account.md'] },
      { name: worktree, files: ['.DS_Store', 'ADR-187_game-data_item-catalog.md', 'ADR-188_release_branches.md'] },
    ])

    expect(plan.next).toBe(189)
    expect(plan.max).toEqual({ number: 188, source: worktree })
  })

  it('카테고리_기능 이 다른 두 파일이 같은 번호를 쓰면 충돌로 낸다', () => {
    const plan = planAdrNumber([
      { name: 'origin/develop', files: ['ADR-160+189_cashbook_exclusions.md'] },
      { name: 'origin/hotfix/ota-fix', files: ['ADR-011+138+189_live-update_protocol.md'] },
    ])

    expect(plan.collisions).toEqual([
      {
        number: 189,
        files: [
          { key: 'cashbook_exclusions', sources: ['origin/develop'] },
          { key: 'live-update_protocol', sources: ['origin/hotfix/ota-fix'] },
        ],
      },
    ])
  })

  // 파일을 나누며 번호를 옮기면 main · release 는 다음 출시까지 옛 파일 이름을 갖고 있다. 옮긴 것을 충돌로 보면 머지 전
  // 검사가 출시 때까지 늘 실패해, 진짜로 겹친 번호를 가려내지 못한다.
  it('옮긴 번호 표에 있는 번호는 옛 파일과 새 파일이 함께 있어도 충돌이 아니다', () => {
    const moves = new Map([[350, { from: 'design-system_web-screens', to: 'utility_web-page' }]])
    const plan = planAdrNumber(
      [
        { name: 'origin/main', files: ['ADR-335+350_design-system_web-screens.md'] },
        { name: 'origin/develop', files: ['ADR-335+492_design-system_web-screens.md', 'ADR-350_utility_web-page.md'] },
      ],
      moves,
    )

    expect(plan.collisions).toEqual([])
  })

  it('옮긴 번호 표에 없는 번호는 같은 두 파일 사이여도 충돌이다', () => {
    const moves = new Map([[350, { from: 'design-system_web-screens', to: 'utility_web-page' }]])
    const plan = planAdrNumber(
      [
        { name: 'origin/main', files: ['ADR-335+351_design-system_web-screens.md'] },
        { name: 'origin/develop', files: ['ADR-350+351_utility_web-page.md'] },
      ],
      moves,
    )

    expect(plan.collisions.map((c) => c.number)).toEqual([351])
  })

  it('같은 파일의 번호 목록이 출처마다 달라도 충돌이 아니다', () => {
    const plan = planAdrNumber([
      { name: 'origin/main', files: ['ADR-011+138_live-update_protocol.md'] },
      { name: 'origin/develop', files: ['ADR-011+138+189_live-update_protocol.md'] },
    ])

    expect(plan.collisions).toEqual([])
  })
})

// 외장 SSD 이미지가 안 열리면 `git worktree list` 에는 워크트리가 있는데 폴더가 없다. 건너뛰면 그 안의 커밋 안 한 번호를
// 안 본 채 겹침 없음으로 끝난다.
describe('readWorktreeSources', () => {
  it('워크트리마다 docs/adr 의 파일 이름을 출처로 낸다', () => {
    const files = { '/repo/docs/adr': ['ADR-370_navigation_stack.md'], '/ssd/wt/docs/adr': ['ADR-371_character_selection.md'] }

    const sources = readWorktreeSources(['/repo', '/ssd/wt'], (dir) => files[dir])

    expect(sources).toEqual([
      { name: '/repo', files: ['ADR-370_navigation_stack.md'] },
      { name: '/ssd/wt', files: ['ADR-371_character_selection.md'] },
    ])
  })

  it('하나라도 읽지 못하면 그 워크트리를 적어 던진다', () => {
    const readDir = (dir) => {
      if (dir === '/repo/docs/adr') return []
      throw Object.assign(new Error('no such file'), { code: 'ENOENT' })
    }

    expect(() => readWorktreeSources(['/repo', '/Volumes/MapleDev/wt'], readDir)).toThrow('/Volumes/MapleDev/wt')
  })
})

describe('parseMoves', () => {
  it('`옮긴 번호` 절의 표 줄만 읽는다', () => {
    const text = [
      '## 옮긴 번호',
      '',
      '| 번호 | 옛 파일 | 새 파일 |',
      '|---|---|---|',
      '| ADR-350 | `design-system_web-screens` | `utility_web-page` |',
      '',
      '## 상태',
      '| ADR-999 | `a_b` | `c_d` |',
    ].join('\n')

    expect(parseMoves(text)).toEqual(new Map([[350, { from: 'design-system_web-screens', to: 'utility_web-page' }]]))
  })
})
