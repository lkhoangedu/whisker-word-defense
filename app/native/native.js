/* The phone-app side of Whisker Word Defense (iPhone/iPad and Android, wrapped with Capacitor).
   Rewarded videos from Google AdMob, the ad consent question some countries need, a quiet game in the background,
   and Android's back button. In a web browser nothing here runs and the game keeps its own demo ad card. */
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const cfg = window.WWD_APP || { ads: 'test', rewardedAdUnit: {} };
  const platform = C.getPlatform(); // 'ios' | 'android'
  // Capacitor 8's native bridge lists the native plugins under Capacitor.Plugins (registerPlugin only exists in
  // @capacitor/core, which this plain-script game does not load)
  const reg = n => (typeof C.registerPlugin === 'function' ? C.registerPlugin(n) : C.Plugins && C.Plugins[n]);
  const AdMob = reg('AdMob'), App = reg('App');
  if (!AdMob || !App) { console.warn('Capacitor plugins missing'); return; }
  document.documentElement.classList.add('app', platform + '-app');

  // Google's public demo units: a harmless test video that earns nothing
  const DEMO = { ios: 'ca-app-pub-3940256099942544/1712485313', android: 'ca-app-pub-3940256099942544/5224354917' };
  const save = () => { try { return SAVE; } catch (e) { return {}; } };
  const isChild = () => !!save().child;   // the birth-year question at the first Play (under 13)

  let ready = null, privacy = false, playing = false;
  function init() {
    if (!ready) ready = (async () => {
      const child = isChild();
      // Players in the EU/UK see Google's consent message before their first ad (set up in AdMob → Privacy & messaging).
      // A child is marked "under the age of consent": Google then shows no consent form and serves no personalised ads.
      try {
        let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: child });
        if (!child && info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
        privacy = !child && info.privacyOptionsRequirementStatus === 'REQUIRED';
        if (privacy) { const b = document.getElementById('tAdc'); if (b) b.hidden = false; }
        if (info.canRequestAds === false) throw new Error('no consent for ads');
      } catch (e) {
        if (String(e && e.message) === 'no consent for ads') throw e;
        console.warn('ad consent check skipped', e);   // no message set up, or offline: Google decides what it may show
      }
      // Child-safe mode: child-directed + under-age-of-consent tags (no personalised ads, no ad ID) and only "G" rated ads.
      // Everyone else: no ads above "PG" — this is a learning app played by families.
      await AdMob.initialize({
        tagForChildDirectedTreatment: child,
        tagForUnderAgeOfConsent: child,
        maxAdContentRating: child ? 'General' : 'ParentalGuidance',
      });
    })().catch(e => { ready = null; throw e; });
    return ready;
  }

  /* true = reward earned · false = closed early · null = no video to show (the game then gives its own bonus card) */
  async function rewarded() {
    if (cfg.ads === 'off' || playing) return null;
    const live = cfg.ads === 'live' && cfg.rewardedAdUnit && cfg.rewardedAdUnit[platform];
    try {
      await init();
      await AdMob.prepareRewardVideoAd({ adId: live || DEMO[platform], isTesting: !live, npa: isChild() });
    } catch (e) { console.warn('no ad video', e); return null; }
    const subs = []; playing = true;
    try {
      let earned = false, failed = false, done;
      const closed = new Promise(r => { done = r; });
      subs.push(await AdMob.addListener('onRewardedVideoAdReward', () => { earned = true; }));
      subs.push(await AdMob.addListener('onRewardedVideoAdDismissed', () => done()));
      subs.push(await AdMob.addListener('onRewardedVideoAdFailedToShow', () => { failed = true; done(); }));
      AdMob.showRewardVideoAd().catch(() => { failed = true; done(); });   // a refusal without an event would wait forever
      await closed;
      return failed && !earned ? null : earned;
    } finally { playing = false; for (const s of subs) s.remove(); }
  }

  window.NativeAds = {
    on: cfg.ads !== 'off',
    rewarded,
    privacyNeeded: () => privacy,
    showPrivacy: () => AdMob.showPrivacyOptionsForm().catch(() => {}),
  };
  document.addEventListener('DOMContentLoaded', () => {
    try { if (SAVE.dev) { SAVE.dev = false; persist(); } } catch (e) {}   // no tester unlocks in the store apps
    const b = document.getElementById('tAdc'); if (b) b.onclick = () => window.NativeAds.showPrivacy();
  });
  // a returning EU player can change their choice before the next ad: check quietly once at start-up (adults only)
  setTimeout(() => { if (save().by && !isChild() && cfg.ads !== 'off') init().catch(() => {}); }, 4000);

  // quiet in the background; the battle pauses itself (visibilitychange in ui.js)
  App.addListener('appStateChange', ({ isActive }) => {
    if (typeof Audio2 === 'undefined') return;
    if (!isActive) Audio2.pause(); else if (!playing) Audio2.resume();
  });

  // Android back button: pause a running game; otherwise go to the background (never quit by accident).
  // While a card or panel is open it does nothing, so a reward or a choice is never pressed for the player.
  if (platform === 'android') App.addListener('backButton', () => {
    try {
      if (overlays.size || !document.getElementById('card').hidden) return;
      if (screen === 'battle' && B && B.state !== 'won' && B.state !== 'lost') { openPause(); return; }
    } catch (e) {}
    App.minimizeApp();
  });
})();
