import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from './env';
import { ApiResponse, Contribution, Member, Organization, Pagination, Plan, Totals } from './models';

type Query = Record<string, string | number | undefined | null>;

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

  // Organisations
  organizations() { return this.get<Organization[]>('/organizations'); }
  createOrganization(body: Record<string, unknown>) { return this.post<Organization>('/organizations', body); }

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

  // Plans de cotisation
  plans(orgId: string, q: Query = { limit: 50 }) {
    return this.get<{ plans: Plan[]; pagination: Pagination }>(`/contribution-plans/${orgId}`, q);
  }
  createPlan(orgId: string, body: unknown) { return this.post(`/contribution-plans/${orgId}`, body); }
  togglePlan(orgId: string, id: string) { return this.patch(`/contribution-plans/${orgId}/plans/${id}/toggle-status`); }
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
  partialPayment(orgId: string, id: string, amount: number, paymentMethod: string) {
    return this.post(`/contributions/${orgId}/contribution/${id}/partial-payment`, { amount, paymentMethod });
  }
}
