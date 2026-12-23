import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataView } from '../../shared/data-view';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/labels';
import { Member, NotificationItem, Pagination, PerleEvent } from '../../core/models';
import { OrgContext } from '../../core/org-context';
import { ConfirmDialogService } from '../../shared/confirm-dialog';

@Component({
  selector: 'app-activities',
  imports: [FormsModule, DatePipe, DataView],
  template: `
    <div class="page-head"><h1>Vie de l’organisation</h1></div>
    <div class="tabs">
      <button [class.active]="tab() === 'events'" (click)="select('events')">Événements</button>
      <button [class.active]="tab() === 'notifications'" (click)="select('notifications')">
        Notifications @if (unread() > 0) { <span class="badge">{{ unread() }}</span> }
      </button>
    </div>
    @if (error()) { <div class="alert">{{ error() }}</div> }
    @if (info()) { <div class="success">{{ info() }}</div> }

    @if (tab() === 'events') {
      <div class="page-head">
        <h2>Événements</h2>
        @if (canCreateEvents()) { <button class="btn primary" (click)="showEventForm.set(!showEventForm())">{{ showEventForm() ? 'Fermer' : 'Créer un événement' }}</button> }
      </div>
      @if (showEventForm()) {
        <form class="card form-grid" (ngSubmit)="createEvent()">
          <label>Titre <input name="eventTitle" [(ngModel)]="eventForm.title" required></label>
          <label>Type <select name="eventType" [(ngModel)]="eventForm.type">
            @for (t of eventTypes; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }
          </select></label>
          <label>Date et heure <input name="start" type="datetime-local" [(ngModel)]="eventForm.startDate" required></label>
          <label>Visibilité <select name="visibility" [(ngModel)]="eventForm.visibility">
            <option value="ORGANIZATION_WIDE">Tous les membres</option><option value="INVITE_ONLY">Sur invitation</option>
          </select></label>
          <label>Lieu <input name="location" [(ngModel)]="eventForm.location"></label>
          <label>Fin <input name="end" type="datetime-local" [(ngModel)]="eventForm.endDate"></label>
          <label class="check"><input name="isOnline" type="checkbox" [(ngModel)]="eventForm.isOnline"> Événement en ligne</label>
          <label>URL du lieu <input name="locationUrl" type="url" [(ngModel)]="eventForm.locationUrl"></label>
          @if (eventForm.isOnline) { <label class="wide">Lien de réunion <input name="meetingLink" type="url" [(ngModel)]="eventForm.meetingLink"></label> }
          <label>Nombre maximum de participants <input name="maxParticipants" type="number" min="1" [(ngModel)]="eventForm.maxParticipants"></label>
          <label>Budget estimé (F CFA) <input name="estimatedBudget" type="number" min="0" [(ngModel)]="eventForm.estimatedBudget"></label>
          @if (eventForm.visibility === 'INVITE_ONLY') {
            <label class="wide">Membres invités
              <select name="invitees" multiple [(ngModel)]="eventForm.inviteeIds" required>
                @for (member of members(); track member.id) {
                  <option [value]="member.id">{{ member.displayInfo.firstName }} {{ member.displayInfo.lastName }} · {{ member.displayInfo.phone }}</option>
                }
              </select>
            </label>
          }
          <label class="wide">Description <textarea name="eventDescription" rows="2" [(ngModel)]="eventForm.description"></textarea></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Créer le brouillon</button></div>
        </form>
      }
      <div class="filters">
        <select [(ngModel)]="eventStatus" (ngModelChange)="loadEvents()"><option value="">Tous les statuts</option>
          @for (s of eventStatuses; track s) { <option [value]="s">{{ s }}</option> }
        </select>
        <button class="btn" (click)="loadEvents()">Actualiser</button>
      </div>
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else {
        <div class="grid">
          @for (event of events(); track event.id) {
            <article class="card">
              <div class="row"><h3>{{ event.title }}</h3><span class="badge">{{ event.status }}</span></div>
              <p class="muted">{{ eventTypes.find(item => item[0] === event.type)?.[1] || event.type }} · {{ event.startDate | date:'dd/MM/yyyy HH:mm' }}</p>
              @if (event.location) { <p>{{ event.location }}</p> }
              @if (event.description) { <p>{{ event.description }}</p> }
              <div class="actions">
                <button class="btn small" (click)="showDetails(event)">Détails</button>
                @if (event.status === 'DRAFT' && canCreateEvents()) { <button class="btn small" (click)="publishEvent(event)">Publier</button> }
                @if (event.status === 'PUBLISHED' || event.status === 'ONGOING') {
                  <button class="btn small" (click)="rsvp(event, 'GOING')">Participer</button>
                  <button class="btn small" (click)="rsvp(event, 'MAYBE')">Peut-être</button>
                  <button class="btn small" (click)="rsvp(event, 'NOT_GOING')">Décliner</button>
                  @if (event.myAttendanceStatus) { <small class="muted">Réponse : {{ event.myAttendanceStatus }}</small> }
                }
                @if (canCreateEvents() && event.status !== 'CANCELLED' && event.status !== 'COMPLETED') {
                  <button class="btn small" (click)="startEdit(event)">Modifier</button>
                  <button class="btn small" (click)="cancelEvent(event)">Annuler</button>
                }
                @if (ctx.isAdmin()) { <button class="btn small" (click)="deleteEvent(event)">Supprimer</button> }
              </div>
            </article>
          } @empty { <div class="card empty">Aucun événement pour le moment.</div> }
        </div>
      }
      @if (eventDetails(); as details) { <div class="card"><h3>Détail de l’événement</h3><app-data-view [data]="details" /></div> }
      @if (editing(); as event) {
        <form class="card form-grid" (ngSubmit)="saveEvent()">
          <h3 class="wide">Modifier « {{ event.title }} »</h3>
          <label>Titre <input name="editTitle" [(ngModel)]="editForm.title" required></label>
          <label>Lieu <input name="editLocation" [(ngModel)]="editForm.location"></label>
          <label class="wide">Description <textarea name="editDescription" rows="2" [(ngModel)]="editForm.description"></textarea></label>
          <div class="wide actions"><button class="btn" type="button" (click)="editing.set(null)">Fermer</button><button class="btn primary" [disabled]="saving()">Enregistrer</button></div>
        </form>
      }
    }

    @if (tab() === 'notifications') {
      <div class="page-head">
        <h2>Notifications</h2>
        <div class="actions">
          <button class="btn" (click)="markAllRead()">Tout marquer comme lu</button>
          @if (ctx.canManage()) { <button class="btn primary" (click)="showNotificationForm.set(!showNotificationForm())">{{ showNotificationForm() ? 'Fermer' : 'Envoyer une notification' }}</button> }
        </div>
      </div>
      @if (showNotificationForm()) {
        <form class="card form-grid" (ngSubmit)="sendNotification()">
          <label>Type <select name="notificationType" [(ngModel)]="notificationForm.type">
            @for (type of notificationTypes; track type[0]) { <option [value]="type[0]">{{ type[1] }}</option> }
          </select></label>
          <label>Priorité <select name="priority" [(ngModel)]="notificationForm.priority">
            @for (p of priorities; track p) { <option [value]="p">{{ p }}</option> }
          </select></label>
          <label>Titre <input name="notificationTitle" [(ngModel)]="notificationForm.title" required minlength="2"></label>
          <label>Destinataires <select name="sendToAll" [(ngModel)]="notificationForm.sendToAll">
            <option [ngValue]="true">Tous les membres</option><option [ngValue]="false">Un membre (saisir son ID)</option>
          </select></label>
          @if (!notificationForm.sendToAll) { <label class="wide">ID du membre <input name="membershipId" [(ngModel)]="notificationForm.membershipId" required></label> }
          <label class="wide">Message <textarea name="message" rows="3" [(ngModel)]="notificationForm.message" required minlength="2"></textarea></label>
          <div class="wide"><button class="btn primary" [disabled]="saving()">Envoyer</button></div>
        </form>
      }
      <div class="filters">
        <select [(ngModel)]="notificationStatus" (ngModelChange)="loadNotifications()"><option value="">Tous les statuts</option>
          @for (s of notificationStatuses; track s) { <option [value]="s">{{ s }}</option> }
        </select>
        <select [(ngModel)]="notificationFilterType" (ngModelChange)="loadNotifications()"><option value="">Tous les types</option>
          @for (type of notificationTypes; track type[0]) { <option [value]="type[0]">{{ type[1] }}</option> }
        </select>
        <button class="btn" (click)="loadNotifications()">Actualiser</button>
      </div>
      @if (loading()) { <p class="muted">Chargement…</p> }
      @else { <div class="grid">
        @for (notification of notifications(); track notification.id) {
          <article class="card">
            <div class="row"><h3>{{ notification.title }}</h3><span class="badge">{{ notification.status }}</span></div>
            <p>{{ notification.message }}</p>
            <small class="muted">{{ notification.type }} · {{ notification.createdAt | date:'dd/MM/yyyy HH:mm' }}</small>
            <div class="actions">
              @if (notification.status !== 'DELIVERED') { <button class="btn small" (click)="markRead(notification)">Marquer comme lu</button> }
              <button class="btn small" (click)="deleteNotification(notification)">Supprimer</button>
            </div>
          </article>
        } @empty { <div class="card empty">Aucune notification.</div> }
      </div> }
      @if (pagination(); as p) { <div class="pager">
        <button class="btn" [disabled]="p.page <= 1" (click)="notificationPage = p.page - 1; loadNotifications()">Précédent</button>
        <span class="muted">Page {{ p.page }} / {{ p.pages || 1 }}</span>
        <button class="btn" [disabled]="p.page >= p.pages" (click)="notificationPage = p.page + 1; loadNotifications()">Suivant</button>
      </div> }
    }
  `,
})
export class Activities {
  private confirmDialog = inject(ConfirmDialogService);
  organizationId = input.required<string>();
  private api = inject(ApiService);
  ctx = inject(OrgContext);
  tab = signal<'events' | 'notifications'>('events');
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  info = signal('');
  events = signal<PerleEvent[]>([]);
  eventDetails = signal<PerleEvent | null>(null);
  notifications = signal<NotificationItem[]>([]);
  members = signal<Member[]>([]);
  pagination = signal<Pagination | null>(null);
  unread = signal(0);
  showEventForm = signal(false);
  showNotificationForm = signal(false);
  editing = signal<PerleEvent | null>(null);
  eventStatus = '';
  notificationStatus = '';
  notificationFilterType = '';
  notificationPage = 1;
  eventForm = {
    title: '', type: 'REUNION', visibility: 'ORGANIZATION_WIDE', startDate: '', endDate: '',
    location: '', locationUrl: '', isOnline: false, meetingLink: '', maxParticipants: null as number | null,
    estimatedBudget: null as number | null, description: '', inviteeIds: [] as string[],
  };
  editForm = { title: '', location: '', description: '' };
  notificationForm = { type: 'SYSTEM_ALERT', title: '', message: '', priority: 'MEDIUM', sendToAll: true, membershipId: '' };
  eventTypes = [['REUNION', 'Réunion'], ['FETE', 'Fête'], ['CONFERENCE', 'Conférence'], ['FORMATION', 'Formation'], ['ACTIVITE_SOCIALE', 'Activité sociale'], ['COLLECTE_DE_FONDS', 'Collecte de fonds'], ['AUTRE', 'Autre']];
  eventStatuses = ['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED'];
  notificationTypes = [['CONTRIBUTION_REMINDER', 'Rappel de cotisation'], ['DEBT_REMINDER', 'Rappel de dette'], ['PAYMENT_CONFIRMATION', 'Confirmation de paiement'], ['MEMBERSHIP_UPDATE', 'Mise à jour des membres'], ['SYSTEM_ALERT', 'Information'], ['EVENT_CREATED', 'Nouvel événement'], ['EVENT_UPDATED', 'Événement modifié'], ['EVENT_REMINDER', 'Rappel événement'], ['EVENT_CANCELLED', 'Événement annulé']];
  notificationStatuses = ['PENDING', 'SENT', 'FAILED', 'DELIVERED'];
  priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

  constructor() {
    effect(() => {
      const orgId = this.organizationId();
      this.loadTab();
      this.api.members(orgId, { page: 1, limit: 100 }).subscribe({
        next: r => this.members.set(r.members),
        error: e => this.error.set(errMsg(e)),
      });
    });
  }

  canCreateEvents() { return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'SECRETARY_GENERAL', 'ORGANIZER'].includes(this.ctx.role()); }
  select(tab: 'events' | 'notifications') { this.tab.set(tab); this.error.set(''); }
  private loadTab() { if (this.tab() === 'events') this.loadEvents(); else this.loadNotifications(); }

  loadEvents() {
    this.loading.set(true); this.error.set('');
    this.api.events(this.organizationId(), { page: 1, limit: 50, status: this.eventStatus }).subscribe({
      next: r => { this.events.set(r.events); this.pagination.set(r.pagination); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
  }

  createEvent() {
    this.saving.set(true); this.error.set('');
    const body = {
      ...this.eventForm,
      startDate: new Date(this.eventForm.startDate).toISOString(),
      endDate: this.eventForm.endDate ? new Date(this.eventForm.endDate).toISOString() : null,
      location: this.eventForm.location || null,
      locationUrl: this.eventForm.locationUrl || null,
      meetingLink: this.eventForm.meetingLink || null,
      maxParticipants: this.eventForm.maxParticipants || null,
      estimatedBudget: this.eventForm.estimatedBudget ?? null,
      inviteeIds: this.eventForm.visibility === 'INVITE_ONLY' ? this.eventForm.inviteeIds : undefined,
    };
    this.api.createEvent(this.organizationId(), body).subscribe({
      next: () => {
        this.saving.set(false);
        this.showEventForm.set(false);
        this.eventForm = {
          title: '', type: 'REUNION', visibility: 'ORGANIZATION_WIDE', startDate: '', endDate: '',
          location: '', locationUrl: '', isOnline: false, meetingLink: '', maxParticipants: null,
          estimatedBudget: null, description: '', inviteeIds: [],
        };
        this.flash('Brouillon créé.');
        this.loadEvents();
      },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  publishEvent(event: PerleEvent) {
    this.api.publishEvent(this.organizationId(), event.id).subscribe({
      next: () => { this.flash('Événement publié.'); this.loadEvents(); }, error: e => this.error.set(errMsg(e)),
    });
  }

  showDetails(event: PerleEvent) {
    this.api.event(this.organizationId(), event.id).subscribe({
      next: result => this.eventDetails.set(result), error: e => this.error.set(errMsg(e)),
    });
  }

  rsvp(event: PerleEvent, status: string) {
    this.api.respondToEvent(this.organizationId(), event.id, status).subscribe({
      next: () => { this.flash('Réponse enregistrée.'); this.loadEvents(); }, error: e => this.error.set(errMsg(e)),
    });
  }

  startEdit(event: PerleEvent) {
    this.editing.set(event);
    this.editForm = { title: event.title, location: event.location ?? '', description: event.description ?? '' };
  }

  saveEvent() {
    const event = this.editing();
    if (!event) return;
    this.saving.set(true); this.error.set('');
    this.api.updateEvent(this.organizationId(), event.id, { ...this.editForm }).subscribe({
      next: () => { this.saving.set(false); this.editing.set(null); this.flash('Événement modifié.'); this.loadEvents(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  async cancelEvent(event: PerleEvent) {
    if (!await this.confirmDialog.confirm(`Annuler l’événement « ${event.title} » ?`, 'Annuler cet événement', 'Annuler l’événement')) return;
    this.api.cancelEvent(this.organizationId(), event.id).subscribe({
      next: () => { this.flash('Événement annulé.'); this.loadEvents(); }, error: e => this.error.set(errMsg(e)),
    });
  }

  async deleteEvent(event: PerleEvent) {
    if (!await this.confirmDialog.confirm(`Supprimer « ${event.title} » ?`, 'Supprimer cet événement', 'Supprimer')) return;
    this.api.deleteEvent(this.organizationId(), event.id).subscribe({
      next: () => { this.flash('Événement supprimé.'); this.loadEvents(); }, error: e => this.error.set(errMsg(e)),
    });
  }

  loadNotifications() {
    this.loading.set(true); this.error.set('');
    this.api.notifications(this.organizationId(), {
      page: this.notificationPage, limit: 20, status: this.notificationStatus, type: this.notificationFilterType,
    }).subscribe({
      next: r => { this.notifications.set(r.data); this.pagination.set({ page: r.page, limit: 20, total: r.total, pages: r.totalPages }); this.loading.set(false); },
      error: e => { this.error.set(errMsg(e)); this.loading.set(false); },
    });
    this.api.unreadNotificationCount(this.organizationId()).subscribe({
      next: r => this.unread.set(r.count), error: e => this.error.set(errMsg(e)),
    });
  }

  sendNotification() {
    this.saving.set(true); this.error.set('');
    const body = {
      ...this.notificationForm,
      membershipId: this.notificationForm.sendToAll ? undefined : this.notificationForm.membershipId,
    };
    this.api.sendNotification(this.organizationId(), body).subscribe({
      next: () => { this.saving.set(false); this.showNotificationForm.set(false); this.notificationForm = { ...this.notificationForm, title: '', message: '', membershipId: '' }; this.flash('Notification envoyée.'); this.loadNotifications(); },
      error: e => { this.error.set(errMsg(e)); this.saving.set(false); },
    });
  }

  markRead(notification: NotificationItem) {
    this.api.markNotificationRead(this.organizationId(), notification.id).subscribe({
      next: () => this.loadNotifications(), error: e => this.error.set(errMsg(e)),
    });
  }

  markAllRead() {
    this.api.markAllNotificationsRead(this.organizationId()).subscribe({
      next: () => { this.flash('Notifications marquées comme lues.'); this.loadNotifications(); },
      error: e => this.error.set(errMsg(e)),
    });
  }

  deleteNotification(notification: NotificationItem) {
    this.api.deleteNotification(this.organizationId(), notification.id).subscribe({
      next: () => this.loadNotifications(), error: e => this.error.set(errMsg(e)),
    });
  }

  private flash(message: string) {
    this.info.set(message);
    setTimeout(() => this.info.set(''), 4000);
  }
}
