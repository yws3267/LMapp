import { useCallback, useEffect, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { Badge, Button, Card, Empty, ErrorBox, Loading, styles as ui } from '../components/ui.js'
import { OUTCOME, PROPOSAL_ERROR, PROPOSAL_STATUS, formatTime, isApprovable, reasonLabel, sourceLabel } from '../utils/format.js'

/** 제안 카드: 변경 전후 시각은 서버의 changes 값을 사용 */
function ProposalCard({ proposal, busy, onApprove, onReject, onUndo }) {
  const tz = proposal.window?.timezone ?? 'Asia/Seoul'
  const changes = proposal.appliedChanges?.length ? proposal.appliedChanges : proposal.changes ?? []
  const pending = proposal.status === 'pending'
  const approvable = isApprovable(proposal)
  const statusTone = { pending: 'primary', applied: 'ok', rejected: 'gray' }[proposal.status] ?? 'gray'
  const source = proposal.decision?.source ?? proposal.explanation?.source

  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Badge tone={statusTone}>{PROPOSAL_STATUS[proposal.status] ?? proposal.status}</Badge>
        <Badge tone="gray">{proposal.trigger === 'automatic' ? '자동 감지' : '직접 요청'}</Badge>
      </View>
      <Text style={[ui.sub, source === 'mock' && { color: '#C92A2A' }]}>{sourceLabel(source)}</Text>
      {pending && !approvable && (
        <Text style={[ui.sub, { color: '#C92A2A' }]}>
          {proposal.expiresAt && new Date(proposal.expiresAt).getTime() <= Date.now()
            ? '확인 시간이 지났어요. 승인할 수 없어요.'
            : OUTCOME[proposal.outcome] ?? '바꿀 내용이 없어 승인할 수 없어요.'}
        </Text>
      )}

      {!!(proposal.decision?.reason || proposal.explanation?.text) && (
        <Text style={ui.text}>{proposal.decision?.reason || proposal.explanation.text}</Text>
      )}

      {changes.map((c, i) => (
        <View key={`${c.kind}-${c.scheduleId ?? c.todoId}-${i}`} style={{ marginTop: 6, gap: 2 }}>
          <Text style={{ fontWeight: '700', color: '#1F2A44' }}>
            {c.title} · {c.durationMinutes}분
          </Text>
          <Text style={ui.sub}>
            {c.kind === 'schedule_todo' ? '할 일 일정 배치' : '일정 이동'} · {reasonLabel(c.reasonCode)}
          </Text>
          <Text style={ui.sub}>
            변경 전: {c.before ? `${formatTime(c.before.startAt, tz)} ~ ${formatTime(c.before.endAt, tz)}` : '아직 배치되지 않음'}
          </Text>
          <Text style={[ui.sub, { color: '#3B5BDB' }]}>
            변경 후: {formatTime(c.after?.startAt, tz)} ~ {formatTime(c.after?.endAt, tz)}
          </Text>
        </View>
      ))}

      {proposal.unplaced?.map((u, i) => (
        <Text key={`u-${i}`} style={[ui.sub, { color: '#C92A2A' }]}>
          미배치: {u.title ?? `#${u.id}`} — {reasonLabel(u.reasonCode)}
        </Text>
      ))}

      {approvable && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <Button
            title="거절"
            variant="outline"
            style={{ flex: 1 }}
            loading={busy === `reject:${proposal.id}`}
            disabled={!!busy}
            onPress={() => onReject(proposal.id)}
          />
          <Button
            title={`승인 (${changes.length}건)`}
            style={{ flex: 1 }}
            loading={busy === `approve:${proposal.id}`}
            disabled={!!busy}
            onPress={() => onApprove(proposal.id)}
          />
        </View>
      )}
      {approvable && proposal.expiresAt && <Text style={ui.sub}>확인 기한: {formatTime(proposal.expiresAt, tz)}</Text>}
      {proposal.status === 'applied' && (
        <Button
          title="되돌리기"
          variant="outline"
          style={{ marginTop: 8 }}
          loading={busy === `undo:${proposal.id}`}
          disabled={!!busy}
          onPress={() => onUndo(proposal.id)}
        />
      )}
    </Card>
  )
}

export default function ProposalsScreen({ source }) {
  const [proposals, setProposals] = useState(null)
  const [error, setError] = useState('') // 승인·거절·되돌리기 실패
  const [loadError, setLoadError] = useState('') // 목록 조회 실패
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      setProposals(await source.listProposals())
      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    }
  }, [source])

  useEffect(() => {
    load()
  }, [load])

  async function act(kind, id) {
    setBusy(`${kind}:${id}`)
    setNotice('')
    setError('')
    try {
      const call = { approve: source.approveProposal, reject: source.rejectProposal, undo: source.undoProposal }[kind]
      const res = await call(id)
      if (res?.proposal) setProposals((list) => list.map((p) => (p.id === id ? { ...p, ...res.proposal } : p)))
      setNotice(
        kind === 'approve'
          ? res?.alreadyApplied ? '이미 적용된 변경안이에요.' : '승인했어요. 일정에 반영됐어요.'
          : kind === 'undo'
            ? res?.alreadyUndone ? '이미 되돌린 변경안이에요.' : '되돌렸어요. 바뀌기 전 일정으로 돌아갔어요.'
            : '거절했어요. 기존 일정을 그대로 둬요.',
      )
    } catch (err) {
      // 실패 문구는 남겨두고, 목록만 새로 받는다
      setError(PROPOSAL_ERROR[err.code] ?? err.message)
      await load()
    } finally {
      setBusy('')
    }
  }

  async function checkNow() {
    setBusy('preview')
    setNotice('')
    setError('')
    try {
      const p = await source.previewReplanning()
      await load()
      setNotice(isApprovable(p) ? '변경안을 만들었어요. 아래에서 확인하고 승인해 주세요.' : OUTCOME[p?.outcome] ?? '지금 일정을 확인했어요.')
    } catch (err) {
      setError(PROPOSAL_ERROR[err.code] ?? err.message)
    } finally {
      setBusy('')
    }
  }

  if (!proposals && !loadError) return <Loading text="제안을 불러오는 중…" />

  return (
    <ScrollView
      contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true)
            await load()
            setRefreshing(false)
          }}
        />
      }
    >
      <Button title="지금 겹치는 일정 확인하기" variant="outline" onPress={checkNow} loading={busy === 'preview'} disabled={!!busy} />
      {!!notice && <Text style={[ui.sub, { color: '#2B8A3E' }]}>{notice}</Text>}
      {!!error && <ErrorBox message={error} />}
      {!!loadError && <ErrorBox message={loadError} onRetry={load} />}
      {proposals?.length === 0 && <Empty text="아직 제안이 없어요. 일정이 겹치거나 마감이 가까운 할 일이 생기면 여기에 나타나요." />}
      {proposals?.map((p) => (
        <ProposalCard key={p.id} proposal={p} busy={busy} onApprove={(id) => act('approve', id)} onReject={(id) => act('reject', id)} onUndo={(id) => act('undo', id)} />
      ))}
    </ScrollView>
  )
}
