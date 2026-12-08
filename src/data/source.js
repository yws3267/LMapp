import * as api from '../api/lifemate.js'
import { mockAlerts, mockInterpret, mockInvitations, mockProposals, mockSchedules, mockSettings, mockTodos } from './mock.js'

/** 서버 모드(server) / 예시 데이터 모드(demo) 전환. 화면은 같은 함수만 부른다. */
export function createSource(mode) {
  if (mode === 'server') {
    return {
      mode,
      interpret: api.interpretText,
      executeDraft: api.executeDraft,
      cancelDraft: api.cancelDraft,
      listSchedules: async (from, to) => {
        const data = await api.listSchedules(from, to)
        return { schedules: data.schedules ?? [], timezone: data.timezone ?? 'Asia/Seoul' }
      },
      listTodos: async () => (await api.listTodos('open')).todos ?? [],
      completeTodo: async (id) => api.updateTodo(id, { isCompleted: true }),
      listProposals: async () => (await api.listProposals()).proposals ?? [],
      previewReplanning: async () => (await api.previewReplanning()).proposal,
      approveProposal: api.approveProposal, // { proposal, alreadyApplied }
      rejectProposal: api.rejectProposal, // { proposal }
      undoProposal: api.undoProposal, // { proposal, alreadyUndone }
      listInvitations: async () => (await api.listInvitations()).invitations ?? [],
      listAlerts: async () => (await api.listAlerts()).alerts ?? [],
      readAlert: async (id) => (await api.readAlert(id)).alert,
      respondAlert: async (id, answer) => (await api.respondAlert(id, answer)).alert,
      getSettings: async () => (await api.getSettings()).settings,
      updateSettings: async (fields) => (await api.updateSettings(fields)).settings,
    }
  }

  // 예시 모드: 메모리 안의 데이터만 바꾼다. 외부 AI·서버 호출 없음.
  let schedules = mockSchedules()
  let todos = mockTodos()
  let proposals = mockProposals()
  let alerts = mockAlerts()
  let settings = mockSettings()
  const delay = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 250))
  const setProposal = (id, patch) => {
    proposals = proposals.map((p) => (p.id === id ? { ...p, ...patch } : p))
    return proposals.find((p) => p.id === id)
  }
  const setAlert = (id, patch) => {
    alerts = alerts.map((a) => (a.id === id ? { ...a, ...patch } : a))
    return alerts.find((a) => a.id === id)
  }

  return {
    mode,
    interpret: (text) => delay(mockInterpret(text)),
    executeDraft: () => delay({ status: 'completed', message: '예시 모드라 실제로 저장하지는 않았어요.', result: {}, next: null }),
    cancelDraft: () => delay({}),
    listSchedules: () => delay({ schedules, timezone: 'Asia/Seoul' }),
    listTodos: () => delay(todos.filter((t) => !t.isCompleted)),
    completeTodo: (id) => {
      todos = todos.map((t) => (t.id === id ? { ...t, isCompleted: true } : t))
      return delay(todos.find((t) => t.id === id))
    },
    listProposals: () => delay(proposals),
    previewReplanning: () => delay(proposals[0]),
    approveProposal: (id) => delay({ proposal: setProposal(id, { status: 'applied', appliedChanges: proposals.find((p) => p.id === id)?.changes }), alreadyApplied: false }),
    rejectProposal: (id) => delay({ proposal: setProposal(id, { status: 'rejected' }) }),
    undoProposal: (id) => delay({ proposal: setProposal(id, { status: 'undone' }), alreadyUndone: false }),
    listInvitations: () => delay(mockInvitations()),
    listAlerts: () => delay(alerts),
    readAlert: (id) => delay(setAlert(id, { isRead: true })),
    respondAlert: (id, answer) => delay(setAlert(id, { isRead: true, answer })),
    getSettings: () => delay(settings),
    updateSettings: (fields) => {
      settings = { ...settings, ...fields }
      return delay(settings)
    },
  }
}
