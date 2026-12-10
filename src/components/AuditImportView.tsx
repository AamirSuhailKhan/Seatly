import React, { useState } from 'react';
import { Upload, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import {
  formatINR,
  parseAndDedupeCsv,
  type CsvImportAuditResult,
  type FeeAccountRecord,
  type LeadRecord,
} from '../utils/revenueLogic';

interface AuditImportViewProps {
  instituteId: string;
  instituteName: string;
  avgAdmissionValue: number;
  existingLeadPhones: string[];
  existingFeePhones: string[];
  onImportLeads: (leads: Omit<LeadRecord, 'id' | 'createdAt'>[]) => void;
  onImportFees: (accounts: Omit<FeeAccountRecord, 'id'>[]) => void;
}

const SAMPLE_LEADS_CSV = [
  'student,guardian,phone,course,source,value',
  'Aryan Deshpande,Sanjay Deshpande,+91 98230 99101,NEET 2027 Classroom,Meta Ads,62000',
  'Nidhi Joshi,Manisha Joshi,+91 98230 99102,JEE Main Target,Google Ads,64000',
  'Rohan Deshmukh,Rajesh Deshmukh,+91 98230 41102,NEET 2027 Classroom,Meta Ads,64000',
  'Prathamesh Kale,Ashok Kale,+91 98230 99103,Class 12 Boards + CET,Walk-in QR,52000',
].join('\n');

const SAMPLE_FEES_CSV = [
  'student,guardian,phone,class,total,paid,due,days_overdue',
  'Myra Sethi,Rajiv Sethi,+91 98290 77101,Class 8-B,46000,28000,18000,19',
  'Devansh Gupta,Anil Gupta,+91 98290 77102,Class 10-C,48000,24000,24000,34',
  'Ananya Shekhawat,Vikram Shekhawat,+91 98290 88101,Class 9-A,46500,46500,0,0',
].join('\n');

const COMPLIANCE_ITEMS = [
  'DPDP Act Data Processing Agreement (DPA) signed with Institute Fiduciary',
  'WhatsApp Business API number verified & 15+ English/Hindi templates approved',
  'TRAI / DLT headers registered (fee reminders classified transactional)',
  'Direct-to-School Razorpay / UPI settlement configured (zero aggregator custody)',
  'Operator Code of Conduct & Principal-Hold escalation protocol signed',
];

export const AuditImportView: React.FC<AuditImportViewProps> = ({
  instituteId,
  instituteName,
  avgAdmissionValue,
  existingLeadPhones,
  existingFeePhones,
  onImportLeads,
  onImportFees,
}) => {
  const [importType, setImportType] = useState<'leads' | 'fees'>('leads');
  const [csvText, setCsvText] = useState(SAMPLE_LEADS_CSV);
  const [auditResult, setAuditResult] = useState<CsvImportAuditResult | null>(null);
  const [importedBanner, setImportedBanner] = useState<string | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
    3: true,
    4: false,
  });

  function handleTypeSwitch(nextType: 'leads' | 'fees') {
    setImportType(nextType);
    setCsvText(nextType === 'leads' ? SAMPLE_LEADS_CSV : SAMPLE_FEES_CSV);
    setAuditResult(null);
    setImportedBanner(null);
  }

  function handleAnalyzeCsv() {
    const existing = importType === 'leads' ? existingLeadPhones : existingFeePhones;
    const result = parseAndDedupeCsv(csvText, existing, avgAdmissionValue);
    setAuditResult(result);
    setImportedBanner(null);
  }

  function handleConfirmImport() {
    if (!auditResult || auditResult.rows.length === 0) return;

    if (importType === 'leads') {
      const mapped: Omit<LeadRecord, 'id' | 'createdAt'>[] = auditResult.rows.map((r) => ({
        instituteId,
        studentName: r['student'] || 'Unnamed Student',
        guardianName: r['guardian'] || 'Parent',
        phone: r['phone'] || '+91 90000 00000',
        courseInterest: r['course'] || 'General Batch',
        source: (['Meta Ads', 'Google Ads', 'Walk-in QR', 'Missed Call', 'Referral', 'Scholarship Test'].includes(r['source'])
          ? r['source']
          : 'Meta Ads') as LeadRecord['source'],
        campaign: 'CSV Audit Import',
        stage: 'New',
        temperature: 'Warm',
        decisionMaker: 'Parent',
        assignedTo: 'Priya Nair',
        firstContactedAt: null,
        responseMinutes: null,
        demoSlot: null,
        feeValue: Number(r['value']) || avgAdmissionValue,
        lostReason: null,
        preferredLanguage: 'Hindi',
        lastNote: 'Imported via EduYield CSV Dedupe & Audit tool.',
      }));
      onImportLeads(mapped);
      setImportedBanner(`Imported ${mapped.length} unique leads into ${instituteName} (${auditResult.duplicateCount} duplicates skipped).`);
    } else {
      const mapped: Omit<FeeAccountRecord, 'id'>[] = auditResult.rows.map((r) => {
        const total = Number(r['total']) || 45000;
        const paid = Number(r['paid']) || 0;
        const days = Number(r['days_overdue']) || 0;
        return {
          instituteId,
          studentName: r['student'] || 'Unnamed Student',
          guardianName: r['guardian'] || 'Parent',
          phone: r['phone'] || '+91 90000 00000',
          classBatch: r['class'] || 'Class 10',
          termLabel: 'Imported Ledger',
          totalFee: total,
          concessionAmount: 0,
          concessionReason: null,
          concessionApprover: null,
          paidAmount: Math.min(total, paid),
          dueDate: '2026-11-25',
          daysOverdue: days,
          paymentMode: 'UPI',
          reconciliationStatus: paid >= total ? 'Matched' : 'Pending',
          autoPayEnrolled: false,
          holdSensitive: false,
          holdReason: null,
          promiseStatus: 'None',
          promiseDate: null,
          promiseAmount: null,
          preferredLanguage: 'Hindi',
          cadenceStage: days >= 30 ? 'T+30' : days >= 15 ? 'T+15' : days > 0 ? 'T+7' : 'Settled',
          lastOutboundAt: null,
        };
      });
      onImportFees(mapped);
      setImportedBanner(`Imported ${mapped.length} unique fee ledger rows into ${instituteName} (${auditResult.duplicateCount} duplicates skipped).`);
    }
    setAuditResult(null);
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200">
        <p className="text-xs text-slate-500">
          48-Hour Free Leakage Audit · Excel/CSV Deduplication · {instituteName}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">
          Data Import & Compliance Readiness
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: CSV Import & Dedupe Audit Engine */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#0F4C3A]" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">CSV Import & Leakage Estimator</h2>
                <p className="text-xs text-slate-500">Paste Google Sheets / ERP CSV export to dedupe phones and estimate recovery.</p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => handleTypeSwitch('leads')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  importType === 'leads' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Leads CSV
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('fees')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  importType === 'fees' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Fee Ledger CSV
              </button>
            </div>
          </div>

          <textarea
            aria-label="CSV input data"
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full font-mono-num text-xs px-3.5 py-3 bg-[#F8F9FB] border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F4C3A]"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAnalyzeCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D] transition-colors"
            >
              <Upload className="w-4 h-4" />
              Run Dedupe & Leakage Audit
            </button>
            <button
              type="button"
              onClick={() => setCsvText(importType === 'leads' ? SAMPLE_LEADS_CSV : SAMPLE_FEES_CSV)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Reset Sample CSV
            </button>
          </div>

          {auditResult && (
            <div className="bg-[#F8F9FB] border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500">Unique New Rows</div>
                  <div className="text-lg font-semibold font-mono-num text-slate-900">{auditResult.importedCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500">Duplicates Filtered</div>
                  <div className="text-lg font-semibold font-mono-num text-amber-700">{auditResult.duplicateCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500">Recoverable Value</div>
                  <div className="text-lg font-semibold font-mono-num text-emerald-700">
                    {formatINR(auditResult.estimatedLeakageValue, true)}
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={auditResult.importedCount === 0}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C3A] rounded-lg hover:bg-[#0B3B2D] disabled:opacity-50"
                >
                  Confirm & Import {auditResult.importedCount} Record{auditResult.importedCount === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          )}

          {importedBanner && (
            <div className="flex items-center gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{importedBanner}</span>
            </div>
          )}
        </div>

        {/* Right: Trust & Compliance Launch Checklist (Section 6 & 12) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Trust & Compliance Checklist</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mandatory legal, DPDP, TRAI/DLT, and direct-settlement guardrails before launching outbound campaigns.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {COMPLIANCE_ITEMS.map((item, idx) => (
              <label key={idx} className="flex items-start gap-3 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[idx])}
                  onChange={() =>
                    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F4C3A] focus:ring-[#0F4C3A]"
                />
                <span className={`text-xs leading-relaxed ${checkedItems[idx] ? 'text-slate-900 font-medium' : 'text-slate-600'}`}>
                  {item}
                </span>
              </label>
            ))}
          </div>
          <div className="pt-2 text-xs text-slate-500 leading-relaxed">
            <strong>Rule:</strong> Humans stay in the loop for sensitive parent communication. Automate routine reminders; escalate hardship immediately to the Principal.
          </div>
        </div>
      </div>
    </div>
  );
};
