import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Institute,
  LeadRecord,
  FeeAccountRecord,
  OperatorTask,
  TimelineInteraction,
  UserRole,
} from '../utils/revenueLogic';
import {
  SEED_INSTITUTES,
  SEED_LEADS,
  SEED_FEE_ACCOUNTS,
  SEED_TASKS,
  SEED_INTERACTIONS,
} from '../data/seedData';

function toIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export async function syncUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}): Promise<void> {
  const ref = doc(db, 'users', params.uid);
  try {
    await setDoc(
      ref,
      {
        uid: params.uid,
        email: params.email.slice(0, 200),
        displayName: (params.displayName || 'EduYield Operator').slice(0, 120),
        role: params.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export interface WorkspaceSnapshot {
  institutes: Institute[];
  leads: LeadRecord[];
  feeAccounts: FeeAccountRecord[];
  tasks: OperatorTask[];
  interactions: TimelineInteraction[];
}

export async function fetchWorkspaceData(uid: string): Promise<WorkspaceSnapshot> {
  const [instSnap, leadSnap, feeSnap, taskSnap, intSnap] = await Promise.all([
    getDocs(query(collection(db, 'institutes'), where('ownerId', '==', uid), limit(25))).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'institutes'),
    ),
    getDocs(query(collection(db, 'leads'), where('ownerId', '==', uid), limit(100))).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'leads'),
    ),
    getDocs(query(collection(db, 'feeAccounts'), where('ownerId', '==', uid), limit(100))).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'feeAccounts'),
    ),
    getDocs(query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(100))).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'tasks'),
    ),
    getDocs(query(collection(db, 'interactions'), where('ownerId', '==', uid), limit(100))).catch((e) =>
      handleFirestoreError(e, OperationType.LIST, 'interactions'),
    ),
  ]);

  const institutes: Institute[] = instSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name ?? ''),
      city: String(data.city ?? ''),
      segment: data.segment ?? 'Coaching',
      deskMode: data.deskMode ?? 'both',
      monthlyAdSpend: Number(data.monthlyAdSpend ?? 0),
      avgAdmissionValue: Number(data.avgAdmissionValue ?? 0),
      activeStudents: Number(data.activeStudents ?? 0),
      retainerFee: Number(data.retainerFee ?? 0),
      performanceRate: Number(data.performanceRate ?? 0),
    };
  });

  const leads: LeadRecord[] = leadSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      instituteId: String(data.instituteId ?? ''),
      studentName: String(data.studentName ?? ''),
      guardianName: String(data.guardianName ?? ''),
      phone: String(data.phone ?? ''),
      courseInterest: String(data.courseInterest ?? ''),
      source: data.source ?? 'Meta Ads',
      campaign: String(data.campaign ?? ''),
      stage: data.stage ?? 'New',
      temperature: data.temperature ?? 'Warm',
      decisionMaker: data.decisionMaker ?? 'Parent',
      assignedTo: String(data.assignedTo ?? ''),
      createdAt: toIso(data.createdAt),
      firstContactedAt: data.firstContactedAt ?? null,
      responseMinutes: typeof data.responseMinutes === 'number' ? data.responseMinutes : null,
      demoSlot: data.demoSlot ?? null,
      feeValue: Number(data.feeValue ?? 0),
      lostReason: data.lostReason ?? null,
      preferredLanguage: data.preferredLanguage ?? 'English',
      lastNote: String(data.lastNote ?? ''),
    };
  });

  const feeAccounts: FeeAccountRecord[] = feeSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      instituteId: String(data.instituteId ?? ''),
      studentName: String(data.studentName ?? ''),
      guardianName: String(data.guardianName ?? ''),
      phone: String(data.phone ?? ''),
      classBatch: String(data.classBatch ?? ''),
      termLabel: String(data.termLabel ?? ''),
      totalFee: Number(data.totalFee ?? 0),
      concessionAmount: Number(data.concessionAmount ?? 0),
      concessionReason: data.concessionReason ?? null,
      concessionApprover: data.concessionApprover ?? null,
      paidAmount: Number(data.paidAmount ?? 0),
      dueDate: String(data.dueDate ?? ''),
      daysOverdue: Number(data.daysOverdue ?? 0),
      paymentMode: data.paymentMode ?? 'UPI',
      reconciliationStatus: data.reconciliationStatus ?? 'Pending',
      autoPayEnrolled: Boolean(data.autoPayEnrolled),
      holdSensitive: Boolean(data.holdSensitive),
      holdReason: data.holdReason ?? null,
      promiseStatus: data.promiseStatus ?? 'None',
      promiseDate: data.promiseDate ?? null,
      promiseAmount: typeof data.promiseAmount === 'number' ? data.promiseAmount : null,
      preferredLanguage: data.preferredLanguage ?? 'English',
      cadenceStage: String(data.cadenceStage ?? 'T-7'),
      lastOutboundAt: data.lastOutboundAt ?? null,
    };
  });

  const tasks: OperatorTask[] = taskSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      instituteId: String(data.instituteId ?? ''),
      desk: data.desk ?? 'admissions',
      entityId: String(data.entityId ?? ''),
      contactName: String(data.contactName ?? ''),
      studentName: String(data.studentName ?? ''),
      phone: String(data.phone ?? ''),
      channel: data.channel ?? 'Call',
      title: String(data.title ?? ''),
      assignee: String(data.assignee ?? ''),
      dueAt: String(data.dueAt ?? new Date().toISOString()),
      slaMinutes: Number(data.slaMinutes ?? 5),
      elapsedMinutes: Number(data.elapsedMinutes ?? 0),
      status: data.status ?? 'Pending',
      priority: data.priority ?? 'High',
      outcome: data.outcome ?? null,
      notes: String(data.notes ?? ''),
      preferredLanguage: data.preferredLanguage ?? 'English',
    };
  });

  const interactions: TimelineInteraction[] = intSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      instituteId: String(data.instituteId ?? ''),
      entityId: String(data.entityId ?? ''),
      entityType: data.entityType ?? 'lead',
      channel: data.channel ?? 'Call',
      actor: String(data.actor ?? ''),
      outcome: String(data.outcome ?? ''),
      summary: String(data.summary ?? ''),
      timestamp: String(data.timestamp ?? toIso(data.createdAt)),
    };
  });

  return { institutes, leads, feeAccounts, tasks, interactions };
}

/**
 * Seeds a compact pilot dataset into Firestore via explicit user action (respects quota & parent-first creation).
 */
export async function seedPilotWorkspace(uid: string): Promise<WorkspaceSnapshot> {
  const prefix = uid.slice(0, 8);
  const instMap = new Map<string, string>();

  // Step 1: Create institutes first so ownsInstitute() passes for child docs
  const instBatch = writeBatch(db);
  const createdInstitutes: Institute[] = [];

  for (const inst of SEED_INSTITUTES) {
    const newId = sanitizeId(`${prefix}-${inst.id}`);
    instMap.set(inst.id, newId);
    const record: Institute = { ...inst, id: newId };
    createdInstitutes.push(record);
    instBatch.set(doc(db, 'institutes', newId), {
      ...record,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await instBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'institutes');
  }

  // Step 2: Seed compact pilot records (<= 8 per collection)
  const childBatch = writeBatch(db);
  const leadIdMap = new Map<string, string>();
  const feeIdMap = new Map<string, string>();

  const seededLeads = SEED_LEADS.slice(0, 8).map((l) => {
    const newId = sanitizeId(`${prefix}-${l.id}`);
    const newInstId = instMap.get(l.instituteId) ?? createdInstitutes[0].id;
    leadIdMap.set(l.id, newId);
    const record: LeadRecord = { ...l, id: newId, instituteId: newInstId };
    childBatch.set(doc(db, 'leads', newId), {
      ...record,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  });

  const seededFees = SEED_FEE_ACCOUNTS.slice(0, 8).map((f) => {
    const newId = sanitizeId(`${prefix}-${f.id}`);
    const newInstId = instMap.get(f.instituteId) ?? createdInstitutes[0].id;
    feeIdMap.set(f.id, newId);
    const record: FeeAccountRecord = { ...f, id: newId, instituteId: newInstId };
    childBatch.set(doc(db, 'feeAccounts', newId), {
      ...record,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  });

  const seededTasks = SEED_TASKS.slice(0, 6).map((t) => {
    const newId = sanitizeId(`${prefix}-${t.id}`);
    const newInstId = instMap.get(t.instituteId) ?? createdInstitutes[0].id;
    const mappedEntity =
      t.desk === 'admissions' ? leadIdMap.get(t.entityId) ?? seededLeads[0].id : feeIdMap.get(t.entityId) ?? seededFees[0].id;
    const record: OperatorTask = { ...t, id: newId, instituteId: newInstId, entityId: mappedEntity };
    childBatch.set(doc(db, 'tasks', newId), {
      ...record,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  });

  const seededInteractions = SEED_INTERACTIONS.slice(0, 6).map((item) => {
    const newId = sanitizeId(`${prefix}-${item.id}`);
    const newInstId = instMap.get(item.instituteId) ?? createdInstitutes[0].id;
    const mappedEntity =
      item.entityType === 'lead'
        ? leadIdMap.get(item.entityId) ?? seededLeads[0].id
        : feeIdMap.get(item.entityId) ?? seededFees[0].id;
    const record: TimelineInteraction = { ...item, id: newId, instituteId: newInstId, entityId: mappedEntity };
    childBatch.set(doc(db, 'interactions', newId), {
      ...record,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    return record;
  });

  try {
    await childBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace-seed');
  }

  return {
    institutes: createdInstitutes,
    leads: seededLeads,
    feeAccounts: seededFees,
    tasks: seededTasks,
    interactions: seededInteractions,
  };
}

export async function createLeadInFirestore(uid: string, lead: LeadRecord): Promise<void> {
  const id = sanitizeId(lead.id);
  try {
    await setDoc(doc(db, 'leads', id), {
      id,
      ownerId: uid,
      instituteId: lead.instituteId,
      studentName: lead.studentName.slice(0, 120),
      guardianName: lead.guardianName.slice(0, 120),
      phone: lead.phone.slice(0, 24),
      courseInterest: lead.courseInterest.slice(0, 100),
      source: lead.source,
      campaign: lead.campaign.slice(0, 120),
      stage: lead.stage,
      temperature: lead.temperature,
      decisionMaker: lead.decisionMaker,
      assignedTo: lead.assignedTo.slice(0, 80),
      firstContactedAt: lead.firstContactedAt,
      responseMinutes: lead.responseMinutes,
      demoSlot: lead.demoSlot,
      feeValue: Math.max(0, Number(lead.feeValue) || 0),
      lostReason: lead.lostReason,
      preferredLanguage: lead.preferredLanguage,
      lastNote: lead.lastNote.slice(0, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leads/${id}`);
  }
}

export async function updateLeadStageInFirestore(
  leadId: string,
  patch: Partial<Pick<LeadRecord, 'stage' | 'temperature' | 'firstContactedAt' | 'responseMinutes' | 'demoSlot' | 'lostReason' | 'lastNote'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'leads', leadId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leads/${leadId}`);
  }
}

export async function createFeeAccountInFirestore(uid: string, acc: FeeAccountRecord): Promise<void> {
  const id = sanitizeId(acc.id);
  try {
    await setDoc(doc(db, 'feeAccounts', id), {
      ...acc,
      id,
      ownerId: uid,
      studentName: acc.studentName.slice(0, 120),
      guardianName: acc.guardianName.slice(0, 120),
      phone: acc.phone.slice(0, 24),
      classBatch: acc.classBatch.slice(0, 80),
      termLabel: acc.termLabel.slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `feeAccounts/${id}`);
  }
}

export async function updateFeeAccountInFirestore(
  accountId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'feeAccounts', accountId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `feeAccounts/${accountId}`);
  }
}

export async function updateTaskInFirestore(
  taskId: string,
  patch: Partial<Pick<OperatorTask, 'status' | 'outcome' | 'notes' | 'assignee' | 'priority'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function createInteractionInFirestore(uid: string, item: TimelineInteraction): Promise<void> {
  const id = sanitizeId(item.id);
  try {
    await setDoc(doc(db, 'interactions', id), {
      id,
      ownerId: uid,
      instituteId: item.instituteId,
      entityId: item.entityId,
      entityType: item.entityType,
      channel: item.channel,
      actor: item.actor.slice(0, 80),
      outcome: item.outcome.slice(0, 120),
      summary: item.summary.slice(0, 800),
      timestamp: item.timestamp.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `interactions/${id}`);
  }
}
