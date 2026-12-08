/** 화면 표시용 문구·시각 */

export const PROPOSAL_STATUS = {
  pending: '승인 대기',
  applied: '적용 완료',
  rejected: '거절됨',
  expired: '만료됨',
  stale: '오래된 제안',
  undone: '되돌림 완료',
}

export const ALERT_KIND = {
  completion_question: '완료 확인',
  auto_applied: '자동 조정 결과',
  undone: '되돌리기 결과',
  needs_attention: '확인할 내용',
}

const REASONS = {
  SCHEDULE_CONFLICT: '다른 일정과 겹쳐요',
  EXPLICIT_REPLAN: '직접 다시 계획하기를 요청했어요',
  TODO_DEADLINE: '마감 전에 할 일을 배치해요',
  NO_AVAILABLE_SLOT: '허용 시간 안에서 빈 시간을 찾지 못했어요',
  REPLANNING_DISABLED: '설정에서 재계획 동의를 켜주세요',
  MISSING_AVAILABILITY: '사용 가능한 요일과 시간을 설정해주세요',
}

export const reasonLabel = (code) => REASONS[code] ?? (code ? `확인 필요: ${code}` : '')

export function formatTime(value, timezone = 'Asia/Seoul') {
  if (!value) return '미정'
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: timezone,
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(value))
  } catch {
    return new Date(value).toLocaleString()
  }
}

export function formatClock(value, timezone = 'Asia/Seoul') {
  if (!value) return '--:--'
  try {
    return new Intl.DateTimeFormat('ko-KR', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
      new Date(value),
    )
  } catch {
    return new Date(value).toTimeString().slice(0, 5)
  }
}

/** 사용자 시간대 기준 날짜 문자열 (YYYY-MM-DD) */
export function dateKey(value = new Date(), timezone = 'Asia/Seoul') {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(value))
  const get = (type) => parts.find((p) => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

// 날짜 문자열끼리 더하기 (시간대 영향 없음)
export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
export function dayLabel(date, today) {
  if (date === today) return '오늘'
  if (date === addDays(today, 1)) return '내일'
  const d = new Date(`${date}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEK[d.getUTCDay()]})`
}

/** 일정 한 건의 날짜·시각 (timeMode별) */
export function scheduleWhen(item, timezone = 'Asia/Seoul') {
  if (item.timeMode === 'date_only' || item.timeMode === 'all_day' || (!item.startAt && item.startDate)) {
    return { date: item.startDate, time: item.timeMode === 'date_only' ? '날짜만' : '종일' }
  }
  const date = dateKey(item.startAt, timezone)
  const start = formatClock(item.startAt, timezone)
  if (!item.endAt) return { date, time: `${start} ~ 종료 미정` }
  const endDate = dateKey(item.endAt, timezone)
  const end = formatClock(item.endAt, timezone)
  return { date, time: endDate === date ? `${start} ~ ${end}` : `${start} ~ 다음날 ${end}` }
}

/** 승인 버튼을 보여도 되는 제안: 대기 + 준비 완료 + 변경 1건 이상 + 만료 전 */
export function isApprovable(p, now = Date.now()) {
  return p.status === 'pending' && p.outcome === 'ready' && (p.changes?.length ?? 0) > 0 &&
    (!p.expiresAt || new Date(p.expiresAt).getTime() > now)
}

export const OUTCOME = {
  no_changes: '바꿀 필요가 없어요',
  needs_input: '추가 정보가 필요해요',
  unplaceable: '빈 시간을 찾지 못했어요',
  search_limit: '확인할 일정이 너무 많아 보류했어요',
  disabled: '재계획이 꺼져 있어요',
}

export const PROPOSAL_ERROR = {
  REPLAN_002: '그 사이 일정이 바뀌었어요. 목록을 새로 받아 다시 확인해주세요.',
  REPLAN_003: '확인 시간이 지나 만료된 변경안이에요.',
  REPLAN_004: '지금은 이 변경안을 적용할 수 없어요.',
  REPLAN_005: '설정에서 일정 재계획 동의가 꺼져 있어요.',
  REPLAN_007: '되돌리면 다른 일정과 겹치거나 이미 시작된 일정이 있어 되돌릴 수 없어요. 현재 일정을 확인해 주세요.',
}

/** 결정 출처 표시: 규칙 / 실제 AI / 모의 시연 */
export function sourceLabel(source) {
  if (source === 'mock') return '모의 AI 시연 — 실제 AI 호출 없음'
  if (source === 'ai') return '실제 AI 선택'
  return '규칙 기반 · AI 호출 없음'
}

export const INVITATION_STATUS = {
  pending: '초대 응답 대기',
  needs_rescheduling: '다른 시간 재조율 필요',
  confirmed: '전원 동의 · 약속 확정',
  superseded: '새 약속안으로 바뀜',
  cancelled: '주최자가 취소함',
  expired: '응답 기한 만료',
}
export const MY_RESPONSE = { pending: '내 응답 대기', accepted: '수락함', declined: '거절함', withdrawn: '수락 철회' }
