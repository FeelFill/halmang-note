// 웹 버전(../index.html)을 토스용으로 바꿔 src/에 만들어요. 원본 파일은 건드리지 않아요.
// 바꿀 자리를 하나라도 못 찾으면 멈춰요. 웹 버전을 크게 고쳤다면 여기 문구도 맞춰 주세요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const src = path.join(here, 'src');

fs.rmSync(src, { recursive: true, force: true });
fs.mkdirSync(path.join(src, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(src, 'public'), { recursive: true });

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const fail = (what) => { console.error('[prepare] 찾지 못했어요: ' + what); process.exit(1); };

// 정확히 한 번 나오는 글을 바꿔요
function swap(from, to) {
  if (html.split(from).length !== 2) fail(from);
  html = html.replace(from, () => to);
}
// start부터 end 바로 앞까지 지워요
function cut(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a);
  if (a < 0 || b < 0) fail(start + ' … ' + end);
  html = html.slice(0, a) + html.slice(b);
}
function dropTags(re, what) {
  if (!re.test(html)) fail(what);
  html = html.replace(re, '');
}

// 1) 핀치 줌 막기 · 라이트 고정
const viewport = /<meta name="viewport"[^>]*>/;
if (!viewport.test(html)) fail('viewport meta');
html = html.replace(viewport, '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">');
swap('<meta name="color-scheme" content="light">', '<meta name="color-scheme" content="only light">');
swap('  color-scheme: light;', '  color-scheme: only light;');

// 2) 웹 전용(홈 화면 앱·아이콘·링크 미리보기·외부 글꼴) 연결 빼기
dropTags(/<link rel="(?:manifest|icon|apple-touch-icon|preconnect)"[^>]*>\n?/g, '아이콘·manifest');
dropTags(/<link rel="stylesheet" href="https:\/\/[^"]*"[^>]*>\n?/g, '외부 글꼴');
dropTags(/<meta (?:name="(?:mobile-web-app|apple-mobile-web-app|twitter:)|property="og:)[^>]*>\n?/g, '웹 앱·미리보기 meta');
html = html.replace(/(href="|url\(')Grandpa_sharing\.woff/g, '$1./fonts/Grandpa_sharing.woff');
html = html.replaceAll('src="halmang.png"', 'src="/halmang.png"');
swap('</head>', '<link rel="stylesheet" href="./fonts.css">\n<style>html, body { touch-action: pan-x pan-y; }</style>\n</head>');

// 3) 홈 화면 추가 안내 · 카카오톡 외부 열기 · 서비스 워커 · 사용법 자동 팝업 빼기
cut('<!-- 홈 화면 추가 안내 바텀시트', '<input id="refImageInput"');
dropTags(/ *<button[^>]*id="installLink"[^>]*>[^<]*<\/button>\n/g, '홈 화면 추가 버튼');
cut("  /* ================================================================\n   * 홈 화면 추가 안내", '  /* 처음 온 사람용 사용법 팝업');
cut('    if (install.pendingAuto) {', '  }\n  function isOverlayOpen()');
cut('  function setupIntro() {', '  /* ================================================================\n   * 액션 레지스트리');
swap("      case 'open-install': openInstall(); break;\n", '');
cut("      case 'close-install'", '      default: break;');
swap(", ['installSheet', closeInstall]", '');
swap('        else if (state.installOpen) closeInstall();\n', '');
swap('    installOpen: false,\n', '');
html = html.replaceAll(' || state.installOpen', '');
swap('    setupIntro();\n    setupInstall();\n    registerServiceWorker();\n', '');
swap('    requestPersist();\n', '');
cut('  // 저장 공간이 부족할 때 브라우저가', '  // 바로 보여 줄 수 있으면');

// 4) 저장: localStorage → 토스 Storage, IndexedDB → 첨부마다 한 칸
if (html.split('window.localStorage.').length !== 4) fail('lsGet/lsSet/lsRemove');
html = html.replaceAll('window.localStorage.', 'window.__aitStore.');
swap('  var files = idbFiles;', '  var files = window.__aitFiles || idbFiles;');

// 5) 백업 파일 저장 · 마이크 권한
swap('  function saveBackupFile(blob, name) {\n', '  function saveBackupFile(blob, name) {\n    if (window.__aitSaveFile) return window.__aitSaveFile(blob, name);\n');
swap('p = md.getUserMedia({ audio: true });', 'p = (window.__aitMic ? window.__aitMic() : Promise.resolve()).then(function () { return md.getUserMedia({ audio: true }); });');

// 6) 뒤로가기: 열린 창을 Escape 순서 그대로 하나씩 닫아요. 닫을 게 없으면 false
swap('  init();\n})();', `  window.__appBack = function () {
    if (!isOverlayOpen() && !state.resetArmed && !state.importArmed) return false;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  };
  window.__appSaveFailed = function () { showToast('저장 공간이 부족해 담지 못했어요. 사진이나 음성을 줄여서 다시 시도해 주세요'); };

  init();
})();`);

// 7) 본문 스크립트는 토스 저장소를 다 읽은 뒤에 bridge.js가 실행해요
swap("<script>\n(function () {\n  'use strict';", "<script>\nwindow.__appMain = function () {\n(function () {\n  'use strict';");
const lastClose = html.lastIndexOf('</script>');
html = html.slice(0, lastClose) + '};\n' + html.slice(lastClose);
swap('</body>', '<script type="module" src="./bridge.js"></script>\n</body>');

// 빼기로 한 것이 남아 있지 않은지 확인
for (const word of ['openInstall', 'closeInstall', 'installSheet', 'install.', 'serviceWorker', 'kakaotalk', 'setupIntro', 'localStorage.', 'cdn.jsdelivr', 'github.io']) {
  if (html.includes(word)) { console.error('[prepare] 토스 버전에 남으면 안 돼요: ' + word); process.exit(1); }
}

fs.writeFileSync(path.join(src, 'index.html'), html);
fs.copyFileSync(path.join(here, 'bridge.js'), path.join(src, 'bridge.js'));
fs.copyFileSync(path.join(root, 'halmang.png'), path.join(src, 'public', 'halmang.png')); // 스크립트에서도 같은 주소로 써요
fs.copyFileSync(path.join(root, 'Grandpa_sharing.woff'), path.join(src, 'fonts', 'Grandpa_sharing.woff'));

let css = '';
for (const [weight, name] of [[400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold']]) {
  const file = `Pretendard-${name}.woff2`;
  fs.copyFileSync(path.join(here, 'fonts', file), path.join(src, 'fonts', file));
  css += `@font-face { font-family: 'Pretendard'; font-weight: ${weight}; font-style: normal; font-display: swap; src: url('./fonts/${file}') format('woff2'); }\n`;
}
fs.writeFileSync(path.join(src, 'fonts.css'), css);
console.log('[prepare] src/ 준비 완료');
