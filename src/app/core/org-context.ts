import { Injectable, computed, signal } from '@angular/core';
import { Organization } from './models';

/** Organisation courante (définie par le layout) et droits dérivés du rôle de l'utilisateur. */
@Injectable({ providedIn: 'root' })
export class OrgContext {
  readonly org = signal<Organization | null>(null);
  readonly role = computed(() => this.org()?.userRole ?? '');
  /** Ajouter des membres, créer des plans, encaisser : ADMIN et trésorier. */
  readonly canManage = computed(() => ['ADMIN', 'FINANCIAL_MANAGER'].includes(this.role()));
  /** Changer rôle et statut d'un membre : ADMIN. */
  readonly isAdmin = computed(() => this.role() === 'ADMIN');
}
