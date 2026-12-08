// GitHub Pages 배포처럼 하위 경로(/LMapp/)에 올릴 때만 EXPO_BASE_URL을 넣는다.
module.exports = ({ config }) => ({
  ...config,
  ...(process.env.EXPO_BASE_URL ? { experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL } } : {}),
})
