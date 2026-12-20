import path from 'path';
import fs from 'fs';

export const OFFICIAL_BUSINESS = {
  businessName: 'MURYAR GASKIYA JAMB SUCCESS',
  paymentMethod: 'OPay',
  accountNumber: '7065903330',
  accountName: 'ABDULKARIM SALISU',
  registrationFeeNgn: 2000,
  whatsappNumber: '07065903330',
  whatsappLink: 'https://wa.me/2347065903330',
  contactEmail: 'ABDULSALISU247@gmail.com',
  referralRewardNgn: 500,
  minWithdrawalNgn: 1000,
} as const;

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
export const DB_PATH = path.resolve(DATA_DIR, 'muryar_gaskiya.sqlite');

export function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export const COURSE_RECOMMENDATIONS: Array<{
  course: string;
  faculty: string;
  subjects: [string, string, string, string];
}> = [
  { course: 'Medicine & Surgery', faculty: 'Clinical Sciences', subjects: ['Use of English', 'Biology', 'Chemistry', 'Physics'] },
  { course: 'Pharmacy', faculty: 'Pharmaceutical Sciences', subjects: ['Use of English', 'Biology', 'Chemistry', 'Physics'] },
  { course: 'Nursing Science', faculty: 'Health Sciences', subjects: ['Use of English', 'Biology', 'Chemistry', 'Physics'] },
  { course: 'Computer Science', faculty: 'Physical Sciences / Computing', subjects: ['Use of English', 'Mathematics', 'Physics', 'Chemistry'] },
  { course: 'Electrical Engineering', faculty: 'Engineering', subjects: ['Use of English', 'Mathematics', 'Physics', 'Chemistry'] },
  { course: 'Civil Engineering', faculty: 'Engineering', subjects: ['Use of English', 'Mathematics', 'Physics', 'Chemistry'] },
  { course: 'Law', faculty: 'Law', subjects: ['Use of English', 'Literature in English', 'Government', 'Economics'] },
  { course: 'Mass Communication', faculty: 'Social Sciences', subjects: ['Use of English', 'Literature in English', 'Government', 'Economics'] },
  { course: 'Economics', faculty: 'Social Sciences', subjects: ['Use of English', 'Mathematics', 'Economics', 'Government'] },
  { course: 'Accounting', faculty: 'Management Sciences', subjects: ['Use of English', 'Mathematics', 'Economics', 'Government'] },
  { course: 'Business Administration', faculty: 'Management Sciences', subjects: ['Use of English', 'Mathematics', 'Economics', 'Government'] },
  { course: 'Political Science', faculty: 'Social Sciences', subjects: ['Use of English', 'Government', 'Economics', 'Literature in English'] },
];

export const NIGERIAN_UNIVERSITIES = [
  'Ahmadu Bello University (ABU), Zaria',
  'Bayero University Kano (BUK)',
  'University of Lagos (UNILAG)',
  'University of Ibadan (UI)',
  'Obafemi Awolowo University (OAU)',
  'University of Nigeria, Nsukka (UNN)',
  'University of Ilorin (UNILORIN)',
  'University of Abuja (UNIABUJA)',
  'Usmanu Danfodiyo University, Sokoto (UDUS)',
  'University of Maiduguri (UNIMAID)',
  'University of Benin (UNIBEN)',
  'University of Port Harcourt (UNIPORT)',
  'Federal University of Technology, Minna (FUTMINNA)',
  'Federal University of Technology, Akure (FUTA)',
  'Federal University Dutse (FUD)',
  'Kaduna State University (KASU)',
  'Nnamdi Azikiwe University (UNIZIK)',
  'Lagos State University (LASU)',
  'Covenant University',
  'Other Nigerian University / Polytechnic / College',
];
