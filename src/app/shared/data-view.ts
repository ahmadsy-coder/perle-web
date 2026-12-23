import { Component, computed, input } from '@angular/core';

interface DataRow { label: string; value: string; }

const LABELS: Record<string, string> = {
  id: 'Identifiant', name: 'Nom', title: 'Titre', description: 'Description', type: 'Type', status: 'Statut',
  amount: 'Montant', amountPaid: 'Montant payé', initialAmount: 'Montant initial', remainingAmount: 'Reste à payer',
  totalAmount: 'Montant total', totalPaid: 'Total payé', totalRemaining: 'Total restant', currentBalance: 'Solde actuel',
  totalIncome: 'Total des recettes', totalExpenses: 'Total des dépenses', currency: 'Devise', category: 'Catégorie',
  paymentMethod: 'Moyen de paiement', paymentStatus: 'Statut du paiement', reference: 'Référence', dueDate: 'Échéance',
  createdAt: 'Créé le', updatedAt: 'Modifié le', startDate: 'Date de début', endDate: 'Date de fin', expenseDate: 'Date de dépense',
  firstName: 'Prénom', lastName: 'Nom', phone: 'Téléphone', email: 'E-mail', role: 'Rôle', memberNumber: 'Numéro de membre',
  frequency: 'Fréquence', isActive: 'Actif', isOnline: 'En ligne', visibility: 'Visibilité', priority: 'Priorité',
  message: 'Message', count: 'Nombre', total: 'Total', page: 'Page', pages: 'Pages', recommendation: 'Recommandation',
  allowPartialPayments: 'Paiements partiels autorisés', autoReminders: 'Rappels automatiques', reminderDays: 'Jours de rappel',
  emailNotifications: 'Notifications e-mail', smsNotifications: 'Notifications SMS', whatsappNotifications: 'Notifications WhatsApp',
};

@Component({
  selector: 'app-data-view',
  template: `
    @if (rows().length) {
      <dl class="data-view">
        @for (row of rows(); track $index) {
          <div class="data-view-row"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
        }
      </dl>
    } @else { <p class="muted">Aucune donnée disponible.</p> }
  `,
})
export class DataView {
  data = input<unknown>();
  rows = computed(() => {
    const rows: DataRow[] = [];
    const visit = (value: unknown, path: string, depth: number) => {
      if (value === null || value === undefined || depth > 4) return;
      if (Array.isArray(value)) {
        value.forEach((item, index) => visit(item, path ? `${path} · ${index + 1}` : `Élément ${index + 1}`, depth + 1));
        return;
      }
      if (typeof value === 'object') {
        for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
          if (key === 'id' && typeof item === 'string' && /^[\da-f-]{20,}$/i.test(item)) continue;
          const label = LABELS[key] ?? key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/^./, char => char.toUpperCase());
          visit(item, path ? `${path} · ${label}` : label, depth + 1);
        }
        return;
      }
      const text = typeof value === 'boolean' ? (value ? 'Oui' : 'Non') : String(value);
      rows.push({ label: path, value: text });
    };
    visit(this.data(), '', 0);
    return rows;
  });
}
