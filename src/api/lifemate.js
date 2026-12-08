import { request } from './client.js'

/** 앱에서 쓰는 백엔드 API 목록 (/api/v1) */

export const getHealth = () => request('/health')

// 로그인 → { accessToken, tokenType, expiresIn }
export const login = (identifier, password) =>
  request('/auth/login', { method: 'POST', body: { identifier, password } })
export const getMe = () => request('/me')

// 자연어 입력: 해석 → 확인 카드 → 실행/취소. 버튼을 누를 때만 호출한다.
const enc = encodeURIComponent
export const interpretText = (text, extra = {}) =>
  request('/assistant/interpret', { method: 'POST', body: { text, ...extra }, timeout: 70000 })
export const executeDraft = (id, revision) =>
  request(`/assistant/drafts/${enc(id)}/execute`, { method: 'POST', body: { revision }, timeout: 70000 })
export const cancelDraft = (id, revision) =>
  request(`/assistant/drafts/${enc(id)}/cancel`, { method: 'POST', body: { revision } })

// 일정 · 할 일
export const listSchedules = (from, to) => request(`/schedules?from=${from}&to=${to}&limit=200`)
export const listTodos = (status = 'open') => request(`/todos?status=${status}&limit=200`)
export const updateTodo = (id, fields) => request(`/todos/${enc(id)}`, { method: 'PATCH', body: fields })

// 일정 변경안: 확인 요청 → 승인/거절 → 되돌리기
export const listProposals = () => request('/replanning/proposals')
export const previewReplanning = () =>
  request('/replanning/preview', { method: 'POST', body: { trigger: 'manual', scheduleIds: [], todoIds: [] } })
export const approveProposal = (id) => request(`/replanning/proposals/${enc(id)}/approve`, { method: 'POST', body: {} })
export const rejectProposal = (id) => request(`/replanning/proposals/${enc(id)}/reject`, { method: 'POST', body: {} })
export const undoProposal = (id) => request(`/replanning/proposals/${enc(id)}/undo`, { method: 'POST', body: {} })

// 공유 약속 초대 (앱은 목록 보기만)
export const listInvitations = () => request('/invitations')

// 앱 안 알림 · 완료 확인
export const listAlerts = () => request('/replanning/alerts')
export const readAlert = (id) => request(`/replanning/alerts/${enc(id)}/read`, { method: 'POST', body: {} })
export const respondAlert = (id, answer) =>
  request(`/replanning/alerts/${enc(id)}/respond`, { method: 'POST', body: { answer } })

// 동의 · 설정
export const getSettings = () => request('/replanning/settings')
export const updateSettings = (fields) => request('/replanning/settings', { method: 'PATCH', body: fields })
