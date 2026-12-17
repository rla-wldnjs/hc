# ai-design-technique-ai-design-technique-rla-wldnjs

**🏝️ 모동플래너 (IslandDay) 공식 홍보/광고 영상 플레이어**

HTML5 Canvas(1920×1080)와 Web Audio API를 이용해 외부 영상 파일 없이 브라우저에서 실시간으로 32초 공식 광고 영상을 렌더링·재생하고, `.webm` 동영상 파일로 녹화·저장할 수 있는 웹 프로그램입니다.

![모동플래너 홍보 배너](promo_banner.jpg)

- **바로 실행하기**: [ad_video.html 열기](ad_video.html)

---

## ✨ 주요 기능

1. **6막 구성 32초 모션 그래픽 영상** (`1920×1080` Canvas 2D 렌더링 + 자막 오버레이)
   - `#1 시작` (0s) — 프롤로그
   - `#2 3D 모동방` (5s) — 모동플래너 소개
   - `#3 알라미 미션` (11s) — 기상 알람 미션
   - `#4 벨 & 레벨업` (17s) — 보상 및 성장 시스템
   - `#5 비밀일기` (23s) — 인테리어 & 다이어리
   - `#6 엔딩` (28s~32s) — 아웃트로
2. **Web Audio API 실시간 사운드 합성**
   - 별도 음원 파일 없이 코드로 BGM 루프와 씬별 효과음(시계, 차임, 알람, 코인 팡파르 등)을 생성합니다.
3. **동영상 파일 저장 (`.webm`)**
   - `canvas.captureStream(60)`과 오디오 스트림을 `MediaRecorder`로 결합해 `모동플래너_공식광고영상.webm` 파일로 내려받을 수 있습니다.
4. **플레이어 컨트롤 및 단축키**
   - 타임라인 시크바, 볼륨 슬라이더, 챕터 칩 이동, 전체화면 지원
   - 단축키: `Space` / `K` (재생·일시정지), `M` (음소거), `F` (전체화면), `R` (처음부터 다시보기)

---

## 🚀 실행 방법

### 1. 웹 브라우저 / GitHub Pages
- 저장소의 [ad_video.html](ad_video.html)을 열면 바로 플레이어가 실행됩니다.
- 화면 중앙의 **`▶ 광고영상 재생하기`** 버튼을 클릭하면 BGM·효과음과 함께 재생이 시작됩니다.

### 2. Windows 로컬 실행 (`.bat`)
- 폴더 내 `모동플래너_광고영상.bat`을 더블클릭하면 Microsoft Edge에서 로컬 파일 접근 및 자동 재생 옵션(`--allow-file-access-from-files`, `--autoplay-policy=no-user-gesture-required`)과 함께 `ad_video.html?autoplay=1`이 바로 실행됩니다.
- 로컬 환경에서 `.webm` 녹화 기능을 사용하려면 `모동플래너_광고영상.bat` 또는 로컬 HTTP 서버를 통해 실행하는 것을 권장합니다.

---

## 📁 파일 구성

| 파일 경로 | 설명 |
| --- | --- |
| `index.html` | GitHub Pages 진입 페이지 (`ad_video.html`로 자동 연결) |
| `ad_video.html` | 광고 영상 플레이어 메인 HTML 및 컨트롤 UI |
| `css/ad_video.css` | 플레이어 레이아웃, 커튼 오버레이, 컨트롤 바 스타일 |
| `js/ad_video.js` | 6막 Canvas 애니메이션 렌더러, Web Audio 사운드, `.webm` 녹화·다운로드 로직 |
| `promo_banner.jpg` | 캔버스 영상 및 소개용 배너 이미지 |
| `promo_alarm.jpg` | 기상 알람 미션 소개 이미지 |
| `promo_planner.jpg` | 플래너 기능 소개 이미지 |
| `모동플래너_광고영상.bat` | Windows Edge 자동 재생 실행 스크립트 |
| `.nojekyll` | GitHub Pages 정적 파일 직접 서빙 설정 |
