export interface User {
  id: string;
  prenom: string;
  nom: string;
  phone: string;
  email?: string | null;
  avatar?: string | null;
  gender?: 'MALE' | 'FEMALE' | null;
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
  address?: string | null;
  country?: string | null;
  isActive?: boolean;
  settings?: {
    allowPartialPayments?: boolean;
    autoReminders?: boolean;
    reminderDays?: number[];
    emailNotifications?: boolean;
    smsNotifications?: boolean;
    whatsappNotifications?: boolean;
    sessionTimeout?: number;
  };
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

export interface Debt {
  id: string;
  title: string;
  description?: string | null;
  initialAmount: number;
  amountPaid: number;
  remainingAmount: number;
  status: 'ACTIVE' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  dueDate?: string | null;
  membership?: { displayInfo?: DisplayInfo };
}

export interface Expense {
  id: string;
  title: string;
  description?: string | null;
  amount: number;
  category: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID' | 'CANCELLED';
  expenseDate?: string | null;
  createdBy?: { prenom?: string; nom?: string };
}

export interface Transaction {
  id: string;
  type: string;
  amount: number;
  paymentMethod?: string | null;
  paymentStatus: string;
  reference?: string | null;
  description?: string | null;
  createdAt: string;
  membership?: { displayInfo?: DisplayInfo };
}

export interface PerleEvent {
  id: string;
  title: string;
  description?: string | null;
  type: string;
  status: string;
  visibility?: string;
  startDate: string;
  endDate?: string | null;
  location?: string | null;
  isOnline?: boolean;
  myAttendanceStatus?: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  priority?: string;
  status: string;
  createdAt: string;
}

export interface Wallet {
  id: string;
  currentBalance: number;
  totalIncome: number;
  totalExpenses: number;
  currency: string;
}

export interface Subscription {
  id: string;
  plan: string;
  status: string;
  price?: number;
  currency?: string;
  maxMembers?: number;
  startDate?: string;
  endDate?: string | null;
}

export interface Totals {
  totalAmount: number;
  totalPaid: number;
  totalRemaining: number;
}
