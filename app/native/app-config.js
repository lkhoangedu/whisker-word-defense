/* Ad settings for the phone apps. This is the ONE file to edit for ads (see PUBLISHING.md, "Ads").
   ads: 'test' = Google's demo videos. KEEP THIS while testing: tapping your own real ads breaks AdMob's rules.
        'live' = your own ad units. The build scripts switch to this for the public store build only, then switch back.
        'off'  = no videos; the game shows its own short bonus card instead. */
window.WWD_APP = {
  ads: 'test',
  // AdMob → Apps → Whisker Word Defense → Ad units → the rewarded unit ("ca-app-pub-…/…")
  rewardedAdUnit: { ios: 'ca-app-pub-7533994889112353/5827134522', android: 'ca-app-pub-7533994889112353/9189850377' },
};
