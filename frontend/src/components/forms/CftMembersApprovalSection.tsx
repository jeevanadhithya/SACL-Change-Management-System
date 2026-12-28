import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, Clock, Plus, Search, Trash2, Users, X } from 'lucide-react';
import type { CFTMemberSignature, ReviewerRecord } from '../../types/pcms';
import { filterReviewersForProcess, resolveProcessScopeForChange } from '../../utils/workflow';

function getReviewerKey(rev: Pick<ReviewerRecord, 'name' | 'email'>): string {
  return `${rev.name.trim().toLowerCase()}|${rev.email.trim().toLowerCase()}`;
}

function getProcessScopeLabel(facility?: string, department?: string): string {
  const scope = resolveProcessScopeForChange(facility, department);
  if (scope === 'Casting') return 'Casting Process';
  if (scope === 'Machining') return 'Machining Process';
  return 'Casting & Machining';
}

interface CftMemberPickerModalProps {
  open: boolean;
  scopeLabel: string;
  reviewers: ReviewerRecord[];
  selectedKeys: Set<string>;
  onClose: (nextReviewers: ReviewerRecord[] | null) => void;
}

function CftMemberPickerModal({
  open,
  scopeLabel,
  reviewers,
  selectedKeys,
  onClose,
}: CftMemberPickerModalProps) {
  const [search, setSearch] = useState('');
  const [draftKeys, setDraftKeys] = useState<Set<string>>(() => new Set(selectedKeys));

  useEffect(() => {
    if (open) {
      setSearch('');
      setDraftKeys(new Set(selectedKeys));
    }
  }, [open, selectedKeys]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reviewers;
    return reviewers.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.processArea.toLowerCase().includes(q),
    );
  }, [reviewers, search]);

  const grouped = useMemo(() => {
    const casting = filtered.filter((r) => r.processArea === 'Casting process');
    const machining = filtered.filter((r) => r.processArea === 'Machining process');
    return { casting, machining };
  }, [filtered]);

  if (!open) return null;

  function toggleKey(key: string) {
    setDraftKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleDone() {
    const picked = reviewers.filter((r) => draftKeys.has(getReviewerKey(r)));
    onClose(picked);
  }

  function renderReviewerRow(rev: ReviewerRecord) {
    const key = getReviewerKey(rev);
    const checked = draftKeys.has(key);
    return (
      <label
        key={rev.id || key}
        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border cursor-pointer transition-colors ${
          checked
            ? 'bg-[#FFFBF5] border-[#F28C00]'
            : 'bg-white border-[#E5E7EB] hover:border-[#CBD5E1] hover:bg-[#FAFAFA]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggleKey(key)}
            className="w-4 h-4 accent-[#F28C00] cursor-pointer shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#111113] truncate">{rev.name}</p>
            <p className="text-[11px] font-mono text-[#606770] truncate">{rev.email}</p>
          </div>
        </div>
        {checked && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97706] shrink-0">
            <Check className="w-3.5 h-3.5" /> Selected
          </span>
        )}
      </label>
    );
  }

  const showBothGroups = grouped.casting.length > 0 && grouped.machining.length > 0;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Select CFT Members — ${scopeLabel}`}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={() => onClose(null)}
    >
      <div
        className="w-full max-w-xl bg-white rounded-xl border border-[#E5E7EB] shadow-xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#F8F9FA] border-b border-[#E5E7EB] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#111113]">
              Add CFT Members · {scopeLabel}
            </h3>
            <p className="text-xs text-[#606770] mt-0.5">
              Select responsible CFT reviewers for this process change.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close member picker"
            onClick={() => onClose(null)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#606770] hover:bg-[#E5E7EB]/60 hover:text-[#111113] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#E5E7EB]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#606770] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search CFT member name or email..."
              className="w-full h-8.5 pl-8.5 pr-3 text-xs rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#F28C00]"
            />
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#606770] text-center py-6">
              No CFT reviewers match &ldquo;{search}&rdquo;.
            </p>
          ) : showBothGroups ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#606770]">
                  Casting Process ({grouped.casting.length})
                </p>
                <div className="space-y-1.5">{grouped.casting.map(renderReviewerRow)}</div>
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#606770]">
                  Machining Process ({grouped.machining.length})
                </p>
                <div className="space-y-1.5">{grouped.machining.map(renderReviewerRow)}</div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">{filtered.map(renderReviewerRow)}</div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F8F9FA] border-t border-[#E5E7EB] flex items-center justify-between gap-3">
          <span className="text-xs text-[#606770] tabular-nums">
            {draftKeys.size} member{draftKeys.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onClose(null)}
              className="btn-secondary !h-8 !px-3 !text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="btn-primary !h-8 !px-4 !text-xs"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface CftMembersApprovalSectionProps {
  signatures: CFTMemberSignature[];
  reviewers?: ReviewerRecord[];
  facility?: string;
  department?: string;
  readOnly?: boolean;
  onChange: (next: CFTMemberSignature[]) => void;
  title?: string;
}

/**
 * Compact process-scoped CFT Members Sign-Off section for Forms 2 & 3.
 * Uses an "+ Add Member" picker filtered by Casting/Machining PDF reviewers.
 */
export function CftMembersApprovalSection({
  signatures,
  reviewers = [],
  facility,
  department,
  readOnly = false,
  onChange,
  title = 'CFT Members Approval',
}: CftMembersApprovalSectionProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(today);
  const [pickerOpen, setPickerOpen] = useState(false);

  const scopedReviewers = useMemo(
    () => filterReviewersForProcess(reviewers, facility, department),
    [reviewers, facility, department],
  );
  const scopeLabel = useMemo(
    () => getProcessScopeLabel(facility, department),
    [facility, department],
  );

  const activeMembers = useMemo(
    () =>
      (signatures || [])
        .filter((s) => Boolean(s?.name?.trim()))
        .map((s, idx) => ({
          slot: idx + 1,
          name: s.name.trim(),
          department: s.department || scopeLabel,
          signed: Boolean(s.signed),
          date: s.date || '',
        })),
    [signatures, scopeLabel],
  );

  const approvedCount = activeMembers.filter((m) => m.signed).length;
  const allApproved = activeMembers.length > 0 && approvedCount === activeMembers.length;

  const selectedKeys = useMemo(() => {
    const keys = new Set<string>();
    activeMembers.forEach((m) => {
      const matched =
        scopedReviewers.find(
          (r) =>
            r.name.toLowerCase() === m.name.toLowerCase() &&
            (!m.department || !m.department.includes('@') || r.email.toLowerCase() === m.department.toLowerCase()),
        ) || reviewers.find((r) => r.name.toLowerCase() === m.name.toLowerCase());
      if (matched) keys.add(getReviewerKey(matched));
    });
    return keys;
  }, [activeMembers, scopedReviewers, reviewers]);

  function handleModalClose(pickedReviewers: ReviewerRecord[] | null) {
    setPickerOpen(false);
    if (!pickedReviewers || readOnly) return;

    const existingByKey = new Map<string, CFTMemberSignature>();
    const existingByName = new Map<string, CFTMemberSignature>();
    activeMembers.forEach((m) => {
      existingByName.set(m.name.toLowerCase(), m);
      if (m.department?.includes('@')) {
        existingByKey.set(`${m.name.toLowerCase()}|${m.department.toLowerCase()}`, m);
      }
    });

    const next: CFTMemberSignature[] = pickedReviewers.map((rev, idx) => {
      const prev =
        existingByKey.get(getReviewerKey(rev)) || existingByName.get(rev.name.toLowerCase());
      return {
        slot: idx + 1,
        name: rev.name,
        department: rev.email,
        signed: prev ? Boolean(prev.signed) : false,
        date: prev ? prev.date || '' : '',
      };
    });
    onChange(next);
  }

  function handleToggleSingle(index: number) {
    if (readOnly) return;
    const next = activeMembers.map((m, idx) =>
      idx === index
        ? { ...m, signed: !m.signed, date: !m.signed ? meetingDate : '' }
        : m,
    );
    onChange(next);
  }

  function handleRemove(index: number) {
    if (readOnly) return;
    const next = activeMembers
      .filter((_, idx) => idx !== index)
      .map((m, idx) => ({ ...m, slot: idx + 1 }));
    onChange(next);
  }

  function handleApproveAll() {
    if (readOnly || activeMembers.length === 0) return;
    const next = activeMembers.map((m) => ({
      ...m,
      signed: true,
      date: m.date || meetingDate,
    }));
    onChange(next);
  }

  return (
    <div
      id="cft-members-approval-section"
      className="rounded-lg border border-[#E5E7EB] bg-white overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#F28C00] shrink-0" />
          <h4 className="text-xs font-bold text-[#222222] uppercase tracking-wider">{title}</h4>
          <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#606770]">
            {scopeLabel}
          </span>
          <span
            className={`text-xs font-semibold tabular-nums ${
              allApproved
                ? 'text-emerald-700'
                : activeMembers.length > 0
                  ? 'text-[#D97706]'
                  : 'text-[#606770]'
            }`}
          >
            {activeMembers.length === 0
              ? '· 0 Added'
              : `· ${approvedCount}/${activeMembers.length} Approved`}
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-3 shrink-0">
            <input
              id="cft-meeting-date"
              aria-label="CFT Meeting Date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-7 px-2 text-xs font-mono border border-[#D1D5DB] rounded bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] hover:underline cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </div>
        )}
      </div>

      <div className="p-3.5">
        {activeMembers.length === 0 ? (
          <p className="text-xs text-[#606770]">
            {readOnly
              ? 'No CFT members recorded.'
              : `No CFT members added yet. Click "+ Add Member" above to choose from ${scopeLabel} reviewers.`}
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeMembers.map((m, idx) => (
                <div
                  key={`${m.name}-${m.department}-${idx}`}
                  className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 transition-colors ${
                    m.signed
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-[#FFFBF5] border-[#FED7AA]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111113] truncate">{m.name}</p>
                    <p className="text-[11px] font-mono text-[#606770] truncate">
                      {m.department && m.department.includes('@') ? `${m.department} · ` : ''}
                      <span className={m.signed ? 'text-emerald-700 font-semibold' : 'text-[#B45309]'}>
                        {m.signed ? `Approved${m.date ? ` ${m.date}` : ''}` : 'Pending'}
                      </span>
                    </p>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSingle(idx)}
                        className={`text-[11px] font-semibold cursor-pointer px-1.5 py-0.5 rounded ${
                          m.signed
                            ? 'text-emerald-700 hover:bg-emerald-100'
                            : 'text-[#D97706] hover:bg-[#FFF7ED]'
                        }`}
                      >
                        {m.signed ? 'Approved' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${m.name}`}
                        onClick={() => handleRemove(idx)}
                        className="p-1 rounded text-[#94A3B8] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {!readOnly && !allApproved && (
              <div className="pt-2.5 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#606770]">
                  Click Approve on each member or approve all {activeMembers.length} added member
                  {activeMembers.length === 1 ? '' : 's'} together.
                </span>
                <button
                  type="button"
                  onClick={handleApproveAll}
                  className="btn-primary !h-8 !px-3 !text-xs shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve as CFT Members ({activeMembers.length})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <CftMemberPickerModal
        open={pickerOpen && !readOnly}
        scopeLabel={scopeLabel}
        reviewers={scopedReviewers}
        selectedKeys={selectedKeys}
        onClose={handleModalClose}
      />
    </div>
  );
}

interface CftTimingMembersApprovalProps {
  members: string[];
  approved?: boolean;
  approvedDate?: string;
  reviewers?: ReviewerRecord[];
  facility?: string;
  department?: string;
  readOnly?: boolean;
  onChange: (members: string[], approved: boolean, approvedDate: string) => void;
}

/**
 * Compact "+ Add Member" CFT Meeting Sign-Off selector for Form 4 (Timing Plan).
 */
export function CftTimingMembersApproval({
  members,
  approved = false,
  approvedDate = '',
  reviewers = [],
  facility,
  department,
  readOnly = false,
  onChange,
}: CftTimingMembersApprovalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(approvedDate || today);
  const [pickerOpen, setPickerOpen] = useState(false);

  const scopedReviewers = useMemo(
    () => filterReviewersForProcess(reviewers, facility, department),
    [reviewers, facility, department],
  );
  const scopeLabel = useMemo(
    () => getProcessScopeLabel(facility, department),
    [facility, department],
  );

  const activeNames = useMemo(
    () => (members || []).map((m) => String(m || '').trim()).filter(Boolean),
    [members],
  );
  const isApproved = Boolean(approved && activeNames.length >= 1);

  const selectedKeys = useMemo(() => {
    const keys = new Set<string>();
    activeNames.forEach((name) => {
      const matched =
        scopedReviewers.find((r) => r.name.toLowerCase() === name.toLowerCase()) ||
        reviewers.find((r) => r.name.toLowerCase() === name.toLowerCase());
      if (matched) keys.add(getReviewerKey(matched));
    });
    return keys;
  }, [activeNames, scopedReviewers, reviewers]);

  function toStoredArray(names: string[]): string[] {
    return Array.from({ length: Math.max(6, names.length) }, (_, idx) => names[idx] || '');
  }

  function handleModalClose(picked: ReviewerRecord[] | null) {
    setPickerOpen(false);
    if (!picked || readOnly) return;
    const names = picked.map((r) => r.name);
    onChange(toStoredArray(names), false, '');
  }

  function handleRemove(index: number) {
    if (readOnly) return;
    const next = activeNames.filter((_, idx) => idx !== index);
    onChange(toStoredArray(next), next.length > 0 ? isApproved : false, next.length > 0 ? approvedDate : '');
  }

  return (
    <div
      id="cft-members-approval-section"
      className="rounded-lg border border-[#E5E7EB] bg-white overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#F28C00] shrink-0" />
          <span className="text-xs font-bold text-[#222222] uppercase tracking-wider">
            CFT Members Approval
          </span>
          <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#606770]">
            {scopeLabel}
          </span>
          <span
            className={`text-xs font-semibold tabular-nums ${
              isApproved ? 'text-emerald-700' : activeNames.length > 0 ? 'text-[#D97706]' : 'text-[#606770]'
            }`}
          >
            {activeNames.length === 0
              ? '· 0 Added'
              : isApproved
                ? `· Approved (${activeNames.length})${approvedDate ? ` · ${approvedDate}` : ''}`
                : `· ${activeNames.length} Pending`}
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-3 shrink-0">
            <input
              id="timing-cft-meeting-date"
              aria-label="CFT Meeting Date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-7 px-2 text-xs font-mono border border-[#D1D5DB] rounded bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] hover:underline cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </div>
        )}
      </div>

      <div className="p-3.5">
        {activeNames.length === 0 ? (
          <p className="text-xs text-[#606770]">
            {readOnly
              ? 'No CFT members recorded.'
              : `No CFT members added yet. Click "+ Add Member" above to choose from ${scopeLabel} reviewers.`}
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeNames.map((name, idx) => {
                const matched =
                  scopedReviewers.find((r) => r.name === name) ||
                  reviewers.find((r) => r.name === name);
                return (
                  <div
                    key={`${name}-${idx}`}
                    className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 ${
                      isApproved
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-[#FFFBF5] border-[#FED7AA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111113] truncate">{name}</p>
                      <p className="text-[11px] font-mono text-[#606770] truncate">
                        {matched?.email ? `${matched.email} · ` : ''}
                        <span className={isApproved ? 'text-emerald-700 font-semibold' : 'text-[#B45309]'}>
                          {isApproved ? `Approved ${approvedDate || ''}` : 'Pending'}
                        </span>
                      </p>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label={`Remove ${name}`}
                        onClick={() => handleRemove(idx)}
                        className="p-1 rounded text-[#94A3B8] hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!readOnly && !isApproved && (
              <div className="pt-2.5 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#606770]">
                  Approve added CFT members to unlock submission to CFT Leader.
                </span>
                <button
                  type="button"
                  onClick={() => onChange(toStoredArray(activeNames), true, meetingDate)}
                  className="btn-primary !h-8 !px-3 !text-xs shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve as CFT Members ({activeNames.length})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <CftMemberPickerModal
        open={pickerOpen && !readOnly}
        scopeLabel={scopeLabel}
        reviewers={scopedReviewers}
        selectedKeys={selectedKeys}
        onClose={handleModalClose}
      />
    </div>
  );
}

export interface CoreTeamSlotInput {
  name: string;
  titleOrDate: string;
  signed: boolean;
}

interface CoreTeamThreeSlotProps {
  slots: CoreTeamSlotInput[];
  reviewers?: ReviewerRecord[];
  facility?: string;
  department?: string;
  readOnly?: boolean;
  heading: string;
  onReplaceSlots: (nextReviewers: ReviewerRecord[], date: string) => void;
  onRemoveSlot: (idx: number) => void;
  onApproveAll: (date: string) => void;
}

/**
 * Compact "+ Add Member" Core Team CFT Member selector & approval action for Form 5 & Form 7.
 */
export function CoreTeamCftSelector({
  slots,
  reviewers = [],
  facility,
  department,
  readOnly = false,
  heading,
  onReplaceSlots,
  onRemoveSlot,
  onApproveAll,
}: CoreTeamThreeSlotProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [meetingDate, setMeetingDate] = useState<string>(today);
  const [pickerOpen, setPickerOpen] = useState(false);

  const scopedReviewers = useMemo(
    () => filterReviewersForProcess(reviewers, facility, department),
    [reviewers, facility, department],
  );
  const scopeLabel = useMemo(
    () => getProcessScopeLabel(facility, department),
    [facility, department],
  );

  const activeSlots = useMemo(
    () =>
      (slots || [])
        .map((s, originalIdx) => ({ ...s, originalIdx }))
        .filter((s) => Boolean(s.name?.trim())),
    [slots],
  );
  const approvedCount = activeSlots.filter((s) => s.signed).length;
  const allApproved = activeSlots.length > 0 && approvedCount === activeSlots.length;

  const selectedKeys = useMemo(() => {
    const keys = new Set<string>();
    activeSlots.forEach((s) => {
      const matched =
        scopedReviewers.find((r) => r.name.toLowerCase() === s.name.trim().toLowerCase()) ||
        reviewers.find((r) => r.name.toLowerCase() === s.name.trim().toLowerCase());
      if (matched) keys.add(getReviewerKey(matched));
    });
    return keys;
  }, [activeSlots, scopedReviewers, reviewers]);

  function handleModalClose(picked: ReviewerRecord[] | null) {
    setPickerOpen(false);
    if (!picked || readOnly) return;
    onReplaceSlots(picked, meetingDate);
  }

  return (
    <div
      id="cft-members-approval-section"
      className="rounded-lg border border-[#E5E7EB] bg-white overflow-hidden"
    >
      <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#F28C00] shrink-0" />
          <h5 className="text-xs font-bold text-[#222222] uppercase tracking-wider">{heading}</h5>
          <span className="px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#606770]">
            {scopeLabel}
          </span>
          <span
            className={`text-xs font-semibold tabular-nums ${
              allApproved
                ? 'text-emerald-700'
                : activeSlots.length > 0
                  ? 'text-[#D97706]'
                  : 'text-[#606770]'
            }`}
          >
            {activeSlots.length === 0
              ? '· 0 Added'
              : `· ${approvedCount}/${activeSlots.length} Approved`}
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-3 shrink-0">
            <input
              id="core-cft-meeting-date"
              aria-label="CFT Approval Date"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value || today)}
              className="h-7 px-2 text-xs font-mono border border-[#D1D5DB] rounded bg-white focus:outline-none focus:border-[#F28C00]"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] hover:underline cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </div>
        )}
      </div>

      <div className="p-3.5">
        {activeSlots.length === 0 ? (
          <p className="text-xs text-[#606770]">
            {readOnly
              ? 'No CFT members recorded.'
              : `No CFT members added yet. Click "+ Add Member" above to choose from ${scopeLabel} reviewers.`}
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeSlots.map((s) => {
                const matched =
                  scopedReviewers.find((r) => r.name.toLowerCase() === s.name.trim().toLowerCase()) ||
                  reviewers.find((r) => r.name.toLowerCase() === s.name.trim().toLowerCase());
                return (
                  <div
                    key={`${s.name}-${s.originalIdx}`}
                    className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 ${
                      s.signed
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-[#FFFBF5] border-[#FED7AA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111113] truncate">{s.name}</p>
                      <p className="text-[11px] font-mono text-[#606770] truncate">
                        {matched?.email &&
                        !(s.titleOrDate || '').toLowerCase().includes(matched.email.toLowerCase())
                          ? `${matched.email} · `
                          : ''}
                        {s.signed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> {s.titleOrDate || 'Approved'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#B45309]">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </p>
                    </div>

                    {!readOnly && (
                      <button
                        type="button"
                        aria-label={`Remove ${s.name}`}
                        onClick={() => onRemoveSlot(s.originalIdx)}
                        className="p-1 rounded text-[#94A3B8] hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!readOnly && !allApproved && (
              <div className="pt-2.5 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#606770]">
                  Click Approve as CFT Members to stamp added reviewers.
                </span>
                <button
                  type="button"
                  onClick={() => onApproveAll(meetingDate)}
                  className="btn-primary !h-8 !px-3 !text-xs shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve as CFT Members ({activeSlots.length})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <CftMemberPickerModal
        open={pickerOpen && !readOnly}
        scopeLabel={scopeLabel}
        reviewers={scopedReviewers}
        selectedKeys={selectedKeys}
        onClose={handleModalClose}
      />
    </div>
  );
}
