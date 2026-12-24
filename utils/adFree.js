// One answer to "may an ad show now?", asked right before every ad. App.js
// keeps it in step with premium and the 하루 광고 제거 window, so a screen that
// forgets to check cannot show an ad to someone who removed them.
let until = 0;

export function setAdFree({ premium, adFreeUntil }) {
  until = premium ? Infinity : Number(adFreeUntil) || 0;
}

export function adsAllowed(now = Date.now()) {
  return now >= until;
}
