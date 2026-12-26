const fs = require('fs');
const path = require('path');

const {
  DEFAULT_AD_CONFIG,
  getOfflineFallbackAd,
  isSafeAdTargetUrl,
  localizeAdCreative,
  resolveAdMobBannerUnitId,
  shouldShowAdForPlacement,
} = require('../src/services/ad-provider');
const { translations } = require('../src/constants/translations');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

console.log('Starting Advertising Platform & Privacy Test Suite...\n');

console.log('--- 1. Safe HTTPS Ad Target URL Validation ---');
assert(isSafeAdTargetUrl('https://hayowallet.app/partners/savings'), 'Accepts valid HTTPS URL');
assert(!isSafeAdTargetUrl('http://insecure.example.com'), 'Rejects insecure HTTP URL');
assert(!isSafeAdTargetUrl('javascript:alert(1)'), 'Rejects javascript: XSS URL');
assert(!isSafeAdTargetUrl('data:text/html,<script>1</script>'), 'Rejects data: URL');
assert(!isSafeAdTargetUrl('https://user:pass@example.com'), 'Rejects embedded URL credentials');
assert(!isSafeAdTargetUrl(''), 'Rejects empty URL');

console.log('\n--- 2. Free vs Premium, Frequency Cap & Session Dismiss ---');
assert(
  shouldShowAdForPlacement(
    DEFAULT_AD_CONFIG,
    { dismissedPlacements: {}, impressionsThisSession: 0 },
    'DASHBOARD_BANNER',
  ),
  'Shows eligible placement for FREE user under frequency cap',
);
assert(
  !shouldShowAdForPlacement(
    { ...DEFAULT_AD_CONFIG, subscriptionTier: 'PREMIUM' },
    { dismissedPlacements: {}, impressionsThisSession: 0 },
    'DASHBOARD_BANNER',
  ),
  'Hides ads for PREMIUM users',
);
assert(
  !shouldShowAdForPlacement(
    { ...DEFAULT_AD_CONFIG, adsEnabled: false },
    { dismissedPlacements: {}, impressionsThisSession: 0 },
    'DASHBOARD_BANNER',
  ),
  'Hides ads when adsEnabled=false kill switch is active',
);
assert(
  !shouldShowAdForPlacement(
    DEFAULT_AD_CONFIG,
    { dismissedPlacements: { DASHBOARD_BANNER: true }, impressionsThisSession: 1 },
    'DASHBOARD_BANNER',
  ),
  'Suppresses placement after session dismissal',
);
assert(
  !shouldShowAdForPlacement(
    DEFAULT_AD_CONFIG,
    { dismissedPlacements: {}, impressionsThisSession: DEFAULT_AD_CONFIG.frequencyCapPerSession },
    'REPORTS_BANNER',
  ),
  'Enforces session frequency cap',
);

console.log('\n--- 3. Bilingual Offline Fallback & Provider Resolution ---');
const enFallback = getOfflineFallbackAd('DASHBOARD_BANNER', 'en');
const frFallback = getOfflineFallbackAd('DASHBOARD_BANNER', 'fr');
assert(enFallback.title !== frFallback.title, 'Fallback ad localizes title in EN and FR');
assert(isSafeAdTargetUrl(enFallback.targetUrl), 'Fallback ad uses safe HTTPS target URL');
assert(
  localizeAdCreative(enFallback, 'fr').ctaLabel === enFallback.ctaLabelFr,
  'localizeAdCreative switches CTA label dynamically on language change',
);
assert(
  resolveAdMobBannerUnitId(
    {
      ...DEFAULT_AD_CONFIG,
      provider: 'ADMOB',
      admobUnitIds: { androidBannerId: 'ca-app-pub-123/456', iosBannerId: 'ca-app-pub-123/789' },
    },
    'android',
  ) === 'ca-app-pub-123/456',
  'Resolves Android AdMob unit ID when provider is ADMOB',
);
assert(
  resolveAdMobBannerUnitId(DEFAULT_AD_CONFIG, 'android') === null,
  'Returns null AdMob unit ID when provider is SELF_HOSTED',
);

console.log('\n--- 4. Bilingual Translation Parity & Zero Emojis in Ad UI ---');
const requiredAdKeys = [
  'sponsoredBadge',
  'adLabel',
  'dismissAria',
  'openOfferAria',
  'settingsTitle',
  'settingsSub',
  'modalTitle',
  'planLabel',
  'planFree',
  'planPremium',
  'personalizedLabel',
  'personalizedDesc',
  'privacyGuaranteeTitle',
  'privacyGuaranteeBody',
  'toastConsentSaved',
  'toastConsentError',
];
for (const key of requiredAdKeys) {
  assert(
    Boolean(translations.en.ads[key] && translations.fr.ads[key]),
    `Translation key ads.${key} exists in EN & FR`,
  );
}

const emojiRe = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
const adFiles = [
  'src/services/ad-provider.ts',
  'src/context/ads-context.tsx',
  'src/components/ad-banner.tsx',
];
for (const rel of adFiles) {
  const src = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  assert(!emojiRe.test(src), `${rel} contains zero emojis`);
}

console.log('\n======================================================');
console.log(`Ads Platform Tests Summary: ${passed} Passed, ${failed} Failed`);
console.log('======================================================\n');

if (failed > 0) {
  process.exit(1);
}
