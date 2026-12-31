#!/usr/bin/env bash
# Builds a debug APK of the Capacitor Android project from the command line.
# Needs: Node 24 (Capacitor 9), a JDK with javac (17+/21), and network access to dl.google.com / services.gradle.org / Maven.
# Env: ANDROID_SDK_ROOT (default /tmp/android-sdk), JAVA_HOME (auto-detected; a Temurin JDK 21 is downloaded to /tmp/jdk if missing),
#      HK_MAVEN_MIRROR=1 to route Maven Central through Google's mirror (useful when repo.maven.apache.org rate-limits with HTTP 429).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-/tmp/android-sdk}"
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$SDK/gradle-home}"

# ---- JDK (must provide a compiler: a JRE-only install fails with "does not provide the required capabilities: [JAVA_COMPILER]")
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/javac" ]; then
  if [ -x /tmp/jdk/bin/javac ]; then export JAVA_HOME=/tmp/jdk
  else
    echo "[jdk] downloading Temurin JDK 21…"
    rm -rf /tmp/jdk /tmp/jdk.tar.gz /tmp/jdk-extract && mkdir -p /tmp/jdk-extract
    curl -fsSL "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse" -o /tmp/jdk.tar.gz
    tar -xzf /tmp/jdk.tar.gz -C /tmp/jdk-extract && mv /tmp/jdk-extract/*/ /tmp/jdk/ && export JAVA_HOME=/tmp/jdk
  fi
fi
export PATH="$JAVA_HOME/bin:$PATH"

# ---- Android SDK
if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "[sdk] downloading Android command-line tools…"
  mkdir -p "$SDK/cmdline-tools"
  curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o /tmp/cmdline-tools.zip
  rm -rf /tmp/cmdline-tools "$SDK/cmdline-tools/latest" && unzip -q /tmp/cmdline-tools.zip -d /tmp && mv /tmp/cmdline-tools "$SDK/cmdline-tools/latest"
fi
if [ ! -d "$SDK/platforms/android-37.0" ] || [ ! -d "$SDK/build-tools/37.0.0" ]; then
  echo "[sdk] installing platform-tools, android-37.0, build-tools 37.0.0…"
  yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" --licenses >/dev/null 2>&1 || true
  "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" >/dev/null
fi

# ---- web assets + Capacitor sync
echo "[web] npm ci + vite build"
cd "$ROOT/game" && npm ci --no-audit --no-fund && npm run build
npx cap sync android

# ---- Gradle
if [ "${HK_MAVEN_MIRROR:-0}" = "1" ]; then
  mkdir -p "$GRADLE_USER_HOME/init.d"
  cat > "$GRADLE_USER_HOME/init.d/mirror.gradle" <<'GRADLE'
// Route Maven Central through Google's mirror (the origin may answer HTTP 429).
def mirror = 'https://maven-central.storage-download.googleapis.com/maven2/'
def central = 'https://repo.maven.apache.org/maven2/'
def swap = { repos ->
    repos.all { repo ->
        if (repo instanceof MavenArtifactRepository && repo.url.toString().startsWith(central)) repo.url = mirror
    }
}
settingsEvaluated { settings -> swap(settings.pluginManagement.repositories) }
allprojects {
    buildscript { repositories { swap(repositories) } }
    repositories { swap(repositories) }
}
GRADLE
fi
echo "[gradle] assembleDebug (first run downloads Gradle 9 + AGP; several minutes)"
cd "$ROOT/game/android"
chmod +x gradlew && ./gradlew --no-daemon assembleDebug
OUT="$ROOT/game/android/app/build/outputs/apk/debug/app-debug.apk"
mkdir -p "$ROOT/game/android/app/build/outputs/apk/release"
VER="$(node -p "require('$ROOT/game/package.json').version")"
cp "$OUT" "$ROOT/game/android/app/build/outputs/apk/release/haft-khan-$VER-debug.apk"
ls -la "$OUT" && echo "APK: $OUT"
