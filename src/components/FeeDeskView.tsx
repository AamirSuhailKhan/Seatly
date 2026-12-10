import React, { useMemo, useState } from 'react';
import {
  Search,
  ShieldAlert,
  IndianRupee,
  CalendarClock,
  QrCode,
  X,
  Plus,
} from 'lucide-react';
import {
  canContactParent,
  classifyAgeingBucket,
  computeFeeDue,
  computeFeeMetrics,
  formatINR,
  type AgeingBucket,
  type FeeAccountRecord,
  type PaymentMode,
} from '../utils/revenueLogic';

interface FeeDeskViewProps {
  instituteId: string;
  instituteName: string;
  accounts: FeeAccountRecord[];
  onRecordPayment: (accountId: string, amount: number, mode: PaymentMode, reference: string) => void;
  onLogPromise: (accountId: string, amount: number, promiseDate: string) => void;
  onToggleHold: (accountId: string, nextHold: boolean, reason: string) => void;
  onAddAccount: (acc: Omit<FeeAccountRecord, 'id'>) => void;
  onSelectAccount: (acc: FeeAccountRecord) => void;
}

const AGEING_ORDER: AgeingBucket[] = ['Current', '1-15 Days', '16-30 Days', '31-60 Days', '60+ Days'];

export const FeeDeskView: React.FC<FeeDeskViewProps> = ({
  instituteId,
  instituteName,
  accounts,
  onRecordPayment,
  onLogPromise,
  onToggleHold,
  onAddAccount,
  onSelectAccount,
}) => {
  const [bucketFilter, setBucketFilter] = useState<'All' | AgeingBucket>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Overdue' | 'Promise' | 'Mismatch' | 'Hold'>('All');
  const [search, setSearch] = useState('');

  // Action Modals
  const [paymentTarget, setPaymentTarget] = useState<FeeAccountRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payRef, setPayRef] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  const [promiseTarget, setPromiseTarget] = useState<FeeAccountRecord | null>(null);
  const [ptpAmount, setPtpAmount] = useState('');
  const [ptpDate, setPtpDate] = useState('2026-12-18');
  const [ptpError, setPtpError] = useState<string | null>(null);

  const [qrTarget, setQrTarget] = useState<FeeAccountRecord | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newStudent, setNewStudent] = useState('');
  const [newGuardian, setNewGuardian] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newBatch, setNewBatch] = useState('');
  const [newTotalFee, setNewTotalFee] = useState('45000');
  const [newPaid, setNewPaid] = useState('15000');
  const [addError, setAddError] = useState<string | null>(null);

  const metrics = useMemo(() => computeFeeMetrics(accounts), [accounts]);

  const currentHour = new Date().getHours();
  const isQuietHoursNow = currentHour >= 21 || currentHour < 8;

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      const due = computeFeeDue(acc);
      const bucket = classifyAgeingBucket(acc.daysOverdue, due);
      if (bucketFilter !== 'All' && bucket !== bucketFilter) return false;
      if (statusFilter === 'Overdue' && !(due > 0 && acc.daysOverdue > 0)) return false;
      if (statusFilter === 'Promise' && !['Active', 'Missed'].includes(acc.promiseStatus)) return false;
      if (statusFilter === 'Mismatch' && acc.reconciliationStatus !== 'Mismatch') return false;
      if (statusFilter === 'Hold' && !acc.holdSensitive) return false;
      if (!q) return true;
      return (
        acc.studentName.toLowerCase().includes(q) ||
        acc.guardianName.toLowerCase().includes(q) ||
        acc.classBatch.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q)
      );
    });
  }, [accounts, bucketFilter, statusFilter, search]);

  function openPaymentModal(acc: FeeAccountRecord) {
    setPaymentTarget(acc);
    setPayAmount(String(computeFeeDue(acc)));
    setPayMode('UPI');
    setPayRef(`UTR${Math.floor(100000 + Math.random() * 899999)}`);
    setPayError(null);
  }

  function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentTarget) return;
    const due = computeFeeDue(paymentTarget);
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > due) {
      setPayError(`Enter a valid payment amount between ₹1 and ${formatINR(due)}.`);
      return;
    }
    onRecordPayment(paymentTarget.id, amt, payMode, payRef.trim() || 'Direct Settlement');
    setPaymentTarget(null);
  }

  function openPromiseModal(acc: FeeAccountRecord) {
    setPromiseTarget(acc);
    setPtpAmount(String(computeFeeDue(acc)));
    setPtpDate('2026-12-18');
    setPtpError(null);
  }

  function submitPromise(e: React.FormEvent) {
    e.preventDefault();
    if (!promiseTarget) return;
    const amt = Number(ptpAmount);
    if (!Number.isFinite(amt) || amt <= 0 || !ptpDate) {
      setPtpError('Enter a valid promised amount and date.');
      return;
    }
    onLogPromise(promiseTarget.id, amt, ptpDate);
    setPromiseTarget(null);
  }

  function submitNewAccount(e: React.FormEvent) {
    e.preventDefault();
    const total = Number(newTotalFee);
    const paid = Number(newPaid);
    if (!newStudent.trim() || !newGuardian.trim() || newPhone.replace(/\D/g, '').length < 10 || !newBatch.trim()) {
      setAddError('Fill in student name, guardian name, valid 10-digit phone, and class/batch.');
      return;
    }
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(paid) || paid < 0 || paid > total) {
      setAddError('Check fee amounts: paid amount cannot exceed total fee.');
      return;
    }
    onAddAccount({
      instituteId,
      studentName: newStudent.trim(),
      guardianName: newGuardian.trim(),
      phone: newPhone.trim(),
      classBatch: newBatch.trim(),
      termLabel: 'Current Term',
      totalFee: total,
      concessionAmount: 0,
      concessionReason: null,
      concessionApprover: null,
      paidAmount: paid,
      dueDate: '2026-12-15',
      daysOverdue: paid < total ? 4 : 0,
      paymentMode: 'UPI',
      reconciliationStatus: paid === total ? 'Matched' : 'Pending',
      autoPayEnrolled: false,
      holdSensitive: false,
      holdReason: null,
      promiseStatus: 'None',
      promiseDate: null,
      promiseAmount: null,
      preferredLanguage: 'Hindi',
      cadenceStage: paid === total ? 'Settled' : 'T+3',
      lastOutboundAt: null,
    });
    setNewStudent('');
    setNewGuardian('');
    setNewPhone('');
    setNewBatch('');
    setAddError(null);
    setShowAddModal(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">
            Desk B · Polite Fee Recovery & Direct-to-School Reconciliation · {instituteName}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">
            Fee Collection Desk
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setAddError(null);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Fee Account
        </button>
      </div>

      {/* Playbook Guard Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">Outreach Guardrails:</span>
          <span>Quiet hours 9 PM–8 AM ({isQuietHoursNow ? 'Quiet Hours Active' : 'Window Open'})</span>
          <span aria-hidden="true">·</span>
          <span>Max 1 reminder/channel/day</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.sensitiveHoldCount} Principal-Hold accounts shielded</span>
        </div>
        <span className="font-mono-num text-emerald-700 font-medium">
          {metrics.collectionEfficiency}% collection efficiency
        </span>
      </div>

      {/* Clickable Ageing Buckets Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setBucketFilter('All')}
          className={`text-left p-3.5 rounded-xl border transition-colors ${
            bucketFilter === 'All'
              ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
              : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className={`text-xs ${bucketFilter === 'All' ? 'text-emerald-100' : 'text-slate-500'}`}>
            All Buckets
          </div>
          <div className="text-base font-semibold font-mono-num mt-1">
            {formatINR(metrics.totalOutstanding, true)}
          </div>
          <div className={`text-xs mt-0.5 tabular-nums ${bucketFilter === 'All' ? 'text-emerald-100' : 'text-slate-500'}`}>
            {accounts.length} students
          </div>
        </button>

        {AGEING_ORDER.map((bucket) => {
          const item = metrics.ageingBuckets[bucket];
          const active = bucketFilter === bucket;
          return (
            <button
              key={bucket}
              type="button"
              onClick={() => setBucketFilter(bucket)}
              className={`text-left p-3.5 rounded-xl border transition-colors ${
                active
                  ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className={`text-xs ${active ? 'text-emerald-100' : 'text-slate-500'}`}>{bucket}</div>
              <div className="text-base font-semibold font-mono-num mt-1">
                {formatINR(item.amount, true)}
              </div>
              <div className={`text-xs mt-0.5 tabular-nums ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                {item.count} account{item.count === 1 ? '' : 's'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Status Filter + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto" role="tablist" aria-label="Filter fee accounts">
          {(['All', 'Overdue', 'Promise', 'Mismatch', 'Hold'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'Hold' ? 'Hold (Sensitive)' : tab === 'Promise' ? 'Promise-to-Pay' : tab}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, class, phone..."
            aria-label="Search fee ledger"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]/20 focus:border-[#0F4C3A]"
          />
        </div>
      </div>

      {/* Fee Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8F9FB] text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Student & Guardian</th>
                <th className="py-3 px-4 text-right">Paid / Due</th>
                <th className="py-3 px-4">Ageing & Cadence</th>
                <th className="py-3 px-4">Promise & Reconciliation</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-4 text-center text-slate-500">
                    No fee accounts match your current filter.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const due = computeFeeDue(acc);
                  const bucket = classifyAgeingBucket(acc.daysOverdue, due);
                  const compliance = canContactParent({
                    holdSensitive: acc.holdSensitive,
                    localHour: 11,
                    outboundCountTodayOnChannel: 0,
                  });

                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => onSelectAccount(acc)}
                          className="text-left group focus:outline-none"
                        >
                          <div className="font-semibold text-slate-900 group-hover:text-[#0F4C3A]">
                            {acc.studentName}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {acc.classBatch} · {acc.guardianName} · <span className="font-mono-num">{acc.phone}</span>
                          </div>
                          {acc.concessionAmount > 0 && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              Concession: {formatINR(acc.concessionAmount)} ({acc.concessionReason || 'Approved'})
                            </div>
                          )}
                          {acc.holdSensitive && (
                            <div className="text-xs font-semibold text-amber-800 mt-1">
                              Principal Hold Active — {acc.holdReason || 'Automated reminders paused'}
                            </div>
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className={`font-mono-num font-semibold ${due > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {due > 0 ? `Due ${formatINR(due)}` : 'Settled'}
                        </div>
                        <div className="text-xs font-mono-num text-slate-500 mt-0.5">
                          Paid {formatINR(acc.paidAmount)} / {formatINR(acc.totalFee - acc.concessionAmount)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            acc.holdSensitive
                              ? 'text-amber-800'
                              : acc.daysOverdue > 30
                                ? 'text-red-700'
                                : acc.daysOverdue > 0
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {acc.holdSensitive ? 'Principal Hold' : `${bucket} · ${acc.cadenceStage}`}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono-num">
                          Due {acc.dueDate} {acc.daysOverdue > 0 ? `(${acc.daysOverdue}d)` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs font-medium text-slate-800">
                          {acc.reconciliationStatus === 'Mismatch' ? (
                            <span className="text-red-700 font-semibold">UTR Mismatch ({acc.paymentMode})</span>
                          ) : (
                            <span>
                              {acc.reconciliationStatus} · {acc.paymentMode}
                              {acc.autoPayEnrolled && acc.paymentMode !== 'UPI AutoPay' ? ' · AutoPay' : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {acc.promiseStatus !== 'None' && acc.promiseDate
                            ? `Promise ${acc.promiseStatus}: ${formatINR(acc.promiseAmount || due)} by ${acc.promiseDate}`
                            : compliance.allowed
                              ? `Language: ${acc.preferredLanguage}`
                              : 'Automated outreach paused'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {due > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => openPaymentModal(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                Record Pay
                              </button>
                              <button
                                type="button"
                                onClick={() => openPromiseModal(acc)}
                                disabled={acc.holdSensitive}
                                title={acc.holdSensitive ? 'Account is on Principal Hold' : 'Log Promise-to-Pay'}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                                Promise
                              </button>
                              <button
                                type="button"
                                aria-label={`Payment link for ${acc.studentName}`}
                                onClick={() => setQrTarget(acc)}
                                className="p-1.5 text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onToggleHold(
                                acc.id,
                                !acc.holdSensitive,
                                acc.holdSensitive
                                  ? ''
                                  : 'Flagged for Principal-only empathetic follow-up.',
                              )
                            }
                            aria-label={
                              acc.holdSensitive
                                ? `Release Principal Hold for ${acc.studentName}`
                                : `Set Principal Hold for ${acc.studentName}`
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                              acc.holdSensitive
                                ? 'text-amber-900 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                : 'text-slate-600 bg-white border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {acc.holdSensitive ? 'Release Hold' : 'Hold'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {paymentTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Record Payment & Reconcile — {paymentTarget.studentName}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setPaymentTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            {payError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{payError}</div>}
            <form onSubmit={submitPayment} className="space-y-4">
              <div>
                <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Amount Received (₹) — Max due {formatINR(computeFeeDue(paymentTarget))}
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="pay-mode" className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Channel
                </label>
                <select
                  id="pay-mode"
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="UPI">UPI</option>
                  <option value="Razorpay Link">Razorpay Link</option>
                  <option value="UPI AutoPay">UPI AutoPay</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label htmlFor="pay-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  UTR / Bank / Receipt Reference
                </label>
                <input
                  id="pay-ref"
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPaymentTarget(null)} className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D]">
                  Match & Post Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promise-to-Pay Modal */}
      {promiseTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Log Promise-to-Pay — {promiseTarget.studentName}
              </h2>
              <button type="button" aria-label="Close" onClick={() => setPromiseTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            {ptpError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{ptpError}</div>}
            <form onSubmit={submitPromise} className="space-y-4">
              <div>
                <label htmlFor="ptp-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Promised Amount (₹)
                </label>
                <input
                  id="ptp-amount"
                  type="number"
                  value={ptpAmount}
                  onChange={(e) => setPtpAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="ptp-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Promised Payment Date (Auto T-1 Reminder Scheduled)
                </label>
                <input
                  id="ptp-date"
                  type="date"
                  value={ptpDate}
                  onChange={(e) => setPtpDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPromiseTarget(null)} className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D]">
                  Confirm Promise
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct-to-School Payment Link & UPI QR Modal */}
      {qrTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Direct-to-School Payment Link</h2>
              <button type="button" aria-label="Close" onClick={() => setQrTarget(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#F8F9FB] border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="font-semibold text-slate-900">{qrTarget.studentName} · {qrTarget.classBatch}</div>
              <div className="font-mono-num text-slate-700">
                Due Amount: <strong>{formatINR(computeFeeDue(qrTarget))}</strong>
              </div>
              <div className="font-mono-num text-slate-600 break-all pt-1">
                upi://pay?pa=fees@{instituteName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)}.icici&amp;am={computeFeeDue(qrTarget)}&amp;tn={encodeURIComponent(qrTarget.studentName)}
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Funds settle directly into {instituteName}&apos;s bank account via Razorpay/UPI intent. EduYield automatically reconciles the webhook UTR back to this ledger.
            </p>
            <div className="flex justify-end">
              <button type="button" onClick={() => setQrTarget(null)} className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Fee Account Modal */}
      {showAddModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Add Student Fee Account</h2>
              <button type="button" aria-label="Close" onClick={() => setShowAddModal(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            {addError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{addError}</div>}
            <form onSubmit={submitNewAccount} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-stu" className="block text-xs font-medium text-slate-700 mb-1">Student Name</label>
                  <input id="fee-stu" type="text" value={newStudent} onChange={(e) => setNewStudent(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="fee-guard" className="block text-xs font-medium text-slate-700 mb-1">Guardian Name</label>
                  <input id="fee-guard" type="text" value={newGuardian} onChange={(e) => setNewGuardian(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-phone" className="block text-xs font-medium text-slate-700 mb-1">Parent Phone</label>
                  <input id="fee-phone" type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+91 98290 12345" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="fee-batch" className="block text-xs font-medium text-slate-700 mb-1">Class / Batch</label>
                  <input id="fee-batch" type="text" value={newBatch} onChange={(e) => setNewBatch(e.target.value)} placeholder="Class 8-A / NEET Target" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-total" className="block text-xs font-medium text-slate-700 mb-1">Total Fee (₹)</label>
                  <input id="fee-total" type="number" value={newTotalFee} onChange={(e) => setNewTotalFee(e.target.value)} className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="fee-paid" className="block text-xs font-medium text-slate-700 mb-1">Already Paid (₹)</label>
                  <input id="fee-paid" type="number" value={newPaid} onChange={(e) => setNewPaid(e.target.value)} className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg">Add to Ledger</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
