import React, { useState } from 'react';
import { Download, Printer, Receipt, Search, Wallet } from 'lucide-react';
import { getNetStudentFee, getStudentBalance, getTodayISO } from '../data/defaultCampusData';
import type { FeeTransaction, PaymentMethod, Student } from '../types/smc';
import { Modal } from './Modal';
import { SmcLogoSvg } from './SmcLogoSvg';

interface FeesViewProps {
  students: Student[];
  transactions: FeeTransaction[];
  onRecordPayment: (
    student: Student,
    amount: number,
    method: PaymentMethod,
  ) => Promise<FeeTransaction>;
  onToast: (message: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'EVC Plus',
  'E-Dahab',
  'Premier Wallet',
  'Cash',
];

export const FeesView: React.FC<FeesViewProps> = ({
  students,
  transactions,
  onRecordPayment,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'balances' | 'history'>('balances');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'DUE'>('ALL');
  const [methodFilter, setMethodFilter] = useState<'ALL' | PaymentMethod>('ALL');

  const [payStudent, setPayStudent] = useState<Student | null>(null);
  const [receiptTx, setReceiptTx] = useState<FeeTransaction | null>(null);
  const [saving, setSaving] = useState(false);

  const handlePaymentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!payStudent) return;
    const fd = new FormData(e.currentTarget);
    const amount = Number(fd.get('amount'));
    const maxDue = getStudentBalance(payStudent);
    if (!Number.isFinite(amount) || amount <= 0 || amount > maxDue) {
      onToast(`Payment must be between $1 and $${maxDue}`);
      return;
    }
    const method = fd.get('method') as PaymentMethod;
    setSaving(true);
    try {
      const tx = await onRecordPayment(payStudent, amount, method);
      setPayStudent(null);
      setReceiptTx(tx);
    } finally {
      setSaving(false);
    }
  };

  const viewExistingReceipt = (student: Student) => {
    const latest = transactions.find((t) => t.studentId === student.id);
    if (latest) {
      setReceiptTx(latest);
      return;
    }
    setReceiptTx({
      id: 'REC-PAID',
      studentId: student.id,
      studentLinkedUid: student.linkedUid,
      amount: student.paidFee,
      method: 'Cash',
      date: getTodayISO(),
      ownerId: student.ownerId,
    });
  };

  const filteredStudents = students.filter((st) => {
    const bal = getStudentBalance(st);
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q || st.name.toLowerCase().includes(q) || st.id.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'PAID' && bal <= 0) ||
      (statusFilter === 'DUE' && bal > 0);
    return matchesQuery && matchesStatus;
  });

  const filteredTransactions = transactions.filter((tx) => {
    const st = students.find((s) => s.id === tx.studentId);
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      tx.id.toLowerCase().includes(q) ||
      tx.studentId.toLowerCase().includes(q) ||
      (st && st.name.toLowerCase().includes(q));
    const matchesMethod = methodFilter === 'ALL' || tx.method === methodFilter;
    return matchesQuery && matchesMethod;
  });

  const exportCsv = () => {
    if (subTab === 'balances') {
      const headers = ['ID', 'Student', 'TotalFee', 'Discount', 'NetFee', 'PaidFee', 'Balance'];
      const rows = filteredStudents.map((s) => [
        s.id,
        `"${s.name.replace(/"/g, '""')}"`,
        s.totalFee,
        s.discount || 0,
        getNetStudentFee(s),
        s.paidFee,
        getStudentBalance(s),
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = `SMC_Fee_Balances_${getTodayISO()}.csv`;
      a.click();
      onToast('Fee balances exported to CSV');
      return;
    }
    const headers = ['ReceiptID', 'StudentID', 'StudentName', 'Amount', 'Method', 'Date'];
    const rows = filteredTransactions.map((tx) => {
      const st = students.find((s) => s.id === tx.studentId);
      return [
        tx.id,
        tx.studentId,
        `"${(st?.name || tx.studentId).replace(/"/g, '""')}"`,
        tx.amount,
        tx.method,
        tx.date,
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `SMC_Receipts_Ledger_${getTodayISO()}.csv`;
    a.click();
    onToast('Receipts ledger exported to CSV');
  };

  const receiptStudent = receiptTx
    ? students.find((s) => s.id === receiptTx.studentId)
    : undefined;

  const totalNetExpected = students.reduce((sum, s) => sum + getNetStudentFee(s), 0);
  const totalDiscounts = students.reduce((sum, s) => sum + Number(s.discount || 0), 0);
  const totalCollected = students.reduce((sum, s) => sum + Number(s.paidFee || 0), 0);
  const totalBalanceDue = students.reduce((sum, s) => sum + getStudentBalance(s), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs font-semibold text-slate-500 block">Expected</span>
          <span className="font-display font-extrabold text-xl text-[#0F2547] tabular-nums mt-0.5 block">
            ${totalNetExpected.toLocaleString()}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs font-semibold text-slate-500 block">Collected</span>
          <span className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-0.5 block">
            ${totalCollected.toLocaleString()}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs font-semibold text-slate-500 block">Discounts</span>
          <span className="font-display font-extrabold text-xl text-[#0F2547] tabular-nums mt-0.5 block">
            ${totalDiscounts.toLocaleString()}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-xs font-semibold text-slate-500 block">Balance</span>
          <span className="font-display font-extrabold text-xl text-[#F97316] tabular-nums mt-0.5 block">
            ${totalBalanceDue.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="inline-flex rounded-xl bg-[#F4F7FB] p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('balances')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                subTab === 'balances' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Balances</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                subTab === 'history' ? 'bg-[#0F2547] text-white' : 'text-slate-600'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Receipts</span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student or receipt ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#F97316]"
            />
          </div>

          {subTab === 'balances' ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PAID' | 'DUE')}
              aria-label="Filter fee status"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2547] bg-[#F4F7FB]"
            >
              <option value="ALL">All Accounts</option>
              <option value="PAID">Paid in Full</option>
              <option value="DUE">Balance Due</option>
            </select>
          ) : (
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as 'ALL' | PaymentMethod)}
              aria-label="Filter payment method"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2547] bg-[#F4F7FB]"
            >
              <option value="ALL">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0F2547] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#F97316]" />
          <span>CSV</span>
        </button>
      </div>

      {subTab === 'balances' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3">Net Fee</th>
                <th className="py-3 px-3">Discount</th>
                <th className="py-3 px-3">Paid</th>
                <th className="py-3 px-3">Balance</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No student fee records match your filter
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const netFee = getNetStudentFee(st);
                  const bal = getStudentBalance(st);
                  return (
                    <tr key={st.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0A1931] whitespace-nowrap">{st.name}</p>
                        <span className="text-[11px] font-mono text-slate-500">{st.id}</span>
                      </td>
                      <td className="py-3 px-3 font-semibold tabular-nums">${netFee}</td>
                      <td className="py-3 px-3 text-xs font-semibold text-emerald-700 tabular-nums">
                        ${st.discount || 0}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#0F2547] tabular-nums">
                        ${st.paidFee}
                      </td>
                      <td
                        className={`py-3 px-3 font-bold tabular-nums ${
                          bal > 0 ? 'text-[#F97316]' : 'text-slate-400'
                        }`}
                      >
                        ${bal}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {bal > 0 ? (
                          <button
                            type="button"
                            onClick={() => setPayStudent(st)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold whitespace-nowrap"
                          >
                            + Pay
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => viewExistingReceipt(st)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Receipt className="w-3.5 h-3.5 text-[#F97316]" />
                            <span>Receipt</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Receipt ID</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3">Method</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-4 text-right">Reprint</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No receipts match the current filter
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const st = students.find((s) => s.id === tx.studentId);
                  return (
                    <tr key={tx.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#0F2547] whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-bold text-[#0A1931]">{st?.name || tx.studentId}</p>
                        <span className="text-[11px] font-mono text-slate-500">{tx.studentId}</span>
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                        {tx.method}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-3 px-3 font-bold text-[#F97316] tabular-nums whitespace-nowrap">
                        ${tx.amount}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setReceiptTx(tx)}
                          className="px-3 py-1.5 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#F97316]" />
                          <span>Receipt</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(payStudent)}
        title={payStudent ? `Collect Payment — ${payStudent.name}` : 'Collect Payment'}
        maxWidthClass="max-w-sm"
        onClose={() => setPayStudent(null)}
      >
        {payStudent && (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">
                Amount ($ USD)
              </label>
              <input
                type="number"
                name="amount"
                defaultValue={Math.max(1, getStudentBalance(payStudent))}
                min={1}
                max={Math.max(1, getStudentBalance(payStudent))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F2547] mb-1">
                Payment Method
              </label>
              <select
                name="method"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPayStudent(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold"
              >
                {saving ? '...' : 'Confirm'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(receiptTx)}
        title="Official Payment Receipt"
        maxWidthClass="max-w-md"
        onClose={() => setReceiptTx(null)}
      >
        {receiptTx && (
          <div>
            <div id="printableArea" className="border-2 border-[#0F2547] rounded-2xl p-5 bg-white">
              <div className="flex items-center justify-between border-b-2 border-[#F97316] pb-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 shrink-0 rounded-full overflow-hidden bg-white">
                    <SmcLogoSvg />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-sm text-[#0F2547]">
                      SKYLIGHT MODERN COLLEGE
                    </h3>
                    <p className="text-[11px] font-bold text-[#F97316]">
                      BAIDOA · SOMALIA
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-[#0F2547] text-white">
                  {receiptTx.id}
                </span>
              </div>

              <div className="space-y-2 text-xs mb-2">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Student</span>
                  <strong className="text-[#0A1931]">
                    {receiptStudent ? receiptStudent.name : receiptTx.studentId}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Method</span>
                  <strong className="text-[#0A1931]">{receiptTx.method}</strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Date</span>
                  <strong className="tabular-nums text-[#0A1931]">{receiptTx.date}</strong>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-[#FFF7ED] text-[#EA580C] font-display font-extrabold text-base">
                  <span>PAID</span>
                  <span className="tabular-nums">${receiptTx.amount}</span>
                </div>
                <div className="flex justify-between pt-1 text-slate-600">
                  <span>Remaining Balance</span>
                  <strong className="tabular-nums text-[#0F2547]">
                    ${receiptStudent ? getStudentBalance(receiptStudent) : 0}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4 no-print">
              <button
                type="button"
                onClick={() => setReceiptTx(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
