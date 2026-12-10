export interface User {
  id: string;
  prenom: string;
  nom: string;
  phone: string;
  email?: string | null;
  avatar?: string | null;
  role?: string;
  canCreateOrganization: boolean;
}

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface Organization {
  id: string;
  name: string;
  description?: string | null;
  type: 'DAHIRA' | 'ASSOCIATION' | 'TONTINE' | 'GROUPEMENT';
  currency: string;
  city?: string | null;
  country?: string | null;
  userRole: string;
  _count?: { members: number };
  wallet?: { currentBalance: number } | null;
}

export interface DisplayInfo {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  isProvisional: boolean;
  hasAccount: boolean;
}

export interface Member {
  id: string;
  role: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  memberNumber?: string | null;
  joinDate: string;
  displayInfo: DisplayInfo;
}

export interface Plan {
  id: string;
  name: string;
  description?: string | null;
  frequency: string;
  amount?: number | null;
  amountMale?: number | null;
  amountFemale?: number | null;
  differentiateByGender: boolean;
  currency: string;
  startDate: string;
  endDate?: string | null;
  isActive: boolean;
}

export interface Contribution {
  id: string;
  amount: number;
  amountPaid: number;
  remainingAmount: number;
  status: 'PENDING' | 'PAID' | 'PARTIAL' | 'OVERDUE' | 'CANCELLED';
  dueDate: string;
  contributionPlan?: { name: string };
  membership?: { displayInfo?: DisplayInfo };
}

export interface Totals {
  totalAmount: number;
  totalPaid: number;
  totalRemaining: number;
}
