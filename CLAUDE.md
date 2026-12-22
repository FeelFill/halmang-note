# 할망수첩 수정 규칙

> **사용자에게 하는 답변은 항상 한국어(한글)로만 써요. 영어로 답하지 마세요.**

GitHub Pages(main 브랜치 루트)로 배포하는 PWA예요. 배포 주소: https://feelfill.github.io/halmang-note/

## 구조
- 앱은 `index.html` 하나에 CSS·JS가 모두 들어 있어요. 빌드 과정은 없어요.
- 데이터는 서버 없이 각자 폰에만 저장돼요. 메모 글은 localStorage, 사진·음성은 IndexedDB(`halmang_files_v1`)에 있고 메모에는 `att:아이디`만 남아요.
- 첨부를 읽을 때는 `readAttachment()`, 새로 담을 때는 `stashAttachments()`를 써요. 백업 JSON에는 지금처럼 사진·음성이 data URL로 모두 들어가야 해요.

## 지킬 것
1. **저장 키는 바꾸지 마세요.** 키를 바꾸면 이미 쓰던 사람의 메모·사진·설정이 사라진 것처럼 보여요.
   - `halmang_notes_v1`, `halmang_custom_photo`, `halmang_custom_theme`, `halmang_install_seen`, `halmang_intro_seen`
   - IndexedDB 이름 `halmang_files_v1`(저장소 `files`)도 바꾸지 마세요.
2. **사진·폰트·아이콘 같은 파일을 바꾸면 `sw.js`의 `VERSION` 숫자를 하나 올려요**(예: `halmang-v11` → `halmang-v12`). 그래야 이미 설치한 폰에도 반영돼요.
3. **화면 문구는 한국어, 해요체로 맞춰요.**

## 참고
- 제목 폰트(`Grandpa_sharing.woff`)에는 지금 쓰는 글자만 들어 있어요. `할망수첩` 제목이나 nudge 카드 문장을 바꾸면 새 글자가 기본 글꼴로 보이니 README의 안내를 따라 폰트를 다시 추려야 해요.

## 링크 미리보기(카카오톡 등)
- 미리보기 사진을 바꿀 때는 `og:image` 주소 끝의 버전 표시(`og-image.jpg?v=…`)도 새 값으로 바꿔요. 카카오톡은 사진 주소로 예전 사진을 기억해서, 파일만 바꾸면 예전 사진이 계속 떠요.
- 지금 값: 버전 표시 없음(`og-image.jpg`, 할망 점프 사진). 다음에 사진을 바꾸면 `?v=2`처럼 붙여요.
- 확인할 때는 아직 보낸 적 없는 주소(예: `https://feelfill.github.io/halmang-note/?v=새숫자`)로 보내요.
- 카카오톡은 설명(`og:description`) 안의 줄바꿈을 지워요. 두 줄로 보이려면 굵은 제목(`og:title`)과 설명으로 나눠요.
- 제목이 길면 카카오톡에서 끝이 잘려요. `앱 이름 · 짧은 문구` 형태로, 한글 기준 13칸 안팎에 맞춰요.

## 앱인토스(토스 미니앱) 빌드 — `toss/` (apps-in-toss 브랜치)
- `toss/prepare.mjs`가 `../index.html`을 토스용으로 바꿔 `toss/src/`에 만들어요. 자세한 내용은 `toss/README.md`를 봐요. appName은 `halmang`(변경 불가).
- 저장은 꼭 `lsGet/lsSet/lsRemove`와 `files`를 거쳐야 토스 `Storage`로 가요. 새 저장 키를 만들면 `toss/bridge.js`의 `KEYS`에도 넣어요.
- 새 팝업·시트를 만들면 Escape 처리와 `isOverlayOpen()`에 넣어요. 토스 뒤로가기가 그 순서를 그대로 써요.
