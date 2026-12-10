export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super administrateur',
  ADMIN: 'Administrateur',
  FINANCIAL_MANAGER: 'Trésorier',
  PRESIDENT: 'Président',
  VICE_PRESIDENT: 'Vice-président',
  SECRETARY_GENERAL: 'Secrétaire général',
  ORGANIZER: 'Organisateur',
  MEMBER: 'Membre',
};
export const MEMBER_ROLES = [
  'ADMIN', 'FINANCIAL_MANAGER', 'PRESIDENT', 'VICE_PRESIDENT', 'SECRETARY_GENERAL', 'ORGANIZER', 'MEMBER',
];
export const ORG_TYPES: Record<string, string> = {
  DAHIRA: 'Dahira', ASSOCIATION: 'Association', TONTINE: 'Tontine', GROUPEMENT: 'Groupement',
};
export const MEMBER_STATUS: Record<string, string> = {
  ACTIVE: 'Actif', INACTIVE: 'Inactif', SUSPENDED: 'Suspendu',
};
export const CONTRIB_STATUS: Record<string, string> = {
  PENDING: 'En attente', PAID: 'Payée', PARTIAL: 'Partielle', OVERDUE: 'En retard', CANCELLED: 'Annulée',
};
export const FREQUENCIES: Record<string, string> = {
  WEEKLY: 'Hebdomadaire', MONTHLY: 'Mensuelle', QUARTERLY: 'Trimestrielle', YEARLY: 'Annuelle', CUSTOM: 'Personnalisée',
};
export const PAYMENT_METHODS: Record<string, string> = {
  CASH: 'Espèces', MOBILE_MONEY: 'Mobile money', BANK_TRANSFER: 'Virement', CHECK: 'Chèque', CREDIT_CARD: 'Carte bancaire',
};
export const label = (map: Record<string, string>, key: string | undefined | null) =>
  (key && map[key]) || key || '';
export const errMsg = (e: any): string =>
  e?.error?.message || (e?.status === 0 ? "Impossible de joindre l'API. Vérifie qu'elle est démarrée." : 'Une erreur est survenue.');
