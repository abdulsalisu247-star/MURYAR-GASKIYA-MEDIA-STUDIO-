// Bearer token is stored strictly in JS memory (never in localStorage or sessionStorage).
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export interface UserProfile {
  id: number;
  role: 'student' | 'admin';
  full_name: string;
  email: string;
  phone: string;
  account_status: 'unpaid' | 'payment_submitted' | 'pending_verification' | 'approved' | 'rejected' | 'suspended';
  registration_id: string | null;
  referral_code: string | null;
  intended_university: string;
  intended_course: string;
  subjects: string[];
  totp_enabled: boolean;
  totp_verified: boolean;
}

export interface PaymentRecord {
  id: number;
  amount_ngn: number;
  sender_name: string;
  transaction_reference: string;
  payment_date: string;
  receipt_original_name?: string;
  receipt_mime?: string;
  status: string;
  admin_notes: string;
  verified_at: string | null;
  created_at: string;
}

export interface PublicInfo {
  business: {
    businessName: string;
    paymentMethod: string;
    accountNumber: string;
    accountName: string;
    registrationFeeNgn: number;
    whatsappNumber: string;
    whatsappLink: string;
    contactEmail: string;
    referralRewardNgn: number;
    minWithdrawalNgn: number;
  };
  examConfig: {
    durationMinutes: number;
    englishQuestionCount: number;
    otherSubjectQuestionCount: number;
    maxScorePerSubject: number;
    practiceQuestionLimit: number;
    totalQuestions: number;
    maxTotalScore: number;
  };
  stats: {
    totalQuestions: number;
    approvedStudents: number;
    activeSubjectBanks: number;
  };
  subjects: Array<{
    id: number;
    code: string;
    name: string;
    is_compulsory: number;
    description: string;
    question_count: number;
  }>;
  courseRecommendations: Array<{
    course: string;
    faculty: string;
    subjects: [string, string, string, string];
  }>;
  universities: string[];
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: any;
  constructor(message: string, status: number, code?: string, data?: any) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let data: any = null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    const msg = (data && typeof data === 'object' && data.error) || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data?.code, data);
  }

  return data as T;
}

export async function fetchAuthorizedBlob(path: string): Promise<Blob> {
  const headers = new Headers();
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, { headers });
  if (!res.ok) {
    throw new ApiError('Unable to load protected file.', res.status);
  }
  return res.blob();
}

export function getDeviceFingerprint(): string {
  try {
    const raw = [
      navigator.language,
      screen.width + 'x' + screen.height,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.platform || '',
    ].join('|');
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    return `dev_${Math.abs(hash).toString(16)}`;
  } catch {
    return '';
  }
}

export function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}
