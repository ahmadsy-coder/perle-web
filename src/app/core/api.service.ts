import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from './env';
import {
  ApiResponse, Contribution, Debt, Expense, Member, NotificationItem, Organization,
  Pagination, PerleEvent, Plan, Subscription, Totals, Transaction, Wallet,
} from './models';

type Query = Record<string, string | number | boolean | undefined | null>;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  private params(q: Query = {}): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    return p;
  }
  private get<T>(path: string, q?: Query): Observable<T> {
    return this.http.get<ApiResponse<T>>(`${API_URL}${path}`, { params: this.params(q) }).pipe(map(r => r.data));
  }
  private post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.post<ApiResponse<T>>(`${API_URL}${path}`, body).pipe(map(r => r.data));
  }
  private patch<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.patch<ApiResponse<T>>(`${API_URL}${path}`, body).pipe(map(r => r.data));
  }
  private put<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.put<ApiResponse<T>>(`${API_URL}${path}`, body).pipe(map(r => r.data));
  }
  private delete<T>(path: string): Observable<T> {
    return this.http.delete<ApiResponse<T>>(`${API_URL}${path}`).pipe(map(r => r.data));
  }

  // Organisations
  organizations() { return this.get<Organization[]>('/organizations'); }
  createOrganization(body: Record<string, unknown>) { return this.post<Organization>('/organizations', body); }
  searchOrganizations(q: Query) { return this.get<{ organizations: Organization[]; pagination: Pagination }>('/organizations/search', q); }
  inactiveOrganizations(q: Query) { return this.get<{ organizations: Organization[]; pagination: Pagination }>('/organizations/inactive', q); }
  organization(id: string) { return this.get<Organization>(`/organizations/${id}`); }
  updateOrganization(id: string, body: unknown) { return this.put<Organization>(`/organizations/${id}`, body); }
  updateOrganizationSettings(id: string, body: unknown) { return this.patch(`/organizations/${id}/settings`, body); }
  organizationStats(id: string) { return this.get<Record<string, unknown>>(`/organizations/${id}/stats`); }
  setOrganizationActive(id: string, active: boolean) {
    return this.patch(`/organizations/${id}/${active ? 'reactivate' : 'deactivate'}`);
  }
  updateOrganizationWallet(id: string, body: unknown) { return this.patch(`/organizations/${id}/wallet`, body); }
  settleOrganizationWallet(id: string, body: unknown) { return this.patch(`/organizations/${id}/wallet/settle`, body); }

  // Tableau de bord (renvoie { redirectTo, data })
  dashboard(orgId: string) { return this.get<{ redirectTo: string; data: any }>(`/statistiques/${orgId}`); }

  // Membres
  members(orgId: string, q: Query) {
    return this.get<{ members: Member[]; pagination: Pagination }>(`/membership/${orgId}/members`, q);
  }
  addMember(orgId: string, body: unknown) { return this.post(`/membership/${orgId}/members`, body); }
  setMemberRole(orgId: string, id: string, role: string) {
    return this.patch(`/membership/${orgId}/members/${id}/role`, { role });
  }
  setMemberStatus(orgId: string, id: string, status: string) {
    return this.patch(`/membership/${orgId}/members/${id}/status`, { status });
  }
  member(orgId: string, id: string) { return this.get<Member>(`/membership/${orgId}/members/${id}`); }
  updateMember(orgId: string, id: string, body: unknown) { return this.put(`/membership/${orgId}/members/${id}`, body); }
  updateProvisionalMember(orgId: string, id: string, body: unknown) {
    return this.put(`/membership/${orgId}/members/${id}/provisional`, body);
  }
  deleteMember(orgId: string, id: string) { return this.delete(`/membership/${orgId}/members/${id}`); }

  // Plans de cotisation
  plans(orgId: string, q: Query = { limit: 50 }) {
    return this.get<{ plans: Plan[]; pagination: Pagination }>(`/contribution-plans/${orgId}`, q);
  }
  createPlan(orgId: string, body: unknown) { return this.post(`/contribution-plans/${orgId}`, body); }
  togglePlan(orgId: string, id: string) { return this.patch(`/contribution-plans/${orgId}/plans/${id}/toggle-status`); }
  updatePlan(orgId: string, id: string, body: unknown) { return this.put(`/contribution-plans/${orgId}/plans/${id}`, body); }
  assignPlanToMember(orgId: string, id: string, body: unknown) {
    return this.post(`/contribution-plans/${orgId}/plans/${id}/assign-to-member`, body);
  }
  generateContributions(orgId: string, id: string) {
    return this.post(`/contribution-plans/${orgId}/plans/${id}/generate-contributions`, { force: false, dueDateOffset: 0 });
  }

  // Cotisations
  contributions(orgId: string, q: Query, mine: boolean) {
    const path = mine ? `/contributions/${orgId}/my-contributions` : `/contributions/${orgId}`;
    return this.get<{ contributions: Contribution[]; pagination: Pagination; totals?: Totals }>(path, q);
  }
  markPaid(orgId: string, id: string, amountPaid: number, paymentMethod: string) {
    return this.patch(`/contributions/${orgId}/contribution/${id}/mark-paid`, { amountPaid, paymentMethod });
  }
  contribution(orgId: string, id: string) { return this.get<Contribution>(`/contributions/${orgId}/contribution/${id}`); }
  partialPayment(orgId: string, id: string, amount: number, paymentMethod: string) {
    return this.post(`/contributions/${orgId}/contribution/${id}/partial-payment`, { amount, paymentMethod });
  }
  cancelContribution(orgId: string, id: string, reason: string) {
    return this.put(`/contributions/${orgId}/${id}/cancel`, { reason });
  }
  planMemberStatuses(orgId: string, planId: string) {
    return this.get<Record<string, unknown>>(`/contributions/${orgId}/plans/${planId}/members-status`);
  }

  // Dettes
  debts(orgId: string, q: Query, mine = false) {
    return this.get<{ debts: Debt[]; pagination: Pagination }>(`/debts/${orgId}${mine ? '/my-debts' : ''}`, q);
  }
  debt(orgId: string, id: string) { return this.get<Debt>(`/debts/${orgId}/debt/${id}`); }
  debtSummary(orgId: string) { return this.get<Record<string, number>>(`/debts/${orgId}/summary`); }
  createDebt(orgId: string, body: unknown) { return this.post<Debt>(`/debts/${orgId}`, body); }
  debtRepayments(orgId: string, id: string) { return this.get<Record<string, unknown>>(`/debts/${orgId}/debt/${id}/repayments`); }
  addDebtRepayment(orgId: string, id: string, body: unknown) {
    return this.post(`/debts/${orgId}/debt/${id}/add-repayment`, body);
  }
  updateDebtStatus(orgId: string, id: string, status: string) {
    return this.patch(`/debts/${orgId}/debt/${id}/status`, { status });
  }
  cancelDebt(orgId: string, id: string, reason: string) {
    return this.put(`/debts/${orgId}/${id}/cancel`, { reason });
  }

  // Dépenses
  expenses(orgId: string, q: Query) {
    return this.get<{ expenses: Expense[]; pagination: Pagination }>(`/expenses/${orgId}`, q);
  }
  expense(orgId: string, id: string) { return this.get<Expense>(`/expenses/${orgId}/${id}`); }
  expenseStats(orgId: string, q: Query = {}) { return this.get<Record<string, unknown>>(`/expenses/${orgId}/stats`, q); }
  createExpense(orgId: string, body: unknown) { return this.post<Expense>(`/expenses/${orgId}/create`, body); }
  approveExpense(orgId: string, id: string) { return this.put(`/expenses/${orgId}/${id}/approve`); }
  rejectExpense(orgId: string, id: string, reason?: string) {
    return this.put(`/expenses/${orgId}/${id}/reject`, reason ? { reason } : {});
  }
  payExpense(orgId: string, id: string, body: unknown) { return this.post(`/expenses/${orgId}/${id}/pay`, body); }
  cancelExpense(orgId: string, id: string, reason?: string) {
    return this.put(`/expenses/${orgId}/${id}/cancel`, reason ? { reason } : {});
  }

  // Portefeuille et transactions
  wallet(orgId: string) { return this.get<Wallet>(`/wallet/${orgId}`); }
  walletStats(orgId: string) { return this.get<Record<string, unknown>>(`/wallet/${orgId}/stats`); }
  reconcileWallet(orgId: string, body: unknown) { return this.post(`/wallet/${orgId}/reconcile`, body); }
  transactions(orgId: string, q: Query, mine = false) {
    return this.get<{ transactions: Transaction[]; pagination: Pagination }>(
      `/transactions/${orgId}${mine ? '/members/transactions' : ''}`, q,
    );
  }
  transaction(orgId: string, id: string) { return this.get<Transaction>(`/transactions/${orgId}/transaction/${id}`); }
  searchTransactions(orgId: string, term: string) {
    return this.get<{ searchTerm: string; count: number; results: Transaction[] }>(`/transactions/${orgId}/search`, { q: term });
  }
  transactionStats(orgId: string, q: Query = {}) {
    return this.get<Record<string, unknown>>(`/transactions/${orgId}/stats-by-type`, q);
  }
  verifyFinancialIntegrity(orgId: string) {
    return this.get<Record<string, unknown>>(`/transactions/${orgId}/verify-integrity`);
  }

  // Abonnement
  subscription(orgId: string) { return this.get<Subscription>(`/subscriptions/organizations/${orgId}`); }
  subscriptionPlans(orgId: string) { return this.get<Record<string, unknown>[]>(`/subscriptions/organizations/${orgId}/plans`); }
  subscriptionUsage(orgId: string) { return this.get<Record<string, unknown>>(`/subscriptions/organizations/${orgId}/usage`); }
  changeSubscriptionPlan(orgId: string, plan: string) {
    return this.post(`/subscriptions/organizations/${orgId}/change-plan`, { plan });
  }
  setSubscriptionStatus(orgId: string, status: string) {
    return this.patch(`/subscriptions/organizations/${orgId}/status`, { status });
  }
  updateSubscription(orgId: string, body: unknown) { return this.put(`/subscriptions/organizations/${orgId}`, body); }

  // Événements
  events(orgId: string, q: Query = {}) {
    return this.get<{ events: PerleEvent[]; pagination: Pagination }>(`/events/${orgId}`, q);
  }
  event(orgId: string, id: string) { return this.get<PerleEvent>(`/events/${orgId}/${id}`); }
  createEvent(orgId: string, body: unknown) { return this.post<PerleEvent>(`/events/${orgId}`, body); }
  updateEvent(orgId: string, id: string, body: unknown) { return this.put<PerleEvent>(`/events/${orgId}/${id}`, body); }
  publishEvent(orgId: string, id: string) { return this.patch(`/events/${orgId}/${id}/publish`); }
  respondToEvent(orgId: string, id: string, status: string) {
    return this.patch(`/events/${orgId}/${id}/rsvp`, { status });
  }
  cancelEvent(orgId: string, id: string) { return this.patch(`/events/${orgId}/${id}/cancel`); }
  deleteEvent(orgId: string, id: string) { return this.delete(`/events/${orgId}/${id}`); }

  // Notifications et paiements Wave
  notifications(orgId: string, q: Query = {}) {
    return this.http.get<ApiResponse<NotificationItem[]> & { total: number; page: number; limit: number; totalPages: number }>(
      `${API_URL}/notifications/${orgId}`,
      { params: this.params(q) },
    ).pipe(map(r => ({
      data: r.data, total: r.total, page: r.page, limit: r.limit, totalPages: r.totalPages,
    })));
  }
  unreadNotificationCount(orgId: string) { return this.get<{ count: number }>(`/notifications/${orgId}/unread-count`); }
  markNotificationRead(orgId: string, id: string) { return this.patch(`/notifications/${orgId}/${id}/read`); }
  markAllNotificationsRead(orgId: string) { return this.patch(`/notifications/${orgId}/read-all`); }
  deleteNotification(orgId: string, id: string) { return this.delete(`/notifications/${orgId}/${id}`); }
  sendNotification(orgId: string, body: unknown) { return this.post(`/notifications/${orgId}/send`, body); }
  initiateWavePayment(orgId: string, type: 'CONTRIBUTION' | 'DEBT', resourceId: string, successUrl: string, errorUrl: string) {
    return this.post<Record<string, unknown>>(`/payments/${orgId}/wave/initiate`, { type, resourceId, successUrl, errorUrl });
  }
  wavePaymentStatus(orgId: string, sessionId: string) {
    return this.get<Record<string, unknown>>(`/payments/${orgId}/wave/status/${sessionId}`);
  }
  registerPushToken(token: string, platform: 'ios' | 'android', deviceName?: string) {
    return this.post('/push-tokens/register', { token, platform, deviceName });
  }
  revokePushToken(token: string) { return this.deleteWithBody('/push-tokens/revoke', { token }); }
  revokeAllPushTokens() { return this.delete('/push-tokens/revoke-all'); }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<ApiResponse<unknown>>(`${API_URL}/auth/change-password`, { currentPassword, newPassword });
  }

  private deleteWithBody<T>(path: string, body: unknown): Observable<T> {
    return this.http.delete<ApiResponse<T>>(`${API_URL}${path}`, { body }).pipe(map(r => r.data));
  }
}
