import React from 'react';
import type { ChangeRequestRecord, FormIdentifier } from '../../types/pcms';
import {
  computeChecklistProgress,
  computeOverallRisk,
  getFacilityTrackDisplayText,
} from '../../utils/workflow';
import { StatusText } from '../ui/StatusBadge';

interface FormApprovalSummaryTableProps {
  record: ChangeRequestRecord;
  formKey: FormIdentifier;
}

function KeyValueGrid({
  items,
}: {
  items: Array<{ label: string; value: React.ReactNode; mono?: boolean }>;
}) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E4E4E7] border border-[#E4E4E7] rounded-lg overflow-hidden">
      {items.map((item) => (
        <div key={item.label} className="bg-white px-5 py-4 min-w-0 flex flex-col justify-start">
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
            {item.label}
          </dt>
          <dd
            className={`text-[13px] font-semibold text-[#111113] mt-1.5 break-words leading-relaxed ${
              item.mono ? 'font-mono tabular-nums' : ''
            }`}
          >
            {item.value || <span className="text-[#9CA3AF] font-normal">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function formatWeeksSummary(weeks: boolean[]): string {
  const active = weeks
    .map((v, idx) => (v ? `W${idx + 1}` : null))
    .filter((v): v is string => Boolean(v));
  if (active.length === 0) return '—';
  if (active.length <= 4) return active.join(', ');
  return `${active[0]}–${active[active.length - 1]} (${active.length}w)`;
}

export function FormApprovalSummaryTable({ record, formKey }: FormApprovalSummaryTableProps) {
  if (formKey === 'form1') {
    const f1 = record.form1;
    const rows = f1.particularsRows || [];
    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MRO-15</span>
            <h3 className="text-[15px] font-bold text-[#111113]">
              01 · Process Change Requisition Summary
            </h3>
          </div>
          <StatusText status={record.overallStatus} />
        </div>

        <KeyValueGrid
          items={[
            { label: 'PCRF No.', value: f1.pcrfNo || record.pcrfNo, mono: true },
            { label: 'Requisition By', value: f1.requisitionBy || record.createdBy },
            { label: 'Requisition Date', value: f1.date, mono: true },
            { label: 'Department', value: f1.department },
            { label: 'Customer', value: f1.customer },
            {
              label: 'Part Name & No.',
              value: `${f1.partName}${f1.partNo ? ` (${f1.partNo})` : ''}`,
            },
            { label: 'Facility Scope', value: f1.facilityScope },
            {
              label: 'Category & 4M',
              value: `${f1.changeType}${(f1.classifications || []).length ? ` · ${f1.classifications.join(', ')}` : ''}`,
            },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5 w-[24%]">Particulars</th>
                <th className="py-3.5 px-5 w-[31%]">Current Status</th>
                <th className="py-3.5 px-5 w-[33%]">Change Required</th>
                <th className="py-3.5 px-5 w-[12%]">Facility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 px-4 text-[#606770]">
                    No change particulars recorded.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#111113]">
                      {r.particulars === 'Any Other'
                        ? r.customParticular || 'Any Other'
                        : r.particulars || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-[#52525B]">{r.currentStatus || '—'}</td>
                    <td className="py-3.5 px-5 text-[#111113] font-medium">
                      {r.changeRequired || '—'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#52525B]">{r.targetFacility}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <KeyValueGrid
          items={[
            { label: 'Reason for Change', value: f1.reasonForChange },
            { label: 'Customer Communication', value: f1.customerCommunicationDetail },
            {
              label: 'SOP Reflection',
              value: f1.changeReflectionInSOP
                ? f1.sopDocumentRef || 'SOP update required'
                : 'Not required',
            },
            { label: 'Forwarded To', value: f1.forwardedTo },
            {
              label: 'Foundry CFT',
              value: getFacilityTrackDisplayText(f1, 'Foundry'),
            },
            {
              label: 'Machine Shop CFT',
              value: getFacilityTrackDisplayText(f1, 'Machine Shop'),
            },
            {
              label: 'Plant Head Closure',
              value: f1.plantHeadSign
                ? `${f1.plantHeadApproval} · ${f1.plantHeadSign}`
                : f1.plantHeadApproval,
            },
            { label: 'Target Date', value: record.dueDate, mono: true },
          ]}
        />
      </div>
    );
  }

  if (formKey === 'form2') {
    const f2 = record.form2;
    const reqs = f2.requirements || [];
    const signed = (f2.cftSignatures || []).filter((s) => s.signed && s.name);
    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MRO-02</span>
            <h3 className="text-[15px] font-bold text-[#111113]">
              02 · Feasibility Report Summary
            </h3>
          </div>
          <StatusText status={f2.conclusion} />
        </div>

        <KeyValueGrid
          items={[
            { label: 'PCRF / Sl. No.', value: f2.slNo || record.pcrfNo, mono: true },
            { label: 'Assessment Date', value: f2.date, mono: true },
            { label: 'Customer', value: f2.customer },
            { label: 'Part Name & No.', value: `${f2.partName}${f2.partNo ? ` (${f2.partNo})` : ''}` },
            { label: 'Category of Change', value: f2.categoryOfChange },
            { label: 'Additional Resources', value: f2.additionalResourceRequirement },
            { label: 'Conclusion', value: f2.conclusion },
            { label: 'Forwarded To', value: f2.forwardedTo },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5 w-[28%]">Section</th>
                <th className="py-3.5 px-5 w-[54%]">Requirement</th>
                <th className="py-3.5 px-5 w-[18%]">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {reqs.map((req) => (
                <tr key={req.id} className="hover:bg-[#FAFAFA] transition-colors">
                  <td className="py-3.5 px-5 text-[#52525B]">{req.section}</td>
                  <td className="py-3.5 px-5 text-[#111113] font-medium">{req.description}</td>
                  <td className="py-3.5 px-5">
                    <StatusText status={req.decision} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <KeyValueGrid
          items={[
            { label: 'CFT Comments', value: f2.comments },
            {
              label: 'CFT Members Approved',
              value: signed.length > 0 ? signed.map((s) => s.name).join(', ') : 'None recorded',
            },
            { label: 'Acknowledgement', value: f2.acknowledgementStatus || 'Pending' },
            { label: 'Acknowledgement Date', value: f2.acknowledgementDate, mono: true },
          ]}
        />
      </div>
    );
  }

  if (formKey === 'form3') {
    const f3 = record.form3;
    const stats = computeOverallRisk(f3.riskRows || []);
    const rows = f3.riskRows || [];
    const signed = (f3.cftSignatures || []).filter((s) => s.signed && s.name);
    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MKT-14</span>
            <h3 className="text-[15px] font-bold text-[#111113]">
              03 · Risk Analysis Check Sheet Summary
            </h3>
          </div>
          <span className="text-xs font-bold text-[#111113]">
            Overall Risk: {f3.overallRiskLevel} · {f3.conclusion}
          </span>
        </div>

        <KeyValueGrid
          items={[
            { label: 'PCRF No.', value: record.pcrfNo, mono: true },
            { label: 'Assessment Date', value: f3.date, mono: true },
            { label: 'Customer', value: f3.customer },
            { label: 'Part Name & No.', value: `${f3.partName}${f3.partNo ? ` (${f3.partNo})` : ''}` },
            { label: 'Overall Risk Level', value: f3.overallRiskLevel },
            { label: 'Conclusion', value: f3.conclusion },
            {
              label: 'Risk Breakdown',
              value: `${stats.highCount} High · ${stats.mediumCount} Med · ${stats.lowCount} Low · ${stats.naCount} NA`,
            },
            {
              label: 'CFT Members Signed',
              value: signed.length > 0 ? signed.map((s) => s.name).join(', ') : 'None recorded',
            },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5 w-[12%]">4M / Area</th>
                <th className="py-3.5 px-5 w-[24%]">Risk Point</th>
                <th className="py-3.5 px-5 w-[12%]">Level</th>
                <th className="py-3.5 px-5 w-[26%]">Control Method</th>
                <th className="py-3.5 px-5 w-[26%]">Actions / QCD Effect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-[#606770]">
                    No risk points recorded.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#52525B]">{row.category}</td>
                    <td className="py-3.5 px-5 font-semibold text-[#111113]">{row.riskPoint}</td>
                    <td className="py-3.5 px-5">
                      <StatusText status={row.riskLevel || 'Pending'} />
                    </td>
                    <td className="py-3.5 px-5 text-[#52525B]">{row.controlMethod || '—'}</td>
                    <td className="py-3.5 px-5 text-[#111113]">
                      {[row.actions, row.effectOnQCD].filter(Boolean).join(' · ') || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (formKey === 'form5') {
    const f5 = record.form5;
    const stats = computeChecklistProgress(f5.items || []);
    const activeItems = (f5.items || []).filter((i) => i.isAffected === 'Yes');
    const informed = Object.entries(f5.informedTo || {})
      .filter(([, checked]) => checked)
      .map(([k]) => k.toUpperCase());

    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MRO-03</span>
            <h3 className="text-[15px] font-bold text-[#111113]">
              04 · Change Tracking Checklist Summary
            </h3>
          </div>
          <span className="text-xs font-mono font-semibold text-[#52525B] tabular-nums">
            {stats.completedAffected} / {stats.affectedYes} Affected Completed
          </span>
        </div>

        <KeyValueGrid
          items={[
            { label: 'PCRF / Product Code', value: f5.productCode || record.pcrfNo, mono: true },
            { label: 'Product Description', value: f5.productDescription },
            { label: 'Customer & Part No.', value: `${f5.customerName} (${f5.customerPartNo})` },
            { label: 'Change Category', value: f5.changeCategoryType },
            { label: 'Implementation Date', value: f5.actualImplementationDate, mono: true },
            { label: 'Informed Functions', value: informed.join(', ') || 'None checked' },
            {
              label: 'Stock / Tooling Actions',
              value: [f5.actionsOnStockProduced, f5.actionsOnToolings].filter(Boolean).join(' · '),
            },
            {
              label: 'CFT Sign-Offs',
              value: (f5.signOffs || [])
                .filter((s) => s.name)
                .map((s) => `${s.name}${s.sign ? ` (${s.sign})` : ''}`)
                .join(', '),
            },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5 w-[32%]">Affected Area (Yes)</th>
                <th className="py-3.5 px-5 w-[24%]">Action / Comments</th>
                <th className="py-3.5 px-5 w-[16%]">Responsibility</th>
                <th className="py-3.5 px-5 w-[14%]">Reqd / Actual</th>
                <th className="py-3.5 px-5 w-[14%]">Doc No. / Rev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {activeItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-[#606770]">
                    No checklist items marked as affected (Yes).
                  </td>
                </tr>
              ) : (
                activeItems.map((it) => (
                  <tr key={it.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#111113]">{it.impactArea}</td>
                    <td className="py-3.5 px-5 text-[#52525B]">{it.actionComments || '—'}</td>
                    <td className="py-3.5 px-5 text-[#111113]">{it.responsibility || '—'}</td>
                    <td className="py-3.5 px-5 font-mono text-[#52525B]">
                      {[it.reqdDate, it.actualDate].filter(Boolean).join(' → ') || '—'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#52525B]">
                      {[it.docNo, it.curRev].filter(Boolean).join(' / ') || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (formKey === 'form4') {
    const f4 = record.form4;
    const activities = (f4.activities || []).filter(
      (a) =>
        a.plannedWeeks.some(Boolean) ||
        a.actualWeeks.some(Boolean) ||
        Boolean(a.remarks?.trim()) ||
        Boolean(a.applicability?.trim()),
    );
    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MKT-08</span>
            <h3 className="text-[15px] font-bold text-[#111113]">
              05 · Timing Plan (APQP Phase I) Summary
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#111113]">
            Go for Next Phase: {f4.goForNextPhase}
          </span>
        </div>

        <KeyValueGrid
          items={[
            { label: 'Project Name', value: f4.projectName },
            { label: 'Customer', value: f4.customer },
            { label: 'Product & Drawing No.', value: `${f4.productName} (${f4.drawingPartNo})` },
            { label: 'Prepared / Rev Date', value: `${f4.preparedDate} · Rev ${f4.revision}`, mono: true },
            { label: 'Go for Next Phase', value: f4.goForNextPhase },
            { label: 'Scheduled Activities', value: `${activities.length} active`, mono: true },
            { label: 'CFT Members', value: (f4.cftMembers || []).filter(Boolean).join(', ') },
            { label: 'Remarks', value: f4.remarks },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5 w-[18%]">APQP Phase</th>
                <th className="py-3.5 px-5 w-[32%]">Activity</th>
                <th className="py-3.5 px-5 w-[18%]">Planned</th>
                <th className="py-3.5 px-5 w-[18%]">Actual</th>
                <th className="py-3.5 px-5 w-[14%]">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-[#606770]">
                    No scheduled timing plan activities recorded.
                  </td>
                </tr>
              ) : (
                activities.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3.5 px-5 text-[#52525B]">{a.apqpPhase}</td>
                    <td className="py-3.5 px-5 font-semibold text-[#111113]">{a.activity}</td>
                    <td className="py-3.5 px-5 font-mono text-[#52525B]">
                      {formatWeeksSummary(a.plannedWeeks)}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#16A34A]">
                      {formatWeeksSummary(a.actualWeeks)}
                    </td>
                    <td className="py-3.5 px-5 text-[#52525B]">{a.remarks || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (formKey === 'form6') {
    const f6 = record.form6;
    const trials = [
      { name: 'PTR 1', data: f6.ptr1 },
      { name: 'PTR 2', data: f6.ptr2 },
      { name: 'PTR 3', data: f6.ptr3 },
    ];
    return (
      <div className="surface-card p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MRO-16</span>
            <h3 className="text-[15px] font-bold text-[#111113]">06 · PTR Initiation Summary</h3>
          </div>
        </div>

        <KeyValueGrid
          items={[
            { label: 'Customer', value: f6.customer },
            { label: 'Part Name & No.', value: f6.partNameNumber },
            { label: 'Revision & Date', value: `${f6.revNumber} · ${f6.date}`, mono: true },
            { label: 'Department / From', value: `${f6.department} (${f6.from})` },
            { label: 'Break Point Date', value: f6.breakPointDate, mono: true },
            { label: 'Invoice Details', value: f6.invoiceDetails },
            { label: 'Part / Box Identification', value: f6.identificationOnPartBoxTrolley },
            { label: 'CFT Comments', value: f6.cftComments },
          ]}
        />

        <div className="border border-[#E4E4E7] rounded-lg overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#52525B]">
                <th className="py-3.5 px-5">Trial</th>
                <th className="py-3.5 px-5">Required</th>
                <th className="py-3.5 px-5">Run Date</th>
                <th className="py-3.5 px-5">Qty</th>
                <th className="py-3.5 px-5">Sample Status</th>
                <th className="py-3.5 px-5">Action Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white">
              {trials.map((t) => (
                <tr key={t.name} className="hover:bg-[#FAFAFA] transition-colors">
                  <td className="py-3.5 px-5 font-bold text-[#111113]">{t.name}</td>
                  <td className="py-3.5 px-5">{t.data.required}</td>
                  <td className="py-3.5 px-5 font-mono">{t.data.productionRunDate || '—'}</td>
                  <td className="py-3.5 px-5 font-mono">{t.data.quantityProduced || '—'}</td>
                  <td className="py-3.5 px-5">
                    <StatusText status={t.data.sampleStatus} />
                  </td>
                  <td className="py-3.5 px-5 text-[#52525B]">{t.data.actionPlanComments || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const f7 = record.form7;
  return (
    <div className="surface-card p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
        <div>
          <span className="font-mono text-[11px] font-bold text-[#D97706]">QF/07/MRO-05</span>
          <h3 className="text-[15px] font-bold text-[#111113]">
            07 · PPAP Initiation &amp; Production Report Summary
          </h3>
        </div>
        <StatusText status={f7.submissionStatus} />
      </div>

      <KeyValueGrid
        items={[
          { label: 'Customer', value: f7.customer },
          { label: 'Part Name & No.', value: f7.partNameNumber },
          { label: 'First Production Run', value: f7.firstProductionRunDate, mono: true },
          { label: 'Quantity Produced', value: f7.quantityProduced, mono: true },
          { label: 'Cycle Time / Rate', value: f7.cycleTimeProductionRate },
          {
            label: 'PFD No. / Rev',
            value: [f7.pfdNumber, f7.pfdRevNo, f7.pfdDate].filter(Boolean).join(' · '),
            mono: true,
          },
          {
            label: 'Control Plan No. / Rev',
            value: [f7.controlPlanNumber, f7.controlPlanRevNo, f7.controlPlanDate]
              .filter(Boolean)
              .join(' · '),
            mono: true,
          },
          {
            label: 'PSW Approval / Dispatch',
            value: [f7.pswInternalApprovalDate, f7.productDispatchAuthBy]
              .filter(Boolean)
              .join(' · '),
            mono: true,
          },
        ]}
      />
    </div>
  );
}
