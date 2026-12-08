import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Badge, Button, Card, Empty, ErrorBox, colors, styles as ui } from '../components/ui.js'
import { addDays, dateKey, dayLabel, isApprovable, scheduleWhen } from '../utils/format.js'

/**
 * 홈: 말로 입력 → 확인 카드 → 저장, 그리고 다가오는 일정·할 일·확인할 내용.
 * 서버 호출은 화면을 열 때 조회, 버튼을 누를 때 해석/실행뿐이다(조회만으로 AI를 부르지 않음).
 */
const TEXT_MAX = 200

function needsMyAnswer(inv) {
  return Boolean(inv.my) && ['pending', 'needs_rescheduling'].includes(inv.status) &&
    (inv.my.response !== 'accepted' || inv.my.personalPlanStatus !== 'ready')
}

function interpretationLabel(info) {
  if (!info) return '규칙 기반 해석'
  if (info.status === 'failed') return 'AI 해석 실패 · 문장을 고쳐주세요'
  if (info.source === 'mock') return '모의 해석 · 실제 AI 호출 없음'
  if (info.source === 'ai') return info.status === 'cached' ? '기존 AI 해석 재사용' : '실제 AI 해석'
  return '규칙 기반 해석 · AI 호출 없음'
}

function itemLabel(item) {
  if (item?.title) return item.when ? `${item.title} · ${item.when}` : item.title
  const day = typeof item?.date === 'string' ? `${Number(item.date.slice(5, 7))}/${Number(item.date.slice(8, 10))}` : ''
  if (item?.start && item?.end) return `${day} ${item.start}~${item.end}`.trim()
  if (Number.isInteger(item?.count)) return `${day} 일정 ${item.count}개`
  return day
}

function canExecute(result) {
  return Boolean(result && ['confirm', 'replan'].includes(result.mode) && typeof result.draftId === 'string' &&
    Number.isSafeInteger(result.revision) && result.supported !== false && result.interpretation?.status !== 'failed')
}

function AssistantCard({ result, busy, onExecute, onCancel, onAnswer, onChoose }) {
  const questions = Array.isArray(result.questions) ? result.questions : []
  const choices = (Array.isArray(result.choices) ? result.choices : []).filter((c) => c?.type && c?.id)
  const items = result.mode === 'query' && Array.isArray(result.items) ? result.items.slice(0, 10) : []
  const destructive = result.confirmation?.destructive
  return (
    <Card style={styles.assistantCard}>
      <Badge tone={result.interpretation?.source === 'mock' ? 'danger' : 'gray'}>{interpretationLabel(result.interpretation)}</Badge>
      {!!result.message && <Text style={ui.text}>{result.message}</Text>}
      {!!result.card && (
        <View style={styles.preview}>
          {!!result.card.title && <Text style={ui.title}>{result.card.title}</Text>}
          {result.card.rows?.map((row, i) => (
            <Text key={i} style={ui.sub}>
              {row.label}: <Text style={{ color: colors.text }}>{row.value}</Text>
            </Text>
          ))}
          {!!result.card.state && <Text style={[ui.sub, { marginTop: 4 }]}>{result.card.state}</Text>}
        </View>
      )}
      {questions.map((q, i) => (
        <View key={q.key || i} style={{ gap: 6 }}>
          {q.text !== result.message && <Text style={ui.text}>{q.text}</Text>}
          <View style={styles.wrap}>
            {q.options?.map((o, j) => (
              <Button key={j} title={o.label} variant="outline" disabled={busy} onPress={() => onAnswer(o.text || o.label)} />
            ))}
          </View>
        </View>
      ))}
      {choices.length > 0 && (
        <View style={styles.wrap}>
          {choices.map((c) => (
            <Button key={`${c.type}-${c.id}`} title={c.detail ? `${c.label} · ${c.detail}` : c.label} variant="outline" disabled={busy} onPress={() => onChoose(c)} />
          ))}
        </View>
      )}
      {items.map((item, i) => (
        <Text key={i} style={ui.text}>• {itemLabel(item)}</Text>
      ))}
      <View style={[styles.row, { marginTop: 6 }]}>
        <Button title="닫기" variant="outline" style={{ flex: 1 }} disabled={busy} onPress={onCancel} />
        {canExecute(result) && (
          <Button
            title={destructive ? `${result.confirmation?.action ?? '실행'} (되돌릴 수 없음)` : result.confirmation?.action || '이대로 저장'}
            style={[{ flex: 1 }, destructive && { backgroundColor: colors.danger }]}
            loading={busy}
            onPress={onExecute}
          />
        )}
      </View>
    </Card>
  )
}

export default function HomeScreen({ source, onNavigate }) {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [askError, setAskError] = useState('')
  const [notice, setNotice] = useState('')
  const memory = useRef({ text: '', target: null })

  const [data, setData] = useState(null) // { schedules, todos, timezone, proposals, invitations }
  const [loadError, setLoadError] = useState('')
  const [todoBusy, setTodoBusy] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const from = dateKey(new Date())
      const [cal, todos, proposals, invitations] = await Promise.all([
        source.listSchedules(from, addDays(from, 6)),
        source.listTodos(),
        source.listProposals().catch(() => []),
        source.listInvitations().catch(() => []),
      ])
      setData({ ...cal, todos, proposals, invitations })
    } catch (err) {
      setLoadError(err.message)
    }
  }, [source])

  useEffect(() => {
    load()
  }, [load])

  async function ask(raw, extra = {}) {
    const value = String(raw ?? '').replace(/\s+/g, ' ').trim()
    if (!value) return setAskError('말할 내용을 입력해 주세요.')
    if (value.length > TEXT_MAX) return setAskError(`${TEXT_MAX}자 이하로 입력해 주세요.`)
    const body = { ...extra }
    // 질문에 답하는 중이면 직전 초안을 이어서 고친다
    if (result?.draftId && Number.isSafeInteger(result.revision)) Object.assign(body, { draftId: result.draftId, revision: result.revision })
    if (memory.current.target && !body.context) body.context = memory.current.target
    setBusy(true)
    setAskError('')
    setNotice('')
    try {
      const res = await source.interpret(value, body)
      memory.current.text = value
      if (res.execution) {
        await afterExecute(res.execution)
      } else {
        const t = res.slots?.targetType && res.slots?.targetId ? { targetType: res.slots.targetType, targetId: String(res.slots.targetId) } : null
        if (t) memory.current.target = t
        setResult(res)
        if (res.interpretation?.status !== 'failed') setText('')
      }
    } catch (err) {
      setText(value)
      setAskError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function afterExecute(res) {
    if (res.status === 'partial') setAskError(res.message || '일부만 처리됐어요. 결과를 확인해 주세요.')
    else setNotice(res.message || '처리했어요.')
    if (res.target?.type && res.target?.id) memory.current.target = { targetType: res.target.type, targetId: String(res.target.id) }
    setResult(res.next ?? null)
    await load()
  }

  async function execute() {
    if (!canExecute(result)) return
    setBusy(true)
    setAskError('')
    try {
      await afterExecute(await source.executeDraft(result.draftId, result.revision))
    } catch (err) {
      setAskError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function close() {
    const previous = result
    setResult(null)
    setAskError('')
    memory.current = { text: '', target: null }
    if (previous?.draftId && Number.isSafeInteger(previous.revision)) {
      try {
        await source.cancelDraft(previous.draftId, previous.revision)
      } catch {
        setAskError('화면의 요청은 닫았어요. 서버 취소 확인은 실패했으니 새로 입력해 주세요.')
      }
    }
  }

  async function complete(todo) {
    setTodoBusy(todo.id)
    try {
      await source.completeTodo(todo.id)
      setNotice(`'${todo.title}'을(를) 완료로 표시했어요.`)
      await load()
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setTodoBusy(null)
    }
  }

  const tz = data?.timezone ?? 'Asia/Seoul'
  const today = dateKey(new Date(), tz)
  const now = Date.now()
  const upcoming = (data?.schedules ?? [])
    .filter((s) => s.status !== 'cancelled' && (s.endAt ? new Date(s.endAt).getTime() > now : true))
    .map((s) => ({ ...s, when: scheduleWhen(s, tz) }))
    .filter((s) => !s.when.date || s.when.date >= today)
    .sort((a, b) => `${a.when.date}${a.startAt ?? ''}`.localeCompare(`${b.when.date}${b.startAt ?? ''}`))
  const days = [...new Set(upcoming.map((s) => s.when.date))].slice(0, 4)
  const pendingProposals = (data?.proposals ?? []).filter((p) => isApprovable(p)).length
  const inviteCount = (data?.invitations ?? []).filter(needsMyAnswer).length

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
    >
      <Card>
        <Text style={ui.title}>말로 일정 정리하기</Text>
        <TextInput
          style={styles.input}
          placeholder="예: 내일 오후 3시에 팀 회의 1시간 잡아줘"
          value={text}
          onChangeText={(v) => { setText(v); setAskError('') }}
          maxLength={TEXT_MAX}
          editable={!busy}
          returnKeyType="send"
          onSubmitEditing={() => ask(text)}
        />
        <Button title="보내기" onPress={() => ask(text)} loading={busy && !result} disabled={busy} />
        <Text style={ui.sub}>저장 전에 항상 확인 카드를 보여줘요.</Text>
      </Card>

      {!!askError && <ErrorBox message={askError} />}
      {!!notice && <Text style={[ui.sub, { color: colors.ok }]}>{notice}</Text>}
      {result && (
        <AssistantCard
          result={result}
          busy={busy}
          onExecute={execute}
          onCancel={close}
          onAnswer={(t) => ask(t)}
          onChoose={(c) => ask(memory.current.text || '이 항목으로 이어서 해줘', { choice: { type: c.type, id: String(c.id) } })}
        />
      )}

      {(pendingProposals > 0 || inviteCount > 0) && (
        <Card style={{ borderColor: colors.primary, borderWidth: 1 }}>
          <Text style={ui.title}>지금 확인할 내용</Text>
          {pendingProposals > 0 && <Button title={`승인 기다리는 변경안 ${pendingProposals}개`} variant="outline" onPress={() => onNavigate('proposals')} />}
          {inviteCount > 0 && <Button title={`응답할 약속 초대 ${inviteCount}개`} variant="outline" onPress={() => onNavigate('inbox')} />}
        </Card>
      )}

      {!!loadError && <ErrorBox message={loadError} onRetry={load} />}
      {!data && !loadError && <Text style={ui.sub}>일정을 불러오는 중…</Text>}

      {data && (
        <Card>
          <Text style={ui.title}>다가오는 일정</Text>
          {days.length === 0 && <Text style={ui.sub}>앞으로 7일 동안 남은 일정이 없어요.</Text>}
          {days.map((d) => (
            <View key={d ?? 'none'} style={{ gap: 4, marginTop: 6 }}>
              <Text style={styles.day}>{d ? dayLabel(d, today) : '날짜 미정'}</Text>
              {upcoming.filter((s) => s.when.date === d).map((s) => (
                <View key={s.id} style={styles.row}>
                  <Text style={styles.time}>{s.when.time}</Text>
                  <Text style={[ui.text, { flex: 1 }]}>{s.title}</Text>
                </View>
              ))}
            </View>
          ))}
        </Card>
      )}

      {data && (
        <Card>
          <Text style={ui.title}>할 일</Text>
          {data.todos.length === 0 && <Text style={ui.sub}>남은 할 일이 없어요.</Text>}
          {data.todos.slice(0, 6).map((t) => (
            <View key={t.id} style={[styles.row, { alignItems: 'center' }]}>
              <View style={{ flex: 1 }}>
                <Text style={ui.text}>{t.title}</Text>
                <Text style={ui.sub}>
                  예상 {t.estimatedMinutes || 30}분 · {t.dueDate ? `마감 ${dayLabel(t.dueDate, today)}` : '마감 없음'}
                  {t.scheduleId ? ' · 시간 배치됨' : ''}
                </Text>
              </View>
              <Button title="완료" variant="outline" loading={todoBusy === t.id} disabled={!!todoBusy} onPress={() => complete(t)} />
            </View>
          ))}
        </Card>
      )}
      {data && data.todos.length === 0 && days.length === 0 && <Empty text="위 입력창에 말로 일정이나 할 일을 추가해 보세요." />}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginTop: 4,
  },
  assistantCard: { borderColor: colors.primary, borderWidth: 1 },
  preview: { backgroundColor: colors.bg, borderRadius: 12, padding: 12, gap: 2 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { fontSize: 13, fontWeight: '700', color: colors.primary },
  time: { width: 120, fontSize: 14, color: colors.sub },
})
