# ai-design-technique-ai-design-technique-rla-wldnjs

**🏝️ 모동플래너 (IslandDay) - 3D 모동숲 & 알라미 일정 관리 웹앱**

모여봐요 동물의 숲 감성의 3D 방(Three.js WebGL)에서 아바타·인테리어를 꾸미고, 알라미 기상 미션, 주간 계획표, 감성 일기, 공식 광고영상까지 즐길 수 있는 게이미피케이션 플래너입니다.

![모동플래너 홍보 배너](promo_banner.jpg)

> [!TIP]
> GitHub 파일 목록에서 `index.html`을 누르면 **소스 코드**만 보입니다. 실제 웹앱을 실행하려면 아래 **라이브 웹앱 링크**를 클릭하세요!

- **🌐 모동플래너 3D 웹앱 바로 실행하기**: https://design-business.github.io/ai-design-technique-ai-design-technique-rla-wldnjs/
- **🎬 32초 공식 광고영상 바로 보기**: https://design-business.github.io/ai-design-technique-ai-design-technique-rla-wldnjs/ad_video.html

---

## ✨ 주요 기능

1. **3D 방 & 아바타 (Three.js WebGL)** (`js/engine3d.js`, `js/avatar.js`, `assets/`)
   - 시간대 전환(`자동`, `새벽`, `아침`, `낮`, `노을`, `밤`), 이동(`WASD` / 마우스 클릭), 상호작용(`E`), 감정표현(`1~4`)
   - 코디 프리셋 7종 및 벽지·바닥재·이불보·가구 배치 커스터마이징 (`js/customizer.js`)
2. **주간 계획표 & 벨/레벨 보상** (`js/planner.js`)
   - 요일별 일정 관리, 달성률 통계, 완료 시 벨(코인)·경험치 보상
3. **알라미 스마트 기상 알람 미션** (`js/alarm.js`)
   - 체조 연타(20회), 잡초 뽑기(12개), 산수 퀴즈(3문제) 미션 클리어 시 알람 해제
4. **감성 다이어리 & 함께하기** (`js/diary.js`, `js/social.js`)
   - 5종 노트 테마, 손글씨 폰트·잉크색·ASMR 타이핑 사운드, 날짜/날씨/기분 스티커 기록
   - 방 코드 공유, NPC 여울이 부르기, 같은 방 채팅, 응원 방명록
5. **공식 32초 광고영상 & `.webm` 저장** (`ad_video.html`, `js/ad_video.js`)
   - 웹앱 내 `🎬 광고영상 (V)` 버튼 또는 [광고영상 페이지](https://design-business.github.io/ai-design-technique-ai-design-technique-rla-wldnjs/ad_video.html)에서 재생 및 동영상 파일 저장 지원

---

## 🚀 실행 방법

### 1. 웹 브라우저에서 바로 실행 (GitHub Pages)
- 아래 주소로 접속하면 3D 모동플래너 웹앱이 바로 실행됩니다:
  https://design-business.github.io/ai-design-technique-ai-design-technique-rla-wldnjs/
- 상단 **`🎬 광고영상 (V)`** 버튼으로 공식 광고영상을 바로 볼 수 있습니다.

### 2. Windows 로컬 PC 실행
- 폴더 내 `모동플래너_실행.bat`을 더블클릭하면 Microsoft Edge에서 모동플래너 웹앱이 바로 실행됩니다.
- 광고영상만 단독 실행하려면 `모동플래너_광고영상.bat`을 실행하세요.

---

## 📁 주요 파일 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 모동플래너 3D 웹앱 메인 HTML |
| `모동플래너_실행.bat` | Windows Edge 웹앱 바로 실행 스크립트 |
| `css/style.css` | 메인 웹앱 HUD, 모달, 다이어리, 커스터마이징 스타일 |
| `js/vendor/three.min.js` | 로컬 Three.js 라이브러리 |
| `js/engine3d.js`, `js/avatar.js` | 3D 룸 렌더링, 시간대 조명, 아바타 및 가구 상호작용 |
| `js/app.js`, `js/sound.js` | 앱 상태 관리, 퀵런처/시크릿 암호, Web Audio 사운드 |
| `js/planner.js`, `js/alarm.js`, `js/diary.js`, `js/customizer.js`, `js/social.js` | 주간 계획표, 알라미 미션, 일기장, 꾸미기, 소셜 기능 |
| `assets/` | 아바타 코디 프리셋 이미지 7종 |
| `ad_video.html`, `css/ad_video.css`, `js/ad_video.js` | 32초 공식 광고영상 Canvas 플레이어 및 `.webm` 저장 |
| `promo_banner.jpg`, `promo_alarm.jpg`, `promo_planner.jpg` | 홍보/광고영상용 이미지 에셋 |
| `.nojekyll` | GitHub Pages 정적 파일 직접 서빙 설정 |
