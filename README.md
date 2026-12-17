# 여름밤 작곡기 · Summer Night Composer

모바일에서 따뜻한 3/4 포크·어쿠스틱 드라마 OST를 스케치하는 Android 앱입니다.  
A mobile-first Android app for sketching warm 3/4 folk and acoustic Korean-drama OST ideas.

기본 곡 **여름밤 3/4** 는 **E Major · 117 BPM · 3/4** 로 바로 재생됩니다.

- **벌스:** `Emaj7` 4마디 → `Aadd9` 4마디, 워킹 베이스 `E–F#–G#–A`, 턴어라운드 `A–B–A`
- **프리코러스:** `F#m7` 2마디 → `B7` 2마디
- **후렴:** `E` → `Amaj7`, 페달 베이스 `E–B–E`
- **브릿지:** `G#m7` → `C#7` → `F#m7` → `B7` → `E`
- **아웃트로:** 드럼과 베이스가 빠지고, 핑거피킹 기타와 웜 패드가 서서히 잦아듭니다

## 화면

아래 탭으로 이동합니다.

| 탭 | 하는 일 |
| --- | --- |
| 구성/코드 | 구간 추가·복제·순서·삭제, 코드 컬러, 12키 조옮김, 워킹/페달 베이스, 기타 패턴 |
| 멜로디 | 3/4 스케일 피아노 롤. 탭으로 음을 넣고, **멜로디 아이디어 생성**으로 순차적인 멜로디를 만듭니다 |
| 드럼/믹서 | 킥·로우 탐·브러시 스텝 시퀀서, 트랙 Volume / Mute / Solo / Pan, Reverb, Stereo Width, Humanize, Swing |
| 내보내기 | MIDI (`.mid`), WAV (`.wav`), 프로젝트 JSON, **여름밤 3/4** 프리셋 |

처음 화면을 탭하면 Tone.js AudioContext가 켜집니다. 작업은 `localStorage`에 자동 저장됩니다. Android에서는 Capacitor Filesystem과 Share로 내보내고, 브라우저에서는 다운로드합니다.

## 개발

```bash
npm install
npm test
npm run dev
npm run build
```

브라우저 미리보기: `npm run dev` 후 표시되는 로컬 주소.  
프로덕션 번들: `npm run build` → `dist/`.

## Android APK

필요: **JDK 17**, Android SDK (`platforms;android-34`, `build-tools;34.0.0`).

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME="$HOME/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
npm run build
npx cap sync android
echo "sdk.dir=$ANDROID_SDK_ROOT" > android/local.properties
cd android && ./gradlew assembleDebug
```

디버그 APK: `android/app/build/outputs/apk/debug/app-debug.apk`  
앱 ID: `com.summernight.composer`

`main`에 푸시하면 GitHub Actions가 같은 APK를 워크플로 아티팩트로 올리고, **latest** 릴리스의 `summer-night-composer.apk` 자산으로도 갱신합니다. 그 파일이 설치용 고정 링크입니다.

## English

Summer Night Composer opens ready to play in E major at 117 BPM in 3/4. Edit sections and chords, lock a melody to the major scale (9ths and major 7ths are highlighted), mix guitar, bass, soft drums, pad, and lead, then export multi-track MIDI, an offline WAV, or project JSON.

```bash
npm install
npm test
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`. CI on `main` also publishes it as `summer-night-composer.apk` on the `latest` GitHub release.
