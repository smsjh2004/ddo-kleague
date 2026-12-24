import mobileAds, {
  BannerAd,
  BannerAdSize,
  TestIds,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
  AdEventType,
} from 'react-native-google-mobile-ads';
import { adsAllowed } from './adFree';

let initPromise = null;

// Call once (App.js does this on launch) - safe to call again, resolves the
// same promise instead of re-initializing the SDK.
export function initAds() {
  if (!initPromise) initPromise = mobileAds().initialize();
  return initPromise;
}

// __DEV__ always serves Google's official test ad units so development
// builds never request/click real ads. Replace the production ids below
// with the real ones from the AdMob console before release.
export const AD_UNIT_IDS = {
  banner: __DEV__ ? TestIds.BANNER : 'ca-app-pub-2308444497321939/1115878330',
  interstitial: __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-2308444497321939/1913688751',
  rewarded: __DEV__ ? TestIds.REWARDED : 'ca-app-pub-2308444497321939/7820621553',
};

export { BannerAd, BannerAdSize };

// An ad that has not loaded by now is given up, so nothing waits on it forever.
const LOAD_LIMIT_MS = 10000;

// Shows one full-screen ad. Resolves 'blocked' (ads are removed), 'failed' (it
// did not load), 'closed' (left early) or 'earned' (watched to the reward).
// Never rejects: a missing ad must not stop what the fan was doing.
function showFullScreen(create, loadedEvent) {
  if (!adsAllowed()) return Promise.resolve('blocked');
  return new Promise((resolve) => {
    let ad;
    try {
      ad = create();
    } catch {
      resolve('failed');
      return;
    }
    let result = 'closed';
    const stops = [];
    const finish = (value) => {
      clearTimeout(timer);
      stops.splice(0).forEach((stop) => stop());
      resolve(value);
    };
    const timer = setTimeout(() => finish('failed'), LOAD_LIMIT_MS);
    stops.push(
      ad.addAdEventListener(loadedEvent, () => {
        clearTimeout(timer);
        // The ad-free window can start while the ad was loading.
        if (!adsAllowed()) finish('blocked');
        else Promise.resolve(ad.show()).catch(() => finish('failed'));
      }),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(result)),
      ad.addAdEventListener(AdEventType.ERROR, () => finish('failed')),
    );
    if (loadedEvent === RewardedAdEventType.LOADED) {
      stops.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { result = 'earned'; }));
    }
    ad.load();
  });
}

export function showInterstitialAd() {
  return showFullScreen(() => InterstitialAd.createForAdRequest(AD_UNIT_IDS.interstitial), AdEventType.LOADED);
}

export function showRewardedAd() {
  return showFullScreen(() => RewardedAd.createForAdRequest(AD_UNIT_IDS.rewarded), RewardedAdEventType.LOADED);
}
