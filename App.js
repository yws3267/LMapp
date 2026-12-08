import { useEffect, useMemo, useState } from 'react'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import LoginScreen from './src/screens/LoginScreen.js'
import HomeScreen from './src/screens/HomeScreen.js'
import ProposalsScreen from './src/screens/ProposalsScreen.js'
import InboxScreen from './src/screens/InboxScreen.js'
import SettingsScreen from './src/screens/SettingsScreen.js'
import { createSource } from './src/data/source.js'
import { clearToken, getToken } from './src/storage/token.js'
import { setUnauthorizedHandler } from './src/api/client.js'
import { getMe } from './src/api/lifemate.js'
import { colors } from './src/components/ui.js'

/** 로그인 → 하단 탭 4개 (홈 · 변경안 · 초대·알림 · 설정) */
const TABS = [
  { key: 'home', label: '홈', title: '말하면 정리되는 내 일정' },
  { key: 'proposals', label: '변경안', title: '승인할 일정 변경안' },
  { key: 'inbox', label: '초대·알림', title: '약속 초대 · 알림' },
  { key: 'settings', label: '설정', title: '동의 · 설정' },
]

export default function App() {
  const [session, setSession] = useState(null) // { mode: 'server' | 'demo', user }
  const [restoring, setRestoring] = useState(true)
  const [expired, setExpired] = useState(false)
  const [tab, setTab] = useState('home')
  const source = useMemo(() => (session ? createSource(session.mode) : null), [session])

  async function logout() {
    await clearToken()
    setSession(null) // 화면이 내려가며 입력·카드·목록도 함께 지워진다
    setTab('home')
  }

  useEffect(() => {
    // 서버가 401을 주면 저장한 토큰을 버리고 로그인 화면으로
    setUnauthorizedHandler(() => {
      clearToken()
      setSession((s) => (s?.mode === 'server' ? null : s))
      setExpired(true)
      setTab('home')
    })
    // 앱을 다시 열면 저장된 토큰을 /me로 확인해 로그인 유지
    ;(async () => {
      try {
        if (await getToken()) {
          const me = await getMe()
          setSession({ mode: 'server', user: me.user ?? null })
        }
      } catch {
        await clearToken()
      } finally {
        setRestoring(false)
      }
    })()
    return () => setUnauthorizedHandler(null)
  }, [])

  if (restoring) {
    return (
      <View style={[styles.screen, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  if (!session) {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen
          notice={expired ? '로그인이 만료됐어요. 다시 로그인해 주세요.' : ''}
          onLogin={(next) => {
            setExpired(false)
            setSession(next)
          }}
        />
      </>
    )
  }

  const current = TABS.find((t) => t.key === tab)
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{current.title}</Text>
        <Text style={[styles.mode, session.mode === 'demo' ? styles.modeDemo : styles.modeServer]}>
          {session.mode === 'demo' ? '예시 데이터 · AI 호출 없음' : '서버 연결'}
        </Text>
      </View>

      <View style={styles.body}>
        {tab === 'home' && <HomeScreen source={source} onNavigate={setTab} />}
        {tab === 'proposals' && <ProposalsScreen source={source} />}
        {tab === 'inbox' && <InboxScreen source={source} />}
        {tab === 'settings' && <SettingsScreen source={source} user={session.user} onLogout={logout} />}
      </View>

      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <Pressable key={t.key} style={styles.tab} onPress={() => setTab(t.key)} accessibilityRole="tab">
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
            {tab === t.key && <View style={styles.tabDot} />}
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingTop: Platform.OS === 'web' ? 24 : 56,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 20, flexShrink: 1, fontWeight: '800', color: colors.text },
  mode: { fontSize: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  modeDemo: { backgroundColor: '#FFF4E6', color: '#D9480F' },
  modeServer: { backgroundColor: '#EBFBEE', color: '#2B8A3E' },
  body: { flex: 1, paddingHorizontal: 16 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: '#fff',
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabText: { fontSize: 14, color: colors.sub },
  tabTextActive: { color: colors.primary, fontWeight: '700' },
  tabDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
})
