import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // 콘솔 '앱 등록'의 appName과 똑같아야 해요. 한 번 등록하면 바꿀 수 없어요. (intoss://halmang)
  appName: 'halmang',
  permissions: [
    { name: 'photos', access: 'read' }, // 영감·레퍼런스 사진 첨부
    { name: 'microphone', access: 'access' }, // 음성 메모 녹음
  ],
  navigationBar: {
    withTitle: true, // 콘솔에 등록한 로고·국문 이름을 그대로 보여 줘요(자체 로고 추가 금지)
    withBackButton: false, // 한 화면 안에서 창만 열고 닫는 앱이라 뒤로가기 버튼은 두지 않아요
    withHomeButton: false,
    theme: 'light',
  },
  webView: {
    pullToRefreshEnabled: false,
    allowsBackForwardNavigationGestures: false,
    bounces: false,
    overScrollMode: 'never',
  },
  webBundleDir: 'dist',
});
