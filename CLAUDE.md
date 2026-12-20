# 할망수첩 수정 규칙

GitHub Pages(main 브랜치 루트)로 배포하는 PWA예요. 배포 주소: https://feelfill.github.io/halmang-note/

## 구조
- 앱은 `index.html` 하나에 CSS·JS가 모두 들어 있어요. 빌드 과정은 없어요.
- 데이터는 서버 없이 각자 폰의 localStorage에만 저장돼요.

## 지킬 것
1. **저장 키는 바꾸지 마세요.** 키를 바꾸면 이미 쓰던 사람의 메모·사진·설정이 사라진 것처럼 보여요.
   - `halmang_notes_v1`, `halmang_custom_photo`, `halmang_custom_theme`, `halmang_install_seen`, `halmang_intro_seen`
2. **사진·폰트·아이콘 같은 파일을 바꾸면 `sw.js`의 `VERSION` 숫자를 하나 올려요**(예: `halmang-v11` → `halmang-v12`). 그래야 이미 설치한 폰에도 반영돼요.
3. **화면 문구는 한국어, 해요체로 맞춰요.**

## 참고
- 제목 폰트(`Grandpa_sharing.woff`)에는 지금 쓰는 글자만 들어 있어요. `할망수첩` 제목이나 nudge 카드 문장을 바꾸면 새 글자가 기본 글꼴로 보이니 README의 안내를 따라 폰트를 다시 추려야 해요.
