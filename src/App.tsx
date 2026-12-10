import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  UserPlus,
  IndianRupee,
  PhoneCall,
  BookOpen,
  FileSpreadsheet,
  Menu,
  X,
  LogIn,
  LogOut,
  Database,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  createFeeAccountInFirestore,
  createInteractionInFirestore,
  createLeadInFirestore,
  fetchWorkspaceData,
  seedPilotWorkspace,
  syncUserProfile,
  updateFeeAccountInFirestore,
  updateLeadStageInFirestore,
  updateTaskInFirestore,
} from './lib/firestoreStore';
import {
  SEED_FEE_ACCOUNTS,
  SEED_INSTITUTES,
  SEED_INTERACTIONS,
  SEED_LEADS,
  SEED_TASKS,
} from './data/seedData';
import {
  computeFeeDue,
  type FeeAccountRecord,
  type Institute,
  type LeadRecord,
  type LeadStage,
  type OperatorTask,
  type PaymentMode,
  type TaskStatus,
  type TimelineInteraction,
  type UserRole,
} from './utils/revenueLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { AdmissionsDeskView } from './components/AdmissionsDeskView';
import { FeeDeskView } from './components/FeeDeskView';
import { TaskQueueView } from './components/TaskQueueView';
import { PlaybooksAiView } from './components/PlaybooksAiView';
import { AuditImportView } from './components/AuditImportView';
import { TimelineDrawer } from './components/TimelineDrawer';

type ActiveTab = 'overview' | 'admissions' | 'fees' | 'tasks' | 'playbooks' | 'audit';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'admissions', label: 'Admissions Desk', icon: UserPlus },
  { id: 'fees', label: 'Fee Desk', icon: IndianRupee },
  { id: 'tasks', label: 'Task Queue', icon: PhoneCall },
  { id: 'playbooks', label: 'Playbooks & AI', icon: BookOpen },
  { id: 'audit', label: 'Import & Audit', icon: FileSpreadsheet },
];

const ROLES: UserRole[] = ['Owner', 'Principal', 'Counsellor', 'Caller', 'Accountant'];

function EduYieldWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudNeedsSeed, setCloudNeedsSeed] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [role, setRole] = useState<UserRole>('Owner');

  // Workspace Data (starts with deterministic Indian coaching/school pilot dataset)
  const [institutes, setInstitutes] = useState<Institute[]>(SEED_INSTITUTES);
  const [selectedInstituteId, setSelectedInstituteId] = useState<string>(SEED_INSTITUTES[0].id);
  const [leads, setLeads] = useState<LeadRecord[]>(SEED_LEADS);
  const [feeAccounts, setFeeAccounts] = useState<FeeAccountRecord[]>(SEED_FEE_ACCOUNTS);
  const [tasks, setTasks] = useState<OperatorTask[]>(SEED_TASKS);
  const [interactions, setInteractions] = useState<TimelineInteraction[]>(SEED_INTERACTIONS);

  // Unified Timeline Drawer State
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedFeeId, setSelectedFeeId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setCloudNeedsSeed(false);
        return;
      }

      setSyncingCloud(true);
      setAuthError(null);
      try {
        await syncUserProfile({
          uid: nextUser.uid,
          email: nextUser.email || 'operator@eduyield.in',
          displayName: nextUser.displayName || 'EduYield Operator',
          role,
        });
        const snap = await fetchWorkspaceData(nextUser.uid);
        if (snap.institutes.length > 0) {
          setInstitutes(snap.institutes);
          setSelectedInstituteId(snap.institutes[0].id);
          setLeads(snap.leads);
          setFeeAccounts(snap.feeAccounts);
          setTasks(snap.tasks);
          setInteractions(snap.interactions);
          setCloudNeedsSeed(false);
        } else {
          setCloudNeedsSeed(true);
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to sync workspace.');
      } finally {
        setSyncingCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  const activeInstitute = useMemo(
    () => institutes.find((i) => i.id === selectedInstituteId) ?? institutes[0],
    [institutes, selectedInstituteId],
  );

  const instituteLeads = useMemo(
    () => leads.filter((l) => l.instituteId === activeInstitute.id),
    [leads, activeInstitute.id],
  );

  const instituteFees = useMemo(
    () => feeAccounts.filter((f) => f.instituteId === activeInstitute.id),
    [feeAccounts, activeInstitute.id],
  );

  const instituteTasks = useMemo(
    () => tasks.filter((t) => t.instituteId === activeInstitute.id),
    [tasks, activeInstitute.id],
  );

  const pendingTaskCount = useMemo(
    () => instituteTasks.filter((t) => t.status === 'Pending').length,
    [instituteTasks],
  );

  const selectedLead = useMemo(
    () => (selectedLeadId ? leads.find((l) => l.id === selectedLeadId) ?? null : null),
    [leads, selectedLeadId],
  );

  const selectedFeeAccount = useMemo(
    () => (selectedFeeId ? feeAccounts.find((f) => f.id === selectedFeeId) ?? null : null),
    [feeAccounts, selectedFeeId],
  );

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.');
    }
  }

  async function handleSeedCloudWorkspace() {
    if (!user) return;
    setSyncingCloud(true);
    setAuthError(null);
    try {
      const seeded = await seedPilotWorkspace(user.uid);
      setInstitutes(seeded.institutes);
      setSelectedInstituteId(seeded.institutes[0].id);
      setLeads(seeded.leads);
      setFeeAccounts(seeded.feeAccounts);
      setTasks(seeded.tasks);
      setInteractions(seeded.interactions);
      setCloudNeedsSeed(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not save pilot dataset.');
    } finally {
      setSyncingCloud(false);
    }
  }

  function appendAudit(params: Omit<TimelineInteraction, 'id' | 'timestamp'>) {
    const record: TimelineInteraction = {
      ...params,
      id: `int-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
    };
    setInteractions((prev) => [record, ...prev]);
    if (user && !cloudNeedsSeed) {
      void createInteractionInFirestore(user.uid, record);
    }
  }

  function handleAddLead(input: Omit<LeadRecord, 'id' | 'createdAt'>) {
    const newLead: LeadRecord = {
      ...input,
      id: `lead-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setLeads((prev) => [newLead, ...prev]);

    const slaTask: OperatorTask = {
      id: `task-${Date.now()}`,
      instituteId: newLead.instituteId,
      desk: 'admissions',
      entityId: newLead.id,
      contactName: newLead.guardianName,
      studentName: newLead.studentName,
      phone: newLead.phone,
      channel: 'Call',
      title: `5-Min SLA First Call — ${newLead.courseInterest}`,
      assignee: newLead.assignedTo,
      dueAt: new Date().toISOString(),
      slaMinutes: 5,
      elapsedMinutes: 0,
      status: 'Pending',
      priority: 'Urgent',
      outcome: null,
      notes: newLead.lastNote,
      preferredLanguage: newLead.preferredLanguage,
    };
    setTasks((prev) => [slaTask, ...prev]);

    appendAudit({
      instituteId: newLead.instituteId,
      entityId: newLead.id,
      entityType: 'lead',
      channel: 'WhatsApp',
      actor: 'EduYield Auto-Flow',
      outcome: 'Minute-0 Brochure Sent',
      summary: `Inbound ${newLead.source} enquiry logged for ${newLead.studentName}. Auto brochure dispatched in ${newLead.preferredLanguage}; 5-min call SLA started.`,
    });

    if (user && !cloudNeedsSeed) {
      void createLeadInFirestore(user.uid, newLead);
    }
  }

  function handleAdvanceLeadStage(leadId: string, nextStage: LeadStage, note: string, demoSlot?: string) {
    const target = leads.find((l) => l.id === leadId);
    if (!target) return;

    const now = new Date();
    const isFirstContact = target.firstContactedAt === null;
    const responseMins = isFirstContact
      ? Math.max(1, Math.round((now.getTime() - new Date(target.createdAt).getTime()) / 60000))
      : target.responseMinutes;

    const patch: Partial<LeadRecord> = {
      stage: nextStage,
      firstContactedAt: target.firstContactedAt ?? now.toISOString(),
      responseMinutes: responseMins,
      demoSlot: demoSlot ?? target.demoSlot,
      lastNote: note,
    };

    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...patch } : l)));

    appendAudit({
      instituteId: target.instituteId,
      entityId: leadId,
      entityType: 'lead',
      channel: 'Call',
      actor: `${role} Desk`,
      outcome: `Stage -> ${nextStage}`,
      summary: note,
    });

    if (user && !cloudNeedsSeed) {
      void updateLeadStageInFirestore(leadId, patch);
    }
  }

  function handleRecordPayment(accountId: string, amount: number, mode: PaymentMode, reference: string) {
    const target = feeAccounts.find((a) => a.id === accountId);
    if (!target) return;

    const nextPaid = target.paidAmount + amount;
    const remaining = computeFeeDue({ ...target, paidAmount: nextPaid });
    const patch = {
      paidAmount: nextPaid,
      paymentMode: mode,
      reconciliationStatus: 'Matched' as const,
      daysOverdue: remaining === 0 ? 0 : target.daysOverdue,
      cadenceStage: remaining === 0 ? 'Settled' : target.cadenceStage,
      promiseStatus: remaining === 0 && target.promiseStatus === 'Active' ? ('Kept' as const) : target.promiseStatus,
    };

    setFeeAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, ...patch } : a)));

    appendAudit({
      instituteId: target.instituteId,
      entityId: accountId,
      entityType: 'fee',
      channel: 'Payment',
      actor: `${role} Reconciler`,
      outcome: `Payment Matched (${mode})`,
      summary: `Reconciled ₹${amount.toLocaleString('en-IN')} via ${mode} (Ref: ${reference}). Remaining balance: ₹${remaining.toLocaleString('en-IN')}.`,
    });

    if (user && !cloudNeedsSeed) {
      void updateFeeAccountInFirestore(accountId, patch);
    }
  }

  function handleLogPromise(accountId: string, amount: number, promiseDate: string) {
    const target = feeAccounts.find((a) => a.id === accountId);
    if (!target) return;

    const patch = {
      promiseStatus: 'Active' as const,
      promiseAmount: amount,
      promiseDate,
    };

    setFeeAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, ...patch } : a)));

    appendAudit({
      instituteId: target.instituteId,
      entityId: accountId,
      entityType: 'fee',
      channel: 'WhatsApp',
      actor: `${role} Desk`,
      outcome: 'Promise-to-Pay Confirmed',
      summary: `Parent promised ₹${amount.toLocaleString('en-IN')} by ${promiseDate}. Auto T-1 day reminder queued.`,
    });

    if (user && !cloudNeedsSeed) {
      void updateFeeAccountInFirestore(accountId, patch);
    }
  }

  function handleToggleHold(accountId: string, nextHold: boolean, reason: string) {
    const target = feeAccounts.find((a) => a.id === accountId);
    if (!target) return;

    const patch = {
      holdSensitive: nextHold,
      holdReason: nextHold ? reason : null,
      cadenceStage: nextHold ? 'Hold' : 'T+7',
    };

    setFeeAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, ...patch } : a)));

    appendAudit({
      instituteId: target.instituteId,
      entityId: accountId,
      entityType: 'fee',
      channel: 'Escalation',
      actor: `${role}`,
      outcome: nextHold ? 'Principal Hold Enabled' : 'Principal Hold Released',
      summary: nextHold
        ? `Automated fee reminders paused immediately. Reason: ${reason}`
        : 'Account returned to standard polite reminder cadence.',
    });

    if (user && !cloudNeedsSeed) {
      void updateFeeAccountInFirestore(accountId, {
        holdSensitive: nextHold,
        holdReason: nextHold ? reason : null,
      });
    }
  }

  function handleAddFeeAccount(input: Omit<FeeAccountRecord, 'id'>) {
    const record: FeeAccountRecord = {
      ...input,
      id: `fee-${Date.now()}`,
    };
    setFeeAccounts((prev) => [record, ...prev]);

    appendAudit({
      instituteId: record.instituteId,
      entityId: record.id,
      entityType: 'fee',
      channel: 'Audit',
      actor: `${role}`,
      outcome: 'Ledger Account Added',
      summary: `Added ${record.studentName} (${record.classBatch}) with total fee ₹${record.totalFee.toLocaleString('en-IN')}.`,
    });

    if (user && !cloudNeedsSeed) {
      void createFeeAccountInFirestore(user.uid, record);
    }
  }

  function handleCompleteTask(params: {
    taskId: string;
    status: TaskStatus;
    outcome: string;
    notes: string;
    flagHold?: boolean;
  }) {
    const task = tasks.find((t) => t.id === params.taskId);
    if (!task) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === params.taskId
          ? { ...t, status: params.status, outcome: params.outcome, notes: params.notes }
          : t,
      ),
    );

    if (params.flagHold && task.desk === 'fees') {
      handleToggleHold(task.entityId, true, 'Hardship reported during operator call — escalated to Principal.');
    }

    appendAudit({
      instituteId: task.instituteId,
      entityId: task.entityId,
      entityType: task.desk === 'admissions' ? 'lead' : 'fee',
      channel: task.channel === 'Principal Review' ? 'Escalation' : task.channel,
      actor: task.assignee,
      outcome: params.outcome,
      summary: params.notes,
    });

    if (user && !cloudNeedsSeed) {
      void updateTaskInFirestore(task.id, {
        status: params.status,
        outcome: params.outcome,
        notes: params.notes,
      });
    }
  }

  function handleImportLeads(imported: Omit<LeadRecord, 'id' | 'createdAt'>[]) {
    const created = imported.map((item, idx) => ({
      ...item,
      id: `lead-imp-${Date.now()}-${idx}`,
      createdAt: new Date().toISOString(),
    }));
    setLeads((prev) => [...created, ...prev]);
    if (user && !cloudNeedsSeed) {
      created.forEach((l) => {
        void createLeadInFirestore(user.uid, l);
      });
    }
  }

  function handleImportFees(imported: Omit<FeeAccountRecord, 'id'>[]) {
    const created = imported.map((item, idx) => ({
      ...item,
      id: `fee-imp-${Date.now()}-${idx}`,
    }));
    setFeeAccounts((prev) => [...created, ...prev]);
    if (user && !cloudNeedsSeed) {
      created.forEach((f) => {
        void createFeeAccountInFirestore(user.uid, f);
      });
    }
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-slate-900">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            EduYield
          </button>
        </div>

        {/* Multi-Tenant Institute Switcher */}
        <div className="p-4 border-b border-slate-200 space-y-1.5">
          <label htmlFor="institute-switcher" className="block text-xs font-medium text-slate-500">
            Active Institute Workspace
          </label>
          <select
            id="institute-switcher"
            value={activeInstitute.id}
            onChange={(e) => setSelectedInstituteId(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-medium text-slate-900 bg-[#F8F9FB] border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
          >
            {institutes.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} ({inst.city})
              </option>
            ))}
          </select>
        </div>

        {/* Nav Links */}
        <nav aria-label="Main navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F4C3A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'tasks' && pendingTaskCount > 0 && (
                  <span
                    className={`text-xs font-mono-num ${
                      active ? 'text-emerald-100' : 'text-amber-700 font-semibold'
                    }`}
                  >
                    {pendingTaskCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Role Perspective Selector */}
        <div className="p-4 border-t border-slate-200 space-y-2">
          <label htmlFor="role-switcher" className="block text-xs font-medium text-slate-500">
            Dashboard Role View
          </label>
          <select
            id="role-switcher"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-[#F8F9FB] border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-slate-900">EduYield</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-200">
              <label htmlFor="mobile-inst-switcher" className="block text-xs font-medium text-slate-500 mb-1">
                Active Institute
              </label>
              <select
                id="mobile-inst-switcher"
                value={activeInstitute.id}
                onChange={(e) => setSelectedInstituteId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-medium bg-[#F8F9FB] border border-slate-200 rounded-lg"
              >
                {institutes.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-[#0F4C3A] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb Left — Primary Action / Account Right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-display font-semibold text-slate-900 lg:hidden">EduYield</span>
              <span className="hidden lg:inline text-slate-400">Revenue Desk</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {authReady && user ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline text-xs text-slate-600 max-w-[180px] truncate">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In to Sync
              </button>
            )}
          </div>
        </header>

        {/* Cloud Seed Prompt when Signed In with Empty Database */}
        {user && cloudNeedsSeed && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
            <span>
              Your cloud workspace is connected. Save the pilot dataset (3 institutes, leads, fee ledger & tasks) to Firestore to persist your changes across sessions.
            </span>
            <button
              type="button"
              onClick={handleSeedCloudWorkspace}
              disabled={syncingCloud}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              {syncingCloud ? 'Saving Dataset...' : 'Save Pilot Dataset to Cloud'}
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 lg:px-8 py-2.5 text-xs text-red-800 flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="underline ml-3">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeTab === 'overview' && (
            <OverviewView
              institute={activeInstitute}
              role={role}
              leads={instituteLeads}
              feeAccounts={instituteFees}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'admissions' && (
            <AdmissionsDeskView
              instituteId={activeInstitute.id}
              instituteName={activeInstitute.name}
              defaultFeeValue={activeInstitute.avgAdmissionValue}
              leads={instituteLeads}
              onAddLead={handleAddLead}
              onAdvanceLeadStage={handleAdvanceLeadStage}
              onSelectLead={(lead) => {
                setSelectedFeeId(null);
                setSelectedLeadId(lead.id);
              }}
              onTriggerReactivation={(count) => {
                appendAudit({
                  instituteId: activeInstitute.id,
                  entityId: instituteLeads[0]?.id || 'campaign',
                  entityType: 'lead',
                  channel: 'WhatsApp',
                  actor: `${role} Desk`,
                  outcome: 'Reactivation Campaign Launched',
                  summary: `Dispatched seasonal scholarship-test & new-batch WhatsApp sequence to ${count} cold/nurture leads.`,
                });
              }}
            />
          )}

          {activeTab === 'fees' && (
            <FeeDeskView
              instituteId={activeInstitute.id}
              instituteName={activeInstitute.name}
              accounts={instituteFees}
              onRecordPayment={handleRecordPayment}
              onLogPromise={handleLogPromise}
              onToggleHold={handleToggleHold}
              onAddAccount={handleAddFeeAccount}
              onSelectAccount={(acc) => {
                setSelectedLeadId(null);
                setSelectedFeeId(acc.id);
              }}
            />
          )}

          {activeTab === 'tasks' && (
            <TaskQueueView
              instituteName={activeInstitute.name}
              tasks={instituteTasks}
              onCompleteTask={handleCompleteTask}
            />
          )}

          {activeTab === 'playbooks' && <PlaybooksAiView instituteName={activeInstitute.name} />}

          {activeTab === 'audit' && (
            <AuditImportView
              instituteId={activeInstitute.id}
              instituteName={activeInstitute.name}
              avgAdmissionValue={activeInstitute.avgAdmissionValue}
              existingLeadPhones={instituteLeads.map((l) => l.phone)}
              existingFeePhones={instituteFees.map((f) => f.phone)}
              onImportLeads={handleImportLeads}
              onImportFees={handleImportFees}
            />
          )}
        </main>
      </div>

      {/* Unified Student / Lead Timeline Drawer */}
      <TimelineDrawer
        lead={selectedLead}
        feeAccount={selectedFeeAccount}
        interactions={interactions}
        onClose={() => {
          setSelectedLeadId(null);
          setSelectedFeeId(null);
        }}
        onAddNote={(entityId, entityType, summary) => {
          appendAudit({
            instituteId: activeInstitute.id,
            entityId,
            entityType,
            channel: 'Audit',
            actor: `${role}`,
            outcome: 'Manual Note Logged',
            summary,
          });
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EduYieldWorkspace />
    </ErrorBoundary>
  );
}
