#!/bin/bash
# Uses the installed Android SDK only. The local playtest key is private to work/.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
bt="$sdk/build-tools/36.0.0"
sdkjar="$sdk/platforms/android-36/android.jar"
test -x "$bt/aapt2" && test -f "$sdkjar"
mkdir -p ../work/build ../work/release
sign="${SIGNING_DIR:?Set SIGNING_DIR to the private playtest key directory}"
test -r "$sign/test.p12" && test -r "$sign/keypass"
test -s ../work/release/zhaka.html
b="$(mktemp -d "$root/../work/build/apk.XXXXXX")"
mkdir -p "$b"/{java,classes,dex,web}
cp ../work/release/zhaka.html "$b/web/index.html"
"$bt/aapt2" compile --dir android/res -o "$b/res.zip"
"$bt/aapt2" link -I "$sdkjar" --manifest android/AndroidManifest.xml -R "$b/res.zip" \
  --auto-add-overlay -A "$b/web" --java "$b/java" -o "$b/base.apk"
javac --release 11 -encoding UTF-8 -Xlint:all -classpath "$sdkjar" -d "$b/classes" \
  android/src/cn/zhakawang/neon/GameActivity.java "$b/java/cn/zhakawang/neon/R.java"
jar cf "$b/app.jar" -C "$b/classes" .
"$bt/d8" --release --lib "$sdkjar" --min-api 26 --output "$b/dex" "$b/app.jar"
(cd "$b/dex" && zip -q -0 "$b/base.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$b/base.apk" "$b/aligned.apk"
target="$root/../work/release/zhaka.apk"
"$bt/apksigner" sign --ks "$sign/test.p12" --ks-pass "file:$sign/keypass" --ks-key-alias localtest \
  --v4-signing-enabled false --out "$target" "$b/aligned.apk"
"$bt/apksigner" verify --verbose "$target"
"$bt/zipalign" -c 4 "$target"
"$bt/aapt2" dump badging "$target" | grep -E "^(package:|sdkVersion:|targetSdkVersion:|uses-permission:|application-label:|launchable-activity:|uses-feature:)"
unzip -p "$target" assets/index.html | cmp ../work/release/zhaka.html -
ls -lh "$target"
