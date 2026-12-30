import { Platform } from 'react-native';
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

const TEST_UNITS = { banner: TestIds.BANNER, interstitial: TestIds.INTERSTITIAL, rewarded: TestIds.REWARDED };
const UNITS = {
  android: {
    banner: 'ca-app-pub-4109398994978664/4900762714',
    interstitial: 'ca-app-pub-4109398994978664/4859089633',
    rewarded: 'ca-app-pub-4109398994978664/8634683118',
  },
  ios: {
    banner: 'ca-app-pub-4109398994978664/5789027928',
    interstitial: 'ca-app-pub-4109398994978664/4312294724',
    rewarded: 'ca-app-pub-4109398994978664/3739724283',
  },
};

// __DEV__ always serves Google's official test ad units so development
// builds never request/click real ads.
export const AD_UNIT_IDS = __DEV__ ? TEST_UNITS : UNITS[Platform.OS];

// iOS shows only ads that are not personalized, so the app never tracks and
// needs no tracking permission (ATT).
export const AD_REQUEST = { requestNonPersonalizedAdsOnly: Platform.OS === 'ios' };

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
  return showFullScreen(() => InterstitialAd.createForAdRequest(AD_UNIT_IDS.interstitial, AD_REQUEST), AdEventType.LOADED);
}

export function showRewardedAd() {
  return showFullScreen(() => RewardedAd.createForAdRequest(AD_UNIT_IDS.rewarded, AD_REQUEST), RewardedAdEventType.LOADED);
}
