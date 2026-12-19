import React from 'react';
import type { StageStatus } from '../../types/pcms';

export function getStatusColor(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'Approved':
    case 'Closed':
    case 'FEASIBLE':
    case 'Feasible':
    case 'OK':
    case 'Acceptable':
    case 'Yes':
      return 'text-[#16A34A]';
    case 'IN_PROGRESS':
    case 'In Review':
    case 'In Implementation':
      return 'text-[#2563EB]';
    case 'Critical':
    case 'HIGH':
    case 'H':
    case 'REJECTED':
    case 'Rejected':
    case 'NOT FEASIBLE':
    case 'Not Feasible':
    case 'Not OK':
    case 'Not Acceptable':
      return 'text-[#DC2626]';
    case 'RETURNED':
    case 'Returned':
    case 'High':
    case 'MEDIUM':
    case 'M':
      return 'text-[#D97706]';
    default:
      return 'text-[#606770]';
  }
}

export function StatusText({ status }: { status: StageStatus | string }) {
  const label =
    status === 'IN_PROGRESS'
      ? 'In Progress'
      : status === 'COMPLETED'
      ? 'Completed'
      : status === 'PENDING'
      ? 'Pending'
      : status === 'REJECTED'
      ? 'Rejected'
      : status === 'RETURNED'
      ? 'Returned'
      : status;

  return (
    <span className={`font-semibold text-xs whitespace-nowrap ${getStatusColor(status)}`}>
      {label}
    </span>
  );
}

export function RoleDisplayLabel(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'Administrator';
    case 'HOF':
      return 'Head of Foundry (HOF)';
    case 'COF':
      return 'Chief of Facility (COF)';
    case 'HOD':
      return 'Head of Department (HOD)';
    case 'EMPLOYEE':
      return 'Initiator (Process Owner)';
    case 'COMPANY':
    case 'COMPANY_USER':
      return 'Company';
    case 'CFT':
      return 'Reviewer (CFT Team)';
    case 'CFT_LEADER':
      return 'Approver (CFT Leader)';
    case 'PLANT_HEAD':
      return 'Authoriser (Plant Head)';
    default:
      return role;
  }
}
