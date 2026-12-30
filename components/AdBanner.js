import React from 'react';
import { View, StyleSheet } from 'react-native';
import { adsAllowed } from '../utils/adFree';
import { BannerAd, BannerAdSize, AD_REQUEST, AD_UNIT_IDS } from '../utils/ads';

// One shared banner slot, dropped into each main tab (경기일정/나의직관/
// 나의지출/마이페이지). Renders nothing on web (see utils/ads.web.js) or
// while the user has an active ad-free window.
export default function AdBanner({ hidden = false }) {
  if (hidden || !adsAllowed()) return null;
  return (
    <View style={styles.wrap}>
      {/* Fixed 320x50: since v17 the adaptive size resolves to the much taller "large" one. */}
      <BannerAd unitId={AD_UNIT_IDS.banner} size={BannerAdSize.BANNER} requestOptions={AD_REQUEST} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
  },
});
