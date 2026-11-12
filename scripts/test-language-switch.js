// Automated test script for testing language switching dictionary and logic across all 6 screens
const { translations } = require('../src/constants/translations');

function runTests() {
  console.log('🧪 Starting Full 6-Screen Language Switching Tests...\n');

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

  // Test 1: Verify both English and French dictionaries exist
  assert(!!translations.en, 'English (en) translation dictionary exists');
  assert(!!translations.fr, 'French (fr) translation dictionary exists');

  // Test 2: Common section parity
  const commonKeys = ['back', 'loading', 'continue', 'syncActive', 'securedBy', 'privacyPolicy', 'termsOfService'];
  for (const key of commonKeys) {
    assert(
      translations.en.common[key] && translations.fr.common[key],
      `Common key "${key}" exists in both languages (en: "${translations.en.common[key]}", fr: "${translations.fr.common[key]}")`
    );
  }

  // Test 3: Splash screen parity
  const splashKeys = ['syncBadge', 'titlePrimary', 'titleSecondary', 'subtitle', 'valuePill', 'descEn', 'descFr', 'securedBadge', 'tapToEnter'];
  for (const key of splashKeys) {
    assert(
      translations.en.splash[key] && translations.fr.splash[key],
      `Splash key "${key}" exists in EN & FR`
    );
  }

  // Test 4: Language picker screen parity
  const langKeys = ['title', 'titleFr', 'subtitle', 'subtitleFr', 'enName', 'frName', 'deviceDetected', 'offlineReady', 'multiCurrency', 'continueBtn'];
  for (const key of langKeys) {
    assert(
      translations.en.language[key] && translations.fr.language[key],
      `Language screen key "${key}" exists in EN & FR`
    );
  }

  // Test 5: Sign In screen parity
  const signInKeys = [
    'brand', 'encryptedSession', 'welcomeBack', 'subtitle', 'emailLabel',
    'required', 'emailPlaceholder', 'passwordLabel', 'passwordPlaceholder',
    'rememberMe', 'forgotPassword', 'signInBtn', 'signingIn', 'biometricTitle',
    'biometricSub', 'unlockBtn', 'orContinueWith', 'google', 'facebook',
    'noAccount', 'signUp', 'toastSuccess', 'toastBiometric', 'toastForgot',
    'toastSSO', 'toastSSOCancelled', 'toastSSOError', 'toastSSOIncomplete',
    'toastSSOTimeout', 'rateLimitWarning', 'rateLimitLocked', 'invalidCredentials'
  ];
  for (const key of signInKeys) {
    const enVal = translations.en.signIn[key];
    const frVal = translations.fr.signIn[key];
    assert(enVal && frVal, `SignIn key "${key}" translated in EN & FR`);
  }

  // Test 6: Sign Up screen parity (Screen 4)
  const signUpKeys = [
    'brand', 'title', 'subtitle', 'firstNameLabel', 'firstNamePlaceholder',
    'lastNameLabel', 'lastNamePlaceholder', 'emailLabel', 'emailPlaceholder',
    'passwordLabel', 'passwordPlaceholder', 'confirmPasswordLabel', 'confirmPasswordPlaceholder',
    'termsAgreement', 'termsLink', 'privacyLink', 'createAccountBtn', 'creatingAccount',
    'orContinueWith', 'google', 'facebook', 'haveAccount', 'signInLink',
    'passwordWeak', 'passwordMedium', 'passwordStrong', 'passwordMismatch',
    'toastSuccess', 'toastError', 'rateLimitWarning', 'rateLimitLocked'
  ];
  for (const key of signUpKeys) {
    const enVal = translations.en.signUp[key];
    const frVal = translations.fr.signUp[key];
    assert(enVal && frVal, `SignUp key "${key}" translated in EN & FR`);
  }

  // Test 7: Verify Email screen parity (Screen 5)
  const verifyEmailKeys = [
    'brand', 'title', 'subtitle', 'codeLabel', 'verifyBtn', 'verifying',
    'resendPrompt', 'resendBtn', 'resendCountdown', 'toastSuccess',
    'toastInvalidCode', 'toastResent', 'rateLimitLocked', 'securityHint'
  ];
  for (const key of verifyEmailKeys) {
    const enVal = translations.en.verifyEmail[key];
    const frVal = translations.fr.verifyEmail[key];
    assert(enVal && frVal, `VerifyEmail key "${key}" translated in EN & FR`);
  }

  // Test 8: Forgot Password screen parity (Screen 6)
  const forgotPasswordKeys = [
    'brand', 'title', 'subtitle', 'emailLabel', 'emailPlaceholder',
    'sendResetBtn', 'sending', 'backToSignIn', 'enterCodeTitle',
    'enterCodeSubtitle', 'codeLabel', 'codePlaceholder', 'newPasswordLabel',
    'newPasswordPlaceholder', 'resetPasswordBtn', 'resetting', 'toastLinkSent',
    'toastSuccess', 'toastError', 'rateLimitLocked', 'rateLimitWarning'
  ];
  for (const key of forgotPasswordKeys) {
    const enVal = translations.en.forgotPassword[key];
    const frVal = translations.fr.forgotPassword[key];
    assert(enVal && frVal, `ForgotPassword key "${key}" translated in EN & FR`);
  }

  // Test 9: Complete Profile screen parity (Screen 7)
  const completeProfileKeys = [
    'brand', 'stepBadge', 'title', 'subtitle', 'avatarTitle', 'avatarHint',
    'firstNameLabel', 'firstNamePlaceholder', 'lastNameLabel', 'lastNamePlaceholder',
    'phoneLabel', 'phoneOptional', 'phonePlaceholder', 'currencyLabel', 'currencySub',
    'currencyNote', 'changeBtn', 'trustTitle', 'trustDesc', 'saveBtn', 'savingBtn',
    'skipBtn', 'offlineFooter', 'toastSuccess', 'toastError', 'toastImageError', 'rateLimitLocked'
  ];
  for (const key of completeProfileKeys) {
    const enVal = translations.en.completeProfile[key];
    const frVal = translations.fr.completeProfile[key];
    assert(enVal && frVal, `CompleteProfile key "${key}" translated in EN & FR`);
  }

  // Test 10: Home Dashboard screen parity (Screen 8)
  const dashboardKeys = [
    'greeting', 'synced', 'totalBalance', 'manualSync', 'availablePersonal',
    'committedGroups', 'pendingBanner', 'pendingSub', 'review', 'quickActions',
    'offlineReady', 'addIncome', 'addExpense', 'createGroup', 'invite',
    'activeGroups', 'viewAll', 'recentActivity', 'seeAll', 'offlineReconcile',
    'active', 'tabHome', 'tabGroups', 'tabActivity', 'tabProfile', 'salary',
    'groceries', 'transport', 'settlementMike', 'cleared', 'settled'
  ];
  for (const key of dashboardKeys) {
    const enVal = translations.en.dashboard[key];
    const frVal = translations.fr.dashboard[key];
    assert(enVal && frVal, `Dashboard key "${key}" translated in EN & FR`);
  }

  // Test 11: My Groups screen parity (Screen 9)
  const groupsKeys = [
    'tabMyGroups', 'tabInvitations', 'inviteCodeTitle', 'inviteCodeSub', 'owner',
    'admin', 'member', 'monthlyPoolSpent', 'ofTargetBudget', 'left', 'pendingApprovals',
    'poolTotal', 'settlementIn', 'viewLedger', 'totalManaged', 'allSettledUp', 'manage',
    'createGroupBtn', 'inviteModalTitle', 'inviteModalPlaceholder', 'joinBtn', 'cancelBtn',
    'toastJoined', 'toastInvalidInvite', 'family', 'vacationTrip', 'friendsCircle', 'membersActive'
  ];
  for (const key of groupsKeys) {
    const enVal = translations.en.groups[key];
    const frVal = translations.fr.groups[key];
    assert(enVal && frVal, `Groups key "${key}" translated in EN & FR`);
  }

  // Test 12: Add Expense screen parity (Screen 10)
  const addExpenseKeys = [
    'badge', 'title', 'amountLabel', 'quickAdd', 'walletGroup', 'category',
    'selected', 'foodGroc', 'transport', 'utilities', 'housing', 'leisure',
    'other', 'dateLabel', 'today', 'paidBy', 'splitAllocation', 'equalSplit',
    'customSplit', 'fourWayEqual', 'each', 'noteLabel', 'notePlaceholder',
    'receiptLabel', 'fileReady', 'offlineSync', 'saveBtn', 'saving',
    'toastSuccess', 'toastAmountError', 'rateLimitLocked'
  ];
  for (const key of addExpenseKeys) {
    const enVal = translations.en.addExpense[key];
    const frVal = translations.fr.addExpense[key];
    assert(enVal && frVal, `AddExpense key "${key}" translated in EN & FR`);
  }

  // Test 13: Expense Details screen parity (Screen 11)
  const expenseDetailsKeys = [
    'backAria', 'title', 'actionRequired', 'pendingReview', 'actionDesc',
    'totalPaid', 'member', 'essential', 'merchantNote', 'splitBreakdown',
    'splitSub', 'payer', 'toReceive', 'paid', 'yourShare', 'awaiting',
    'needsReview', 'owes', 'approved', 'pending', 'receiptProof', 'verifiedPhoto',
    'viewBtn', 'auditTrail', 'loggedOffline', 'syncedCloud', 'idempotencyHash',
    'rejectBtn', 'approveBtn', 'toastApproved', 'toastRejected'
  ];
  for (const key of expenseDetailsKeys) {
    const enVal = translations.en.expenseDetails[key];
    const frVal = translations.fr.expenseDetails[key];
    assert(enVal && frVal, `ExpenseDetails key "${key}" translated in EN & FR`);
  }

  // Test 14: Pending Approvals screen parity (Screen 12)
  const approvalsKeys = [
    'backAria', 'title', 'actionNeeded', 'subtitle', 'tabPending', 'tabHistory',
    'allGroups', 'totalPending', 'yourShare', 'pendingReview', 'viewReceipt',
    'reject', 'approve', 'approveAll', 'approveAllEligible', 'toastApprovedAll',
    'toastSingleApproved', 'toastSingleRejected'
  ];
  for (const key of approvalsKeys) {
    const enVal = translations.en.approvals[key];
    const frVal = translations.fr.approvals[key];
    assert(enVal && frVal, `Approvals key "${key}" translated in EN & FR`);
  }

  // Test 15: Activity Feed screen parity (Screen 13)
  const activityFeedKeys = [
    'syncActive', 'title', 'subtitle', 'tabAll', 'tabExpenses', 'tabSettlements',
    'tabMembers', 'filterGroups', 'today', 'yesterday', 'earlier', 'pendingApproval',
    'settled', 'poolFunded', 'approved', 'viewDetails', 'auditTitle', 'auditDesc',
    'exportCsv', 'auditPdf', 'offlineSyncText', 'pendingApprovalsBanner', 'reviewBtn',
    'toastExport'
  ];
  for (const key of activityFeedKeys) {
    const enVal = translations.en.activityFeed[key];
    const frVal = translations.fr.activityFeed[key];
    assert(enVal && frVal, `ActivityFeed key "${key}" translated in EN & FR`);
  }

  // Test 16: Balances Overview screen parity (Screen 14)
  const balancesKeys = [
    'title', 'subtitle', 'overallNet', 'youAreOwed', 'youOwe', 'toReceive',
    'membersOweYou', 'memberPending', 'allGroups', 'offlineNoticeTitle',
    'offlineNoticeDesc', 'memberLedger', 'sortByDebt', 'settleUpBtn', 'remindBtn',
    'recordBtn', 'settledUp', 'viewHistory', 'recordSettlementAction', 'exportPdf',
    'shareSummary', 'toastReminded', 'toastSettled'
  ];
  for (const key of balancesKeys) {
    const enVal = translations.en.balances[key];
    const frVal = translations.fr.balances[key];
    assert(enVal && frVal, `Balances key "${key}" translated in EN & FR`);
  }

  // Test 17: Settle Up Flow screen parity (Screen 15)
  const settleUpKeys = [
    'backAria', 'title', 'groupSubtitle', 'recipient', 'youOweUser', 'amountToSettle',
    'maxAmount', 'fullPreset', 'halfPreset', 'customPreset', 'recordingMethod',
    'manualLog', 'cash', 'momo', 'bank', 'dateTime', 'noteLabel', 'notePlaceholder',
    'proofLabel', 'uploadReceipt', 'afterSettlement', 'balanceFullySettled', 'disclaimer',
    'markAsPaid', 'markingAsPaid', 'remindInstead', 'toastSuccess', 'toastAmountError',
    'rateLimitLocked'
  ];
  for (const key of settleUpKeys) {
    const enVal = translations.en.settleUp[key];
    const frVal = translations.fr.settleUp[key];
    assert(enVal && frVal, `SettleUp key "${key}" translated in EN & FR`);
  }

  // Test 19: Spending Trends screen parity (Screen 16)
  const trendsKeys = [
    'backAria', 'title', 'segmentSummary', 'segmentTrends', 'week', 'month', 'year',
    'currencySelectorAria', 'currentMonth', 'burnRateTitle', 'burnRateSub', 'spentOf',
    'dailyVelocity', 'safeBufferAlert', 'monthlyInsights', 'insightFood', 'insightFoodDesc',
    'insightSingle', 'insightSingleDesc', 'insightChange', 'insightChangeDesc',
    'peerShareTitle', 'peerShareSub', 'compareBtn', 'exportBtn', 'toastExport',
    'toastCompare', 'rateLimitLocked'
  ];
  for (const key of trendsKeys) {
    const enVal = translations.en.trends[key];
    const frVal = translations.fr.trends[key];
    assert(enVal && frVal, `Trends key "${key}" translated in EN & FR`);
  }

  // Test 20: Reports Summary screen parity (Screen 17)
  const reportsKeys = [
    'backAria', 'title', 'segmentSummary', 'segmentTrends', 'allGroups', 'thisMonth',
    'netBalanceCard', 'netYouAreOwed', 'totalSpent', 'totalContributed', 'pooledGaugeTitle',
    'pooledGaugeSub', 'budgetUtilized', 'remainingBuffer', 'categoryBreakdown',
    'categoryFood', 'categoryHousing', 'categoryTransport', 'categoryLeisure',
    'memberParticipation', 'activeCount', 'leader', 'admin', 'contributed', 'spent',
    'offlineSyncNotice', 'viewDetailedAudit', 'exportPdf', 'exportCsv', 'toastAudit',
    'toastExportPdf', 'toastExportCsv', 'rateLimitLocked'
  ];
  for (const key of reportsKeys) {
    const enVal = translations.en.reports[key];
    const frVal = translations.fr.reports[key];
    assert(enVal && frVal, `Reports key "${key}" translated in EN & FR`);
  }

  // Test 21: User Profile & Settings screen parity (Screen 18)
  const profileKeys = [
    'backAria', 'title', 'verified', 'activeInGroups', 'statGroups', 'statSettledRate',
    'statDefaultDevise', 'sectionAccount', 'sectionAccountSub', 'personalInfo',
    'personalInfoSub', 'language', 'languageSub', 'defaultCurrency', 'defaultCurrencySub',
    'sectionSecurity', 'sectionSecuritySub', 'biometrics', 'biometricsSub', 'approvals',
    'approvalsSub', 'offlineMode', 'offlineModeSub', 'sectionSupport', 'sectionSupportSub',
    'helpSupport', 'helpSupportSub', 'privacyData', 'privacyDataSub', 'aboutApp',
    'aboutAppSub', 'logout', 'loggingOut', 'footer', 'toastPhotoUpdated',
    'toastCurrencyUpdated', 'toastLoggedOut', 'toastBiometricsEnabled',
    'toastBiometricsDisabled', 'rateLimitLocked'
  ];
  for (const key of profileKeys) {
    const enVal = translations.en.profile[key];
    const frVal = translations.fr.profile[key];
    assert(enVal && frVal, `Profile key "${key}" translated in EN & FR`);
  }

  // Test 22: Live Language State Switch Simulation across Screens 4-18
  console.log('\n🔄 Simulating Dynamic Language Switching on Screens 4 through 18:');

  // English state
  let currentLang = 'en';
  let t = translations[currentLang];
  assert(t.signUp.title === 'Create Account', 'EN: SignUp title is "Create Account"');
  assert(t.verifyEmail.title === 'Verify Your Email', 'EN: VerifyEmail title is "Verify Your Email"');
  assert(t.forgotPassword.title === 'Forgot Password?', 'EN: ForgotPassword title is "Forgot Password?"');
  assert(t.completeProfile.title === 'Complete Your Profile', 'EN: CompleteProfile title is "Complete Your Profile"');
  assert(t.dashboard.totalBalance === 'Total Balance', 'EN: Dashboard title is "Total Balance"');
  assert(t.groups.tabMyGroups === 'My Groups', 'EN: Groups tab is "My Groups"');
  assert(t.addExpense.title === 'Record Expense', 'EN: AddExpense title is "Record Expense"');
  assert(t.expenseDetails.title === 'Expense Details', 'EN: ExpenseDetails title is "Expense Details"');
  assert(t.approvals.title === 'Approvals', 'EN: Approvals title is "Approvals"');
  assert(t.activityFeed.title === 'Activity Feed', 'EN: ActivityFeed title is "Activity Feed"');
  assert(t.balances.title === 'Settlements & Debts', 'EN: Balances title is "Settlements & Debts"');
  assert(t.settleUp.title === 'Settle Up Flow', 'EN: SettleUp title is "Settle Up Flow"');
  assert(t.trends.title === 'Spending Trends & Trajectory', 'EN: Trends title is "Spending Trends & Trajectory"');
  assert(t.reports.title === 'Reports & Analytics', 'EN: Reports title is "Reports & Analytics"');
  assert(t.profile.title === 'Profile & Settings', 'EN: Profile title is "Profile & Settings"');

  // Switch to French
  currentLang = 'fr';
  t = translations[currentLang];
  assert(t.signUp.title === 'Créer un Compte', 'FR: SignUp title is "Créer un Compte"');
  assert(t.verifyEmail.title === 'Vérifiez votre E-mail', 'FR: VerifyEmail title is "Vérifiez votre E-mail"');
  assert(t.forgotPassword.title === 'Mot de passe oublié ?', 'FR: ForgotPassword title is "Mot de passe oublié ?"');
  assert(t.completeProfile.title === 'Complétez votre Profil', 'FR: CompleteProfile title is "Complétez votre Profil"');
  assert(t.dashboard.totalBalance === 'Solde Total', 'FR: Dashboard title is "Solde Total"');
  assert(t.groups.tabMyGroups === 'Mes Groupes', 'FR: Groups tab is "Mes Groupes"');
  assert(t.addExpense.title === 'Enregistrer une Dépense', 'FR: AddExpense title is "Enregistrer une Dépense"');
  assert(t.expenseDetails.title === 'Détails de la Dépense', 'FR: ExpenseDetails title is "Détails de la Dépense"');
  assert(t.approvals.title === 'Approbations', 'FR: Approvals title is "Approbations"');
  assert(t.activityFeed.title === 'Flux d’Activité', 'FR: ActivityFeed title is "Flux d’Activité"');
  assert(t.balances.title === 'Règlements & Dettes', 'FR: Balances title is "Règlements & Dettes"');
  assert(t.settleUp.title === 'Règlement de Compte', 'FR: SettleUp title is "Règlement de Compte"');
  assert(t.trends.title === 'Tendances & Trajectoire', 'FR: Trends title is "Tendances & Trajectoire"');
  assert(t.reports.title === 'Rapports & Statistiques', 'FR: Reports title is "Rapports & Statistiques"');
  assert(t.profile.title === 'Profil & Paramètres', 'FR: Profile title is "Profil & Paramètres"');
  assert(t.dashboard.tabHome === 'Accueil', 'FR: Home tab label is "Accueil"');
  assert(t.completeProfile.saveBtn === 'Enregistrer & Continuer', 'FR: CompleteProfile CTA is "Enregistrer & Continuer"');
  assert(t.approvals.approveAll === 'Tout Valider', 'FR: Approvals CTA is "Tout Valider"');

  // Switch back to English
  currentLang = 'en';
  t = translations[currentLang];
  assert(t.signUp.title === 'Create Account', 'Switched back to EN successfully');
  assert(t.completeProfile.saveBtn === 'Save & Continue', 'EN: CompleteProfile CTA is "Save & Continue"');
  assert(t.approvals.approveAll === 'Approve All', 'EN: Approvals CTA is "Approve All"');
  assert(t.settleUp.markAsPaid === 'Mark as Paid', 'EN: SettleUp CTA is "Mark as Paid"');
  assert(t.trends.compareBtn === 'Compare with Previous Period', 'EN: Trends CTA is "Compare with Previous Period"');
  assert(t.reports.exportPdf === 'Export PDF', 'EN: Reports CTA is "Export PDF"');
  assert(t.profile.logout === 'Log Out / Se déconnecter', 'EN: Profile CTA is "Log Out / Se déconnecter"');

  console.log(`\n========================================`);
  console.log(`Language Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
