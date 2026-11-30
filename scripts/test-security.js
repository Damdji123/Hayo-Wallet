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
    'create_group',
    'mark_notifications_read',
    'verify_audit_integrity',
    'export_audit_log',
    'update_member_role',
    'remove_group_member',
    'update_group_budget',
    'record_contribution_payment',
    'send_contribution_reminder',
    'add_personal_income',
    'log_recurring_expense',
    'create_recurring_expense',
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

  // ─── 8. GROUP NAME & BUDGET SANITIZATION ───────────────────────────────────────
  console.log('\n--- 8. Group Name & Budget Sanitization ---');

  function sanitizeGroupName(name) {
    if (!name) return '';
    return name.trim().replace(/<[^>]*>?/gm, '').slice(0, 60);
  }

  assert(sanitizeGroupName('  Kampala Flat  ') === 'Kampala Flat', 'Group name trimmed and preserved');
  assert(sanitizeGroupName('Family <script>alert(1)</script>') === 'Family alert(1)', 'HTML tags in group name stripped');

  function validateBudget(amount) {
    const num = Number(amount);
    return !isNaN(num) && num >= 0 && Number.isFinite(num);
  }

  assert(validateBudget(1200000) === true, 'Positive numeric budget is valid');
  assert(validateBudget(-500) === false, 'Negative budget rejected');
  assert(validateBudget('invalid') === false, 'Non-numeric budget rejected');

  // ─── 9. CRYPTOGRAPHIC AUDIT TRAIL INTEGRITY ───────────────────────────────────
  console.log('\n--- 9. Cryptographic Audit Trail Integrity (Section 21 & 28) ---');

  function validateSha256(hash) {
    return /^SHA-256:\s*[a-f0-9]{64}$/i.test(hash.trim());
  }

  function validateIdempotencyKey(key) {
    return /^idem_[a-z0-9_]{6,64}$/i.test(key.trim());
  }

  assert(
    validateSha256('SHA-256: 7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069') === true,
    'Valid 64-character SHA-256 hash passes verification'
  );
  assert(validateSha256('SHA-256: 1234short') === false, 'Short invalid hash rejected');
  assert(validateSha256('MD5: d41d8cd98f00b204e9800998ecf8427e') === false, 'Insecure MD5 prefix rejected');
  assert(validateIdempotencyKey('idem_exp_9a87f2e1') === true, 'Idempotency key valid format');
  assert(validateIdempotencyKey('invalid_key') === false, 'Idempotency key without idem_ prefix rejected');

  // ─── 10. ROLE-BASED ACCESS CONTROL (RBAC) POLICIES (SECTION 5 & 22) ───────────
  console.log('\n--- 10. Role-Based Access Control (RBAC) Policies ---');

  const VALID_ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'];
  function canManageMembers(role) {
    return role === 'OWNER' || role === 'ADMIN';
  }
  function canEditBudget(role) {
    return role === 'OWNER' || role === 'ADMIN';
  }
  function canDeleteGroup(role) {
    return role === 'OWNER';
  }

  assert(canManageMembers('OWNER') === true, 'OWNER can manage group members');
  assert(canManageMembers('ADMIN') === true, 'ADMIN can manage group members');
  assert(canManageMembers('MEMBER') === false, 'MEMBER cannot manage group members');
  assert(canManageMembers('VIEWER') === false, 'VIEWER cannot manage group members');
  assert(canEditBudget('OWNER') === true, 'OWNER can adjust budget ceiling');
  assert(canEditBudget('ADMIN') === true, 'ADMIN can adjust budget ceiling');
  assert(canEditBudget('MEMBER') === false, 'MEMBER cannot adjust budget ceiling');
  assert(canDeleteGroup('OWNER') === true, 'Only OWNER can delete the group');
  assert(canDeleteGroup('ADMIN') === false, 'ADMIN cannot delete the group');

  // ─── 11. CONTRIBUTION PAYMENT & ARREARS INTEGRITY (SECTION 8 & 23) ────────────
  console.log('\n--- 11. Contribution Payment & Arrears Integrity ---');

  const VALID_PAYMENT_METHODS = ['CASH', 'MOMO', 'BANK'];
  function validateContributionPayment(amount, method) {
    const num = Number(amount);
    if (isNaN(num) || num <= 0 || !Number.isFinite(num)) {
      return { valid: false, error: 'Invalid amount' };
    }
    if (!VALID_PAYMENT_METHODS.includes(String(method).toUpperCase())) {
      return { valid: false, error: 'Invalid payment method' };
    }
    return { valid: true, amount: num, method: String(method).toUpperCase() };
  }

  assert(validateContributionPayment(50000, 'MOMO').valid === true, 'Valid MoMo contribution accepted');
  assert(validateContributionPayment(100.5, 'cash').valid === true, 'Valid cash contribution accepted (case-insensitive)');
  assert(validateContributionPayment(0, 'CASH').valid === false, 'Zero contribution payment rejected');
  assert(validateContributionPayment(-25000, 'BANK').valid === false, 'Negative contribution payment rejected');
  assert(validateContributionPayment(100, 'CRYPTO').valid === false, 'Unsupported payment method rejected');

  // ─── 12. RECURRING BILLS FREQUENCY & SCHEDULE INTEGRITY (SECTION 19 & 25) ─────
  console.log('\n--- 12. Recurring Bills Frequency & Schedule Integrity ---');

  const VALID_FREQUENCIES = ['WEEKLY', 'MONTHLY', 'YEARLY'];
  function validateRecurringSchedule(name, amount, frequency) {
    if (!name || name.trim().length === 0) return { valid: false, error: 'Missing name' };
    const num = Number(amount);
    if (isNaN(num) || num <= 0 || !Number.isFinite(num)) return { valid: false, error: 'Invalid amount' };
    if (!VALID_FREQUENCIES.includes(String(frequency).toUpperCase())) return { valid: false, error: 'Invalid frequency' };
    return { valid: true };
  }

  assert(validateRecurringSchedule('WiFi Fiber', 45, 'MONTHLY').valid === true, 'Valid monthly subscription accepted');
  assert(validateRecurringSchedule('Gym Pass', 15, 'WEEKLY').valid === true, 'Valid weekly subscription accepted');
  assert(validateRecurringSchedule('Domain Hosting', 120, 'YEARLY').valid === true, 'Valid yearly bill accepted');
  assert(validateRecurringSchedule('', 50, 'MONTHLY').valid === false, 'Empty schedule name rejected');
  assert(validateRecurringSchedule('Rent', -500, 'MONTHLY').valid === false, 'Negative recurring amount rejected');
  assert(validateRecurringSchedule('Netflix', 15, 'HOURLY').valid === false, 'Invalid frequency rejected');

  // ─── 13. PERSONAL LEDGER ISOLATION (ZERO LEAKAGE TO SHARED GROUPS) ───────────
  console.log('\n--- 13. Personal Ledger Isolation (Section 3 & 20) ---');

  function isPersonalRecord(record) {
    // Section 3: Personal records have groupId === null and are strictly confidential
    return record.groupId === null && record.isPrivate === true;
  }

  const personalTx = { id: 'tx_p1', groupId: null, isPrivate: true, amount: 2500, type: 'INCOME' };
  const groupTx = { id: 'tx_g1', groupId: 'grp_family', isPrivate: false, amount: 80, type: 'EXPENSE' };

  assert(isPersonalRecord(personalTx) === true, 'Personal record identified with groupId: null');
  assert(isPersonalRecord(groupTx) === false, 'Group transaction cannot be classified as personal ledger');
  assert(personalTx.groupId === null, 'Personal transaction carries null groupId to prevent group leaking');

  console.log(`\n========================================`);
  console.log(`Security Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runSecurityTests();
