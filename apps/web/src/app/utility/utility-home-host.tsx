'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'

import { UtilityHomeBody } from '../../components/templates/UtilityHomeBody'

/** 유틸리티 홈의 배선. 자주 묻는 질문만 읽고, 카드는 로그인 없이 정적 HTML 로 굽는다 */
export function UtilityHomeHost() {
  return <UtilityHomeBody faq={useFaqSheet('utility')} />
}
