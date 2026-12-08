import { useCallback, useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Badge, Button, Card, Empty, ErrorBox, Loading, styles as ui } from '../components/ui.js'
import { ALERT_KIND, INVITATION_STATUS, MY_RESPONSE, formatTime } from '../utils/format.js'

function InvitationCard({ inv }) {
  const accepted = (inv.participants ?? []).filter((p) => p.response === 'accepted').length
  const total = (inv.participants ?? []).length
  const myTurn = Boolean(inv.my) && ['pending', 'needs_rescheduling'].includes(inv.status) &&
    (inv.my.response !== 'accepted' || inv.my.personalPlanStatus !== 'ready')
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Badge tone={inv.status === 'confirmed' ? 'ok' : myTurn ? 'danger' : 'gray'}>{INVITATION_STATUS[inv.status] ?? '상태 확인 필요'}</Badge>
        {!!inv.my?.response && <Badge tone="gray">{MY_RESPONSE[inv.my.response] ?? inv.my.response}</Badge>}
      </View>
      <Text style={ui.title}>{inv.title}</Text>
      <Text style={ui.text}>{formatTime(inv.startAt)} ~ {formatTime(inv.endAt)}</Text>
      {total > 0 && <Text style={ui.sub}>참석 동의 {accepted}/{total}명 · {(inv.participants ?? []).map((p) => p.nickname).join(', ')}</Text>}
      {!!inv.responseDeadlineAt && inv.status === 'pending' && <Text style={ui.sub}>응답 기한: {formatTime(inv.responseDeadlineAt)}</Text>}
      {myTurn && <Text style={[ui.sub, { color: '#C92A2A' }]}>응답과 개인 일정 변경 확인은 웹에서 해주세요.</Text>}
    </Card>
  )
}

/** 초대 · 알림: GET /invitations (보기만), GET /replanning/alerts */
export default function InboxScreen({ source }) {
  const [invitations, setInvitations] = useState([])
  const [inviteError, setInviteError] = useState('')
  const [alerts, setAlerts] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setError('')
    setInviteError('')
    const [inv, al] = await Promise.allSettled([source.listInvitations(), source.listAlerts()])
    if (inv.status === 'fulfilled') setInvitations(inv.value)
    else setInviteError(inv.reason?.message ?? '초대를 불러오지 못했어요.')
    if (al.status === 'fulfilled') setAlerts(al.value)
    else setError(al.reason?.message ?? '알림을 불러오지 못했어요.')
  }, [source])

  useEffect(() => {
    load()
  }, [load])

  async function run(key, fn) {
    setBusy(key)
    setError('')
    try {
      const updated = await fn()
      if (updated) setAlerts((list) => list.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  if (!alerts && !error) return <Loading text="알림을 불러오는 중…" />

  return (
    <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
      <Text style={ui.title}>약속 초대</Text>
      {!!inviteError && <ErrorBox message={inviteError} onRetry={load} />}
      {!inviteError && invitations.length === 0 && <Empty text="받은 약속 초대가 없어요." />}
      {invitations.map((inv) => (
        <InvitationCard key={inv.id} inv={inv} />
      ))}

      <Text style={[ui.title, { marginTop: 8 }]}>알림 · 완료 확인</Text>
      {!!error && <ErrorBox message={error} onRetry={load} />}
      {alerts?.length === 0 && <Empty text="새 알림이 없어요." />}
      {alerts?.map((a) => {
        const askCompletion = a.kind === 'completion_question' && !a.answer
        return (
          <Card key={a.id} style={a.isRead && !askCompletion ? { opacity: 0.6 } : null}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Badge tone={askCompletion ? 'danger' : 'primary'}>{ALERT_KIND[a.kind] ?? '생활비서 알림'}</Badge>
              {!a.isRead && <Badge tone="gray">새 알림</Badge>}
            </View>
            <Text style={ui.title}>{a.detail?.title ?? '관리 중인 작업'}</Text>
            {!!a.detail?.reason && <Text style={ui.text}>{a.detail.reason}</Text>}
            <Text style={ui.sub}>{formatTime(a.createdAt)}</Text>

            {askCompletion ? (
              <>
                <Text style={ui.text}>이 작업을 끝냈나요?</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title="아직 못 끝냈어요"
                    variant="outline"
                    style={{ flex: 1 }}
                    disabled={!!busy}
                    loading={busy === `no:${a.id}`}
                    onPress={() => run(`no:${a.id}`, () => source.respondAlert(a.id, 'not_completed'))}
                  />
                  <Button
                    title="끝냈어요"
                    style={{ flex: 1 }}
                    disabled={!!busy}
                    loading={busy === `yes:${a.id}`}
                    onPress={() => run(`yes:${a.id}`, () => source.respondAlert(a.id, 'completed'))}
                  />
                </View>
              </>
            ) : a.answer ? (
              <Text style={[ui.sub, { color: '#2B8A3E' }]}>{a.answer === 'completed' ? '완료로 응답했어요' : '미완료로 응답했어요'}</Text>
            ) : (
              !a.isRead && (
                <Button
                  title="읽음으로 표시"
                  variant="outline"
                  disabled={!!busy}
                  loading={busy === `read:${a.id}`}
                  onPress={() => run(`read:${a.id}`, () => source.readAlert(a.id))}
                />
              )
            )}
          </Card>
        )
      })}
    </ScrollView>
  )
}
