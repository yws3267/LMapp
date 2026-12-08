import { useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { API_URL } from '../api/client.js'
import { getMe, login } from '../api/lifemate.js'
import { clearToken, setToken } from '../storage/token.js'
import { Button, colors, styles as ui } from '../components/ui.js'

/** 로그인 · 예시 데이터로 둘러보기 */
export default function LoginScreen({ onLogin, notice }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin() {
    if (!identifier.trim() || !password) {
      setError('이메일(또는 아이디)과 비밀번호를 입력해주세요.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await login(identifier.trim(), password)
      await setToken(data.accessToken)
      const me = await getMe() // 토큰이 실제로 통하는지 확인
      onLogin({ mode: 'server', user: me.user ?? null })
    } catch (err) {
      await clearToken()
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.box}>
        <Text style={styles.logo}>AI LifeMate</Text>
        <Text style={ui.sub}>말하면 정리되고, 바꾸는 건 내가 승인해요</Text>
        {!!notice && <Text style={styles.error}>{notice}</Text>}

        <TextInput
          style={styles.input}
          placeholder="이메일 또는 아이디"
          autoCapitalize="none"
          autoCorrect={false}
          value={identifier}
          onChangeText={setIdentifier}
        />
        <TextInput
          style={styles.input}
          placeholder="비밀번호"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
        />
        {!!error && <Text style={styles.error}>{error}</Text>}

        <Button title="로그인" onPress={handleLogin} loading={loading} />
        <Button title="예시 데이터로 둘러보기" variant="outline" onPress={() => onLogin({ mode: 'demo', user: null })} />
        {process.env.EXPO_PUBLIC_DEMO_ONLY === '1' ? (
          <Text style={[ui.sub, styles.server]}>배포판은 서버 없이 예시 데이터로만 동작해요. 위 버튼을 눌러 둘러보세요.</Text>
        ) : (
          <Text style={[ui.sub, styles.server]}>서버: {API_URL}</Text>
        )}
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 24 },
  box: { gap: 12 },
  logo: { fontSize: 32, fontWeight: '800', color: colors.text },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  error: { color: colors.danger, fontSize: 13 },
  server: { textAlign: 'center', marginTop: 8 },
})
