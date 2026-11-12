// Comprehensive Security & Anti-Brute-Force Test Suite for Hayo-Wallet
// Aligns with Section 28 (Security Requirements) and API Architecture
const { RateLimiter, RATE_LIMIT_CONFIG } = require('../src/utils/rate-limiter');

function runSecurityTests() {
  console.log('🔒 Starting Comprehensive Security & Rate Limiting Test Suite...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // ─── 1. RATE LIMITING & BRUTE-FORCE DEFENSE TESTS ─────────────────────────────
  console.log('--- 1. Anti-Brute-Force Rate Limiting ---');

  const testEndpoints = [
    'signin_email',
    'signup_email',
    'verify_email',
    'resend_verification_email',
    'forgot_password_request',
    'forgot_password_submit',
    'sso_oauth_google',
    'sso_oauth_facebook',
    'profile_save',
    'join_group_code',
    'add_expense',
    'approve_expense_share',
    'reject_expense_share',
    'approve_all_expenses',
    'export_activity',
    'send_reminder',
    'export_balances',
    'record_settlement',
    'export_trends',
    'compare_trends',
    'export_reports',
    'signout_session',
  ];

  for (const endpoint of testEndpoints) {
    RateLimiter.reset(endpoint);

    // Initial check must be allowed
    const initCheck = RateLimiter.check(endpoint);
    assert(initCheck.allowed === true, `[${endpoint}] Initial attempt is allowed`);
    assert(initCheck.attemptsLeft === 5, `[${endpoint}] Initial attempts left is 5`);

    // Rapid successive hit throttling
    RateLimiter.record(endpoint, false);
    const throttledCheck = RateLimiter.check(endpoint);
    assert(throttledCheck.allowed === false, `[${endpoint}] Rapid consecutive tap is throttled`);

    // Reset and simulate 5 consecutive failures
    RateLimiter.reset(endpoint);
    for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_FAILURES; i++) {
      RateLimiter.record(endpoint, false);
    }

    const lockedCheck = RateLimiter.check(endpoint);
    assert(lockedCheck.allowed === false, `[${endpoint}] Locked out after 5 consecutive failures`);
    assert(lockedCheck.waitSeconds > 0, `[${endpoint}] Lockout remaining time is active (${lockedCheck.waitSeconds}s)`);

    const remaining = RateLimiter.getRemainingLockout(endpoint);
    assert(remaining > 0, `[${endpoint}] getRemainingLockout returns positive seconds (${remaining}s)`);

    // Reset cleans state
    RateLimiter.reset(endpoint);
    const resetCheck = RateLimiter.check(endpoint);
    assert(resetCheck.allowed === true, `[${endpoint}] Resetting clears lockout completely`);
  }

  // ─── 2. ENDPOINT ISOLATION (CROSS-ACTION INTEGRITY) ───────────────────────────
  console.log('\n--- 2. Security Endpoint Isolation ---');
  RateLimiter.reset('signin_email');
  RateLimiter.reset('verify_email');

  // Lock out signin_email
  for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_FAILURES; i++) {
    RateLimiter.record('signin_email', false);
  }

  assert(RateLimiter.check('signin_email').allowed === false, 'signin_email is locked out');
  assert(RateLimiter.check('verify_email').allowed === true, 'verify_email remains unaffected (isolated rate bucket)');

  RateLimiter.reset('signin_email');
  RateLimiter.reset('verify_email');

  // ─── 3. PASSWORD STRENGTH & VALIDATION TESTS ─────────────────────────────────
  console.log('\n--- 3. Password Strength & Mismatch Validation ---');

  function evaluatePasswordStrength(password) {
    if (!password) return { score: 0, labelKey: 'passwordWeak' };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score >= 3) return { score: 3, labelKey: 'passwordStrong' };
    if (score >= 2) return { score: 2, labelKey: 'passwordMedium' };
    return { score: 1, labelKey: 'passwordWeak' };
  }

  assert(evaluatePasswordStrength('').score === 0, 'Empty password has score 0 (weak)');
  assert(evaluatePasswordStrength('short').score === 1, '"short" (< 8 chars) has score 1 (weak)');
  assert(evaluatePasswordStrength('password').score === 1, '"password" (only lowercase) has score 1 (weak)');
  assert(evaluatePasswordStrength('Password123').score >= 2, '"Password123" (len>=8 + upper + num) is medium/strong');
  assert(evaluatePasswordStrength('P@ssw0rd!2026').score === 3, '"P@ssw0rd!2026" (len>=8 + upper + num + special) is strong');

  // Password confirmation matching
  function validatePasswordsMatch(pwd, confirmPwd) {
    return !!pwd && pwd === confirmPwd;
  }

  assert(validatePasswordsMatch('Secret123!', 'Secret123!') === true, 'Matching passwords pass validation');
  assert(validatePasswordsMatch('Secret123!', 'Secret1234') === false, 'Mismatched passwords rejected');
  assert(validatePasswordsMatch('', '') === false, 'Empty passwords rejected');

  // ─── 4. INPUT SANITIZATION & REJECTION ────────────────────────────────────────
  console.log('\n--- 4. Input Sanitization & Anti-Injection ---');

  // Email sanitizer
  function sanitizeEmail(email) {
    if (!email) return '';
    const trimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(trimmed) ? trimmed : '';
  }

  assert(sanitizeEmail('  JOHN.DOE@EMAIL.COM  ') === 'john.doe@email.com', 'Email trimmed and lowercased');
  assert(sanitizeEmail('invalid-email') === '', 'Invalid email format rejected');
  assert(sanitizeEmail("admin' OR '1'='1") === '', 'SQL injection attempt in email rejected');

  // 6-digit OTP code sanitizer
  function sanitizeOtpCode(rawInput) {
    if (!rawInput) return '';
    return rawInput.replace(/[^0-9]/g, '').slice(0, 6);
  }

  assert(sanitizeOtpCode('482910') === '482910', 'Valid 6-digit numeric OTP preserved');
  assert(sanitizeOtpCode(' 4 8 - 2 9 a b 1 0 ') === '482910', 'Spaces, hyphens, and letters stripped from OTP');
  assert(sanitizeOtpCode('1234567899') === '123456', 'OTP longer than 6 digits truncated to exactly 6');
  assert(sanitizeOtpCode('<script>alert(1)</script>') === '1', 'XSS tags in OTP input completely sanitized to single digit');

  // ─── 5. FILE UPLOAD & AVATAR SECURITY ─────────────────────────────────────────
  console.log('\n--- 5. File Upload & Avatar Security ---');

  function validateAvatarFile(file) {
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB limit
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/jpg'];

    if (!file || typeof file.size !== 'number' || file.size <= 0) {
      return { valid: false, error: 'Empty file' };
    }
    if (file.size > MAX_SIZE) {
      return { valid: false, error: 'File size exceeds 5MB' };
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return { valid: false, error: 'Disallowed file type' };
    }
    return { valid: true };
  }

  assert(validateAvatarFile({ size: 1024 * 1024, type: 'image/jpeg' }).valid === true, '1MB JPEG avatar accepted');
  assert(validateAvatarFile({ size: 4.8 * 1024 * 1024, type: 'image/png' }).valid === true, '4.8MB PNG avatar accepted');
  assert(validateAvatarFile({ size: 6 * 1024 * 1024, type: 'image/jpeg' }).valid === false, '6MB file rejected (> 5MB)');
  assert(validateAvatarFile({ size: 1000, type: 'application/x-msdownload' }).valid === false, 'Malicious executable file rejected');
  assert(validateAvatarFile({ size: 1000, type: 'text/html' }).valid === false, 'HTML/SVG file rejected (anti-XSS)');

  // ─── 6. MULTI-CURRENCY INTEGER MINOR UNITS (SECTION 23 RULES) ─────────────────
  console.log('\n--- 6. Multi-Currency Financial Precision (Section 23) ---');

  // Currencies without minor units: UGX, XOF, JPY (0 decimals). Standard currencies: EUR, USD (2 decimals). 3-decimal: KWD, BHD.
  const CURRENCY_DECIMALS = {
    UGX: 0,
    XOF: 0,
    XAF: 0,
    JPY: 0,
    TZS: 0,
    RWF: 0,
    EUR: 2,
    USD: 2,
    GBP: 2,
    KES: 2,
    KWD: 3,
    BHD: 3,
  };

  function toMinorUnits(amount, currency) {
    const decimals = CURRENCY_DECIMALS[currency] ?? 2;
    const factor = Math.pow(10, decimals);
    // Avoid floating point inaccuracies by rounding
    return Math.round(amount * factor);
  }

  function fromMinorUnits(minorUnits, currency) {
    const decimals = CURRENCY_DECIMALS[currency] ?? 2;
    const factor = Math.pow(10, decimals);
    return minorUnits / factor;
  }

  assert(toMinorUnits(1250000, 'UGX') === 1250000, 'UGX has 0 minor units (1,250,000 UGX = 1250000 minor units)');
  assert(toMinorUnits(45.50, 'USD') === 4550, 'USD $45.50 = 4550 cents (integer representation)');
  assert(toMinorUnits(100.99, 'EUR') === 10099, 'EUR €100.99 = 10099 cents (no float drift)');
  assert(toMinorUnits(15.250, 'KWD') === 15250, 'KWD 15.250 = 15250 fils (3 decimals without drift)');
  assert(toMinorUnits(5000, 'JPY') === 5000, 'JPY ¥5000 = 5000 units (0 decimals)');
  assert(fromMinorUnits(4550, 'USD') === 45.50, 'USD converted back accurately from integer minor units');
  assert(fromMinorUnits(15250, 'KWD') === 15.25, 'KWD converted back accurately from 3-decimal minor units');

  // ─── 7. GROUP INVITE CODE SANITIZATION ─────────────────────────────────────────
  console.log('\n--- 7. Group Invite Code Sanitization ---');

  function sanitizeInviteCode(code) {
    if (!code) return '';
    return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  }

  assert(sanitizeInviteCode('  grp-7890  ') === 'GRP-7890', 'Invite code trimmed, uppercased, valid format preserved');
  assert(sanitizeInviteCode('grp<script>') === 'GRPSCRIPT', 'Special characters and injection attacks stripped');
  assert(sanitizeInviteCode('VERYLONGCODE12345678') === 'VERYLONGCODE', 'Excessively long invite code capped at 12 characters');

  console.log(`\n========================================`);
  console.log(`Security Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runSecurityTests();
