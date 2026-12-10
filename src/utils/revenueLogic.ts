export type DeskType = 'admissions' | 'fees' | 'both';
export type UserRole = 'Owner' | 'Principal' | 'Counsellor' | 'Caller' | 'Accountant';

export type LeadStage =
  | 'New'
  | 'Contacted'
  | 'Demo Booked'
  | 'Demo Attended'
  | 'Fee Discussion'
  | 'Admitted'
  | 'Lost'
  | 'Nurture';

export type LeadSource =
  | 'Meta Ads'
  | 'Google Ads'
  | 'Walk-in QR'
  | 'Missed Call'
  | 'Referral'
  | 'Scholarship Test';

export type LeadTemperature = 'Hot' | 'Warm' | 'Cold';

export type DecisionMaker = 'Parent' | 'Student' | 'Both';

export type AgeingBucket = 'Current' | '1-15 Days' | '16-30 Days' | '31-60 Days' | '60+ Days';

export type PaymentMode = 'UPI' | 'Razorpay Link' | 'UPI AutoPay' | 'Bank Transfer' | 'Cheque' | 'Cash';

export type ReconciliationStatus = 'Matched' | 'Pending' | 'Mismatch';

export type PromiseStatus = 'None' | 'Active' | 'Kept' | 'Missed';

export type TaskStatus = 'Pending' | 'Completed' | 'Escalated';

export type TaskChannel = 'Call' | 'WhatsApp' | 'SMS' | 'Principal Review';

export interface Institute {
  id: string;
  name: string;
  city: string;
  segment: 'Coaching' | 'School' | 'Preschool' | 'Skill Institute';
  deskMode: DeskType;
  monthlyAdSpend: number;
  avgAdmissionValue: number;
  activeStudents: number;
  retainerFee: number;
  performanceRate: number; // e.g., 0.04 for 4%
}

export interface LeadRecord {
  id: string;
  instituteId: string;
  studentName: string;
  guardianName: string;
  phone: string;
  courseInterest: string;
  source: LeadSource;
  campaign: string;
  stage: LeadStage;
  temperature: LeadTemperature;
  decisionMaker: DecisionMaker;
  assignedTo: string;
  createdAt: string; // ISO string
  firstContactedAt: string | null; // ISO string
  responseMinutes: number | null;
  demoSlot: string | null;
  feeValue: number;
  lostReason: string | null;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish';
  lastNote: string;
}

export interface FeeAccountRecord {
  id: string;
  instituteId: string;
  studentName: string;
  guardianName: string;
  phone: string;
  classBatch: string;
  termLabel: string;
  totalFee: number;
  concessionAmount: number;
  concessionReason: string | null;
  concessionApprover: string | null;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD
  daysOverdue: number;
  paymentMode: PaymentMode;
  reconciliationStatus: ReconciliationStatus;
  autoPayEnrolled: boolean;
  holdSensitive: boolean;
  holdReason: string | null;
  promiseStatus: PromiseStatus;
  promiseDate: string | null;
  promiseAmount: number | null;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish';
  cadenceStage: string; // e.g. 'T-7', 'T-2', 'Due', 'T+3', 'T+7', 'T+15', 'T+30', 'Settled'
  lastOutboundAt: string | null;
}

export interface OperatorTask {
  id: string;
  instituteId: string;
  desk: 'admissions' | 'fees';
  entityId: string;
  contactName: string;
  studentName: string;
  phone: string;
  channel: TaskChannel;
  title: string;
  assignee: string;
  dueAt: string; // ISO string
  slaMinutes: number;
  elapsedMinutes: number;
  status: TaskStatus;
  priority: 'Urgent' | 'High' | 'Normal';
  outcome: string | null;
  notes: string;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish';
}

export interface TimelineInteraction {
  id: string;
  instituteId: string;
  entityId: string;
  entityType: 'lead' | 'fee';
  channel: 'Call' | 'WhatsApp' | 'SMS' | 'Payment' | 'Audit' | 'Escalation';
  actor: string;
  outcome: string;
  summary: string;
  timestamp: string;
}

export interface MessageTemplate {
  id: string;
  desk: 'admissions' | 'fees';
  name: string;
  cadenceStep: string;
  channel: 'WhatsApp' | 'SMS' | 'Call Script';
  language: 'English' | 'Hindi';
  tone: string;
  approvalStatus: 'Approved' | 'Pending Review';
  body: string;
}

export interface SlaEvaluation {
  status: 'Met' | 'Within SLA' | 'Warning' | 'Breached';
  label: string;
  minutes: number;
}

export interface ComplianceCheckResult {
  allowed: boolean;
  reasons: string[];
}

export interface AdmissionsMetrics {
  totalLeads: number;
  contactedWithinSla: number;
  slaComplianceRate: number;
  avgResponseMinutes: number;
  demosBooked: number;
  demosAttended: number;
  demoAttendanceRate: number;
  admissionsCount: number;
  conversionRate: number;
  admissionRevenue: number;
  costPerLead: number;
  costPerAdmission: number;
}

export interface FeeMetrics {
  totalBilled: number;
  totalConcessions: number;
  netCollectible: number;
  totalCollected: number;
  totalOutstanding: number;
  collectionEfficiency: number;
  overdueAccounts: number;
  sensitiveHoldCount: number;
  autoPayRate: number;
  promiseKeptRate: number;
  mismatchedPayments: number;
  ageingBuckets: Record<AgeingBucket, { count: number; amount: number }>;
}

export interface CsvImportAuditResult {
  importedCount: number;
  duplicateCount: number;
  estimatedLeakageValue: number;
  rows: Record<string, string>[];
}

/**
 * Formats Indian Rupee amounts cleanly with Lakhs / Crores or Indian comma grouping.
 */
export function formatINR(amount: number, compact = false): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const sign = safeAmount < 0 ? '-' : '';
  const abs = Math.abs(safeAmount);

  if (compact) {
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(2)}L`;
    }
    if (abs >= 1000) {
      return `${sign}₹${(abs / 1000).toFixed(1)}k`;
    }
  }

  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

/**
 * Evaluates 5-minute Lead Response SLA status.
 */
export function evaluateLeadSla(
  lead: Pick<LeadRecord, 'firstContactedAt' | 'responseMinutes' | 'createdAt'>,
  now: Date = new Date(),
  slaTargetMinutes = 5,
): SlaEvaluation {
  if (lead.firstContactedAt !== null && lead.responseMinutes !== null) {
    const mins = Math.max(0, Math.round(lead.responseMinutes));
    if (mins <= slaTargetMinutes) {
      return { status: 'Met', label: `Met (${mins}m)`, minutes: mins };
    }
    return { status: 'Breached', label: `Late (${mins}m)`, minutes: mins };
  }

  const created = new Date(lead.createdAt).getTime();
  const elapsed = Math.max(0, Math.round((now.getTime() - created) / 60000));
  if (elapsed > slaTargetMinutes) {
    return { status: 'Breached', label: `Breached (${elapsed}m)`, minutes: elapsed };
  }
  if (elapsed >= Math.max(1, slaTargetMinutes - 2)) {
    return { status: 'Warning', label: `${slaTargetMinutes - elapsed}m left`, minutes: elapsed };
  }
  return { status: 'Within SLA', label: `${slaTargetMinutes - elapsed}m left`, minutes: elapsed };
}

/**
 * Classifies a fee account into the standard school ageing buckets.
 */
export function classifyAgeingBucket(daysOverdue: number, outstandingAmount: number): AgeingBucket {
  if (outstandingAmount <= 0 || daysOverdue <= 0) return 'Current';
  if (daysOverdue <= 15) return '1-15 Days';
  if (daysOverdue <= 30) return '16-30 Days';
  if (daysOverdue <= 60) return '31-60 Days';
  return '60+ Days';
}

/**
 * Computes net due amount for a fee account.
 */
export function computeFeeDue(account: Pick<FeeAccountRecord, 'totalFee' | 'concessionAmount' | 'paidAmount'>): number {
  const net = account.totalFee - account.concessionAmount - account.paidAmount;
  return Math.max(0, net);
}

/**
 * Enforces Section 7.1 & 7.5 Operating Playbook Rules:
 * - Never message between 9 PM (21:00) and 8 AM (08:00)
 * - Stop immediately if parent is on Hold / Sensitive Case list
 * - Max 1 outbound attempt per channel per calendar day
 */
export function canContactParent(params: {
  holdSensitive: boolean;
  localHour: number; // 0-23
  outboundCountTodayOnChannel: number;
}): ComplianceCheckResult {
  const reasons: string[] = [];

  if (params.holdSensitive) {
    reasons.push('Account is flagged Hold (Sensitive Case) — Principal-only contact required.');
  }
  if (params.localHour >= 21 || params.localHour < 8) {
    reasons.push('Quiet hours active (9:00 PM – 8:00 AM) — Outbound reminders blocked.');
  }
  if (params.outboundCountTodayOnChannel >= 1) {
    reasons.push('Daily frequency cap reached (max 1 outbound attempt per channel per day).');
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

/**
 * Computes Admissions Desk KPIs for an institute.
 */
export function computeAdmissionsMetrics(
  leads: LeadRecord[],
  monthlyAdSpend: number,
  slaTargetMinutes = 5,
): AdmissionsMetrics {
  const totalLeads = leads.length;
  const contacted = leads.filter((l) => l.responseMinutes !== null);
  const contactedWithinSla = contacted.filter((l) => (l.responseMinutes ?? Infinity) <= slaTargetMinutes).length;
  const avgResponseMinutes =
    contacted.length > 0
      ? Number((contacted.reduce((sum, l) => sum + (l.responseMinutes ?? 0), 0) / contacted.length).toFixed(1))
      : 0;

  const demosBooked = leads.filter((l) =>
    ['Demo Booked', 'Demo Attended', 'Fee Discussion', 'Admitted'].includes(l.stage),
  ).length;
  const demosAttended = leads.filter((l) =>
    ['Demo Attended', 'Fee Discussion', 'Admitted'].includes(l.stage),
  ).length;
  const admittedLeads = leads.filter((l) => l.stage === 'Admitted');
  const admissionsCount = admittedLeads.length;
  const admissionRevenue = admittedLeads.reduce((sum, l) => sum + l.feeValue, 0);

  return {
    totalLeads,
    contactedWithinSla,
    slaComplianceRate: contacted.length > 0 ? Math.round((contactedWithinSla / contacted.length) * 100) : 0,
    avgResponseMinutes,
    demosBooked,
    demosAttended,
    demoAttendanceRate: demosBooked > 0 ? Math.round((demosAttended / demosBooked) * 100) : 0,
    admissionsCount,
    conversionRate: totalLeads > 0 ? Number(((admissionsCount / totalLeads) * 100).toFixed(1)) : 0,
    admissionRevenue,
    costPerLead: totalLeads > 0 ? Math.round(monthlyAdSpend / totalLeads) : 0,
    costPerAdmission: admissionsCount > 0 ? Math.round(monthlyAdSpend / admissionsCount) : 0,
  };
}

/**
 * Computes Fee Desk KPIs and Ageing Buckets for an institute.
 */
export function computeFeeMetrics(accounts: FeeAccountRecord[]): FeeMetrics {
  const buckets: Record<AgeingBucket, { count: number; amount: number }> = {
    Current: { count: 0, amount: 0 },
    '1-15 Days': { count: 0, amount: 0 },
    '16-30 Days': { count: 0, amount: 0 },
    '31-60 Days': { count: 0, amount: 0 },
    '60+ Days': { count: 0, amount: 0 },
  };

  let totalBilled = 0;
  let totalConcessions = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;
  let overdueAccounts = 0;
  let sensitiveHoldCount = 0;
  let autoPayCount = 0;
  let promisesResolved = 0;
  let promisesKept = 0;
  let mismatchedPayments = 0;

  for (const acc of accounts) {
    const due = computeFeeDue(acc);
    totalBilled += acc.totalFee;
    totalConcessions += acc.concessionAmount;
    totalCollected += acc.paidAmount;
    totalOutstanding += due;

    if (due > 0 && acc.daysOverdue > 0) {
      overdueAccounts += 1;
    }
    if (acc.holdSensitive) {
      sensitiveHoldCount += 1;
    }
    if (acc.autoPayEnrolled) {
      autoPayCount += 1;
    }
    if (acc.reconciliationStatus === 'Mismatch') {
      mismatchedPayments += 1;
    }
    if (acc.promiseStatus === 'Kept' || acc.promiseStatus === 'Missed') {
      promisesResolved += 1;
      if (acc.promiseStatus === 'Kept') promisesKept += 1;
    }

    const bucket = classifyAgeingBucket(acc.daysOverdue, due);
    buckets[bucket].count += 1;
    buckets[bucket].amount += due;
  }

  const netCollectible = Math.max(0, totalBilled - totalConcessions);
  const collectionEfficiency =
    netCollectible > 0 ? Number(((totalCollected / netCollectible) * 100).toFixed(1)) : 0;

  return {
    totalBilled,
    totalConcessions,
    netCollectible,
    totalCollected,
    totalOutstanding,
    collectionEfficiency,
    overdueAccounts,
    sensitiveHoldCount,
    autoPayRate: accounts.length > 0 ? Math.round((autoPayCount / accounts.length) * 100) : 0,
    promiseKeptRate: promisesResolved > 0 ? Math.round((promisesKept / promisesResolved) * 100) : 100,
    mismatchedPayments,
    ageingBuckets: buckets,
  };
}

/**
 * Generates the daily 3-line Founder / Principal WhatsApp Digest described in Section 3 (Shared Layer).
 */
export function buildDailyFounderDigest(
  institute: Institute,
  admissions: AdmissionsMetrics,
  fees: FeeMetrics,
): string {
  const line1 = `Admissions: ${admissions.totalLeads} active leads · ${admissions.admissionsCount} admitted (${admissions.conversionRate}% conv, avg response ${admissions.avgResponseMinutes}m).`;
  const line2 = `Fees: ${formatINR(fees.totalCollected, true)} collected (${fees.collectionEfficiency}% efficiency) · ${fees.promiseKeptRate}% promise-to-pay kept.`;
  const holdLabel = fees.sensitiveHoldCount === 1 ? 'principal-hold case' : 'principal-hold cases';
  const line3 = `Attention: ${formatINR(fees.totalOutstanding, true)} outstanding across ${fees.overdueAccounts} overdue accounts (${fees.sensitiveHoldCount} ${holdLabel}).`;
  return `${institute.name} — Daily Revenue Desk Digest\n1) ${line1}\n2) ${line2}\n3) ${line3}`;
}

/**
 * Parses CSV text for Leads or Fee Ledgers, deduplicating by normalized phone number.
 */
export function parseAndDedupeCsv(
  csvText: string,
  existingPhones: string[],
  avgValuePerRecord: number,
): CsvImportAuditResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { importedCount: 0, duplicateCount: 0, estimatedLeakageValue: 0, rows: [] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const seenPhones = new Set(existingPhones.map((p) => p.replace(/\D/g, '').slice(-10)));
  const rows: Record<string, string>[] = [];
  let duplicateCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    const rawPhone = row['phone'] || row['mobile'] || row['contact'] || '';
    const normPhone = rawPhone.replace(/\D/g, '').slice(-10);

    if (normPhone && seenPhones.has(normPhone)) {
      duplicateCount += 1;
      continue;
    }
    if (normPhone) {
      seenPhones.add(normPhone);
    }
    rows.push(row);
  }

  // Estimate recoverable leakage (assuming 2% conversion lift for leads or direct due sum for fees)
  const explicitDueSum = rows.reduce((sum, r) => {
    const due = Number(r['due'] || r['outstanding'] || 0);
    return sum + (Number.isFinite(due) && due > 0 ? due : 0);
  }, 0);

  const estimatedLeakageValue =
    explicitDueSum > 0 ? explicitDueSum : Math.round(rows.length * 0.15 * avgValuePerRecord);

  return {
    importedCount: rows.length,
    duplicateCount,
    estimatedLeakageValue,
    rows,
  };
}
