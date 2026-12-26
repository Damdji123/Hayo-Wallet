import { api, apiUploadFile, UploadFileInput } from './api';

export type AppLanguage = 'EN' | 'FR';
export type GroupRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type ApprovalPolicy = 'STRICT' | 'THRESHOLD' | 'OPEN';
export type CategoryType = 'INCOME' | 'EXPENSE' | 'TRANSFER';
export type NotificationStatus = 'UNREAD' | 'READ';
export type RecurringFrequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface NotificationPreferences {
  id: string;
  userId: string;
  expenseApproval: boolean;
  contributions: boolean;
  budgetAlerts: boolean;
  groupInvitations: boolean;
  settlements: boolean;
}

export interface BackendUser {
  id: string;
  clerkUserId?: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  phone: string | null;
  language: AppLanguage;
  preferredCurrency: string;
  subscriptionTier?: 'FREE' | 'PREMIUM';
  adsConsentPersonalized?: boolean;
  createdAt?: string;
  updatedAt?: string;
  notificationPreference?: NotificationPreferences | null;
}

export interface UserSummaryRef {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email?: string;
  avatarUrl?: string | null;
}

export interface CategoryRecord {
  id: string;
  name: string;
  nameEn?: string | null;
  nameFr?: string | null;
  type: CategoryType;
  icon?: string | null;
  groupId: string | null;
  isDefault: boolean;
}

export interface GroupSummaryItem {
  id: string;
  name: string;
  type: string | null;
  baseCurrency: string;
  userRole: GroupRole;
  memberCount: number;
  currentBalance: number;
  totalCollected: number;
  totalExpected: number;
  totalOutstanding: number;
  totalSpent: number;
  monthlyBudget: number | null;
  budgetUsedPercentage: number | null;
  pendingApprovalsCount: number;
}

export interface GroupMemberRecord {
  id: string;
  groupId: string;
  userId: string;
  role: GroupRole;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  joinedAt: string;
  user: UserSummaryRef;
}

export interface GroupInvitationRecord {
  id: string;
  groupId: string;
  invitedById: string;
  email: string;
  role: GroupRole;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED';
  token: string;
  expiresAt: string;
  createdAt: string;
  group?: {
    id?: string;
    name: string;
    baseCurrency: string;
  };
  invitedBy?: UserSummaryRef;
}

export interface GroupRecord {
  id: string;
  name: string;
  type: string | null;
  description: string | null;
  baseCurrency: string;
  monthlyContributionTarget: number | null;
  monthlyBudget: number | null;
  approvalPolicy: ApprovalPolicy;
  approvalThreshold: number | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  userRole?: GroupRole;
  memberCount?: number;
  expenseCount?: number;
}

export interface GroupDetailsResponse extends GroupRecord {
  owner: UserSummaryRef;
  members: GroupMemberRecord[];
  categories: CategoryRecord[];
  userRole: GroupRole;
  financials: {
    currency: string;
    currentBalance: number;
    totalCollected: number;
    totalExpected: number;
    totalOutstanding: number;
    totalSpent: number;
    pendingApprovalsCount: number;
    pendingApprovalsAmount: number;
    monthlyBudget: number | null;
    budgetUsedPercentage: number | null;
  };
}

export interface ActivityFeedItem {
  id: string;
  type: 'expense' | 'contribution' | 'settlement' | 'member';
  groupId: string;
  groupName: string;
  currency: string;
  amount: number | null;
  status: string;
  category: string;
  description: string;
  actor: UserSummaryRef;
  createdAt: string;
  referenceId: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ActivityFeedResponse {
  data: ActivityFeedItem[];
  meta: PaginationMeta;
}

export interface DashboardResponse {
  user: BackendUser;
  unreadNotificationsCount: number;
  pendingApprovalsCount: number;
  groupsSummary: GroupSummaryItem[];
  personalSummary: {
    currency: string;
    totalIncome: number;
    totalExpenses: number;
    netBalance: number;
  };
  recentActivity: ActivityFeedItem[];
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  titleEn?: string | null;
  titleFr?: string | null;
  message: string;
  messageEn?: string | null;
  messageFr?: string | null;
  status: NotificationStatus;
  data?: Record<string, unknown> | null;
  createdAt: string;
  readAt?: string | null;
}

export interface NotificationsListResponse {
  data: NotificationRecord[];
  unreadCount: number;
  meta: PaginationMeta;
}

export interface ExpenseRecord {
  id: string;
  groupId: string | null;
  categoryId: string;
  createdById: string;
  paidById: string;
  amount: number;
  currency: string;
  description: string | null;
  expenseDate: string;
  receiptUrl: string | null;
  status: string;
  notes: string | null;
  idempotencyKey: string;
  createdAt: string;
  category?: CategoryRecord;
  paidBy?: UserSummaryRef;
  createdBy?: UserSummaryRef;
  beneficiaries?: Array<{
    id: string;
    userId: string;
    shareAmount: number;
    user?: UserSummaryRef;
  }>;
  approvals?: Array<{
    id: string;
    decision: 'APPROVED' | 'REJECTED';
    reason?: string | null;
    createdAt: string;
    approver?: UserSummaryRef;
  }>;
  isDuplicate?: boolean;
}

export interface ContributionRecord {
  id: string;
  groupId: string;
  contributorId: string;
  expectedAmount: number;
  currency: string;
  status: string;
  notes?: string | null;
  totalPaid: number;
  outstanding: number;
  contributor: UserSummaryRef;
  payments: Array<{
    id: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    paidAt: string;
    idempotencyKey?: string;
    status?: string;
    notes?: string | null;
    recordedBy?: UserSummaryRef;
  }>;
}

export interface BalancesResponse {
  membersBalances: Array<{
    user: UserSummaryRef;
    role: GroupRole;
    netBalance: number;
  }>;
  suggestedSettlements: Array<{
    fromUser: UserSummaryRef;
    toUser: UserSummaryRef;
    amount: number;
  }>;
}

export interface SettlementRecord {
  id: string;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  currency: string;
  status: string;
  description?: string | null;
  idempotencyKey: string;
  createdAt: string;
  fromUser?: UserSummaryRef;
  toUser?: UserSummaryRef;
  isDuplicate?: boolean;
}

export interface PersonalIncomeRecord {
  id: string;
  userId: string;
  title: string;
  amount: number;
  currency: string;
  receivedAt: string;
  notes?: string | null;
  category?: CategoryRecord | null;
}

export interface PersonalWalletSummary {
  currency: string;
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  monthlyBudget: number | null;
  monthlyBudgetId?: string | null;
  budgetUsedPercentage: number | null;
  incomesCount: number;
  expensesCount: number;
  transactions: Array<{
    id: string;
    type: 'INCOME' | 'EXPENSE';
    title: string;
    category: string;
    categoryObj?: CategoryRecord | null;
    amount: number;
    currency: string;
    date: string;
    notes?: string | null;
  }>;
}

export interface RecurringExpenseRecord {
  id: string;
  userId: string;
  groupId: string | null;
  categoryId: string;
  responsibleUserId: string | null;
  name: string;
  amount: number;
  currency: string;
  frequency: RecurringFrequency;
  dueDay: number;
  nextDueDate: string;
  daysUntilDue: number;
  isActive: boolean;
  notes?: string | null;
  group?: { id: string; name: string; baseCurrency: string } | null;
  category?: CategoryRecord;
  responsibleUser?: UserSummaryRef | null;
}

export interface TrendsReportResponse {
  groupId: string;
  groupName: string;
  baseCurrency: string;
  period: 'week' | 'month' | 'year';
  totalSpent: number;
  previousPeriodTotal: number;
  deltaPercentage: number | null;
  budgetCap: number | null;
  dailyBurnRate: number;
  burnPercentage: number | null;
  points: Array<{
    index: number;
    label: string;
    amount: number;
    cumulativeAmount: number;
  }>;
}

export interface GroupSummaryReportResponse {
  groupId: string;
  groupName: string;
  baseCurrency: string;
  generatedAt: string;
  summary: {
    totalCollected: number;
    totalSpent: number;
    currentBalance: number;
    totalExpensesCount: number;
  };
  categoryBreakdown: Array<{
    name: string;
    amount: number;
    count: number;
    percentage: number;
  }>;
  memberCount: number;
}

export interface AuditLogRecord {
  id: string;
  userId: string;
  groupId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  createdAt: string;
  user?: UserSummaryRef;
}

export interface AuditLogsResponse {
  data: AuditLogRecord[];
  meta: PaginationMeta;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const pairs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export const healthApi = {
  check: (timeoutMs = 4000) =>
    api.get<{ status: string; database: string; timestamp: string }>('/health', {
      requireAuth: false,
      timeoutMs,
    }),
};

export const usersApi = {
  getMe: () => api.get<BackendUser>('/api/v1/users/me'),
  updateMe: (dto: {
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
    phone?: string;
    language?: AppLanguage;
    preferredCurrency?: string;
  }) => api.patch<BackendUser>('/api/v1/users/me', dto),
  getPreferences: () => api.get<NotificationPreferences>('/api/v1/users/me/preferences'),
  updatePreferences: (dto: Partial<Omit<NotificationPreferences, 'id' | 'userId'>>) =>
    api.patch<NotificationPreferences>('/api/v1/users/me/preferences', dto),
};

export const dashboardApi = {
  getDashboard: () => api.get<DashboardResponse>('/api/v1/dashboard'),
  getActivity: (params?: {
    groupId?: string;
    type?: 'all' | 'expense' | 'contribution' | 'settlement' | 'member';
    search?: string;
    page?: number;
    limit?: number;
  }) =>
    api.get<ActivityFeedResponse>(
      `/api/v1/activity${buildQuery(params || {})}`,
    ),
};

export const groupsApi = {
  list: () => api.get<GroupRecord[]>('/api/v1/groups'),
  getDetails: (groupId: string) =>
    api.get<GroupDetailsResponse>(`/api/v1/groups/${groupId}`),
  create: (dto: {
    name: string;
    type?: string;
    description?: string;
    baseCurrency?: string;
    monthlyContributionTarget?: number;
    monthlyBudget?: number;
    approvalPolicy?: ApprovalPolicy;
    approvalThreshold?: number;
  }) => api.post<GroupRecord>('/api/v1/groups', dto),
  update: (
    groupId: string,
    dto: {
      name?: string;
      description?: string;
      monthlyContributionTarget?: number;
      monthlyBudget?: number;
      approvalPolicy?: ApprovalPolicy;
      approvalThreshold?: number;
    },
  ) => api.patch<GroupRecord>(`/api/v1/groups/${groupId}`, dto),
  remove: (groupId: string) =>
    api.delete<{ message: string; groupId: string }>(`/api/v1/groups/${groupId}`),
};

export const membersApi = {
  list: (groupId: string) =>
    api.get<GroupMemberRecord[]>(`/api/v1/groups/${groupId}/members`),
  updateRole: (groupId: string, memberId: string, role: GroupRole) =>
    api.patch<GroupMemberRecord>(`/api/v1/groups/${groupId}/members/${memberId}`, {
      role,
    }),
  remove: (groupId: string, memberId: string) =>
    api.delete<{ message: string }>(`/api/v1/groups/${groupId}/members/${memberId}`),
};

export const invitationsApi = {
  create: (
    groupId: string,
    dto: { email: string; role?: GroupRole; expiresInDays?: number },
  ) =>
    api.post<GroupInvitationRecord>(
      `/api/v1/groups/${groupId}/invitations`,
      dto,
    ),
  list: (groupId: string) =>
    api.get<GroupInvitationRecord[]>(`/api/v1/groups/${groupId}/invitations`),
  verify: (token: string) =>
    api.get<{
      isValid: boolean;
      status: string;
      group: { id: string; name: string; description: string | null; baseCurrency: string };
      invitedBy: UserSummaryRef;
      role: GroupRole;
      expiresAt: string;
    }>(`/api/v1/invitations/verify/${encodeURIComponent(token)}`, {
      requireAuth: false,
    }),
  accept: (token: string) =>
    api.post<{
      message: string;
      groupId: string;
      groupName: string;
      role: GroupRole;
    }>(`/api/v1/invitations/accept/${encodeURIComponent(token)}`),
  decline: (token: string) =>
    api.post<GroupInvitationRecord>(
      `/api/v1/invitations/decline/${encodeURIComponent(token)}`,
      undefined,
      { requireAuth: false },
    ),
};

export const categoriesApi = {
  list: (params?: { groupId?: string; type?: CategoryType }) =>
    api.get<CategoryRecord[]>(`/api/v1/categories${buildQuery(params || {})}`),
  createForGroup: (
    groupId: string,
    dto: {
      name: string;
      nameEn?: string;
      nameFr?: string;
      type?: CategoryType;
      icon?: string;
    },
  ) => api.post<CategoryRecord>(`/api/v1/groups/${groupId}/categories`, dto),
  removeFromGroup: (groupId: string, categoryId: string) =>
    api.delete<{ message: string; categoryId: string }>(
      `/api/v1/groups/${groupId}/categories/${categoryId}`,
    ),
};

export const contributionsApi = {
  listForGroup: (groupId: string) =>
    api.get<ContributionRecord[]>(`/api/v1/groups/${groupId}/contributions`),
  create: (dto: {
    groupId: string;
    contributorId: string;
    expectedAmount: number;
    currency?: string;
    notes?: string;
  }) => api.post<ContributionRecord>('/api/v1/contributions', dto),
  recordPayment: (
    contributionId: string,
    dto: {
      amount: number;
      currency?: string;
      paymentMethod?: string;
      idempotencyKey: string;
      notes?: string;
    },
  ) => api.post(`/api/v1/contributions/${contributionId}/payments`, dto),
  update: (
    contributionId: string,
    dto: {
      expectedAmount?: number;
      notes?: string;
      periodStart?: string;
      periodEnd?: string;
    },
  ) => api.patch<ContributionRecord>(`/api/v1/contributions/${contributionId}`, dto),
  remove: (contributionId: string) =>
    api.delete<{ message: string; id: string }>(
      `/api/v1/contributions/${contributionId}`,
    ),
};

export const expensesApi = {
  create: (dto: {
    groupId?: string;
    categoryId: string;
    amount: number;
    currency?: string;
    description?: string;
    expenseDate?: string;
    receiptUrl?: string;
    paidById?: string;
    notes?: string;
    idempotencyKey: string;
    beneficiaries?: Array<{ userId: string; shareAmount?: number }>;
  }) => api.post<ExpenseRecord>('/api/v1/expenses', dto),
  listForGroup: (groupId: string) =>
    api.get<ExpenseRecord[]>(`/api/v1/groups/${groupId}/expenses`),
  listPersonal: () => api.get<ExpenseRecord[]>('/api/v1/expenses/personal'),
  getDetails: (expenseId: string) =>
    api.get<ExpenseRecord>(`/api/v1/expenses/${expenseId}`),
  update: (
    expenseId: string,
    dto: {
      categoryId?: string;
      amount?: number;
      description?: string;
      expenseDate?: string;
      receiptUrl?: string | null;
      notes?: string;
      beneficiaries?: Array<{ userId: string; shareAmount?: number }>;
    },
  ) => api.patch<ExpenseRecord>(`/api/v1/expenses/${expenseId}`, dto),
  remove: (expenseId: string) =>
    api.delete<{ message: string; id: string }>(`/api/v1/expenses/${expenseId}`),
};

export const approvalsApi = {
  listPending: (groupId: string) =>
    api.get<ExpenseRecord[]>(`/api/v1/groups/${groupId}/approvals/pending`),
  decide: (
    expenseId: string,
    dto: { decision: 'APPROVED' | 'REJECTED'; reason?: string },
  ) => api.post(`/api/v1/expenses/${expenseId}/decision`, dto),
};

export const settlementsApi = {
  getGroupBalances: (groupId: string) =>
    api.get<BalancesResponse>(`/api/v1/groups/${groupId}/balances`),
  create: (dto: {
    groupId: string;
    toUserId: string;
    amount: number;
    currency?: string;
    description?: string;
    idempotencyKey: string;
  }) => api.post<SettlementRecord>('/api/v1/settlements', dto),
  listForGroup: (groupId: string) =>
    api.get<SettlementRecord[]>(`/api/v1/groups/${groupId}/settlements`),
};

export const budgetsApi = {
  create: (dto: {
    groupId?: string;
    categoryId?: string;
    name: string;
    amount: number;
    currency?: string;
    period?: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
    startDate: string;
    endDate: string;
  }) => api.post('/api/v1/budgets', dto),
  listForGroup: (groupId: string) =>
    api.get(`/api/v1/groups/${groupId}/budgets`),
  listPersonal: () => api.get('/api/v1/budgets/personal'),
  update: (
    budgetId: string,
    dto: {
      name?: string;
      amount?: number;
      period?: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
      startDate?: string;
      endDate?: string;
      categoryId?: string;
    },
  ) => api.patch(`/api/v1/budgets/${budgetId}`, dto),
  remove: (budgetId: string) =>
    api.delete<{ message: string; id: string }>(`/api/v1/budgets/${budgetId}`),
};

export const reportsApi = {
  getSummary: (groupId: string) =>
    api.get<GroupSummaryReportResponse>(`/api/v1/groups/${groupId}/reports/summary`),
  getTrends: (groupId: string, period: 'week' | 'month' | 'year' = 'month') =>
    api.get<TrendsReportResponse>(
      `/api/v1/groups/${groupId}/reports/trends${buildQuery({ period })}`,
    ),
};

export const notificationsApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    status?: NotificationStatus;
    category?: 'all' | 'approvals' | 'budgets' | 'settlements';
  }) =>
    api.get<NotificationsListResponse>(
      `/api/v1/notifications${buildQuery(params || {})}`,
    ),
  markAllAsRead: () =>
    api.patch<{ updatedCount: number }>('/api/v1/notifications/read-all'),
  markAsRead: (id: string) =>
    api.patch<NotificationRecord>(`/api/v1/notifications/${id}/read`),
  dismiss: (id: string) =>
    api.delete<{ message: string; id: string }>(`/api/v1/notifications/${id}`),
};

export const auditApi = {
  listForGroup: (groupId: string, params?: { page?: number; limit?: number }) =>
    api.get<AuditLogsResponse>(`/api/v1/groups/${groupId}/audit-logs${buildQuery(params || {})}`),
  listMine: (params?: { page?: number; limit?: number }) =>
    api.get<AuditLogsResponse>(`/api/v1/audit-logs/me${buildQuery(params || {})}`),
};

export const personalWalletApi = {
  getSummary: () =>
    api.get<PersonalWalletSummary>('/api/v1/personal-wallet/summary'),
  listIncomes: () =>
    api.get<PersonalIncomeRecord[]>('/api/v1/personal-wallet/incomes'),
  createIncome: (dto: {
    title: string;
    amount: number;
    currency?: string;
    categoryId?: string;
    receivedAt?: string;
    notes?: string;
    idempotencyKey: string;
  }) => api.post<PersonalIncomeRecord>('/api/v1/personal-wallet/incomes', dto),
  updateIncome: (
    id: string,
    dto: {
      title?: string;
      amount?: number;
      currency?: string;
      categoryId?: string | null;
      receivedAt?: string;
      notes?: string;
    },
  ) =>
    api.patch<PersonalIncomeRecord>(
      `/api/v1/personal-wallet/incomes/${id}`,
      dto,
    ),
  deleteIncome: (id: string) =>
    api.delete<{ message: string; id: string }>(
      `/api/v1/personal-wallet/incomes/${id}`,
    ),
};

export const recurringApi = {
  list: (params?: {
    groupId?: string;
    status?: 'all' | 'active' | 'paused' | 'dueSoon';
  }) =>
    api.get<{
      totalMonthlyCommitment: number;
      activeCount: number;
      items: RecurringExpenseRecord[];
    }>(`/api/v1/recurring-expenses${buildQuery(params || {})}`),
  create: (dto: {
    name: string;
    amount: number;
    currency?: string;
    categoryId: string;
    frequency: RecurringFrequency;
    dueDay?: number;
    groupId?: string;
    responsibleUserId?: string;
    startDate?: string;
    endDate?: string;
    notes?: string;
  }) => api.post<RecurringExpenseRecord>('/api/v1/recurring-expenses', dto),
  update: (
    id: string,
    dto: {
      name?: string;
      amount?: number;
      frequency?: RecurringFrequency;
      dueDay?: number;
      isActive?: boolean;
      responsibleUserId?: string;
      notes?: string;
    },
  ) => api.patch<RecurringExpenseRecord>(`/api/v1/recurring-expenses/${id}`, dto),
  logNow: (
    id: string,
    dto: { idempotencyKey: string; expenseDate?: string; notes?: string },
  ) => api.post(`/api/v1/recurring-expenses/${id}/log`, dto),
  remove: (id: string) =>
    api.delete<{ message: string; id: string }>(
      `/api/v1/recurring-expenses/${id}`,
    ),
};

export type SyncOperationType = 'CREATE' | 'UPDATE' | 'DELETE';

export type SyncEntityType =
  | 'CONTRIBUTION'
  | 'CONTRIBUTION_PAYMENT'
  | 'EXPENSE'
  | 'EXPENSE_BENEFICIARY'
  | 'BUDGET'
  | 'GROUP'
  | 'GROUP_MEMBER'
  | 'SETTLEMENT';

export interface SyncBatchOperationItem {
  operationId: string;
  operationType: SyncOperationType;
  entityType: SyncEntityType;
  payload: Record<string, unknown>;
}

export interface SyncBatchOperationResult {
  operationId: string;
  status: 'COMPLETED' | 'FAILED';
  entityId?: string;
  error?: string;
  data?: unknown;
}

export interface SyncBatchResponse {
  syncedAt: string;
  processedCount: number;
  successCount: number;
  failedCount: number;
  operations: SyncBatchOperationResult[];
}

export const syncApi = {
  syncBatch: (operations: SyncBatchOperationItem[]) =>
    api.post<SyncBatchResponse>('/api/v1/sync', { operations }),
};

export interface UploadedMediaResponse {
  url: string;
  relativePath: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export const uploadsApi = {
  uploadReceipt: (file: UploadFileInput) =>
    apiUploadFile<UploadedMediaResponse>('/api/v1/uploads/receipt', file),
  uploadAvatar: (file: UploadFileInput) =>
    apiUploadFile<UploadedMediaResponse>('/api/v1/uploads/avatar', file),
};

export interface RealtimeEventsResponse {
  serverTime: string;
  unreadNotificationsCount: number;
  pendingApprovalsCount: number;
  events: Array<{
    id: string;
    type:
      | 'CONNECTED'
      | 'HEARTBEAT'
      | 'NOTIFICATION_CREATED'
      | 'EXPENSE_CHANGED'
      | 'CONTRIBUTION_CHANGED'
      | 'SETTLEMENT_CHANGED'
      | 'GROUP_CHANGED';
    timestamp: string;
    groupId?: string;
    entityId?: string;
    action?: string;
    titleEn?: string;
    titleFr?: string;
    messageEn?: string;
    messageFr?: string;
    data?: Record<string, unknown>;
  }>;
}

export const realtimeApi = {
  getEvents: (since?: string) =>
    api.get<RealtimeEventsResponse>(
      `/api/v1/realtime/events${buildQuery({ since })}`,
      { skipIdleActivity: true },
    ),
};

export type AdPlacement =
  | 'DASHBOARD_BANNER'
  | 'GROUPS_BANNER'
  | 'ACTIVITY_FEED'
  | 'REPORTS_BANNER'
  | 'TRENDS_BANNER';

export type AdFormat = 'BANNER' | 'NATIVE_CARD';
export type AdProviderType = 'SELF_HOSTED' | 'ADMOB';
export type AdEventType = 'IMPRESSION' | 'CLICK' | 'DISMISS';

export interface ServedAdCreative {
  id: string;
  slug: string;
  provider: AdProviderType;
  placement: AdPlacement;
  format: AdFormat;
  sponsorName: string;
  title: string;
  body: string;
  ctaLabel: string;
  titleEn: string;
  titleFr: string;
  bodyEn: string;
  bodyFr: string;
  ctaLabelEn: string;
  ctaLabelFr: string;
  targetUrl: string;
  accentColor: string;
  iconName: string;
  isFallback: boolean;
}

export interface AdConfigResponse {
  adsEnabled: boolean;
  reason?: 'PREMIUM_USER' | 'ADS_DISABLED';
  subscriptionTier: 'FREE' | 'PREMIUM';
  personalizedAdsConsent: boolean;
  provider: AdProviderType;
  frequencyCapPerSession: number;
  cooldownSeconds: number;
  allowedPlacements: AdPlacement[];
  admobUnitIds: {
    androidBannerId: string | null;
    iosBannerId: string | null;
  };
}

export interface ServeAdResponse {
  eligible: boolean;
  reason?: 'PREMIUM_USER' | 'ADS_DISABLED' | 'NO_FILL';
  placement: AdPlacement;
  ad: ServedAdCreative | null;
}

export const adsApi = {
  getConfig: () =>
    api.get<AdConfigResponse>('/api/v1/ads/config', { skipIdleActivity: true }),
  serve: (placement: AdPlacement, lang: AppLanguage) =>
    api.get<ServeAdResponse>(
      `/api/v1/ads/serve${buildQuery({ placement, lang })}`,
      { skipIdleActivity: true },
    ),
  recordEvent: (dto: {
    campaignId: string;
    placement: AdPlacement;
    eventType: AdEventType;
    platform?: string;
    language?: AppLanguage;
  }) =>
    api.post<{ recorded: boolean; fallback?: boolean; eventId?: string }>(
      '/api/v1/ads/events',
      dto,
      { skipIdleActivity: true },
    ),
  updatePreferences: (personalizedAdsConsent: boolean) =>
    api.patch<{
      subscriptionTier: 'FREE' | 'PREMIUM';
      personalizedAdsConsent: boolean;
    }>('/api/v1/ads/preferences', { personalizedAdsConsent }),
};
