export type SupportedLanguage = 'en' | 'fr';

export interface TranslationSchema {
  common: {
    back: string;
    loading: string;
    continue: string;
    syncActive: string;
    securedBy: string;
    privacyPolicy: string;
    termsOfService: string;
  };
  splash: {
    syncBadge: string;
    titlePrimary: string;
    titleSecondary: string;
    subtitle: string;
    valuePill: string;
    descEn: string;
    descFr: string;
    securedBadge: string;
    tapToEnter: string;
  };
  language: {
    globalBadge: string;
    title: string;
    titleFr: string;
    subtitle: string;
    subtitleFr: string;
    enName: string;
    enPill: string;
    enSub: string;
    enFooter: string;
    frName: string;
    frPill: string;
    frSub: string;
    frFooter: string;
    deviceDetected: string;
    deviceValue: string;
    offlineReady: string;
    offlineSub: string;
    multiCurrency: string;
    multiCurrencySub: string;
    continueBtn: string;
    offlineFooter: string;
  };
  signIn: {
    backAria: string;
    brand: string;
    encryptedSession: string;
    welcomeBack: string;
    subtitle: string;
    emailLabel: string;
    required: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    rememberMe: string;
    forgotPassword: string;
    signInBtn: string;
    signingIn: string;
    biometricTitle: string;
    biometricSub: string;
    unlockBtn: string;
    orContinueWith: string;
    google: string;
    facebook: string;
    noAccount: string;
    signUp: string;
    showPassword: string;
    hidePassword: string;
    toastSuccess: string;
    toastBiometric: string;
    toastForgot: string;
    toastSSO: string;
    toastSSOCancelled: string;
    toastSSOError: string;
    toastSSOIncomplete: string;
    toastSSOTimeout: string;
    rateLimitWarning: string;
    rateLimitLocked: string;
    invalidCredentials: string;
  };
  signUp: {
    backAria: string;
    brand: string;
    title: string;
    subtitle: string;
    firstNameLabel: string;
    firstNamePlaceholder: string;
    lastNameLabel: string;
    lastNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    termsAgreement: string;
    termsLink: string;
    privacyLink: string;
    createAccountBtn: string;
    creatingAccount: string;
    orContinueWith: string;
    google: string;
    facebook: string;
    haveAccount: string;
    signInLink: string;
    passwordWeak: string;
    passwordMedium: string;
    passwordStrong: string;
    passwordMismatch: string;
    toastSuccess: string;
    toastError: string;
    rateLimitWarning: string;
    rateLimitLocked: string;
  };
  verifyEmail: {
    backAria: string;
    brand: string;
    title: string;
    subtitle: string;
    codeLabel: string;
    verifyBtn: string;
    verifying: string;
    resendPrompt: string;
    resendBtn: string;
    resendCountdown: string;
    toastSuccess: string;
    toastInvalidCode: string;
    toastResent: string;
    rateLimitLocked: string;
    securityHint: string;
  };
  forgotPassword: {
    backAria: string;
    brand: string;
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    sendResetBtn: string;
    sending: string;
    backToSignIn: string;
    enterCodeTitle: string;
    enterCodeSubtitle: string;
    codeLabel: string;
    codePlaceholder: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    resetPasswordBtn: string;
    resetting: string;
    toastLinkSent: string;
    toastSuccess: string;
    toastError: string;
    rateLimitLocked: string;
    rateLimitWarning: string;
  };
  completeProfile: {
    backAria: string;
    brand: string;
    stepBadge: string;
    title: string;
    subtitle: string;
    avatarTitle: string;
    avatarHint: string;
    firstNameLabel: string;
    firstNamePlaceholder: string;
    lastNameLabel: string;
    lastNamePlaceholder: string;
    phoneLabel: string;
    phoneOptional: string;
    phonePlaceholder: string;
    currencyLabel: string;
    currencySub: string;
    currencyNote: string;
    changeBtn: string;
    trustTitle: string;
    trustDesc: string;
    saveBtn: string;
    savingBtn: string;
    skipBtn: string;
    offlineFooter: string;
    toastSuccess: string;
    toastError: string;
    toastImageError: string;
    rateLimitLocked: string;
  };
  dashboard: {
    greeting: string;
    synced: string;
    totalBalance: string;
    manualSync: string;
    availablePersonal: string;
    committedGroups: string;
    pendingBanner: string;
    pendingSub: string;
    review: string;
    quickActions: string;
    offlineReady: string;
    addIncome: string;
    addExpense: string;
    createGroup: string;
    invite: string;
    activeGroups: string;
    viewAll: string;
    recentActivity: string;
    seeAll: string;
    offlineReconcile: string;
    active: string;
    tabHome: string;
    tabGroups: string;
    tabActivity: string;
    tabProfile: string;
    salary: string;
    groceries: string;
    transport: string;
    settlementMike: string;
    cleared: string;
    settled: string;
  };
  groups: {
    tabMyGroups: string;
    tabInvitations: string;
    inviteCodeTitle: string;
    inviteCodeSub: string;
    owner: string;
    admin: string;
    member: string;
    monthlyPoolSpent: string;
    ofTargetBudget: string;
    left: string;
    pendingApprovals: string;
    poolTotal: string;
    settlementIn: string;
    viewLedger: string;
    totalManaged: string;
    allSettledUp: string;
    manage: string;
    createGroupBtn: string;
    inviteModalTitle: string;
    inviteModalPlaceholder: string;
    joinBtn: string;
    cancelBtn: string;
    toastJoined: string;
    toastInvalidInvite: string;
    family: string;
    vacationTrip: string;
    friendsCircle: string;
    membersActive: string;
  };
  addExpense: {
    backAria: string;
    badge: string;
    title: string;
    amountLabel: string;
    quickAdd: string;
    walletGroup: string;
    category: string;
    selected: string;
    foodGroc: string;
    transport: string;
    utilities: string;
    housing: string;
    leisure: string;
    other: string;
    dateLabel: string;
    today: string;
    paidBy: string;
    splitAllocation: string;
    equalSplit: string;
    customSplit: string;
    fourWayEqual: string;
    each: string;
    noteLabel: string;
    notePlaceholder: string;
    receiptLabel: string;
    fileReady: string;
    offlineSync: string;
    saveBtn: string;
    saving: string;
    toastSuccess: string;
    toastAmountError: string;
    rateLimitLocked: string;
  };
  expenseDetails: {
    backAria: string;
    title: string;
    actionRequired: string;
    pendingReview: string;
    actionDesc: string;
    totalPaid: string;
    member: string;
    essential: string;
    merchantNote: string;
    splitBreakdown: string;
    splitSub: string;
    payer: string;
    toReceive: string;
    paid: string;
    yourShare: string;
    awaiting: string;
    needsReview: string;
    owes: string;
    approved: string;
    pending: string;
    receiptProof: string;
    verifiedPhoto: string;
    viewBtn: string;
    auditTrail: string;
    loggedOffline: string;
    syncedCloud: string;
    idempotencyHash: string;
    rejectBtn: string;
    approveBtn: string;
    toastApproved: string;
    toastRejected: string;
  };
  approvals: {
    backAria: string;
    title: string;
    actionNeeded: string;
    subtitle: string;
    tabPending: string;
    tabHistory: string;
    allGroups: string;
    totalPending: string;
    yourShare: string;
    pendingReview: string;
    viewReceipt: string;
    reject: string;
    approve: string;
    approveAll: string;
    approveAllEligible: string;
    toastApprovedAll: string;
    toastSingleApproved: string;
    toastSingleRejected: string;
  };
  activityFeed: {
    syncActive: string;
    title: string;
    subtitle: string;
    tabAll: string;
    tabExpenses: string;
    tabSettlements: string;
    tabMembers: string;
    filterGroups: string;
    today: string;
    yesterday: string;
    earlier: string;
    pendingApproval: string;
    settled: string;
    poolFunded: string;
    approved: string;
    viewDetails: string;
    auditTitle: string;
    auditDesc: string;
    exportCsv: string;
    auditPdf: string;
    offlineSyncText: string;
    pendingApprovalsBanner: string;
    reviewBtn: string;
    toastExport: string;
  };
  balances: {
    title: string;
    subtitle: string;
    overallNet: string;
    youAreOwed: string;
    youOwe: string;
    toReceive: string;
    membersOweYou: string;
    memberPending: string;
    allGroups: string;
    offlineNoticeTitle: string;
    offlineNoticeDesc: string;
    memberLedger: string;
    sortByDebt: string;
    settleUpBtn: string;
    remindBtn: string;
    recordBtn: string;
    settledUp: string;
    viewHistory: string;
    recordSettlementAction: string;
    exportPdf: string;
    shareSummary: string;
    toastReminded: string;
    toastSettled: string;
  };
  settleUp: {
    backAria: string;
    title: string;
    groupSubtitle: string;
    recipient: string;
    youOweUser: string;
    amountToSettle: string;
    maxAmount: string;
    fullPreset: string;
    halfPreset: string;
    customPreset: string;
    recordingMethod: string;
    manualLog: string;
    cash: string;
    momo: string;
    bank: string;
    dateTime: string;
    noteLabel: string;
    notePlaceholder: string;
    proofLabel: string;
    uploadReceipt: string;
    afterSettlement: string;
    balanceFullySettled: string;
    disclaimer: string;
    markAsPaid: string;
    markingAsPaid: string;
    remindInstead: string;
    toastSuccess: string;
    toastAmountError: string;
    rateLimitLocked: string;
  };
  trends: {
    backAria: string;
    title: string;
    segmentSummary: string;
    segmentTrends: string;
    week: string;
    month: string;
    year: string;
    currencySelectorAria: string;
    currentMonth: string;
    burnRateTitle: string;
    burnRateSub: string;
    spentOf: string;
    dailyVelocity: string;
    safeBufferAlert: string;
    monthlyInsights: string;
    insightFood: string;
    insightFoodDesc: string;
    insightSingle: string;
    insightSingleDesc: string;
    insightChange: string;
    insightChangeDesc: string;
    peerShareTitle: string;
    peerShareSub: string;
    compareBtn: string;
    exportBtn: string;
    toastExport: string;
    toastCompare: string;
    rateLimitLocked: string;
  };
  reports: {
    backAria: string;
    title: string;
    segmentSummary: string;
    segmentTrends: string;
    allGroups: string;
    thisMonth: string;
    netBalanceCard: string;
    netYouAreOwed: string;
    totalSpent: string;
    totalContributed: string;
    pooledGaugeTitle: string;
    pooledGaugeSub: string;
    budgetUtilized: string;
    remainingBuffer: string;
    categoryBreakdown: string;
    categoryFood: string;
    categoryHousing: string;
    categoryTransport: string;
    categoryLeisure: string;
    memberParticipation: string;
    activeCount: string;
    leader: string;
    admin: string;
    contributed: string;
    spent: string;
    offlineSyncNotice: string;
    viewDetailedAudit: string;
    exportPdf: string;
    exportCsv: string;
    toastAudit: string;
    toastExportPdf: string;
    toastExportCsv: string;
    rateLimitLocked: string;
  };
  profile: {
    backAria: string;
    title: string;
    verified: string;
    activeInGroups: string;
    statGroups: string;
    statSettledRate: string;
    statDefaultDevise: string;
    sectionAccount: string;
    sectionAccountSub: string;
    personalInfo: string;
    personalInfoSub: string;
    language: string;
    languageSub: string;
    defaultCurrency: string;
    defaultCurrencySub: string;
    personalWallet: string;
    personalWalletSub: string;
    recurringBills: string;
    recurringBillsSub: string;
    sectionSecurity: string;
    sectionSecuritySub: string;
    biometrics: string;
    biometricsSub: string;
    approvals: string;
    approvalsSub: string;
    offlineMode: string;
    offlineModeSub: string;
    sectionSupport: string;
    sectionSupportSub: string;
    helpSupport: string;
    helpSupportSub: string;
    privacyData: string;
    privacyDataSub: string;
    aboutApp: string;
    aboutAppSub: string;
    logout: string;
    loggingOut: string;
    footer: string;
    toastPhotoUpdated: string;
    toastCurrencyUpdated: string;
    toastLoggedOut: string;
    toastBiometricsEnabled: string;
    toastBiometricsDisabled: string;
    rateLimitLocked: string;
  };
  createGroupScreen: {
    backAria: string;
    badge: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    categoryLabel: string;
    catRoommates: string;
    catFamily: string;
    catTrip: string;
    catProject: string;
    catCouple: string;
    catOther: string;
    descLabel: string;
    descPlaceholder: string;
    currencyLabel: string;
    currencySub: string;
    changeCurrencyBtn: string;
    budgetLabel: string;
    budgetPlaceholder: string;
    budgetNote: string;
    splitModelLabel: string;
    splitModelEqual: string;
    splitModelEqualDesc: string;
    splitModelCustom: string;
    splitModelCustomDesc: string;
    approvalPolicyLabel: string;
    approvalAdminOnly: string;
    approvalAdminDesc: string;
    approvalAutoThreshold: string;
    approvalAutoDesc: string;
    membersSection: string;
    membersSub: string;
    inviteCodeLabel: string;
    copyCode: string;
    shareLink: string;
    qrScanTitle: string;
    addEmailPlaceholder: string;
    addEmailBtn: string;
    removeMember: string;
    createBtn: string;
    creating: string;
    toastCreated: string;
    toastNameRequired: string;
    toastCodeCopied: string;
    toastInviteShared: string;
    toastEmailInvalid: string;
    rateLimitLocked: string;
  };
  notificationsScreen: {
    backAria: string;
    title: string;
    unreadCount: string;
    markAllRead: string;
    tabAll: string;
    tabApprovals: string;
    tabBudgets: string;
    tabSettlements: string;
    reviewExpense: string;
    quickApprove: string;
    viewBudget: string;
    settleNow: string;
    acceptInvite: string;
    emptyTitle: string;
    emptySub: string;
    dismiss: string;
    toastMarkedAll: string;
    toastDismissed: string;
    toastApproved: string;
    rateLimitLocked: string;
  };
  auditLogScreen: {
    backAria: string;
    title: string;
    subtitle: string;
    integrityBadge: string;
    immutableRecords: string;
    recordsCount: string;
    filterAll: string;
    filterExpenses: string;
    filterBudgets: string;
    filterSettlements: string;
    filterMembers: string;
    searchPlaceholder: string;
    verifyIntegrityBtn: string;
    exportCsvBtn: string;
    exportPdfBtn: string;
    idempotencyKey: string;
    hashSignature: string;
    actor: string;
    timestamp: string;
    changes: string;
    previousState: string;
    newState: string;
    toastVerifying: string;
    toastVerified: string;
    toastExportCsv: string;
    toastExportPdf: string;
    rateLimitLocked: string;
  };
  groupDetailsScreen: {
    backAria: string;
    title: string;
    badge: string;
    createdOn: string;
    tabMembers: string;
    tabSettings: string;
    tabInvitations: string;
    monthlyBudget: string;
    poolSpent: string;
    poolRemaining: string;
    memberRoster: string;
    addMemberBtn: string;
    roleOwner: string;
    roleAdmin: string;
    roleMember: string;
    roleViewer: string;
    changeRole: string;
    removeMember: string;
    removeConfirm: string;
    inviteCodeTitle: string;
    inviteCodeSub: string;
    copyCode: string;
    shareLink: string;
    activeInvites: string;
    expiresIn: string;
    revokeInvite: string;
    editBudgetBtn: string;
    leaveGroup: string;
    deleteGroup: string;
    toastRoleUpdated: string;
    toastMemberRemoved: string;
    toastInviteRevoked: string;
    toastBudgetUpdated: string;
    rateLimitLocked: string;
  };
  contributionsScreen: {
    backAria: string;
    title: string;
    subtitle: string;
    expectedPool: string;
    collectedPool: string;
    outstandingPool: string;
    cashBufferNote: string;
    tabAll: string;
    tabPaid: string;
    tabPartial: string;
    tabOverdue: string;
    statusPaid: string;
    statusPartial: string;
    statusNotPaid: string;
    statusOverdue: string;
    installmentsTitle: string;
    recordPaymentBtn: string;
    remindBtn: string;
    modalRecordTitle: string;
    amountPaidLabel: string;
    amountPaidPlaceholder: string;
    methodLabel: string;
    methodCash: string;
    methodMomo: string;
    methodBank: string;
    notesLabel: string;
    notesPlaceholder: string;
    savePaymentBtn: string;
    cancelBtn: string;
    toastPaymentRecorded: string;
    toastReminderSent: string;
    toastInvalidAmount: string;
    rateLimitLocked: string;
  };
  personalWalletScreen: {
    backAria: string;
    title: string;
    modeBadge: string;
    privacyNotice: string;
    netBalance: string;
    monthlyIncome: string;
    monthlyExpenses: string;
    budgetUtilization: string;
    spentOf: string;
    addIncomeBtn: string;
    addExpenseBtn: string;
    setBudgetBtn: string;
    categoriesTitle: string;
    recentTransactions: string;
    incomeSalary: string;
    incomeFreelance: string;
    expenseGroceries: string;
    expenseHealth: string;
    expenseRent: string;
    privateBadge: string;
    modalIncomeTitle: string;
    incomeSourceLabel: string;
    incomeAmountLabel: string;
    saveBtn: string;
    toastIncomeSaved: string;
    toastExpenseSaved: string;
    rateLimitLocked: string;
  };
  recurringExpensesScreen: {
    backAria: string;
    title: string;
    subtitle: string;
    totalMonthly: string;
    activeCount: string;
    tabAll: string;
    tabDueSoon: string;
    tabActive: string;
    tabPaused: string;
    freqWeekly: string;
    freqMonthly: string;
    freqYearly: string;
    dueInDays: string;
    dueToday: string;
    logExpenseNow: string;
    pauseSchedule: string;
    resumeSchedule: string;
    addRecurringBtn: string;
    modalAddTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    amountLabel: string;
    frequencyLabel: string;
    assignedWallet: string;
    toastLogged: string;
    toastPaused: string;
    toastResumed: string;
    toastCreated: string;
    rateLimitLocked: string;
  };
  ads: {
    sponsoredBadge: string;
    adLabel: string;
    dismissAria: string;
    openOfferAria: string;
    settingsTitle: string;
    settingsSub: string;
    modalTitle: string;
    planLabel: string;
    planFree: string;
    planPremium: string;
    personalizedLabel: string;
    personalizedDesc: string;
    privacyGuaranteeTitle: string;
    privacyGuaranteeBody: string;
    toastConsentSaved: string;
    toastConsentError: string;
  };
}

export const translations: Record<SupportedLanguage, TranslationSchema> = {
  en: {
    common: {
      back: 'Go back',
      loading: 'Loading...',
      continue: 'Continue',
      syncActive: 'Sync Active',
      securedBy: 'Secured by',
      privacyPolicy: 'Privacy Policy',
      termsOfService: 'Terms of Service',
    },
    splash: {
      syncBadge: 'Fintech Sync v1.0',
      titlePrimary: 'Shared',
      titleSecondary: 'Wallet',
      subtitle: 'Shared Finance Management',
      valuePill: 'Simple • Fair • Transparent',
      descEn: 'Manage shared finances with ease',
      descFr: 'Gérez vos finances partagées en toute sérénité',
      securedBadge: 'Secured & Offline-Ready',
      tapToEnter: 'Tap anywhere to enter',
    },
    language: {
      globalBadge: 'SHAREDWALLET GLOBAL',
      title: 'Choose Your Language',
      titleFr: 'Choisissez votre langue',
      subtitle: 'You can change this anytime in settings',
      subtitleFr: 'Modifiable à tout moment dans les réglages',
      enName: 'English',
      enPill: 'Default',
      enSub: 'Global • East Africa (UGX)',
      enFooter: 'Default interface language, shared group expenses, currencies and regional formatting.',
      frName: 'Français',
      frPill: 'Régional',
      frSub: 'Afrique francophone • International',
      frFooter: 'Interface complète en français, suivi des cotisations, dettes mutuelles et devises francophones.',
      deviceDetected: 'DEVICE DETECTED',
      deviceValue: 'English (Uganda / East Africa · UGX)',
      offlineReady: 'Offline Ready',
      offlineSub: 'Auto-syncs later',
      multiCurrency: 'Multi-Currency',
      multiCurrencySub: 'Auto UGX / XOF / EUR',
      continueBtn: 'Continue in English',
      offlineFooter: 'Offline-first sync ready • Prêt pour le mode hors-ligne',
    },
    signIn: {
      backAria: 'Go back',
      brand: 'SharedWallet',
      encryptedSession: 'Encrypted Session',
      welcomeBack: 'Welcome Back',
      subtitle: 'Sign in to manage your shared groups & ledgers',
      emailLabel: 'Email Address',
      required: 'Required',
      emailPlaceholder: 'name@example.com',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••••••',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signInBtn: 'Sign In',
      signingIn: 'Signing In...',
      biometricTitle: 'FaceID / Biometric',
      biometricSub: 'Instant local unlock',
      unlockBtn: 'Unlock',
      orContinueWith: 'Or continue with',
      google: 'Google',
      facebook: 'Facebook',
      noAccount: "Don't have an account?",
      signUp: 'Sign Up',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      toastSuccess: 'Welcome back! Authentication successful.',
      toastBiometric: 'FaceID / Biometric recognized. Authenticated locally.',
      toastForgot: 'Password reset instructions sent to your email.',
      toastSSO: 'Redirecting to secure login...',
      toastSSOCancelled: 'Authentication was cancelled.',
      toastSSOError: 'Authentication failed. Please try again.',
      toastSSOIncomplete: 'Account setup requires additional information.',
      toastSSOTimeout: 'SSO session timed out. Please try again.',
      rateLimitWarning: 'Too many attempts. Action throttled.',
      rateLimitLocked: 'Security Lockout: Too many failed attempts. Please wait {seconds}s.',
      invalidCredentials: 'Invalid email or password. Please verify.',
    },
    signUp: {
      backAria: 'Go back',
      brand: 'SharedWallet',
      title: 'Create Account',
      subtitle: 'Join shared financial groups with zero hidden fees',
      firstNameLabel: 'First Name',
      firstNamePlaceholder: 'Ahmed',
      lastNameLabel: 'Last Name',
      lastNamePlaceholder: 'Kharoun',
      emailLabel: 'Email Address',
      emailPlaceholder: 'ahmedkharoun@email.com',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••••••',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: '••••••••••••',
      termsAgreement: 'I agree to the',
      termsLink: 'Terms of Service',
      privacyLink: 'Privacy Policy',
      createAccountBtn: 'Create Account',
      creatingAccount: 'Creating Account...',
      orContinueWith: 'Or continue with',
      google: 'Google',
      facebook: 'Facebook',
      haveAccount: 'Already have an account?',
      signInLink: 'Sign In',
      passwordWeak: 'Weak',
      passwordMedium: 'Good',
      passwordStrong: 'Strong',
      passwordMismatch: 'Passwords do not match.',
      toastSuccess: 'Account created! Please verify your email.',
      toastError: 'Could not create account. Please check your inputs.',
      rateLimitWarning: 'Too many attempts. Action throttled.',
      rateLimitLocked: 'Security Lockout: Too many signup attempts. Wait {seconds}s.',
    },
    verifyEmail: {
      backAria: 'Go back',
      brand: 'SharedWallet',
      title: 'Verify Your Email',
      subtitle: 'Enter the 6-digit code sent to',
      codeLabel: 'Verification Code',
      verifyBtn: 'Verify Email',
      verifying: 'Verifying Code...',
      resendPrompt: "Didn't receive the code?",
      resendBtn: 'Resend Code',
      resendCountdown: 'Resend code in',
      toastSuccess: 'Email verified successfully!',
      toastInvalidCode: 'Invalid or expired code. Please try again.',
      toastResent: 'A fresh verification code has been sent.',
      rateLimitLocked: 'Security Lockout: Too many failed code attempts. Wait {seconds}s.',
      securityHint: 'End-to-end encrypted session • 6-digit one-time passcode',
    },
    forgotPassword: {
      backAria: 'Go back',
      brand: 'SharedWallet',
      title: 'Forgot Password?',
      subtitle: "Enter your email address and we'll send you a secure verification code to reset your password.",
      emailLabel: 'Email Address',
      emailPlaceholder: 'Ahmedkharoun@email.com',
      sendResetBtn: 'Send Reset Code',
      sending: 'Sending Code...',
      backToSignIn: 'Back to Sign In',
      enterCodeTitle: 'Reset Your Password',
      enterCodeSubtitle: 'Enter the verification code sent to your email and your new password.',
      codeLabel: 'Reset Code',
      codePlaceholder: '123456',
      newPasswordLabel: 'New Password',
      newPasswordPlaceholder: '••••••••••••',
      resetPasswordBtn: 'Reset Password',
      resetting: 'Updating Password...',
      toastLinkSent: 'Reset code has been sent to your email.',
      toastSuccess: 'Password reset successfully! Please sign in.',
      toastError: 'Failed to reset password. Please verify the code.',
      rateLimitLocked: 'Security Lockout: Too many reset attempts. Wait {seconds}s.',
      rateLimitWarning: 'Please wait before requesting another code.',
    },
    completeProfile: {
      backAria: 'Go back',
      brand: 'SharedWallet',
      stepBadge: 'Step 2 of 2 • Account Setup',
      title: 'Complete Your Profile',
      subtitle: 'Tell us a little bit about yourself to personalize your shared ledger and group activity.',
      avatarTitle: 'Upload profile picture (optional)',
      avatarHint: 'PNG, JPG up to 5MB',
      firstNameLabel: 'First Name',
      firstNamePlaceholder: 'e.g. Sarah',
      lastNameLabel: 'Last Name',
      lastNamePlaceholder: 'e.g. Kigozi',
      phoneLabel: 'Phone Number',
      phoneOptional: 'Optional',
      phonePlaceholder: '770 123 456',
      currencyLabel: 'Default Ledger Currency',
      currencySub: 'Recommended based on location',
      currencyNote: 'Can be adjusted per group or expense later',
      changeBtn: 'Change',
      trustTitle: 'Community Trust Score',
      trustDesc: 'Adding your real name and avatar boosts auto-approval speed for shared payments.',
      saveBtn: 'Save & Continue',
      savingBtn: 'Saving...',
      skipBtn: 'Skip for now',
      offlineFooter: 'Offline-ready • Your profile syncs automatically when reconnected',
      toastSuccess: 'Profile updated successfully!',
      toastError: 'Please provide all required fields.',
      toastImageError: 'Image exceeds 5MB limit.',
      rateLimitLocked: 'Security Lockout: Too many profile save attempts. Wait {seconds}s.',
    },
    dashboard: {
      greeting: 'Hello',
      synced: 'Synced just now • East Africa UTC+3',
      totalBalance: 'Total Balance',
      manualSync: 'Manual recording • Idempotent sync',
      availablePersonal: 'Available Personal',
      committedGroups: 'Committed in Groups',
      pendingBanner: '2 expenses pending approval',
      pendingSub: 'Family group • Jane & Mike',
      review: 'Review',
      quickActions: 'Quick Actions',
      offlineReady: 'Offline ready',
      addIncome: 'Add Income',
      addExpense: 'Add Expense',
      createGroup: 'Create Group',
      invite: 'Invite',
      activeGroups: 'Active Shared Groups',
      viewAll: 'View All (3)',
      recentActivity: 'Recent Activity',
      seeAll: 'See all',
      offlineReconcile: 'Offline actions will auto-reconcile on connect',
      active: 'Active',
      tabHome: 'Home',
      tabGroups: 'Groups',
      tabActivity: 'Activity',
      tabProfile: 'Profile',
      salary: 'Salary',
      groceries: 'Groceries',
      transport: 'Transport',
      settlementMike: 'Settlement with Mike',
      cleared: 'Cleared',
      settled: 'Settled',
    },
    groups: {
      tabMyGroups: 'My Groups',
      tabInvitations: 'Invitations',
      inviteCodeTitle: 'Have an invite code?',
      inviteCodeSub: 'Tap to enter code and join instantly',
      owner: 'Owner',
      admin: 'Admin',
      member: 'Member',
      monthlyPoolSpent: 'Monthly Pool Spent',
      ofTargetBudget: 'of target budget',
      left: 'left',
      pendingApprovals: 'pending approvals',
      poolTotal: 'Pool Total',
      settlementIn: 'Settlement in 4 days',
      viewLedger: 'View Ledger',
      totalManaged: 'Total Managed',
      allSettledUp: 'All settled up',
      manage: 'Manage',
      createGroupBtn: '+ Create Group',
      inviteModalTitle: 'Enter Invite Code',
      inviteModalPlaceholder: 'e.g. GRP-7890',
      joinBtn: 'Join Group',
      cancelBtn: 'Cancel',
      toastJoined: 'Successfully joined group!',
      toastInvalidInvite: 'Invalid invite code.',
      family: 'Family',
      vacationTrip: 'Vacation Trip',
      friendsCircle: 'Friends Circle',
      membersActive: 'members active',
    },
    addExpense: {
      backAria: 'Go back',
      badge: 'EXPENSE TRACKER',
      title: 'Record Expense',
      amountLabel: 'Amount / Total',
      quickAdd: 'Quick add:',
      walletGroup: 'Wallet Group',
      category: 'Expense Category',
      selected: 'Selected',
      foodGroc: 'Food & Groc.',
      transport: 'Transport',
      utilities: 'Utilities',
      housing: 'Housing',
      leisure: 'Leisure',
      other: 'Other',
      dateLabel: 'Date',
      today: 'Today',
      paidBy: 'Paid By',
      splitAllocation: 'Split Allocation',
      equalSplit: 'Equal Split',
      customSplit: 'Custom Split',
      fourWayEqual: '4-way Equal',
      each: 'each',
      noteLabel: 'Note / Merchant (Optional)',
      notePlaceholder: 'Supermarket shopping - weekly staples',
      receiptLabel: 'Receipt Proof',
      fileReady: '1 File Ready',
      offlineSync: 'Offline ready: syncs on network reconnect',
      saveBtn: 'Save Expense',
      saving: 'Saving Expense...',
      toastSuccess: 'Expense recorded successfully!',
      toastAmountError: 'Please enter a valid amount greater than 0.',
      rateLimitLocked: 'Security Lockout: Too many expense attempts. Wait {seconds}s.',
    },
    expenseDetails: {
      backAria: 'Go back',
      title: 'Expense Details',
      actionRequired: 'Action Required',
      pendingReview: 'Pending',
      actionDesc: 'Jane Doe requested your approval for this shared expense before it locks in group balances.',
      totalPaid: 'Total Paid Amount',
      member: 'Member',
      essential: 'Essential',
      merchantNote: 'MERCHANT & NOTE / NOTES',
      splitBreakdown: 'Split Breakdown',
      splitSub: 'Equal 4-way split (25% each)',
      payer: 'Payer',
      toReceive: 'To receive',
      paid: 'Paid',
      yourShare: 'Your Share',
      awaiting: 'Awaiting your response',
      needsReview: 'Needs review',
      owes: 'Owes',
      approved: 'Approved',
      pending: 'Pending',
      receiptProof: 'Receipt & Proof',
      verifiedPhoto: 'Verified Photo',
      viewBtn: 'View',
      auditTrail: 'Audit Trail & Synchronization',
      loggedOffline: 'Logged Offline:',
      syncedCloud: 'Synced to Cloud:',
      idempotencyHash: 'Idempotency Hash:',
      rejectBtn: 'Reject',
      approveBtn: 'Approve',
      toastApproved: 'Expense share approved!',
      toastRejected: 'Expense share rejected.',
    },
    approvals: {
      backAria: 'Go back',
      title: 'Approvals',
      actionNeeded: 'ACTION NEEDED',
      subtitle: 'Review and approve shared group expenses',
      tabPending: 'Pending',
      tabHistory: 'History',
      allGroups: 'All Groups',
      totalPending: 'Total Pending',
      yourShare: 'Your Share',
      pendingReview: 'Pending review',
      viewReceipt: 'View',
      reject: 'Reject',
      approve: 'Approve',
      approveAll: 'Approve All',
      approveAllEligible: 'Approve all eligible',
      toastApprovedAll: 'All eligible expenses approved!',
      toastSingleApproved: 'Expense approved successfully!',
      toastSingleRejected: 'Expense rejected.',
    },
    activityFeed: {
      syncActive: 'Direct Sync Active',
      title: 'Activity Feed',
      subtitle: 'Real-time audit log of shared expenses, settlements, and member actions',
      tabAll: 'All',
      tabExpenses: 'Expenses',
      tabSettlements: 'Settlements',
      tabMembers: 'Members',
      filterGroups: 'Filter: All Groups',
      today: 'Today',
      yesterday: 'Yesterday',
      earlier: 'Earlier this week',
      pendingApproval: 'Pending Approval',
      settled: 'Settled',
      poolFunded: 'Pool Funded',
      approved: 'Approved',
      viewDetails: 'View details',
      auditTitle: 'Tamper-Proof Audit Trail',
      auditDesc: 'Every transaction is cryptographically signed and stored across peer devices for complete transparency.',
      exportCsv: 'Export CSV',
      auditPdf: 'Audit PDF',
      offlineSyncText: 'Idempotent offline ledger synced with cluster',
      pendingApprovalsBanner: 'Pending Approvals',
      reviewBtn: 'Review',
      toastExport: 'Audit report exported successfully.',
    },
    balances: {
      title: 'Settlements & Debts',
      subtitle: 'Shared balances overview',
      overallNet: 'Overall Net Balance',
      youAreOwed: 'You are owed',
      youOwe: 'You owe',
      toReceive: 'To Receive',
      membersOweYou: '{count} members owe you',
      memberPending: '{count} member pending',
      allGroups: 'All Groups',
      offlineNoticeTitle: 'Offline & Mobile Money Notice',
      offlineNoticeDesc: 'Payments happen via Cash, MTN, or Airtel outside the app. Record settlements here to keep ledgers balanced with zero fees.',
      memberLedger: 'Member Ledger',
      sortByDebt: 'Sort by debt',
      settleUpBtn: 'Settle Up',
      remindBtn: 'Remind',
      recordBtn: 'Record',
      settledUp: 'Settled up',
      viewHistory: 'View History',
      recordSettlementAction: '+ Record Settlement',
      exportPdf: 'Export PDF Report',
      shareSummary: 'Share Summary',
      toastReminded: 'Reminder sent successfully.',
      toastSettled: 'Settlement recorded.',
    },
    settleUp: {
      backAria: 'Go back',
      title: 'Settle Up Flow',
      groupSubtitle: 'Group • Kampala Trip',
      recipient: 'Recipient',
      youOweUser: 'You Owe {name}',
      amountToSettle: 'Amount to Settle',
      maxAmount: 'Max: {amount}',
      fullPreset: 'Full',
      halfPreset: 'Half',
      customPreset: 'Custom',
      recordingMethod: 'Recording Method',
      manualLog: 'Manual Log',
      cash: 'Cash',
      momo: 'Mobile Money',
      bank: 'Bank Transfer',
      dateTime: 'Date & Time',
      noteLabel: 'Note • Optional',
      notePlaceholder: 'Add context (e.g. Paid via cash over lunch)',
      proofLabel: 'Proof of Settlement (Optional)',
      uploadReceipt: 'Attach Photo / Receipt',
      afterSettlement: 'After Settlement',
      balanceFullySettled: 'Balance with {name} will be fully settled',
      disclaimer: 'Manual Tracking Only: This action updates shared balances within this app. No funds are transferred directly from bank or mobile money accounts.',
      markAsPaid: 'Mark as Paid',
      markingAsPaid: 'Recording...',
      remindInstead: 'Remind {name} instead',
      toastSuccess: 'Settlement recorded successfully!',
      toastAmountError: 'Please enter a valid settlement amount.',
      rateLimitLocked: 'Security Lockout: Too many attempts. Please wait {seconds}s.',
    },
    trends: {
      backAria: 'Go back',
      title: 'Spending Trends & Trajectory',
      segmentSummary: 'Summary · Résumé',
      segmentTrends: 'Trends · Tendances',
      week: 'Week',
      month: 'Month',
      year: 'Year',
      currencySelectorAria: 'Change active currency',
      currentMonth: 'May 2025',
      burnRateTitle: 'Spending Burn Rate',
      burnRateSub: 'Budget vs Trajectory',
      spentOf: '{spent} of {cap} spent',
      dailyVelocity: '{rate} / day',
      safeBufferAlert: 'On track with 11 days remaining · Dans les limites',
      monthlyInsights: 'Monthly Insights',
      insightFood: 'Food & Groceries',
      insightFoodDesc: '38% of total monthly spending',
      insightSingle: 'Highest Single Expense',
      insightSingleDesc: 'Weekend Trip • Kampala-Entebbe',
      insightChange: 'Spending Velocity Change',
      insightChangeDesc: '-12% lower than previous month',
      peerShareTitle: 'Peer Contribution Share',
      peerShareSub: 'Who funded the pool',
      compareBtn: 'Compare with Previous Period',
      exportBtn: 'Export Trends Data (CSV)',
      toastExport: 'Trends data exported successfully.',
      toastCompare: 'Period comparison loaded.',
      rateLimitLocked: 'Security Lockout: Too many attempts. Please wait {seconds}s.',
    },
    reports: {
      backAria: 'Go back',
      title: 'Reports & Analytics',
      segmentSummary: 'Summary · Résumé',
      segmentTrends: 'Trends · Tendances',
      allGroups: 'All Groups · Tous les groupes',
      thisMonth: 'This Month · Ce mois',
      netBalanceCard: 'Net Balance / Solde Net',
      netYouAreOwed: 'You are owed',
      totalSpent: 'Total Spent',
      totalContributed: 'Total Contributed',
      pooledGaugeTitle: 'Pooled Utilization Gauge',
      pooledGaugeSub: 'Budget Cap: {cap}',
      budgetUtilized: '{pct}% Utilized',
      remainingBuffer: '{amount} buffer remaining',
      categoryBreakdown: 'Category Breakdown',
      categoryFood: 'Food & Groceries',
      categoryHousing: 'Rent & Housing',
      categoryTransport: 'Transport & Fuel',
      categoryLeisure: 'Leisure & Dining',
      memberParticipation: 'Member Participation',
      activeCount: '{count} Active',
      leader: 'Leader',
      admin: 'Admin',
      contributed: 'Contributed',
      spent: 'Spent',
      offlineSyncNotice: 'Reconciled locally (UTC+3) • Idempotent offline sync active',
      viewDetailedAudit: 'View Detailed Audit Log',
      exportPdf: 'Export PDF',
      exportCsv: 'Export CSV / Excel',
      toastAudit: 'Audit log opened.',
      toastExportPdf: 'PDF report generated and ready.',
      toastExportCsv: 'CSV dataset exported successfully.',
      rateLimitLocked: 'Security Lockout: Too many attempts. Please wait {seconds}s.',
    },
    profile: {
      backAria: 'Go back',
      title: 'Profile & Settings',
      verified: 'Verified User',
      activeInGroups: 'Active in 3 Shared Groups • Family Owner',
      statGroups: 'Groups',
      statSettledRate: 'Settled Rate',
      statDefaultDevise: 'Default Devise',
      sectionAccount: 'Account & Personal Info',
      sectionAccountSub: 'Personal details & preferences',
      personalInfo: 'Personal Information',
      personalInfoSub: 'Name, phone, KYC verification',
      language: 'Language / Langue',
      languageSub: 'English (Default) • Français disponible',
      defaultCurrency: 'Default Currency / Devise',
      defaultCurrencySub: '{code} ({name})',
      personalWallet: 'Personal Finance Mode',
      personalWalletSub: 'Isolated private ledger & personal budgeting',
      recurringBills: 'Recurring Bills & Subscriptions',
      recurringBillsSub: 'Automated commitments & upcoming due dates',
      sectionSecurity: 'Shared Ledgers & Security',
      sectionSecuritySub: 'Biometrics, PIN & offline',
      biometrics: 'Security & PIN',
      biometricsSub: 'Biometrics FaceID / TouchID',
      approvals: 'Approval Preferences',
      approvalsSub: 'Unanimous consent • Multi-party',
      offlineMode: 'Offline Mode & Ledger',
      offlineModeSub: '0 local pending • Cloud synchronized',
      sectionSupport: 'Support & Legal',
      sectionSupportSub: 'Help center & policies',
      helpSupport: 'Help & Support',
      helpSupportSub: 'Zero bank fee ledger FAQ • Guides',
      privacyData: 'Privacy & Data Ledger',
      privacyDataSub: 'Encrypted financial records',
      aboutApp: 'About SharedWallet',
      aboutAppSub: 'Version 1.2 MVP • Build 2025.05',
      logout: 'Log Out / Se déconnecter',
      loggingOut: 'Logging out...',
      footer: 'SharedWallet v1.2 MVP • Safe offline-first financial ledger',
      toastPhotoUpdated: 'Profile photo updated successfully.',
      toastCurrencyUpdated: 'Currency updated to {code}.',
      toastLoggedOut: 'Signed out safely.',
      toastBiometricsEnabled: 'Biometric authentication enabled.',
      toastBiometricsDisabled: 'Biometric authentication disabled.',
      rateLimitLocked: 'Security Lockout: Too many attempts. Please wait {seconds}s.',
    },
    createGroupScreen: {
      backAria: 'Go back to Groups',
      badge: 'FINTECH WALLET SETUP',
      title: 'Create New Group',
      subtitle: 'Set up shared finances, budgets & invite members',
      nameLabel: 'Group Name',
      namePlaceholder: 'e.g. Kampala Apartment, Family Pool',
      categoryLabel: 'Group Category',
      catRoommates: 'Roommates',
      catFamily: 'Family',
      catTrip: 'Trip & Travel',
      catProject: 'Project / Team',
      catCouple: 'Couple',
      catOther: 'Other',
      descLabel: 'Description & Spending Rules (Optional)',
      descPlaceholder: 'Purpose and guidelines for this shared wallet...',
      currencyLabel: 'Base Currency',
      currencySub: 'All shared ledger entries will calculate against this currency',
      changeCurrencyBtn: 'Change Currency',
      budgetLabel: 'Monthly Target Budget (Optional)',
      budgetPlaceholder: 'e.g. 1,500,000',
      budgetNote: 'Set a monthly spending ceiling to trigger automated warning thresholds',
      splitModelLabel: 'Contribution Model',
      splitModelEqual: 'Equal Contribution',
      splitModelEqualDesc: 'All members share identical contribution targets per cycle',
      splitModelCustom: 'Custom / Flexible',
      splitModelCustomDesc: 'Configurable quotas or flexible on-demand expense shares',
      approvalPolicyLabel: 'Expense Approval Policy',
      approvalAdminOnly: 'Admin Approval Required',
      approvalAdminDesc: 'Group Owner or Admin must approve expenses before ledger commit',
      approvalAutoThreshold: 'Auto-Approve Under Limit',
      approvalAutoDesc: 'Expenses below small buffer amount are automatically approved',
      membersSection: 'Invite Group Members',
      membersSub: 'Add emails directly or share the instant 6-digit joining code',
      inviteCodeLabel: 'Instant Join Code',
      copyCode: 'Copy Code',
      shareLink: 'Share Link',
      qrScanTitle: 'Instant In-Person QR Scan',
      addEmailPlaceholder: 'Enter member email address...',
      addEmailBtn: 'Add',
      removeMember: 'Remove',
      createBtn: 'Create Group & Send Invites',
      creating: 'Creating Group...',
      toastCreated: 'Group created successfully!',
      toastNameRequired: 'Please provide a valid group name.',
      toastCodeCopied: 'Invite code copied to clipboard!',
      toastInviteShared: 'Invitation link ready to share.',
      toastEmailInvalid: 'Please enter a valid email address.',
      rateLimitLocked: 'Security Lockout: Too many group creation attempts. Wait {seconds}s.',
    },
    notificationsScreen: {
      backAria: 'Go back',
      title: 'Notifications & Alerts',
      unreadCount: '{count} new alerts',
      markAllRead: 'Mark all read',
      tabAll: 'All',
      tabApprovals: 'Approvals',
      tabBudgets: 'Budgets',
      tabSettlements: 'Settlements',
      reviewExpense: 'Review Expense',
      quickApprove: 'Quick Approve',
      viewBudget: 'Inspect Budget',
      settleNow: 'Settle Balance',
      acceptInvite: 'Accept Invite',
      emptyTitle: 'No notifications here',
      emptySub: 'You are completely caught up with all financial events and approvals!',
      dismiss: 'Dismiss',
      toastMarkedAll: 'All notifications marked as read.',
      toastDismissed: 'Notification dismissed.',
      toastApproved: 'Expense approved directly from alert.',
      rateLimitLocked: 'Security Lockout: Too many actions. Please wait {seconds}s.',
    },
    auditLogScreen: {
      backAria: 'Go back',
      title: 'Audit Trail & Security',
      subtitle: 'Cryptographically verified immutable financial event ledger',
      integrityBadge: 'SHA-256 Verified',
      immutableRecords: 'Immutable Records',
      recordsCount: '142 Logged Events',
      filterAll: 'All Events',
      filterExpenses: 'Expenses',
      filterBudgets: 'Budgets',
      filterSettlements: 'Settlements',
      filterMembers: 'Members',
      searchPlaceholder: 'Search actor, entity, or idempotency hash...',
      verifyIntegrityBtn: 'Verify Cryptographic Hashes',
      exportCsvBtn: 'Export Signed CSV',
      exportPdfBtn: 'Export Audit PDF',
      idempotencyKey: 'Idempotency Key',
      hashSignature: 'Hash Signature',
      actor: 'Actor',
      timestamp: 'Timestamp',
      changes: 'State Changes',
      previousState: 'Previous',
      newState: 'New',
      toastVerifying: 'Verifying cryptographic chain of custody...',
      toastVerified: 'Audit trail integrity 100% verified. No tampering detected.',
      toastExportCsv: 'Signed audit log CSV downloaded.',
      toastExportPdf: 'Audit certificate PDF exported.',
      rateLimitLocked: 'Security Lockout: Rate limit exceeded. Wait {seconds}s.',
    },
    groupDetailsScreen: {
      backAria: 'Go back to Groups',
      title: 'Group Details',
      badge: 'MANAGED WALLET',
      createdOn: 'Created on {date}',
      tabMembers: 'Members',
      tabSettings: 'Settings',
      tabInvitations: 'Invitations',
      monthlyBudget: 'Monthly Target Budget',
      poolSpent: 'Spent so far',
      poolRemaining: 'Remaining Buffer',
      memberRoster: 'Member Roster',
      addMemberBtn: 'Invite Member',
      roleOwner: 'Owner',
      roleAdmin: 'Admin',
      roleMember: 'Member',
      roleViewer: 'Viewer',
      changeRole: 'Change Role',
      removeMember: 'Remove Member',
      removeConfirm: 'Are you sure you want to remove this member from the group?',
      inviteCodeTitle: 'Group Joining Code',
      inviteCodeSub: 'Share this code to let new members join directly',
      copyCode: 'Copy Code',
      shareLink: 'Share Link',
      activeInvites: 'Active Invitations',
      expiresIn: 'Expires in {days} days',
      revokeInvite: 'Revoke',
      editBudgetBtn: 'Edit Budget Cap',
      leaveGroup: 'Leave Group',
      deleteGroup: 'Delete Group',
      toastRoleUpdated: 'Member role updated successfully.',
      toastMemberRemoved: 'Member removed from group.',
      toastInviteRevoked: 'Invitation token revoked.',
      toastBudgetUpdated: 'Budget ceiling updated.',
      rateLimitLocked: 'Security Lockout: Too many actions. Wait {seconds}s.',
    },
    contributionsScreen: {
      backAria: 'Go back',
      title: 'Group Contributions',
      subtitle: 'Track expected quotas, collected pool funds & arrears',
      expectedPool: 'Expected Total',
      collectedPool: 'Collected Funds',
      outstandingPool: 'Outstanding',
      cashBufferNote: 'Note: Outstanding amounts are never counted as available cash.',
      tabAll: 'All',
      tabPaid: 'Paid',
      tabPartial: 'Partial',
      tabOverdue: 'Overdue',
      statusPaid: 'Fully Paid',
      statusPartial: 'Partially Paid',
      statusNotPaid: 'Not Paid',
      statusOverdue: 'Payment Overdue',
      installmentsTitle: 'Installment History',
      recordPaymentBtn: 'Record Payment',
      remindBtn: 'Send Reminder',
      modalRecordTitle: 'Record Contribution Payment',
      amountPaidLabel: 'Amount Received',
      amountPaidPlaceholder: 'Enter received amount...',
      methodLabel: 'Payment Method',
      methodCash: 'Cash / Hand-to-Hand',
      methodMomo: 'Mobile Money / MoMo',
      methodBank: 'Bank Transfer',
      notesLabel: 'Notes / Reference',
      notesPlaceholder: 'e.g. Paid in cash at apartment meeting',
      savePaymentBtn: 'Confirm Payment',
      cancelBtn: 'Cancel',
      toastPaymentRecorded: 'Contribution payment logged successfully.',
      toastReminderSent: 'Payment reminder sent to member.',
      toastInvalidAmount: 'Please enter a valid amount greater than 0.',
      rateLimitLocked: 'Security Lockout: Rate limit exceeded. Wait {seconds}s.',
    },
    personalWalletScreen: {
      backAria: 'Go back',
      title: 'Personal Finance',
      modeBadge: 'PERSONAL MODE',
      privacyNotice: 'Private ledger. Entries here are strictly confidential and invisible to any shared groups.',
      netBalance: 'Personal Available Balance',
      monthlyIncome: 'Monthly Inflow',
      monthlyExpenses: 'Monthly Outflow',
      budgetUtilization: 'Personal Budget Utilization',
      spentOf: 'spent of',
      addIncomeBtn: '+ Add Income',
      addExpenseBtn: '- Add Expense',
      setBudgetBtn: 'Set Budget',
      categoriesTitle: 'Personal Spending by Category',
      recentTransactions: 'Private Transactions',
      incomeSalary: 'Monthly Salary',
      incomeFreelance: 'Freelance Project',
      expenseGroceries: 'Personal Groceries',
      expenseHealth: 'Pharmacy & Health',
      expenseRent: 'Studio Apartment Rent',
      privateBadge: 'Confidential',
      modalIncomeTitle: 'Record Personal Income',
      incomeSourceLabel: 'Income Source',
      incomeAmountLabel: 'Amount',
      saveBtn: 'Save Entry',
      toastIncomeSaved: 'Personal income recorded.',
      toastExpenseSaved: 'Personal expense recorded.',
      rateLimitLocked: 'Security Lockout: Too many transactions. Wait {seconds}s.',
    },
    recurringExpensesScreen: {
      backAria: 'Go back',
      title: 'Recurring Bills & Expenses',
      subtitle: 'Automated tracking for rent, utilities and periodic subscriptions',
      totalMonthly: 'Total Recurring / Month',
      activeCount: '{count} active subscriptions',
      tabAll: 'All',
      tabDueSoon: 'Due Soon',
      tabActive: 'Active',
      tabPaused: 'Paused',
      freqWeekly: 'Weekly',
      freqMonthly: 'Monthly',
      freqYearly: 'Yearly',
      dueInDays: 'Due in {days} days',
      dueToday: 'Due Today!',
      logExpenseNow: 'Log Expense',
      pauseSchedule: 'Pause',
      resumeSchedule: 'Resume',
      addRecurringBtn: '+ New Recurring Expense',
      modalAddTitle: 'Set Up Recurring Expense',
      nameLabel: 'Subscription / Bill Name',
      namePlaceholder: 'e.g. WiFi Fiber, Water Bill, Rent',
      amountLabel: 'Recurring Amount',
      frequencyLabel: 'Billing Frequency',
      assignedWallet: 'Charged Wallet / Group',
      toastLogged: 'Recurring bill logged to expense ledger.',
      toastPaused: 'Recurring schedule paused.',
      toastResumed: 'Recurring schedule resumed.',
      toastCreated: 'New recurring expense created.',
      rateLimitLocked: 'Security Lockout: Rate limit reached. Wait {seconds}s.',
    },
    ads: {
      sponsoredBadge: 'Sponsored',
      adLabel: 'Ad',
      dismissAria: 'Dismiss sponsored banner',
      openOfferAria: 'Open sponsored offer',
      settingsTitle: 'Ads & Privacy Controls',
      settingsSub: 'Manage ad preferences and financial data isolation',
      modalTitle: 'Ads & Privacy',
      planLabel: 'Account Plan',
      planFree: 'Free (Ad-Supported)',
      planPremium: 'Premium (Ad-Free)',
      personalizedLabel: 'Personalized Ad Recommendations',
      personalizedDesc: 'Allow relevant partner offers based on language and app usage',
      privacyGuaranteeTitle: 'Strict Financial Data Isolation',
      privacyGuaranteeBody:
        'Your expenses, group balances, personal income, and receipts are never shared with advertising partners.',
      toastConsentSaved: 'Ad privacy preference updated.',
      toastConsentError: 'Unable to update ad privacy preference.',
    },
  },
  fr: {
    common: {
      back: 'Retour',
      loading: 'Chargement...',
      continue: 'Continuer',
      syncActive: 'Synchro Active',
      securedBy: 'Sécurisé par',
      privacyPolicy: 'Confidentialité',
      termsOfService: "Conditions d'utilisation",
    },
    splash: {
      syncBadge: 'Fintech Sync v1.0',
      titlePrimary: 'Shared',
      titleSecondary: 'Wallet',
      subtitle: 'Gestion Financière Partagée',
      valuePill: 'Simple • Équitable • Transparent',
      descEn: 'Manage shared finances with ease',
      descFr: 'Gérez vos finances partagées en toute sérénité',
      securedBadge: 'Sécurisé et Prêt Hors-ligne',
      tapToEnter: 'Touchez n’importe où pour entrer',
    },
    language: {
      globalBadge: 'SHAREDWALLET MONDIAL',
      title: 'Choisissez votre langue',
      titleFr: 'Choose Your Language',
      subtitle: 'Modifiable à tout moment dans les réglages',
      subtitleFr: 'You can change this anytime in settings',
      enName: 'English',
      enPill: 'Défaut',
      enSub: 'International • Afrique de l’Est (UGX)',
      enFooter: 'Langue par défaut, dépenses de groupe partagées, devises et formats régionaux.',
      frName: 'Français',
      frPill: 'Régional',
      frSub: 'Afrique francophone • International',
      frFooter: 'Interface complète en français, suivi des cotisations, dettes mutuelles et devises francophones.',
      deviceDetected: 'APPAREIL DÉTECTÉ',
      deviceValue: 'Français (Afrique francophone · XOF / EUR)',
      offlineReady: 'Prêt Hors-ligne',
      offlineSub: 'Synchro automatique plus tard',
      multiCurrency: 'Multi-Devises',
      multiCurrencySub: 'Auto UGX / XOF / EUR',
      continueBtn: 'Continuer en Français',
      offlineFooter: 'Prêt pour le mode hors-ligne • Offline-first sync ready',
    },
    signIn: {
      backAria: 'Retour',
      brand: 'SharedWallet',
      encryptedSession: 'Session Chiffrée',
      welcomeBack: 'Bon retour',
      subtitle: 'Connectez-vous pour gérer vos groupes et comptes partagés',
      emailLabel: 'Adresse E-mail',
      required: 'Requis',
      emailPlaceholder: 'nom@exemple.com',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: '••••••••••••',
      rememberMe: 'Se souvenir de moi',
      forgotPassword: 'Mot de passe oublié ?',
      signInBtn: 'Se connecter',
      signingIn: 'Connexion en cours...',
      biometricTitle: 'FaceID / Biométrie',
      biometricSub: 'Déverrouillage local instantané',
      unlockBtn: 'Déverrouiller',
      orContinueWith: 'Ou continuer avec',
      google: 'Google',
      facebook: 'Facebook',
      noAccount: "Vous n'avez pas de compte ?",
      signUp: "S'inscrire",
      showPassword: 'Afficher le mot de passe',
      hidePassword: 'Masquer le mot de passe',
      toastSuccess: 'Bon retour ! Authentification réussie.',
      toastBiometric: 'FaceID / Biométrie reconnue. Authentifié localement.',
      toastForgot: 'Instructions de réinitialisation envoyées à votre e-mail.',
      toastSSO: 'Redirection vers la connexion sécurisée...',
      toastSSOCancelled: 'Authentification annulée.',
      toastSSOError: 'Échec de l’authentification. Veuillez réessayer.',
      toastSSOIncomplete: 'La configuration du compte nécessite des informations supplémentaires.',
      toastSSOTimeout: 'Délai de session SSO dépassé. Veuillez réessayer.',
      rateLimitWarning: 'Trop de tentatives rapprochées. Action ralentie.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
      invalidCredentials: 'E-mail ou mot de passe invalide. Veuillez vérifier.',
    },
    signUp: {
      backAria: 'Retour',
      brand: 'SharedWallet',
      title: 'Créer un Compte',
      subtitle: 'Rejoignez des groupes financiers partagés sans frais cachés',
      firstNameLabel: 'Prénom',
      firstNamePlaceholder: 'Ahmed',
      lastNameLabel: 'Nom',
      lastNamePlaceholder: 'Kharoun',
      emailLabel: 'Adresse E-mail',
      emailPlaceholder: 'Ahmedkharoun@email.com',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: '••••••••••••',
      confirmPasswordLabel: 'Confirmer le mot de passe',
      confirmPasswordPlaceholder: '••••••••••••',
      termsAgreement: "J'accepte les",
      termsLink: "Conditions d'utilisation",
      privacyLink: 'Politique de confidentialité',
      createAccountBtn: 'Créer un Compte',
      creatingAccount: 'Création en cours...',
      orContinueWith: 'Ou continuer avec',
      google: 'Google',
      facebook: 'Facebook',
      haveAccount: 'Vous avez déjà un compte ?',
      signInLink: 'Se connecter',
      passwordWeak: 'Faible',
      passwordMedium: 'Moyen',
      passwordStrong: 'Fort',
      passwordMismatch: 'Les mots de passe ne correspondent pas.',
      toastSuccess: 'Compte créé ! Veuillez vérifier votre e-mail.',
      toastError: 'Impossible de créer le compte. Vérifiez vos informations.',
      rateLimitWarning: 'Trop de tentatives rapprochées. Action ralentie.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    verifyEmail: {
      backAria: 'Retour',
      brand: 'SharedWallet',
      title: 'Vérifiez votre E-mail',
      subtitle: 'Entrez le code à 6 chiffres envoyé à',
      codeLabel: 'Code de vérification',
      verifyBtn: 'Vérifier l’e-mail',
      verifying: 'Vérification...',
      resendPrompt: 'Vous n’avez pas reçu le code ?',
      resendBtn: 'Renvoyer le code',
      resendCountdown: 'Renvoyer dans',
      toastSuccess: 'E-mail vérifié avec succès !',
      toastInvalidCode: 'Code invalide ou expiré. Veuillez réessayer.',
      toastResent: 'Un nouveau code de vérification a été envoyé.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop d’essais de code. Attendez {seconds}s.',
      securityHint: 'Session chiffrée de bout en bout • Code unique à 6 chiffres',
    },
    forgotPassword: {
      backAria: 'Retour',
      brand: 'SharedWallet',
      title: 'Mot de passe oublié ?',
      subtitle: 'Entrez votre adresse e-mail et nous vous enverrons un code sécurisé pour réinitialiser votre mot de passe.',
      emailLabel: 'Adresse E-mail',
      emailPlaceholder: 'ahmedkharoun@email.com',
      sendResetBtn: 'Envoyer le Code',
      sending: 'Envoi du code...',
      backToSignIn: 'Retour à la Connexion',
      enterCodeTitle: 'Réinitialiser le mot de passe',
      enterCodeSubtitle: 'Entrez le code reçu par e-mail et votre nouveau mot de passe.',
      codeLabel: 'Code de vérification',
      codePlaceholder: '123456',
      newPasswordLabel: 'Nouveau mot de passe',
      newPasswordPlaceholder: '••••••••••••',
      resetPasswordBtn: 'Réinitialiser le mot de passe',
      resetting: 'Mise à jour...',
      toastLinkSent: 'Un code de réinitialisation a été envoyé à votre e-mail.',
      toastSuccess: 'Mot de passe réinitialisé avec succès ! Connectez-vous.',
      toastError: 'Échec de la réinitialisation. Veuillez vérifier le code.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
      rateLimitWarning: 'Veuillez patienter avant de demander un autre code.',
    },
    completeProfile: {
      backAria: 'Retour',
      brand: 'SharedWallet',
      stepBadge: 'Étape 2 sur 2 • Configuration du compte',
      title: 'Complétez votre Profil',
      subtitle: 'Parlez-nous un peu de vous pour personnaliser vos registres partagés et activités de groupe.',
      avatarTitle: 'Photo de profil (optionnel)',
      avatarHint: 'PNG, JPG jusqu’à 5 Mo',
      firstNameLabel: 'Prénom',
      firstNamePlaceholder: 'ex. Sarah',
      lastNameLabel: 'Nom',
      lastNamePlaceholder: 'ex. Kigozi',
      phoneLabel: 'Numéro de téléphone',
      phoneOptional: 'Optionnel',
      phonePlaceholder: '770 123 456',
      currencyLabel: 'Devise principale du registre',
      currencySub: 'Recommandé selon votre localisation',
      currencyNote: 'Modifiable par groupe ou dépense ultérieurement',
      changeBtn: 'Modifier',
      trustTitle: 'Indice de Confiance Communautaire',
      trustDesc: 'Ajouter votre vrai nom et photo accélère l’auto-approbation des paiements partagés.',
      saveBtn: 'Enregistrer & Continuer',
      savingBtn: 'Enregistrement...',
      skipBtn: 'Passer pour le moment',
      offlineFooter: 'Prêt hors-ligne • Votre profil se synchronise automatiquement à la reconnexion',
      toastSuccess: 'Profil mis à jour avec succès !',
      toastError: 'Veuillez remplir tous les champs obligatoires.',
      toastImageError: 'L’image dépasse la limite de 5 Mo.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    dashboard: {
      greeting: 'Bonjour',
      synced: 'Synchronisé à l’instant • Afrique de l’Est UTC+3',
      totalBalance: 'Solde Total',
      manualSync: 'Saisie manuelle • Synchro idempotente',
      availablePersonal: 'Disponible Personnel',
      committedGroups: 'Engagé dans les Groupes',
      pendingBanner: '2 dépenses en attente d’approbation',
      pendingSub: 'Groupe Famille • Jane & Mike',
      review: 'Examiner',
      quickActions: 'Actions Rapides',
      offlineReady: 'Prêt hors-ligne',
      addIncome: 'Ajouter Revenu',
      addExpense: 'Ajouter Dépense',
      createGroup: 'Créer Groupe',
      invite: 'Inviter',
      activeGroups: 'Groupes Partagés Actifs',
      viewAll: 'Voir tout (3)',
      recentActivity: 'Activité Récente',
      seeAll: 'Voir tout',
      offlineReconcile: 'Les actions hors-ligne se réconcilient à la connexion',
      active: 'Actif',
      tabHome: 'Accueil',
      tabGroups: 'Groupes',
      tabActivity: 'Activité',
      tabProfile: 'Profil',
      salary: 'Salaire',
      groceries: 'Courses',
      transport: 'Transport',
      settlementMike: 'Règlement avec Mike',
      cleared: 'Validé',
      settled: 'Réglé',
    },
    groups: {
      tabMyGroups: 'Mes Groupes',
      tabInvitations: 'Invitations',
      inviteCodeTitle: 'Vous avez un code d’invitation ?',
      inviteCodeSub: 'Touchez pour entrer le code et rejoindre instantanément',
      owner: 'Propriétaire',
      admin: 'Admin',
      member: 'Membre',
      monthlyPoolSpent: 'Dépenses mensuelles du pool',
      ofTargetBudget: 'du budget cible',
      left: 'restant',
      pendingApprovals: 'en attente d’approbation',
      poolTotal: 'Total du Pool',
      settlementIn: 'Règlement dans 4 jours',
      viewLedger: 'Voir le Registre',
      totalManaged: 'Total Géré',
      allSettledUp: 'Tout est réglé',
      manage: 'Gérer',
      createGroupBtn: '+ Créer un groupe',
      inviteModalTitle: 'Entrer le Code d’Invitation',
      inviteModalPlaceholder: 'ex. GRP-7890',
      joinBtn: 'Rejoindre le Groupe',
      cancelBtn: 'Annuler',
      toastJoined: 'Groupe rejoint avec succès !',
      toastInvalidInvite: 'Code d’invitation invalide.',
      family: 'Famille',
      vacationTrip: 'Voyage Vacances',
      friendsCircle: 'Cercle d’Amis',
      membersActive: 'membres actifs',
    },
    addExpense: {
      backAria: 'Retour',
      badge: 'SUIVI DES DÉPENSES',
      title: 'Enregistrer une Dépense',
      amountLabel: 'Montant Total',
      quickAdd: 'Ajout rapide :',
      walletGroup: 'Groupe du Portefeuille',
      category: 'Catégorie de Dépense',
      selected: 'Sélectionné',
      foodGroc: 'Alimentation & Courses',
      transport: 'Transport',
      utilities: 'Électricité & Eau',
      housing: 'Logement',
      leisure: 'Loisirs',
      other: 'Autre',
      dateLabel: 'Date',
      today: 'Aujourd’hui',
      paidBy: 'Payé par',
      splitAllocation: 'Répartition de la Dépense',
      equalSplit: 'Part Égale',
      customSplit: 'Personnalisé',
      fourWayEqual: '4 parts égales',
      each: 'chacun',
      noteLabel: 'Note / Commerçant (Optionnel)',
      notePlaceholder: 'Courses au supermarché - provisions',
      receiptLabel: 'Reçu Justificatif',
      fileReady: '1 Fichier Prêt',
      offlineSync: 'Prêt hors-ligne : synchro à la reconnexion',
      saveBtn: 'Enregistrer la Dépense',
      saving: 'Enregistrement...',
      toastSuccess: 'Dépense enregistrée avec succès !',
      toastAmountError: 'Veuillez saisir un montant valide supérieur à 0.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    expenseDetails: {
      backAria: 'Retour',
      title: 'Détails de la Dépense',
      actionRequired: 'Action Requise',
      pendingReview: 'En attente',
      actionDesc: 'Jane Doe a demandé votre approbation pour cette dépense avant qu’elle ne soit verrouillée dans les soldes du groupe.',
      totalPaid: 'Montant Payé Total',
      member: 'Membre',
      essential: 'Essentiel',
      merchantNote: 'COMMERÇANT & NOTE / NOTES',
      splitBreakdown: 'Détail de la Répartition',
      splitSub: 'Répartition égale en 4 parts (25% chacune)',
      payer: 'Payeur',
      toReceive: 'À recevoir',
      paid: 'Payé',
      yourShare: 'Votre Part',
      awaiting: 'En attente de votre réponse',
      needsReview: 'À examiner',
      owes: 'Doit',
      approved: 'Approuvé',
      pending: 'En attente',
      receiptProof: 'Justificatif & Reçu',
      verifiedPhoto: 'Photo Vérifiée',
      viewBtn: 'Voir',
      auditTrail: 'Piste d’Audit & Synchronisation',
      loggedOffline: 'Enregistré Hors-ligne :',
      syncedCloud: 'Synchronisé au Cloud :',
      idempotencyHash: 'Hachage d’Idempotence :',
      rejectBtn: 'Rejeter',
      approveBtn: 'Approuver',
      toastApproved: 'Part de dépense approuvée avec succès !',
      toastRejected: 'Part de dépense rejetée.',
    },
    approvals: {
      backAria: 'Retour',
      title: 'Approbations',
      actionNeeded: 'ACTION REQUISE',
      subtitle: 'Examinez et validez les dépenses partagées',
      tabPending: 'En attente',
      tabHistory: 'Historique',
      allGroups: 'Tous les Groupes',
      totalPending: 'Total en Attente',
      yourShare: 'Votre part',
      pendingReview: 'Examen en attente',
      viewReceipt: 'Voir',
      reject: 'Rejeter',
      approve: 'Valider',
      approveAll: 'Tout Valider',
      approveAllEligible: 'Tout approuver d’un coup',
      toastApprovedAll: 'Toutes les dépenses éligibles ont été approuvées !',
      toastSingleApproved: 'Dépense validée avec succès !',
      toastSingleRejected: 'Dépense rejetée.',
    },
    activityFeed: {
      syncActive: 'Synchro Directe Active',
      title: 'Flux d’Activité',
      subtitle: 'Journal en direct des dépenses, règlements et actions des membres',
      tabAll: 'Tout',
      tabExpenses: 'Dépenses',
      tabSettlements: 'Règlements',
      tabMembers: 'Membres',
      filterGroups: 'Filtre : Tous les groupes',
      today: 'Aujourd’hui',
      yesterday: 'Hier',
      earlier: 'Plus tôt cette semaine',
      pendingApproval: 'En attente',
      settled: 'Réglé',
      poolFunded: 'Cagnotte Alimentée',
      approved: 'Validé',
      viewDetails: 'Voir détails',
      auditTitle: 'Piste d’Audit Infalsifiable',
      auditDesc: 'Chaque transaction est signée cryptographiquement et stockée pour une transparence totale.',
      exportCsv: 'Exporter CSV',
      auditPdf: 'PDF d’Audit',
      offlineSyncText: 'Grand livre hors ligne idempotent synchronisé',
      pendingApprovalsBanner: 'Approbations en attente',
      reviewBtn: 'Examiner',
      toastExport: 'Rapport d’audit exporté avec succès.',
    },
    balances: {
      title: 'Règlements & Dettes',
      subtitle: 'Aperçu des dettes et soldes partagés',
      overallNet: 'Solde Net Global',
      youAreOwed: 'On vous doit',
      youOwe: 'Vous devez',
      toReceive: 'À recevoir',
      membersOweYou: '{count} membres vous doivent',
      memberPending: '{count} membre en attente',
      allGroups: 'Tous les Groupes',
      offlineNoticeTitle: 'Notice Hors-ligne & Mobile Money',
      offlineNoticeDesc: 'Les paiements s’effectuent en espèces, MTN ou Airtel hors de l’application. Enregistrez les règlements ici pour équilibrer les comptes sans frais.',
      memberLedger: 'Grand Livre des Membres',
      sortByDebt: 'Trier par dette',
      settleUpBtn: 'Régler',
      remindBtn: 'Rappel',
      recordBtn: 'Enregistrer',
      settledUp: 'Tout est réglé',
      viewHistory: 'Historique',
      recordSettlementAction: '+ Enregistrer un Règlement',
      exportPdf: 'Exporter Rapport PDF',
      shareSummary: 'Partager le Résumé',
      toastReminded: 'Rappel envoyé avec succès.',
      toastSettled: 'Règlement enregistré.',
    },
    settleUp: {
      backAria: 'Retour',
      title: 'Règlement de Compte',
      groupSubtitle: 'Groupe • Voyage Kampala',
      recipient: 'Bénéficiaire',
      youOweUser: 'Vous devez à {name}',
      amountToSettle: 'Montant à Régler',
      maxAmount: 'Max : {amount}',
      fullPreset: 'Total',
      halfPreset: 'Moitié',
      customPreset: 'Personnalisé',
      recordingMethod: 'Mode d’Enregistrement',
      manualLog: 'Enregistrement Manuel',
      cash: 'Espèces',
      momo: 'Mobile Money',
      bank: 'Virement Bancaire',
      dateTime: 'Date & Heure',
      noteLabel: 'Note • Optionnelle',
      notePlaceholder: 'Ajouter un contexte (ex. Payé en espèces au déjeuner)',
      proofLabel: 'Justificatif de Règlement (Optionnel)',
      uploadReceipt: 'Joindre une Photo / Reçu',
      afterSettlement: 'Après Règlement',
      balanceFullySettled: 'Le solde avec {name} sera entièrement réglé',
      disclaimer: 'Suivi Manuel Uniquement : Cette action met à jour les soldes partagés. Aucun transfert de fonds n’est effectué automatiquement depuis vos comptes bancaires ou mobile money.',
      markAsPaid: 'Marquer comme Payé',
      markingAsPaid: 'Enregistrement...',
      remindInstead: 'Envoyer un rappel à {name}',
      toastSuccess: 'Règlement enregistré avec succès !',
      toastAmountError: 'Veuillez saisir un montant de règlement valide.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    trends: {
      backAria: 'Retour',
      title: 'Tendances & Trajectoire',
      segmentSummary: 'Résumé · Summary',
      segmentTrends: 'Tendances · Trends',
      week: 'Semaine',
      month: 'Mois',
      year: 'Année',
      currencySelectorAria: 'Modifier la devise active',
      currentMonth: 'Mai 2025',
      burnRateTitle: 'Rythme des Dépenses',
      burnRateSub: 'Budget vs Trajectoire',
      spentOf: '{spent} sur {cap} dépensés',
      dailyVelocity: '{rate} / jour',
      safeBufferAlert: 'Dans les limites avec 11 jours restants',
      monthlyInsights: 'Aperçus Mensuels',
      insightFood: 'Alimentation & Courses',
      insightFoodDesc: '38% des dépenses totales du mois',
      insightSingle: 'Plus grande dépense unique',
      insightSingleDesc: 'Voyage week-end • Kampala-Entebbe',
      insightChange: 'Évolution du rythme',
      insightChangeDesc: '-12% par rapport au mois dernier',
      peerShareTitle: 'Part des Contributions',
      peerShareSub: 'Qui a financé la cagnotte',
      compareBtn: 'Comparer avec la période précédente',
      exportBtn: 'Exporter les données (CSV)',
      toastExport: 'Données des tendances exportées avec succès.',
      toastCompare: 'Comparaison de période chargée.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    reports: {
      backAria: 'Retour',
      title: 'Rapports & Statistiques',
      segmentSummary: 'Résumé · Summary',
      segmentTrends: 'Tendances · Trends',
      allGroups: 'Tous les groupes · All Groups',
      thisMonth: 'Ce mois · This Month',
      netBalanceCard: 'Solde Net / Net Balance',
      netYouAreOwed: 'On vous doit',
      totalSpent: 'Total Dépensé',
      totalContributed: 'Total Cotisé',
      pooledGaugeTitle: 'Jauge d’Utilisation Groupée',
      pooledGaugeSub: 'Plafond Budget : {cap}',
      budgetUtilized: '{pct}% Utilisé',
      remainingBuffer: '{amount} de marge restante',
      categoryBreakdown: 'Répartition par Catégorie',
      categoryFood: 'Alimentation & Courses',
      categoryHousing: 'Loyer & Logement',
      categoryTransport: 'Transport & Carburant',
      categoryLeisure: 'Loisirs & Sorties',
      memberParticipation: 'Participation des Membres',
      activeCount: '{count} Actifs',
      leader: 'Responsable',
      admin: 'Admin',
      contributed: 'Cotisé',
      spent: 'Dépensé',
      offlineSyncNotice: 'Réconcilié localement (UTC+3) • Synchro hors-ligne idempotente active',
      viewDetailedAudit: 'Consulter le Journal d’Audit Détaillé',
      exportPdf: 'Exporter PDF',
      exportCsv: 'Exporter CSV / Excel',
      toastAudit: 'Journal d’audit ouvert.',
      toastExportPdf: 'Rapport PDF généré et prêt.',
      toastExportCsv: 'Fichier CSV exporté avec succès.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    profile: {
      backAria: 'Retour',
      title: 'Profil & Paramètres',
      verified: 'Utilisateur Vérifié',
      activeInGroups: 'Actif dans 3 Groupes Partagés • Responsable Famille',
      statGroups: 'Groupes',
      statSettledRate: 'Taux de Règlement',
      statDefaultDevise: 'Devise par Défaut',
      sectionAccount: 'Compte & Informations',
      sectionAccountSub: 'Détails personnels & préférences',
      personalInfo: 'Informations personnelles',
      personalInfoSub: 'Nom, téléphone, vérification KYC',
      language: 'Langue / Language',
      languageSub: 'Français (Actif) • English available',
      defaultCurrency: 'Devise par Défaut / Currency',
      defaultCurrencySub: '{code} ({name})',
      personalWallet: 'Mode Finances Personnelles',
      personalWalletSub: 'Registre privé isolé & budget personnel',
      recurringBills: 'Factures Récurrentes & Abonnements',
      recurringBillsSub: 'Engagements automatisés & échéances à venir',
      sectionSecurity: 'Sécurité & Gestion',
      sectionSecuritySub: 'Biométrie, code & hors-ligne',
      biometrics: 'Sécurité & Code PIN',
      biometricsSub: 'Biométrie FaceID / TouchID',
      approvals: 'Seuils d’Approbation',
      approvalsSub: 'Consentement unanime • Multi-membres',
      offlineMode: 'Mode Hors-ligne & Grand Livre',
      offlineModeSub: '0 en attente locale • Synchronisé au cloud',
      sectionSupport: 'Assistance & Conditions',
      sectionSupportSub: 'Centre d’aide & politiques',
      helpSupport: 'Assistance & Centre d’aide',
      helpSupportSub: 'FAQ grand livre sans frais • Guides',
      privacyData: 'Confidentialité & Données',
      privacyDataSub: 'Données financières chiffrées',
      aboutApp: 'À propos de SharedWallet',
      aboutAppSub: 'Version 1.2 MVP • Build 2025.05',
      logout: 'Se déconnecter / Log Out',
      loggingOut: 'Déconnexion...',
      footer: 'SharedWallet v1.2 MVP • Grand livre financier sécurisé hors-ligne',
      toastPhotoUpdated: 'Photo de profil mise à jour avec succès.',
      toastCurrencyUpdated: 'Devise mise à jour vers {code}.',
      toastLoggedOut: 'Déconnexion réussie.',
      toastBiometricsEnabled: 'Authentification biométrique activée.',
      toastBiometricsDisabled: 'Authentification biométrique désactivée.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    createGroupScreen: {
      backAria: 'Retour aux groupes',
      badge: 'CONFIGURATION DU GROUPE',
      title: 'Créer un Nouveau Groupe',
      subtitle: 'Organisez vos finances partagées, budgets et membres',
      nameLabel: 'Nom du Groupe',
      namePlaceholder: 'ex. Appartement Kampala, Caisse Famille',
      categoryLabel: 'Catégorie du Groupe',
      catRoommates: 'Colocataires',
      catFamily: 'Famille',
      catTrip: 'Voyage & Vacances',
      catProject: 'Projet / Équipe',
      catCouple: 'Couple',
      catOther: 'Autre',
      descLabel: 'Description & Règles de Dépenses (Optionnel)',
      descPlaceholder: 'Objectifs et directives pour ce portefeuille partagé...',
      currencyLabel: 'Devise de Référence',
      currencySub: 'Toutes les écritures du grand livre seront converties dans cette devise',
      changeCurrencyBtn: 'Changer de Devise',
      budgetLabel: 'Budget Cible Mensuel (Optionnel)',
      budgetPlaceholder: 'ex. 1 500 000',
      budgetNote: 'Définissez un plafond mensuel pour déclencher des alertes automatiques',
      splitModelLabel: 'Modèle de Contribution',
      splitModelEqual: 'Partage Égalitaire',
      splitModelEqualDesc: 'Tous les membres contribuent à parts strictement identiques',
      splitModelCustom: 'Personnalisé / Flexible',
      splitModelCustomDesc: 'Quotes-parts configurables ou répartition à la demande',
      approvalPolicyLabel: 'Politique de Validation des Dépenses',
      approvalAdminOnly: 'Validation Admin Requise',
      approvalAdminDesc: 'Le créateur ou un administrateur doit approuver avant débit',
      approvalAutoThreshold: 'Validation Auto sous un Seuil',
      approvalAutoDesc: 'Les dépenses inférieures au seuil défini sont validées d’office',
      membersSection: 'Inviter des Membres',
      membersSub: 'Ajoutez des adresses e-mail ou communiquez le code à 6 chiffres',
      inviteCodeLabel: 'Code d’Invitation Instantané',
      copyCode: 'Copier le Code',
      shareLink: 'Partager le Lien',
      qrScanTitle: 'Scan QR Code en Présentiel',
      addEmailPlaceholder: 'Saisissez l’adresse e-mail...',
      addEmailBtn: 'Ajouter',
      removeMember: 'Retirer',
      createBtn: 'Créer le Groupe & Envoyer les Invitations',
      creating: 'Création en cours...',
      toastCreated: 'Groupe créé avec succès !',
      toastNameRequired: 'Veuillez saisir un nom de groupe valide.',
      toastCodeCopied: 'Code d’invitation copié dans le presse-papiers !',
      toastInviteShared: 'Lien d’invitation prêt à être partagé.',
      toastEmailInvalid: 'Veuillez saisir une adresse e-mail valide.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de tentatives. Attendez {seconds}s.',
    },
    notificationsScreen: {
      backAria: 'Retour',
      title: 'Notifications & Alertes',
      unreadCount: '{count} nouvelles alertes',
      markAllRead: 'Tout marquer comme lu',
      tabAll: 'Toutes',
      tabApprovals: 'Approbations',
      tabBudgets: 'Budgets',
      tabSettlements: 'Règlements',
      reviewExpense: 'Examiner la Dépense',
      quickApprove: 'Validation Rapide',
      viewBudget: 'Inspecter le Budget',
      settleNow: 'Régler le Solde',
      acceptInvite: 'Accepter l’Invitation',
      emptyTitle: 'Aucune notification ici',
      emptySub: 'Vous êtes parfaitement à jour sur toutes les activités de vos groupes !',
      dismiss: 'Masquer',
      toastMarkedAll: 'Toutes les notifications marquées comme lues.',
      toastDismissed: 'Notification masquée.',
      toastApproved: 'Dépense validée directement depuis l’alerte.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop d’actions. Attendez {seconds}s.',
    },
    auditLogScreen: {
      backAria: 'Retour',
      title: 'Journal d’Audit & Sécurité',
      subtitle: 'Registre d’événements financiers immuable vérifié par cryptographie',
      integrityBadge: 'Vérifié SHA-256',
      immutableRecords: 'Enregistrements Immuables',
      recordsCount: '142 Événements Consignés',
      filterAll: 'Tous les Événements',
      filterExpenses: 'Dépenses',
      filterBudgets: 'Budgets',
      filterSettlements: 'Règlements',
      filterMembers: 'Membres',
      searchPlaceholder: 'Rechercher acteur, entité ou hachage...',
      verifyIntegrityBtn: 'Vérifier les Signatures Cryptographiques',
      exportCsvBtn: 'Exporter CSV Signé',
      exportPdfBtn: 'Exporter PDF d’Audit',
      idempotencyKey: 'Clé d’Idempotence',
      hashSignature: 'Signature de Hachage',
      actor: 'Auteur',
      timestamp: 'Horodatage',
      changes: 'Changements d’État',
      previousState: 'Précédent',
      newState: 'Nouveau',
      toastVerifying: 'Vérification de la chaîne de confiance cryptographique...',
      toastVerified: 'Intégrité du journal auditée à 100 %. Aucune altération détectée.',
      toastExportCsv: 'Journal d’audit CSV signé téléchargé.',
      toastExportPdf: 'Certificat d’audit PDF exporté.',
      rateLimitLocked: 'Verrouillage de sécurité : Limite dépassée. Attendez {seconds}s.',
    },
    groupDetailsScreen: {
      backAria: 'Retour aux groupes',
      title: 'Détails du Groupe',
      badge: 'PORTEFEUILLE GÉRÉ',
      createdOn: 'Créé le {date}',
      tabMembers: 'Membres',
      tabSettings: 'Paramètres',
      tabInvitations: 'Invitations',
      monthlyBudget: 'Budget Cible Mensuel',
      poolSpent: 'Dépensé à ce jour',
      poolRemaining: 'Marge Restante',
      memberRoster: 'Liste des Membres',
      addMemberBtn: 'Inviter un Membre',
      roleOwner: 'Propriétaire',
      roleAdmin: 'Administrateur',
      roleMember: 'Membre',
      roleViewer: 'Lecteur',
      changeRole: 'Changer de Rôle',
      removeMember: 'Retirer le Membre',
      removeConfirm: 'Êtes-vous sûr de vouloir retirer ce membre du groupe ?',
      inviteCodeTitle: 'Code d’Adhésion au Groupe',
      inviteCodeSub: 'Partagez ce code pour permettre aux membres d’adhérer directement',
      copyCode: 'Copier le Code',
      shareLink: 'Partager le Lien',
      activeInvites: 'Invitations Actives',
      expiresIn: 'Expire dans {days} jours',
      revokeInvite: 'Révoquer',
      editBudgetBtn: 'Modifier le Plafond',
      leaveGroup: 'Quitter le Groupe',
      deleteGroup: 'Supprimer le Groupe',
      toastRoleUpdated: 'Rôle du membre mis à jour.',
      toastMemberRemoved: 'Membre retiré du groupe.',
      toastInviteRevoked: 'Jeton d’invitation révoqué.',
      toastBudgetUpdated: 'Plafond budgétaire mis à jour.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop d’actions. Attendez {seconds}s.',
    },
    contributionsScreen: {
      backAria: 'Retour',
      title: 'Cotisations du Groupe',
      subtitle: 'Suivi des quotes-parts, fonds collectés et arriérés',
      expectedPool: 'Total Attendu',
      collectedPool: 'Fonds Collectés',
      outstandingPool: 'Arriérés en Attente',
      cashBufferNote: 'Note : Les arriérés ne sont jamais comptabilisés comme solde disponible.',
      tabAll: 'Tous',
      tabPaid: 'Payé',
      tabPartial: 'Partiel',
      tabOverdue: 'En Retard',
      statusPaid: 'Intégralement Payé',
      statusPartial: 'Partiellement Payé',
      statusNotPaid: 'Non Payé',
      statusOverdue: 'Paiement en Retard',
      installmentsTitle: 'Historique des Versements',
      recordPaymentBtn: 'Enregistrer un Versement',
      remindBtn: 'Envoyer un Rappel',
      modalRecordTitle: 'Enregistrer un Paiement de Cotisation',
      amountPaidLabel: 'Montant Reçu',
      amountPaidPlaceholder: 'Saisissez le montant reçu...',
      methodLabel: 'Mode de Paiement',
      methodCash: 'Espèces / Main à main',
      methodMomo: 'Mobile Money / MoMo',
      methodBank: 'Virement Bancaire',
      notesLabel: 'Notes / Référence',
      notesPlaceholder: 'ex. Remis en espèces à la réunion',
      savePaymentBtn: 'Confirmer le Versement',
      cancelBtn: 'Annuler',
      toastPaymentRecorded: 'Paiement de cotisation enregistré.',
      toastReminderSent: 'Rappel de cotisation envoyé au membre.',
      toastInvalidAmount: 'Veuillez saisir un montant supérieur à 0.',
      rateLimitLocked: 'Verrouillage de sécurité : Limite dépassée. Attendez {seconds}s.',
    },
    personalWalletScreen: {
      backAria: 'Retour',
      title: 'Finances Personnelles',
      modeBadge: 'MODE PERSONNEL',
      privacyNotice: 'Registre privé. Ces entrées sont strictement confidentielles et invisibles des groupes.',
      netBalance: 'Solde Disponible Personnel',
      monthlyIncome: 'Revenus du Mois',
      monthlyExpenses: 'Dépenses du Mois',
      budgetUtilization: 'Utilisation du Budget Personnel',
      spentOf: 'dépensés sur',
      addIncomeBtn: '+ Ajouter Revenu',
      addExpenseBtn: '- Ajouter Dépense',
      setBudgetBtn: 'Définir Budget',
      categoriesTitle: 'Dépenses par Catégorie',
      recentTransactions: 'Transactions Privées',
      incomeSalary: 'Salaire Mensuel',
      incomeFreelance: 'Projet Freelance',
      expenseGroceries: 'Courses Personnelles',
      expenseHealth: 'Pharmacie & Santé',
      expenseRent: 'Loyer Studio',
      privateBadge: 'Confidentiel',
      modalIncomeTitle: 'Enregistrer un Revenu',
      incomeSourceLabel: 'Source de Revenu',
      incomeAmountLabel: 'Montant',
      saveBtn: 'Enregistrer l’Entrée',
      toastIncomeSaved: 'Revenu personnel enregistré.',
      toastExpenseSaved: 'Dépense personnelle enregistrée.',
      rateLimitLocked: 'Verrouillage de sécurité : Trop de transactions. Attendez {seconds}s.',
    },
    recurringExpensesScreen: {
      backAria: 'Retour',
      title: 'Dépenses & Factures Récurrentes',
      subtitle: 'Suivi automatisé pour loyers, abonnements et factures périodiques',
      totalMonthly: 'Total Récurrent / Mois',
      activeCount: '{count} abonnements actifs',
      tabAll: 'Toutes',
      tabDueSoon: 'Échéance Proche',
      tabActive: 'Actives',
      tabPaused: 'En Pause',
      freqWeekly: 'Hebdomadaire',
      freqMonthly: 'Mensuel',
      freqYearly: 'Annuel',
      dueInDays: 'Échéance dans {days} jours',
      dueToday: 'À régler aujourd’hui !',
      logExpenseNow: 'Enregistrer la Dépense',
      pauseSchedule: 'Mettre en Pause',
      resumeSchedule: 'Reprendre',
      addRecurringBtn: '+ Nouvelle Dépense Récurrente',
      modalAddTitle: 'Configurer une Dépense Récurrente',
      nameLabel: 'Nom de l’Abonnement / Facture',
      namePlaceholder: 'ex. Fibre Optique, Facture d’Eau, Loyer',
      amountLabel: 'Montant Récurrent',
      frequencyLabel: 'Fréquence de Facturation',
      assignedWallet: 'Portefeuille Débiteur',
      toastLogged: 'Facture récurrente inscrite au grand livre.',
      toastPaused: 'Échéance récurrente mise en pause.',
      toastResumed: 'Échéance récurrente reprise.',
      toastCreated: 'Nouvelle dépense récurrente créée.',
      rateLimitLocked: 'Verrouillage de sécurité : Limite atteinte. Attendez {seconds}s.',
    },
    ads: {
      sponsoredBadge: 'Sponsorisé',
      adLabel: 'Pub',
      dismissAria: 'Masquer cette annonce',
      openOfferAria: 'Ouvrir l’offre sponsorisée',
      settingsTitle: 'Publicités & Confidentialité',
      settingsSub: 'Gérez vos préférences publicitaires et la protection des données',
      modalTitle: 'Publicités & Confidentialité',
      planLabel: 'Forfait du Compte',
      planFree: 'Gratuit (avec publicités)',
      planPremium: 'Premium (sans publicité)',
      personalizedLabel: 'Recommandations Publicitaires Personnalisées',
      personalizedDesc: 'Autoriser des offres partenaires adaptées à votre langue',
      privacyGuaranteeTitle: 'Isolation Stricte des Données Financières',
      privacyGuaranteeBody:
        'Vos dépenses, soldes de groupe, revenus personnels et reçus ne sont jamais partagés avec les annonceurs.',
      toastConsentSaved: 'Préférence publicitaire mise à jour.',
      toastConsentError: 'Impossible de mettre à jour votre préférence publicitaire.',
    },
  },
};
