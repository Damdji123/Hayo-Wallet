const fs = require('fs');
const path = require('path');

const {
  isValidRedirectPath,
  validateInternalRedirect,
  sanitizeCsvCell,
  stripUnsafeTextInput,
} = require('../src/utils/security-validation');
const {
  IDLE_TIMEOUT_MS,
  isSessionIdleExpired,
  computeRemainingIdleMs,
} = require('../src/services/idle-timeout-core');
const { RateLimiter } = require('../src/utils/rate-limiter');

function walkFiles(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

function runTests() {
  console.log('Starting Security Hardening & Secret-Scan Test Suite...\n');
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

  console.log('--- 1. Auth Redirect Allowlist & Encoded Variant Rejection ---');
  assert(isValidRedirectPath('/(main)/dashboard') === true, 'Allows internal dashboard route');
  assert(isValidRedirectPath('/(auth)/sign-in') === true, 'Allows internal sign-in route');
  assert(isValidRedirectPath('/sso-callback') === true, 'Allows internal /sso-callback');
  assert(isValidRedirectPath('https://evil.com') === false, 'Rejects external https URL');
  assert(isValidRedirectPath('//evil.com') === false, 'Rejects protocol-relative // redirect');
  assert(isValidRedirectPath('/\\evil.com') === false, 'Rejects backslash variant');
  assert(isValidRedirectPath('%2f%2fevil.com') === false, 'Rejects URL-encoded // redirect');
  assert(isValidRedirectPath('%252f%252fevil.com') === false, 'Rejects double-encoded // redirect');
  assert(isValidRedirectPath('javascript:alert(1)') === false, 'Rejects javascript: scheme');
  assert(isValidRedirectPath('/(main)/../../etc/passwd') === false, 'Rejects path traversal .. segments');
  assert(
    validateInternalRedirect('%252f%252fevil.com') === '/(main)/dashboard',
    'Falls back cleanly to safe internal route on malicious redirect',
  );

  console.log('\n--- 2. 15-Minute Session Inactivity Timeout ---');
  assert(IDLE_TIMEOUT_MS === 15 * 60 * 1000, 'Idle timeout constant equals 15 minutes');
  const start = 1_700_000_000_000;
  assert(
    isSessionIdleExpired(start, start + 14 * 60 * 1000 + 59 * 1000) === false,
    'Session remains active at 14m59s idle',
  );
  assert(
    isSessionIdleExpired(start, start + 15 * 60 * 1000) === true,
    'Session expires at exactly 15m00s idle',
  );
  assert(
    computeRemainingIdleMs(start, start + 10 * 60 * 1000) === 5 * 60 * 1000,
    'Computes exact remaining idle window',
  );

  console.log('\n--- 3. Per-Email 3 Requests/Hour Rate Limiter ---');
  RateLimiter.resetHourlyEmail('forgot_password_request');
  const t0 = 1_700_000_000_000;
  assert(
    RateLimiter.checkHourlyEmail('forgot_password_request', 'User@Example.com', 3, t0).allowed === true,
    'Allows 1st hourly request for email',
  );
  RateLimiter.recordHourlyEmail('forgot_password_request', 'User@Example.com', t0);
  RateLimiter.recordHourlyEmail('forgot_password_request', 'user@example.com', t0 + 1000);
  RateLimiter.recordHourlyEmail('forgot_password_request', 'user@example.com', t0 + 2000);
  assert(
    RateLimiter.checkHourlyEmail('forgot_password_request', 'USER@example.com', 3, t0 + 3000).allowed === false,
    'Blocks 4th request for same normalized email within 1 hour',
  );
  assert(
    RateLimiter.checkHourlyEmail('forgot_password_request', 'other@example.com', 3, t0 + 3000).allowed === true,
    'Isolates hourly email quota per recipient email',
  );
  RateLimiter.resetHourlyEmail('forgot_password_request');

  console.log('\n--- 4. CSV Formula Neutralization & Angle-Bracket Sanitization ---');
  assert(sanitizeCsvCell('=1+1') === '"\'=1+1"', 'Prefixes = formula trigger in CSV');
  assert(sanitizeCsvCell('+SUM(A1)') === '"\'+SUM(A1)"', 'Prefixes + formula trigger in CSV');
  assert(sanitizeCsvCell('-CMD') === '"\'-CMD"', 'Prefixes - formula trigger in CSV');
  assert(sanitizeCsvCell('@IMPORT') === '"\'@IMPORT"', 'Prefixes @ formula trigger in CSV');
  const cleanText = stripUnsafeTextInput('<script>alert(1)</script>Dinner\x00');
  assert(cleanText === 'scriptalert(1)/scriptDinner' && !cleanText.includes('<') && !cleanText.includes('>'), 'Strips angle brackets and null bytes');

  console.log('\n--- 5. Production Client Secret-Leak & Raw HTML Scan ---');
  const rootDir = path.resolve(__dirname, '..');
  const scanFiles = [
    ...walkFiles(path.join(rootDir, 'src'), ['.ts', '.tsx', '.js']),
    path.join(rootDir, 'app.json'),
  ];
  const forbiddenPatterns = [
    /\bsk_(?:live|test)_[A-Za-z0-9]{10,}/,
    /\bCLERK_SECRET_KEY\b/,
    /\bDATABASE_URL\b/,
    /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
    /dangerouslySetInnerHTML/,
  ];
  let leakHits = 0;
  for (const filePath of scanFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(content)) {
        console.error(`  FAIL: Forbidden pattern ${pattern} matched in ${path.relative(rootDir, filePath)}`);
        leakHits++;
      }
    }
  }
  assert(leakHits === 0, `Scanned ${scanFiles.length} frontend files with zero leaked secrets or raw HTML sinks`);

  console.log('\n======================================================');
  console.log(`Security Hardening Tests Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
