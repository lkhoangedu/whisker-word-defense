#!/bin/bash
# Builds the iPhone/iPad app of Whisker Word Defense and sends it to App Store Connect (TestFlight).
# Xcode must be signed in with your Apple ID (Xcode → Settings → Accounts). It asks one thing: which kind of build.
cd "$(dirname "$0")" || exit 1
TEAM=JZ364SU6JT
PROJ=ios/App/App.xcodeproj
ARCHIVE=ios/build/WhiskerWord.xcarchive
CFG=native/app-config.js
clear
echo "Whisker Word Defense — build for the App Store"
echo
echo "Which build?"
echo "  1  Test build   — for TestFlight testers. Shows Google's demo ads (safe to tap)."
echo "  2  Public build — the one you submit for review. Shows your own ads."
read -r -p "Type 1 or 2, then Enter: " KIND
if [ "$KIND" = "2" ]; then ADS=live; else ADS=test; fi
if [ "$ADS" = live ] && ! grep -q "ios: 'ca-app-pub-" "$CFG"; then
  echo; echo "Your own iOS ad unit is not in $CFG yet, so a public build cannot be made. Nothing was changed."
  echo; read -n 1 -s -r -p "Press any key to close."; exit 1
fi
[ -d node_modules ] || npm install --no-fund --no-audit > /dev/null

# every upload needs a higher build number than the last one
BUILD=$(grep -m1 -o 'CURRENT_PROJECT_VERSION = [0-9]*' "$PROJ/project.pbxproj" | grep -o '[0-9]*')
NEXT=$((BUILD + 1))
VER=$(grep -m1 -o 'MARKETING_VERSION = [0-9.]*' "$PROJ/project.pbxproj" | grep -o '[0-9.]*$')
sed -i '' "s/CURRENT_PROJECT_VERSION = $BUILD;/CURRENT_PROJECT_VERSION = $NEXT;/g" "$PROJ/project.pbxproj"
# the ad setting is switched for this build only, then put back
cp "$CFG" /tmp/wwd-app-config.backup
restore() { cp /tmp/wwd-app-config.backup "$CFG"; }
trap restore EXIT
sed -i '' "s/^  ads: '[a-z]*',/  ads: '$ADS',/" "$CFG"

echo
echo "Building $VER ($NEXT) — $([ "$ADS" = live ] && echo "public build, your own ads" || echo "test build, demo ads"). This takes several minutes…"
cat > /tmp/wwd-export.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
</dict></plist>
PLIST
rm -rf "$ARCHIVE"
node build-web.mjs > /dev/null && npx cap sync ios > /dev/null \
  && xcodebuild -project "$PROJ" -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
       -allowProvisioningUpdates DEVELOPMENT_TEAM=$TEAM archive -quiet \
  && xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist /tmp/wwd-export.plist -exportPath ios/build/export -allowProvisioningUpdates -quiet
OK=$?
restore
node build-web.mjs > /dev/null && npx cap sync ios > /dev/null   # the project goes back to the demo-ads setting
if [ $OK -eq 0 ]; then
  echo
  echo "Done. Build $VER ($NEXT) is on its way to App Store Connect."
  echo "It appears under TestFlight after Apple has processed it (10 to 30 minutes; Apple sends an email)."
else
  sed -i '' "s/CURRENT_PROJECT_VERSION = $NEXT;/CURRENT_PROJECT_VERSION = $BUILD;/g" "$PROJ/project.pbxproj"
  echo
  echo "The build or the upload did not finish. Scroll up for the reason (the lines with 'error')."
  echo "The usual ones: Xcode is not signed in (Xcode → Settings → Accounts), or the app does not exist yet in App Store Connect."
fi
echo; read -n 1 -s -r -p "Press any key to close."
