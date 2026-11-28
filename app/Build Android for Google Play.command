#!/bin/bash
# Builds the file you upload to Google Play (an .aab), signed with your upload key.
# It asks two things: which kind of build, and your key password. The first time it also makes the key.
cd "$(dirname "$0")" || exit 1
# The key lives in your home folder, NOT in Documents or OneDrive: cloud folders move files off this Mac and the build
# then cannot read the key (this happened with Tangerine Nails on 18 Nov 2026).
KEYDIR="$HOME/Whisker Word keys"
KEY="$KEYDIR/whisker-word-upload.jks"
export JAVA_HOME="$HOME/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
CFG=native/app-config.js
OUT="upload"
clear
echo "Whisker Word Defense — build for Google Play"
echo
echo "Which build?"
echo "  1  Test build   — for Internal and Closed testing. Shows Google's demo ads (safe for testers to tap)."
echo "  2  Public build — for the real release. Shows your own ads."
read -r -p "Type 1 or 2, then Enter: " KIND
if [ "$KIND" = "2" ]; then ADS=live; else ADS=test; fi
if [ "$ADS" = live ] && ! grep -q "android: 'ca-app-pub-" "$CFG"; then
  echo; echo "Your own Android ad unit is not in $CFG yet, so a public build cannot be made. Nothing was changed."
  echo; read -n 1 -s -r -p "Press any key to close."; exit 1
fi
NEW=; [ -s "$KEY" ] || NEW=1
if [ -n "$NEW" ]; then
  echo
  echo "There is no upload key yet. One is made now: choose a password of at least 6 characters and WRITE IT DOWN."
  echo "Google recognises every later version of the game by this key. Keep a copy of the key file and the password."
fi
echo
read -r -s -p "Your key password (nothing shows while you type): " WWD_KEY_PASSWORD; echo
if [ -n "$NEW" ]; then
  read -r -s -p "Type the same password once more: " AGAIN; echo
  if [ "$WWD_KEY_PASSWORD" != "$AGAIN" ] || [ ${#WWD_KEY_PASSWORD} -lt 6 ]; then
    echo "The two did not match, or the password is shorter than 6 characters. Nothing was made; please run this again."
    echo; read -n 1 -s -r -p "Press any key to close."; exit 1
  fi
  mkdir -p "$KEYDIR"
  export WWD_KEY_PASSWORD
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEY" -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 \
    -validity 10000 -dname "CN=Whisker Word Defense" -storepass:env WWD_KEY_PASSWORD \
    || { echo "The key could not be made. Please run this again."; echo; read -n 1 -s -r -p "Press any key to close."; exit 1; }
  echo "New key made: $KEY"
fi
export WWD_KEY_PASSWORD WWD_KEYSTORE="$KEY"
[ -d node_modules ] || npm install --no-fund --no-audit > /dev/null

# every upload needs a higher number than the last one
CODE=$(grep -o 'versionCode [0-9]*' android/app/build.gradle | grep -o '[0-9]*')
NEXT=$((CODE + 1))
sed -i '' "s/versionCode $CODE/versionCode $NEXT/" android/app/build.gradle
cp "$CFG" /tmp/wwd-app-config.backup
restore() { cp /tmp/wwd-app-config.backup "$CFG"; }
trap restore EXIT
sed -i '' "s/^  ads: '[a-z]*',/  ads: '$ADS',/" "$CFG"

echo
echo "Building version $NEXT ($([ "$ADS" = live ] && echo "public build, your own ads" || echo "test build, demo ads")). This takes a few minutes…"
node build-web.mjs > /dev/null && npx cap sync android > /dev/null \
  && (cd android && ./gradlew --no-daemon -q bundleRelease)
OK=$?
restore
node build-web.mjs > /dev/null && npx cap sync android > /dev/null   # the project goes back to the demo-ads setting
AAB="android/app/build/outputs/bundle/release/app-release.aab"
if [ $OK -eq 0 ] && [ -f "$AAB" ]; then
  mkdir -p "$OUT"
  NAME="whisker-word-v$NEXT-$([ "$ADS" = live ] && echo public || echo test).aab"
  cp "$AAB" "$OUT/$NAME"
  echo
  echo "Done. Upload this file in the Play Console:"
  echo "  $(pwd)/$OUT/$NAME"
  open "$OUT"
else
  sed -i '' "s/versionCode $NEXT/versionCode $CODE/" android/app/build.gradle
  echo
  echo "The build did not finish. The most common reason is a mistyped password — please run it again."
fi
echo; read -n 1 -s -r -p "Press any key to close."
