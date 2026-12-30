/** 아이템 가격 입력의 요약 카드 배치. 폰은 세 줄로 쌓고, 태블릿은 금액 오른쪽 끝에 건수 세 칸을 세워 한 줄로 놓는다 */
export const SUMMARY_CLASS = {
  phone: 'gap-2 rounded-[14px] bg-surface p-3',
  tablet: 'flex-row items-center gap-4 rounded-[14px] bg-surface px-4 py-3',
}

/** 태블릿 요약 카드의 건수 세 칸. 글자를 키워 금액이 길어지면 이 폭이 준다 */
export const SUMMARY_COUNTS_STYLE = { marginLeft: 'auto', width: 300, flexShrink: 1 } as const
