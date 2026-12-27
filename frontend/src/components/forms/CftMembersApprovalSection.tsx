import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Users } from 'lucide-react';
import type { CFTMemberSignature, ReviewerRecord } from '../../types/pcms';
import { Select } from '../ui/Select';

const DEFAULT_SLOT_DEPARTMENTS = [
  'Foundry',
  'Machine Shop',
  'Quality Assurance',
  'Engineering',
  'Maintenance',
  'Planning',
];

function groupReviewersByProcess(reviewers: ReviewerRecord[]) {
  const casting = reviewers.filter((r) => r.processArea === 'Casting process');
  const machining = reviewers.filter((r) => r.processArea === 'Machining process');
  return { casting, machining };
}

interface CftMembersApprovalSectionProps {
  signatures: CFTMemberSignature[];
  reviewers?: ReviewerRecord[];
  readOnly?: boolean;
  onChange: (next: CFTMemberSignature[]) => void;
  title?: string;
}

/**
 * Reusable 6-member CFT Meeting Sign-Off section for Forms 2 & 3.
 * Supports picking which 6 CFT members attended & approved from the 26 CFT Reviewers list,
 * then stamping CFT Member approval in one step before submitting to the CFT Leader.
 */
export function CftMembersApprovalSection({
  signatures,
  reviewers = [],
  readOnly = false,
  onChange,
  title = '6 CFT Members Meeting Approval (Name & Date)',
}: CftMembersApprovalSectionProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(today);
  const { casting, machining } = useMemo(() => groupReviewersByProcess(reviewers), [reviewers]);

  const normalizedSlots: CFTMemberSignature[] = useMemo(() => {
    return Array.from({ length: 6 }, (_, idx) => {
      const existing = signatures?.[idx];
      return {
        slot: existing?.slot ?? idx + 1,
        name: existing?.name || '',
        department: existing?.department || DEFAULT_SLOT_DEPARTMENTS[idx] || `Member ${idx + 1}`,
        signed: Boolean(existing?.signed && existing?.name),
        date: existing?.date || '',
      };
    });
  }, [signatures]);

  const selectedCount = normalizedSlots.filter((s) => s.name.trim() !== '').length;
  const approvedCount = normalizedSlots.filter((s) => s.signed && s.name.trim() !== '').length;
  const allSelectedApproved = selectedCount === 6 && approvedCount === 6;

  function updateSlot(slotIdx: number, patch: Partial<CFTMemberSignature>) {
    if (readOnly) return;
    const next = normalizedSlots.map((slot, idx) =>
      idx === slotIdx ? { ...slot, ...patch } : slot,
    );
    onChange(next);
  }

  function handleApproveAllCftMembers() {
    if (readOnly || selectedCount < 6) return;
    const next = normalizedSlots.map((slot) => ({
      ...slot,
      signed: Boolean(slot.name.trim()),
      date: slot.name.trim() ? meetingDate : '',
    }));
    onChange(next);
  }

  function isNamePickedElsewhere(name: string, currentIdx: number): boolean {
    const clean = name.trim().toLowerCase();
    if (!clean) return false;
    return normalizedSlots.some(
      (s, idx) => idx !== currentIdx && s.name.trim().toLowerCase() === clean,
    );
  }

  return (
    <div id="cft-members-approval-section" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#F28C00]" />
            <h4 className="text-xs font-bold text-[#222222] uppercase tracking-wider">
              {title}
            </h4>
          </div>
          <p className="text-xs text-[#606770]">
            {readOnly
              ? 'Recorded CFT meeting member approvals and dates.'
              : 'Select the 6 CFT Members present in the review meeting, then click Approve as CFT Members before submitting to the CFT Leader.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold tabular-nums ${
              allSelectedApproved
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
            }`}
          >
            {allSelectedApproved ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            <span>{approvedCount} / 6 Approved</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {normalizedSlots.map((sig, idx) => {
          const isApproved = Boolean(sig.signed && sig.name.trim());
          const hasLegacyCustomName =
            Boolean(sig.name.trim()) &&
            !reviewers.some((r) => r.name === sig.name);

          return (
            <div
              key={sig.slot}
              className={`p-4 rounded-lg border space-y-2.5 transition-colors ${
                isApproved
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : sig.name
                    ? 'bg-[#FFFBF5] border-[#FED7AA]'
                    : 'bg-[#F8F9FA] border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor={`cft-slot-select-${sig.slot}`}
                  className="font-bold text-[#222222]"
                >
                  {sig.slot}. {sig.department}
                </label>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                    isApproved
                      ? 'text-emerald-700'
                      : sig.name
                        ? 'text-[#B45309]'
                        : 'text-[#606770]'
                  }`}
                >
                  {isApproved ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                    </>
                  ) : sig.name ? (
                    <>
                      <Clock className="w-3.5 h-3.5" /> Selected
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" /> Pending
                    </>
                  )}
                </span>
              </div>

              {readOnly ? (
                <p className="text-xs font-semibold text-[#222222]">
                  {sig.name || 'Pending Approval'}
                </p>
              ) : (
                <Select
                  id={`cft-slot-select-${sig.slot}`}
                  aria-label={`Select CFT Member ${sig.slot} (${sig.department})`}
                  value={sig.name}
                  onChange={(e) => {
                    const chosenName = e.target.value;
                    updateSlot(idx, {
                      name: chosenName,
                      signed: false,
                      date: '',
                    });
                  }}
                  className="w-full h-9 px-2.5 text-xs border border-[#CBD5E1] rounded-md bg-white text-[#222222] focus:outline-none focus:border-[#F28C00]"
                >
                  <option value="">Select CFT Member {sig.slot}...</option>
                  {hasLegacyCustomName && (
                    <option value={sig.name}>{sig.name}</option>
                  )}
                  {casting.length > 0 && (
                    <optgroup label="Casting Process (CFT)">
                      {casting.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {machining.length > 0 && (
                    <optgroup label="Machining Process (CFT)">
                      {machining.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              )}

              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#606770]">
                <span>
                  {isApproved && sig.date
                    ? `Approved on ${sig.date}`
                    : sig.name
                      ? 'Click Approve as CFT Members'
                      : 'Select member from list'}
                </span>
                {!readOnly && sig.name && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSlot(idx, {
                        signed: !isApproved,
                        date: !isApproved ? meetingDate : '',
                      })
                    }
                    className="font-sans font-semibold text-[#D97706] hover:underline cursor-pointer"
                  >
                    {isApproved ? 'Unmark' : 'Approve'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!readOnly && (
        <div className="p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label htmlFor="cft-meeting-date" className="font-semibold text-[#222222]">
              CFT Meeting Date:
            </label>
            <input
              id="cft-meeting-date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-9 px-2.5 text-xs font-mono border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <span className="text-[#606770]">
              {selectedCount < 6
                ? `Select ${6 - selectedCount} more CFT member${6 - selectedCount === 1 ? '' : 's'} to record meeting approval.`
                : allSelectedApproved
                  ? 'All 6 CFT Members approved — ready to submit to CFT Leader.'
                  : 'All 6 CFT Members selected — click Approve as CFT Members.'}
            </span>
          </div>
          <button
            type="button"
            disabled={selectedCount < 6}
            onClick={handleApproveAllCftMembers}
            className="btn-primary shrink-0 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {allSelectedApproved
                ? 'CFT Members Approved (6/6)'
                : `Approve as CFT Members (${selectedCount}/6)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

interface CftTimingMembersApprovalProps {
  members: string[];
  approved?: boolean;
  approvedDate?: string;
  reviewers?: ReviewerRecord[];
  readOnly?: boolean;
  onChange: (members: string[], approved: boolean, approvedDate: string) => void;
}

/**
 * 6-member CFT Meeting Sign-Off selector for Form 4 (Timing Plan).
 */
export function CftTimingMembersApproval({
  members,
  approved = false,
  approvedDate = '',
  reviewers = [],
  readOnly = false,
  onChange,
}: CftTimingMembersApprovalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(approvedDate || today);
  const { casting, machining } = useMemo(() => groupReviewersByProcess(reviewers), [reviewers]);

  const slots = useMemo(
    () => Array.from({ length: 6 }, (_, i) => String(members?.[i] || '')),
    [members],
  );
  const selectedCount = slots.filter((m) => m.trim() !== '').length;
  const isApproved = Boolean(approved && selectedCount === 6);

  function updateMember(idx: number, value: string) {
    if (readOnly) return;
    const next = slots.map((m, i) => (i === idx ? value : m));
    onChange(next, false, '');
  }

  function isNamePickedElsewhere(name: string, currentIdx: number): boolean {
    const clean = name.trim().toLowerCase();
    if (!clean) return false;
    return slots.some((m, idx) => idx !== currentIdx && m.trim().toLowerCase() === clean);
  }

  return (
    <div id="cft-members-approval-section" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#F28C00]" />
          <span className="field-label !mb-0">
            CFT Members Meeting Sign-Off (1 – 6)
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold tabular-nums ${
            isApproved
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#606770]'
          }`}
        >
          {isApproved ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>CFT Approved (6/6){approvedDate ? ` · ${approvedDate}` : ''}</span>
            </>
          ) : (
            <>
              <Clock className="w-3.5 h-3.5" />
              <span>{selectedCount} / 6 Selected</span>
            </>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {slots.map((mem, idx) => {
          const hasLegacy =
            Boolean(mem.trim()) && !reviewers.some((r) => r.name === mem);
          return (
            <div key={idx} className="space-y-1">
              <label
                htmlFor={`timing-cft-member-${idx + 1}`}
                className="block text-[11px] font-semibold text-[#606770]"
              >
                CFT Member {idx + 1}
              </label>
              {readOnly ? (
                <div className="min-h-[38px] px-3 py-2 rounded-md border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-semibold text-[#222222] flex items-center">
                  {mem || '—'}
                </div>
              ) : (
                <Select
                  id={`timing-cft-member-${idx + 1}`}
                  aria-label={`CFT Member ${idx + 1}`}
                  value={mem}
                  onChange={(e) => updateMember(idx, e.target.value)}
                  className="field-input"
                >
                  <option value="">Select CFT Member {idx + 1}...</option>
                  {hasLegacy && <option value={mem}>{mem}</option>}
                  {casting.length > 0 && (
                    <optgroup label="Casting Process (CFT)">
                      {casting.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {machining.length > 0 && (
                    <optgroup label="Machining Process (CFT)">
                      {machining.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              )}
            </div>
          );
        })}
      </div>

      {!readOnly && (
        <div className="p-3.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label htmlFor="timing-cft-meeting-date" className="font-semibold text-[#222222]">
              Meeting Date:
            </label>
            <input
              id="timing-cft-meeting-date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-8 px-2.5 text-xs font-mono border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <span className="text-[#606770]">
              {selectedCount < 6
                ? `Select ${6 - selectedCount} more member(s) before CFT approval.`
                : isApproved
                  ? 'CFT Members approval recorded.'
                  : 'Click Approve as CFT Members to confirm.'}
            </span>
          </div>
          <button
            type="button"
            disabled={selectedCount < 6}
            onClick={() => onChange(slots, true, meetingDate)}
            className="btn-primary h-9 text-xs shrink-0 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isApproved ? 'CFT Members Approved (6/6)' : `Approve as CFT Members (${selectedCount}/6)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

interface CoreTeamThreeSlotProps {
  slots: Array<{ name: string; titleOrDate: string; signed: boolean }>;
  reviewers?: ReviewerRecord[];
  readOnly?: boolean;
  heading: string;
  slotLabelPrefix: string;
  onSelectSlot: (idx: number, name: string, reviewer?: ReviewerRecord) => void;
  onApproveAll: (date: string) => void;
}

/**
 * 3-slot Core Team CFT Member selector & approval action for Form 5 (Tracking) & Form 7 (PPAP).
 */
export function CoreTeamCftSelector({
  slots,
  reviewers = [],
  readOnly = false,
  heading,
  slotLabelPrefix,
  onSelectSlot,
  onApproveAll,
}: CoreTeamThreeSlotProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(today);
  const { casting, machining } = useMemo(() => groupReviewersByProcess(reviewers), [reviewers]);
  const selectedCount = slots.filter((s) => s.name.trim() !== '').length;
  const approvedCount = slots.filter((s) => s.signed && s.name.trim() !== '').length;

  function isNamePickedElsewhere(name: string, currentIdx: number): boolean {
    const clean = name.trim().toLowerCase();
    if (!clean) return false;
    return slots.some((s, idx) => idx !== currentIdx && s.name.trim().toLowerCase() === clean);
  }

  return (
    <div id="cft-members-approval-section" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#F28C00]" />
          <h5 className="text-xs font-bold text-[#606770] uppercase tracking-wider">{heading}</h5>
        </div>
        <span className="text-xs text-[#606770] tabular-nums">
          {approvedCount}/{slots.length} Approved
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {slots.map((s, idx) => {
          const hasLegacy = Boolean(s.name.trim()) && !reviewers.some((r) => r.name === s.name);
          return (
            <div
              key={idx}
              className={`p-3.5 rounded-md border space-y-2 ${
                s.signed
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : s.name
                    ? 'bg-[#FFFBF5] border-[#FED7AA]'
                    : 'bg-[#F8F9FA] border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor={`core-slot-${idx}`} className="font-semibold text-[#222222]">
                  {slotLabelPrefix} {idx + 1}
                </label>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    s.signed ? 'text-emerald-700' : s.name ? 'text-[#B45309]' : 'text-[#64748B]'
                  }`}
                >
                  {s.signed ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" /> {s.name ? 'Selected' : 'Pending'}
                    </>
                  )}
                </span>
              </div>

              {readOnly ? (
                <p className="text-xs font-medium text-[#222222]">
                  {s.name || 'Pending'}
                </p>
              ) : (
                <Select
                  id={`core-slot-${idx}`}
                  value={s.name}
                  onChange={(e) => {
                    const chosen = reviewers.find((r) => r.name === e.target.value);
                    onSelectSlot(idx, e.target.value, chosen);
                  }}
                  className="w-full h-8 px-2 text-xs border border-[#CBD5E1] rounded bg-white text-[#222222]"
                >
                  <option value="">Select CFT Member...</option>
                  {hasLegacy && <option value={s.name}>{s.name}</option>}
                  {casting.length > 0 && (
                    <optgroup label="Casting Process (CFT)">
                      {casting.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {machining.length > 0 && (
                    <optgroup label="Machining Process (CFT)">
                      {machining.map((rev) => (
                        <option
                          key={rev.id}
                          value={rev.name}
                          disabled={isNamePickedElsewhere(rev.name, idx)}
                        >
                          {rev.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              )}

              {s.titleOrDate && (
                <p className="text-[11px] text-[#606770] font-mono">{s.titleOrDate}</p>
              )}
            </div>
          );
        })}
      </div>

      {!readOnly && (
        <div className="p-3.5 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label htmlFor="core-cft-meeting-date" className="font-semibold text-[#222222]">
              CFT Approval Date:
            </label>
            <input
              id="core-cft-meeting-date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-8 px-2.5 text-xs font-mono border border-[#CBD5E1] rounded-md bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <span className="text-[#606770]">
              Select approving CFT members from the meeting, then click Approve as CFT Members.
            </span>
          </div>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => onApproveAll(meetingDate)}
            className="btn-primary h-9 text-xs shrink-0 disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Approve as CFT Members</span>
          </button>
        </div>
      )}
    </div>
  );
}
