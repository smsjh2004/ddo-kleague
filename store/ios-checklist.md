# 또직관 iOS 출시 점검표

2026-12-30 기준입니다. 코드, 스토어 문구, 스크린샷 7장이 준비됐고, 아래 "직접 할 일"이 남았습니다. 위에서부터 순서대로 합니다.

## 직접 할 일

### 먼저: iPhone에 설치해 보기

1. **Apple Developer Program 가입 승인 확인**: https://developer.apple.com/account 에 멤버십이 보이면 됩니다.

2. **Supabase: Apple 로그인 켜기** (2026-12-30에 확인했을 때 꺼져 있었음)
   - Authentication > Providers > Apple을 켜고 Client IDs에 `com.kleaguediary.app`을 넣습니다.
   - 앱에서만 쓰므로 OAuth 비밀 키는 비워 둡니다.

3. **첫 iOS 빌드와 업로드**: `npx eas-cli@latest build -p ios --profile production --auto-submit`
   - Apple 계정으로 로그인하면 앱 ID, 인증서, App Store Connect 앱을 EAS가 만듭니다. Sign in with Apple도 함께 켜집니다.
   - 끝나면 TestFlight에서 설치합니다. 빌드 1~4는 테스트 광고라서 **심사에는 내지 않습니다.**

### 다음: 심사에 낼 빌드

4. **Supabase: 탈퇴할 때 Apple 연결 해제** (2026-12-30 완료, iPhone 확인만 남음)
   - Apple 콘솔 > Keys에서 Sign in with Apple용 키를 만들고 `.p8` 파일을 받습니다. 한 번만 받을 수 있으니 안전한 곳에 보관하고, 저장소나 채팅에는 넣지 않습니다.
   - Supabase > Edge Functions > Secrets에 `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`(`.p8` 파일 내용 전체)를 넣습니다.
   - `npx supabase functions deploy delete-account --project-ref oejglqgrngfaauskdryk`로 다시 배포합니다.

5. **AdMob: iOS 앱과 광고 단위 만들기** (2026-12-30 완료)
   - 또직관 Android와 iOS를 게시자 `pub-4109398994978664` 계정으로 옮기고 배너, 전면, 보상형을 하나씩 만들었습니다. ID는 `app.json`, `AndroidManifest.xml`, `utils/ads.js`에 들어 있습니다.
   - Android도 새 스토어 빌드가 필요합니다(네이티브 버전 4). 예전 계정은 새 빌드가 모두에게 나간 뒤에 닫습니다.
   - 출시 후 AdMob에서 두 앱을 스토어에 연결해야 검토가 시작됩니다.

6. **개인정보 처리방침과 이용약관에 Apple 로그인 추가**
   (2026-12-30 게시 완료) 초안을 썼습니다(`legal/`, `docs/notices.json`). 시행일이 2027년 2월 1일이므로 늦어도 2027년 1월 25일까지, 그리고 심사에 내기 전에 올립니다. 올리는 날에 맞춰 공지 날짜를 고칩니다.

7. **빌드를 한 번 더** 올립니다(3번과 같은 명령).

### 마지막: App Store Connect

8. **스토어 문구**: `npx eas-cli@latest metadata:push`가 이름, 설명, 키워드, 분류를 올립니다(`store/app-store.json`). 출시는 "수동"으로 들어갑니다.

9. **화면에서 직접 넣을 것**
   - 스크린샷: `store/graphics/screenshots-ios-mine-medium/`(직접 만든 디자인, 8장, 1206×2622)을 "Dynamic Island 지원 iPhone(중형 디스플레이)" 칸에 올립니다. 필수 칸은 이것입니다. 6.9형용(1290×2796)은 `screenshots-ios-mine/`에 있고 선택입니다. 예비로 `screenshots-ios/`(1290×2796) 7장이 있습니다. 가상 iPhone(예시 데이터, 광고 끔)에서 찍은 7장입니다. 화면을 바꾸려면 `store/graphics/screens-ios/`의 원본을 갈아 넣고 `node store/graphics/screenshots.mjs ios`를 돌립니다.
   - 연령 등급: `store/listing.md`의 답변
   - 앱 개인정보 보호: `store/data-safety.md`의 2번 표
   - 심사 메모와 연락처: `store/listing.md`의 "심사 메모"
   - 가격 무료, 판매 국가, EU 판매자(DSA) 상태

10. **심사에 제출**

## iPhone에서 확인할 것

- Apple로 처음 가입, 로그아웃 후 다시 로그인, 로그인 창 닫기
- Apple 계정 탈퇴: Apple 확인 창이 뜨고, 닫으면 계정이 그대로인지. 탈퇴 후 iPhone 설정의 "Apple로 로그인" 목록에서 또직관이 사라지는지
- 카카오 로그인 후 앱으로 돌아오기(`kleaguediary://`)
- 사진 첨부, 보상형 광고, 키보드가 입력창을 가리지 않는지
- 시스템 창(사진 권한 등)의 버튼이 한국어로 나오는지

## 코드에 되어 있는 것

- Apple로 로그인 버튼(iPhone에서만 보임), 탈퇴할 때 Apple 토큰 해지
- iOS는 비맞춤 광고만 요청, 추적 권한(ATT) 팝업 없음
- iPhone 전용(`supportsTablet: false`), 암호화 신고 생략, 앱 언어 한국어
- 번들 ID, 사진·카메라 권한 문구, 회원탈퇴
- "프리미엄 준비 중" 줄은 iPhone에서 숨김(아직 안 되는 기능은 심사에서 거절될 수 있음)

## 2027년 4월 전에

- Xcode 27(iOS 27 SDK)로 빌드하도록 바꿉니다. 2027년 4월부터는 그보다 낮은 SDK로 만든 빌드를 올릴 수 없습니다(Apple 경고 90725, 빌드 4는 iOS 26.5 SDK). `eas.json`의 iOS `image`를 바꾸고 TestFlight에서 다시 확인합니다.
