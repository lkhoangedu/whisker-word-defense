# Putting Whisker Word Defense on the App Store and Google Play

The game in the folder above is wrapped here as two phone apps with Capacitor 8, the same way as Tangerine Nails.
Nothing in the game is written twice: `build-web.mjs` copies it into `www/` and adds the app-only pieces.

- iPhone / iPad project: `ios/App/App.xcodeproj` · Android project: `android/`
- App ID (both): `dev.tangerinenails.whiskerword` · name under the icon: **Whisker Word** · version 1.0
- Category: **Education** on both stores (see `store/LISTING.md` for why not Games)
- Support site: https://tangerinenails.dev/whisker/ (help: `/whisker/support`, privacy: `/whisker/privacy`)

## What is in the apps

| | |
|---|---|
| Full screen, sideways only, clear of the notch, home bar needs two swipes | iOS: `SceneDelegate.swift` (GameViewController), `Info.plist` · Android: `MainActivity.java`, manifest |
| Works offline | the font (Fredoka) is bundled in `native/fonts`; only ads need the internet |
| Rewarded ads (Google AdMob) | `native/native.js`; the game calls it from `showAd` in `js/ui.js` |
| Three ad rewards, all started by the player | +100 coins before a game (never on the first lesson) · double diamonds after a win · continue with 5 hearts after a loss |
| Child-safe ads | the birth-year question at first Play: under 13 → child-directed + under-age-of-consent tags, non-personalised, G-rated ads only, no consent form. Everyone else: ads up to PG |
| EU/UK consent | Google's consent message before the first ad; 📺 on the first screen and "Ad choices" in the pause menu to change it |
| No video available (offline, no fill) | the game's own 3-second card, and the reward is still given · closing a video early gives no reward |
| Sound | the game goes quiet in the background and during an ad, and comes back after |
| Android back button | pauses a running game; otherwise sends the app to the background (never quits by accident, never presses a card button) |
| Privacy link in the app (Apple 5.1.1) | 🔒 on the first screen opens https://tangerinenails.dev/whisker/privacy |
| Icon and launch screen | `resources/` → `npx capacitor-assets generate --ios --android` |

Lessons from Tangerine Nails that are built in:
- Upload key lives in `~/Whisker Word keys/`, never in Documents or OneDrive (iCloud moved the Tangerine key off the Mac).
- Store builds switch `ads` to `'live'` for that one build and put `'test'` back afterwards, so you never tap your own live ads.
- Education only, no Games category (Vietnam licence, Korea rating number).
- No simulated gambling anywhere (Apple rejected Tangerine Nails build 6 under 2.3.6). This game has none.
- `uses-feature screen.landscape required=false`, so Play's device check does not flag a sideways-only app.
- Full-screen "sticky" mode is asked for again whenever the app comes back to the front (Android 11 and older).

## What only you can do

1. **AdMob** (admob.google.com, the same account as Tangerine Nails): Apps → Add app → iOS, not yet on a store →
   name **Whisker Word Defense**; then the same for Android. In each, Ad units → Add → **Rewarded**, name
   "Bonus video". Then Privacy & messaging → European regulations → add both apps to the consent message (or
   make a new one). Send me the two **app IDs** (`ca-app-pub-…~…`) and the two **ad unit IDs** (`ca-app-pub-…/…`).
   I put them in `ios/App/App/Info.plist`, `android/app/src/main/res/values/strings.xml` and `native/app-config.js`.
   Until then the apps use Google's demo IDs and a public build cannot be made (the build scripts refuse).
2. **App Store Connect**: My Apps → + → New App, with the values in `store/LISTING.md` section "Names". The bundle ID
   appears in the list after the first build from this Mac has registered it.
3. **Play Console**: Create app → "Whisker Word Defense: English", App, Free → fill the forms with
   `store/LISTING.md`. Personal accounts need a closed test (12 testers, 14 days) before production.
4. **Try it on your own iPhone and Android phone** (TestFlight / internal test), with the list below.
5. **Press the final buttons**: submit for review, publish. After it is live: link each store listing to its AdMob app
   (App settings → App store); `app-ads.txt` on tangerinenails.dev already lists your publisher ID.

## Building

On the Mac, in this folder (`~/whisker-word-defense/app`):

- iPhone: double-click `Build iPhone for App Store.command` → 1 (TestFlight, demo ads) or 2 (public, your ads).
- Android: double-click `Build Android for Google Play.command` → 1 or 2, then your key password (the first time it
  makes the key: write the password down). The `.aab` lands in `upload/`; drag it onto the release page.

After a change to the game: `node build-web.mjs && npx cap sync`, then build again (the build number goes up by itself).

## Test list for a real phone

- First launch: birth-year question, then the tutorial. Nothing under the notch or the rounded corners.
- An ad: on a stage card, "Ad: +100 coins" plays Google's demo video; the reward arrives and the music comes back.
- Win a stage: "Ad: double diamonds" works; lose one: "Ad: continue" works.
- Flight mode: the game still starts with the right font; an ad button gives the reward after the short card.
- Press Home in the middle of a game: the game pauses and is quiet; it carries on after.
- Android: the back button pauses the game and never quits it.
- 🔒 on the first screen opens the privacy page in the browser.
