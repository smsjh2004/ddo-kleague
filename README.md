# 또직관

> K리그 직관을 티켓처럼 모으는 직관 일지 앱

또직관은 경기장에 자주 가는 K리그 팬을 위한 앱입니다. 경기 일정에서 다녀온 경기를 고르면
날짜, 상대, 구장이 자동으로 채워지고, 스코어와 별점, 사진, 소감을 더하면 그날의 직관 일지가
됩니다. 쌓인 기록으로 직관 승률, 지출, 다녀온 구장도 볼 수 있습니다.

<p>
  <img src="store/graphics/screenshots/01-diary-ticket.png" width="24%" alt="티켓 모양의 직관 일지 목록">
  <img src="store/graphics/screenshots/03-sticker.png" width="24%" alt="스티커로 꾸민 다꾸 카드">
  <img src="store/graphics/screenshots/04-closet.png" width="24%" alt="캐릭터 옷장">
  <img src="store/graphics/screenshots/05-ana.png" width="24%" alt="직관 승률 분석">
</p>

현재 Google Play에서 비공개 테스트 중이며, 2027년 2월 출시를 목표로 하고 있습니다.

## 주요 기능

### 기록

- **경기 일정:** K리그1, K리그2, 코리아컵 경기를 월별 캘린더와 목록으로 봅니다. 직관한 날은 초록색으로 표시됩니다.
- **직관 일지:** 스코어, 별점, 소감, 사진, 날씨, 함께 간 사람, 심판 평가를 남깁니다.
- **직관 지출:** 티켓, 교통, 먹거리, 굿즈에 쓴 돈을 경기별로 기록합니다.
- **굿즈 보관함:** 유니폼과 머플러 같은 굿즈를 사진과 함께 정리하고 일지에 연결합니다.

### 돌아보기

- **직관 분석:** 전체 승률과 함께 홈·원정, 날씨, 구장, 동행별 승률을 보여 줍니다.
- **원정 구장 도장깨기:** 다녀온 원정 구장에 도장이 찍히는 빙고판입니다.
- **업적:** 첫 직관, 연승, 새 구장 방문 등 56개의 업적이 있습니다.

### 꾸미기와 공유

- **내 캐릭터:** 일지를 쓰고 업적을 달성해 모은 포인트로 동물 캐릭터 9종과 유니폼, 머플러, 응원 도구를 모읍니다. 최애 선수의 이름과 등번호도 새길 수 있습니다.
- **다꾸 카드:** 직관 사진에 스티커를 붙여 카드로 저장하고 공유합니다.
- **친구:** 친구코드나 링크로 친구를 추가하고 서로의 직관 피드를 봅니다.

## 알아 둘 점

- 카카오 계정으로 로그인합니다.
- 통신이 끊겨도 기록할 수 있고, 다시 연결되면 서버에 저장됩니다.
- 일지와 일지 사진은 본인과 수락한 친구만 볼 수 있습니다. 지출과 굿즈는 본인만 볼 수 있습니다.
- 무료 앱이며 광고가 있습니다. 포인트는 앱 안에서만 쓰이고 현금으로 바꿀 수 없습니다.

## 기술 구성

| 구분 | 사용 기술 |
|---|---|
| 앱 | Expo SDK 57, React Native 0.86 (JavaScript) |
| 서버 | Supabase (로그인, 데이터베이스, 사진 저장소, Edge Function) |
| 광고 | Google AdMob |
| 오류 수집 | Sentry |
| 빌드 | EAS Build |

## 개발 시작하기

Node.js와 Android 개발 환경(Android Studio, 에뮬레이터 또는 실제 기기)이 필요합니다.
광고처럼 네이티브 코드를 쓰는 기능이 있어 Expo Go에서는 실행되지 않습니다.

```bash
npm install
npm run android   # 개발용 앱을 빌드해 설치하고 실행
npm start         # 앱이 이미 설치되어 있으면 개발 서버만 실행
npm test          # 테스트 실행
```

오류 수집을 쓰려면 `.env.example`을 `.env`로 복사하고 Sentry DSN을 넣습니다.

> **주의:** `constants/supabaseConfig.js`는 실제 운영 서버를 가리킵니다. 개발 중 예시 데이터만 쓰려면
> `constants/devFlags.js`의 `USE_DUMMY_DATA`를 켜세요. 로그인과 프로필은 이때도 운영 서버를 사용합니다.

### 폴더 구조

| 폴더 | 내용 |
|---|---|
| `screens/` | 화면 |
| `components/` | 여러 화면이 함께 쓰는 UI |
| `hooks/`, `utils/` | 로그인, 동기화, 포인트와 업적 계산 등 앱 로직 |
| `constants/` | 구단, 경기 일정, 색상, 개발용 설정 |
| `supabase/` | DB 스키마, 마이그레이션, Edge Function ([적용 순서](supabase/MIGRATIONS.md)) |
| `tests/` | 자동 테스트 |
| `docs/` | 웹페이지 (개인정보 처리방침, 이용약관, 로그인·친구 링크 연결) |
| `store/` | 스토어 등록 문구와 이미지 |

## 정책 문서

- [개인정보 처리방침](https://smsjh2004.github.io/ddo-kleague/privacy.html)
- [서비스 이용약관](https://smsjh2004.github.io/ddo-kleague/terms.html)
- [계정 삭제 안내](https://smsjh2004.github.io/ddo-kleague/delete-account.html)

---

또직관은 한국프로축구연맹(K리그) 및 각 구단과 관련 없는 **비공식 팬 앱**입니다.
경기 일정은 참고용이며 실제 일정과 다를 수 있습니다.

만든 곳: 삼인용스튜디오
