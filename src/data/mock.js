/** 예시 데이터 (백엔드 응답과 같은 모양). 서버·AI를 부르지 않는다. */

const MIN = 60 * 1000
const at = (minutesFromNow) => new Date(Date.now() + minutesFromNow * MIN).toISOString()
const today = () => new Date(Date.now() + 9 * 60 * MIN).toISOString().slice(0, 10)

export function mockSchedules() {
  return [
    { id: 101, title: '캡스톤 최종 발표 리허설', timeMode: 'timed', startAt: at(120), endAt: at(180), category: 'meeting', status: 'scheduled' },
    { id: 102, title: '네트워크 과제', timeMode: 'timed', startAt: at(150), endAt: at(240), category: 'study', status: 'scheduled' },
    { id: 103, title: '인터넷보안전문가 특강', timeMode: 'timed', startAt: at(1500), endAt: at(1620), category: 'study', status: 'scheduled' },
    { id: 104, title: '최종 발표', timeMode: 'date_only', startDate: today(), endDate: null, category: 'personal', status: 'scheduled' },
  ]
}

export function mockTodos() {
  return [
    { id: 55, title: '발표 자료 마무리', dueDate: today(), estimatedMinutes: 60, isCompleted: false, scheduleId: null },
    { id: 56, title: '리눅스 증명 준비', dueDate: null, estimatedMinutes: 90, isCompleted: false, scheduleId: null },
  ]
}

export function mockProposals() {
  return [
    {
      id: '9001',
      status: 'pending',
      trigger: 'automatic',
      outcome: 'ready',
      window: { timezone: 'Asia/Seoul' },
      decision: { source: 'mock', action: 'select', reason: '리허설과 과제 시간이 30분 겹쳐요. 과제를 리허설 뒤로 옮기는 안이에요.' },
      changes: [
        {
          kind: 'move_schedule',
          scheduleId: 102,
          title: '네트워크 과제',
          durationMinutes: 90,
          reasonCode: 'SCHEDULE_CONFLICT',
          before: { startAt: at(150), endAt: at(240) },
          after: { startAt: at(195), endAt: at(285) },
        },
      ],
      unplaced: [],
      issues: [],
      expiresAt: at(120),
    },
    {
      id: '9000',
      status: 'applied',
      trigger: 'manual',
      outcome: 'ready',
      window: { timezone: 'Asia/Seoul' },
      decision: { source: 'rule', action: 'select', reason: '마감이 가까운 할 일을 빈 시간에 배치했어요.' },
      changes: [
        {
          kind: 'schedule_todo',
          todoId: 57,
          title: '리눅스 실습 정리',
          durationMinutes: 60,
          reasonCode: 'TODO_DEADLINE',
          before: null,
          after: { startAt: at(-300), endAt: at(-240) },
        },
      ],
      unplaced: [],
      issues: [],
      expiresAt: null,
    },
  ]
}

export function mockInvitations() {
  return [
    {
      id: '31',
      title: '캡스톤 팀 회고',
      status: 'pending',
      startAt: at(2880),
      endAt: at(2940),
      responseDeadlineAt: at(1440),
      participants: [{ nickname: '김민석', response: 'accepted' }, { nickname: '안태규', response: 'pending' }, { nickname: '고연우', response: 'pending' }],
      my: { response: 'pending', personalPlanStatus: 'needs_review' },
    },
  ]
}

export function mockAlerts() {
  return [
    {
      id: '501',
      proposalId: '9000',
      kind: 'completion_question',
      detail: { title: '리눅스 실습 정리', reason: '배치한 시간이 지났어요.' },
      isRead: false,
      answer: null,
      createdAt: at(-230),
    },
  ]
}

export function mockSettings() {
  return {
    replanningEnabled: true,
    autoReplanningEnabled: true,
    aiExplanationEnabled: false,
    aiPersonalizationEnabled: false,
    autoApplyEnabled: false,
    timezone: 'Asia/Seoul',
  }
}

/** 예시 모드 자연어 입력: 저장 안 되는 확인 카드만 보여준다 */
export function mockInterpret(text) {
  return {
    mode: 'confirm',
    intent: 'schedule.create',
    message: `예시 모드예요. 서버에 연결하면 "${text}"를 해석해 확인 카드로 보여줘요.`,
    card: { title: text, rows: [{ label: '상태', value: '예시 · 저장되지 않음' }] },
    confirmation: { required: true, action: '예시로 추가', destructive: false },
    interpretation: { source: 'mock', status: 'succeeded' },
    draftId: 'mock-draft-0000000001',
    revision: 1,
  }
}
