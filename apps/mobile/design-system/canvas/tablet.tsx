/**
 * 화면 캔버스의 `App/태블릿` 페이지. 화면 페이지마다의 태블릿 장면을 한 줄씩 놓는다. 장면은 각 페이지 정의가 내보낸 것(`TABLET_SCENES`)이고,
 * 페이지마다 캔버스 화면을 두면 캔버스의 파일 수 한도를 넘어서 한 페이지에 묶는다
 */
import { TABLET_SCENES as BOSS_PROFIT } from './boss-profit'
import { TABLET_SCENES as BOSS_SCHEDULER } from './boss-scheduler'
import { TABLET_SCENES as CASHBOOK } from './cashbook'
import { TABLET_SCENES as CONTENT_SCHEDULER } from './content-scheduler'
import { TABLET_SCENES as ENTRY } from './entry'
import { TABLET_SCENES as INVENTORY } from './inventory'
import type { CanvasPage } from './layout'
import { TABLET_SCENES as PARTY_APPOINTMENTS } from './party-appointments'
import { TABLET_SCENES as SETTINGS } from './settings'
import { TABLET_SCENES as STATS } from './stats'
import { TABLET_SCENES as TODAY } from './today'
import { TABLET_SCENES as UTILITY } from './utility'

export const page: CanvasPage = {
  name: 'App/태블릿',
  rows: [
    [
      {
        kind: 'tablet',
        id: 'tablet-schedule-ledger',
        title: 'today · 스케줄러 · 보스 수입 · 가계부',
        rows: [
          { title: 'today', scenes: TODAY },
          { title: '파티 스케줄', scenes: PARTY_APPOINTMENTS },
          { title: '컨텐츠 스케줄러', scenes: CONTENT_SCHEDULER },
          { title: '보스 스케줄러', scenes: BOSS_SCHEDULER },
          { title: '보스 수입', scenes: BOSS_PROFIT },
          { title: '가계부 · 거래 내역', scenes: CASHBOOK },
        ],
      },
      {
        kind: 'tablet',
        id: 'tablet-others',
        title: '통계 · 인벤토리 · 유틸리티 · 더보기 · 진입',
        rows: [
          { title: '통계', scenes: STATS },
          { title: '인벤토리', scenes: INVENTORY },
          { title: '유틸리티', scenes: UTILITY },
          { title: '더보기', scenes: SETTINGS },
          { title: '진입', scenes: ENTRY },
        ],
      },
    ],
  ],
}
