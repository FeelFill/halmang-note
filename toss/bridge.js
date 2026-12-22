// 앱인토스(토스 앱) 연결: 저장소 · 안드로이드 뒤로가기 · 확대 막기 · 파일 저장 · 외부 링크 · 마이크 권한
import { Storage, graniteEvent, closeView, saveBase64Data, openURL, requestPermission } from '@apps-in-toss/web-framework';

const IN_TOSS = !!window.ReactNativeWebView; // 아니면 브라우저 미리보기(npm run dev): 웹 버전처럼 localStorage·IndexedDB를 써요

// 칸 하나에 값 하나. 메모 글은 halmang_notes_v1 한 칸, 사진·음성은 halmang_file_<아이디>로 첨부마다 한 칸씩이에요.
const KEYS = ['halmang_notes_v1', 'halmang_custom_photo', 'halmang_custom_theme', 'halmang_intro_seen'];
const FILE_PREFIX = 'halmang_file_';
const INLINE_FILE = /"data:(?:image|audio)\/[^"]{1000}/; // 첨부 칸에 넣지 못해 메모 글 안에 남은 사진·음성

const cache = new Map();
const dirty = new Set();
let timer = 0;
let failures = 0;
let chain = Promise.resolve();

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    Promise.resolve(promise).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

function flushNow() {
  clearTimeout(timer);
  const keys = Array.from(dirty);
  if (!keys.length) return chain;
  dirty.clear();
  chain = chain.then(async () => {
    for (const key of keys) {
      try {
        if (cache.has(key)) await withTimeout(Storage.setItem(key, cache.get(key)), 10000);
        else await withTimeout(Storage.removeItem(key), 10000);
      } catch (e) { dirty.add(key); }
    }
    if (!dirty.size) { failures = 0; return; }
    // 실패하면 최대 3번까지, 간격을 늘려 다시 시도하고 그래도 안 되면 알려요(다음에 저장할 때 또 시도해요)
    failures += 1;
    clearTimeout(timer);
    if (failures <= 3) timer = setTimeout(flushNow, 1000 * failures);
    else {
      failures = 0;
      if (window.__appSaveFailed) window.__appSaveFailed();
    }
  });
  return chain;
}

function scheduleSave(key) {
  dirty.add(key);
  clearTimeout(timer);
  timer = setTimeout(flushNow, 400); // 연속 입력은 모아서 한 번에 저장
}

const tossStore = {
  getItem(key) { return cache.has(key) ? cache.get(key) : null; },
  setItem(key, value) {
    const v = String(value);
    // 메모 글 칸이 커지면 저장이 통째로 실패할 수 있어, 앱의 '저장 공간이 부족해' 안내로 넘겨요
    if (key === KEYS[0] && INLINE_FILE.test(v)) throw new Error('attachment not stored');
    if (cache.get(key) === v) return;
    cache.set(key, v);
    scheduleSave(key);
  },
  removeItem(key) {
    if (cache.delete(key)) scheduleSave(key);
  },
};

const tossFiles = {
  put: (id, data) => withTimeout(Storage.setItem(FILE_PREFIX + id, data), 20000),
  get: (id) => withTimeout(Storage.getItem(FILE_PREFIX + id), 20000),
  // 메모 글이 먼저 저장된 뒤에만 첨부를 지워요(중간에 꺼져도 메모가 없는 파일을 가리키지 않게)
  remove: (id) => flushNow().then(() => {
    if (dirty.size) return undefined;
    return withTimeout(Storage.removeItem(FILE_PREFIX + id), 10000);
  }),
};

// 읽지 못했는데 빈 수첩으로 시작하면 예시 메모가 기존 기록을 덮어써요. 끝내 못 읽으면 앱을 시작하지 않아요
async function hydrate() {
  for (const wait of [0, 500, 1500]) {
    if (wait) await new Promise((r) => { setTimeout(r, wait); });
    try {
      const values = await withTimeout(Promise.all(KEYS.map((k) => Storage.getItem(k))), 5000);
      values.forEach((v, i) => { if (typeof v === 'string') cache.set(KEYS[i], v); });
      return true;
    } catch (e) { /* 다시 시도 */ }
  }
  return false;
}

function showLoadError() {
  const p = document.createElement('p');
  p.textContent = '수첩을 불러오지 못했어요. 닫았다가 다시 열어 주세요. 적어 둔 기록은 그대로 있어요.';
  p.style.cssText = 'padding:40vh 28px 0;text-align:center;word-break:keep-all';
  document.body.replaceChildren(p);
}

function blockZoom() {
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
}

function setupBack() {
  try {
    graniteEvent.addEventListener('backEvent', {
      onEvent: () => {
        const handled = typeof window.__appBack === 'function' && window.__appBack();
        if (handled) return;
        // 닫을 창이 없으면(최초 화면) 저장을 마치고 미니앱을 닫아요
        flushNow().finally(() => { closeView().catch(() => {}); });
      },
      onError: () => {},
    });
  } catch (e) { /* 토스 밖에서는 무시 */ }
}

// 메모·레퍼런스의 바깥 링크는 웹뷰 안에서 이동하지 않고 기본 브라우저로 열어요
function setupLinks() {
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https?:/i.test(a.getAttribute('href'))) return;
    e.preventDefault();
    openURL(a.href).catch(() => {});
  }, true);
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}

async function saveFile(blob, fileName) {
  // 지원하지 않는 토스 앱에서는 saveBase64Data가 오류 없이 끝나서, 저장된 것처럼 보이지 않게 먼저 확인해요
  if (!saveBase64Data.isSupported()) throw new Error('unsupported');
  await saveBase64Data({ data: await toBase64(blob), fileName, mimeType: 'application/json' });
}

// getUserMedia보다 먼저 받아 두면 iOS가 실행할 때마다 다시 묻지 않아요
async function askMic() {
  let status = 'allowed';
  try { status = await requestPermission({ name: 'microphone', access: 'access' }); } catch (e) { /* 웹뷰 권한 창에 맡겨요 */ }
  if (status === 'denied') throw new Error('denied');
}

(async () => {
  blockZoom();
  if (IN_TOSS) {
    setupBack();
    if (!(await hydrate())) { showLoadError(); return; }
    window.__aitStore = tossStore;
    window.__aitFiles = tossFiles;
    window.__aitSaveFile = saveFile;
    window.__aitMic = askMic;
    setupLinks();
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
    window.addEventListener('pagehide', () => { flushNow(); });
  } else {
    window.__aitStore = window.localStorage;
  }
  window.__appMain();
})();
