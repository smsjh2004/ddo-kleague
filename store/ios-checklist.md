# 또직관 iOS 출시 점검표

2026-12-09 기준 코드에서 확인한 iOS 출시 전 할 일입니다. 위에서부터 중요한 순서입니다.

## 반드시 해야 하는 것

1. **Apple로 로그인 추가 (심사 가이드라인 4.8)**
   지금 로그인은 카카오뿐입니다(`utils/auth.js`). 제3자 소셜 로그인만 있는 앱은 Apple로 로그인 같은 동등한 로그인을 함께 제공해야 심사를 통과합니다.
   필요한 것: Apple Developer에서 Sign in with Apple 설정, Supabase Auth의 Apple 공급자 설정, 앱에 `expo-apple-authentication` 버튼 추가, 회원탈퇴 때 Apple 토큰 해지.

2. **iOS용 AdMob 앱과 광고 단위 만들기**
   - `app.json`의 `iosAppId`가 Google 테스트 ID(`ca-app-pub-3940256099942544~1458002511`)입니다. AdMob 콘솔에서 iOS 앱을 만들고 실제 ID로 바꿔야 합니다.
   - `utils/ads.js`의 배너·전면·보상형 광고 단위 ID가 Android 것 하나뿐입니다. iOS 광고 단위를 따로 만들고 `Platform.select`로 나눠야 합니다.

3. **앱 추적 투명성(ATT) 팝업**
   iOS에서 광고 ID(IDFA)로 맞춤 광고를 보여 주려면 ATT 권한을 먼저 물어야 합니다.
   - 맞춤 광고를 쓸 경우: `expo-tracking-transparency` 추가, `NSUserTrackingUsageDescription` 문구 추가, 광고 초기화 전에 권한 요청
   - 안 쓸 경우: iOS에서는 비맞춤 광고만 요청하도록 설정
   어느 쪽인지에 따라 [데이터 보안 문서](data-safety.md)의 App Store "추적" 항목이 달라집니다.

4. **Apple Developer Program 가입과 EAS iOS 빌드**
   연회비 USD 99. 가입 후 `eas build -p ios --profile production`, `eas submit -p ios`로 TestFlight에 올립니다.

## 권장

5. **iPad 지원 끄기**: `app.json`의 `ios.supportsTablet`이 `true`라 iPad 스크린샷과 iPad 화면 심사가 따라옵니다. 휴대폰 전용이면 `false`로 바꾸는 것을 권장합니다.
6. **암호화 신고 생략**: `ios.infoPlist`에 `ITSAppUsesNonExemptEncryption: false`를 넣으면 빌드를 올릴 때마다 수출 규정 질문을 건너뜁니다(HTTPS만 사용하므로 해당).
7. **사용자 제작 콘텐츠 (가이드라인 1.2)**: 친구에게 일지가 공개되므로 심사에서 신고·차단 기능을 물을 수 있습니다. 지금은 친구 삭제만 있습니다. 심사 메모에 "수락한 친구에게만 공개, 친구 삭제로 즉시 차단"이라고 적고, 반려되면 신고 버튼을 추가합니다.
8. **심사용 계정**: 카카오 로그인만 있으면 심사자가 쓸 카카오 테스트 계정이 필요합니다. Apple로 로그인을 추가하면 이 부담이 줄어듭니다.
9. **iPhone 실기기 확인**: 사진 첨부, 다꾸 카드 사진첩 저장, 카카오 로그인 후 앱 복귀(딥링크 `kleaguediary://`), 보상형 광고, 키보드가 입력창을 가리지 않는지.

## 이미 되어 있는 것

- 번들 ID `com.kleaguediary.app`
- 사진·카메라 권한 문구(`NSPhotoLibraryUsageDescription`, `NSCameraUsageDescription`)
- 회원탈퇴 기능(앱 안 설정, 서버 `delete-account` 함수)
- 개인정보 처리방침의 iOS 광고 추적 거부 방법 안내(제10조)
