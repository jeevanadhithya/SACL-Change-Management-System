import React, { useEffect, useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { UserAccount } from '../types/pcms';
import { notifyError, notifySuccess } from '../utils/notify';
import { PageHeader } from './ui/PageHeader';
import { Select } from './ui/Select';
import { RoleDisplayLabel } from './ui/StatusBadge';

interface ProfilePageProps {
  user: UserAccount;
  onUpdateProfile: (payload: {
    name: string;
    email: string;
    phone: string;
    department: string;
    title: string;
    facility: UserAccount['facility'];
    plantLocation: string;
    bio: string;
    avatarInitials: string;
    emailNotifications: boolean;
    inAppNotifications: boolean;
  }) => Promise<UserAccount>;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
}

const FACILITIES: Array<UserAccount['facility']> = [
  'Machine Shop',
  'Foundry',
  'Quality',
  'Corporate',
];

function computeInitials(name: string, custom?: string): string {
  const cleanedCustom = (custom || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3);
  if (cleanedCustom) return cleanedCustom;
  const parts = (name || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfilePage({ user, onUpdateProfile, onChangePassword }: ProfilePageProps) {
  const isAdmin = user.role === 'ADMIN';
  const isCompany = user.role === 'COMPANY';
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone || '');
  const [title, setTitle] = useState(user.title);
  const [department, setDepartment] = useState(user.department);
  const [facility, setFacility] = useState<UserAccount['facility']>(user.facility);
  const [plantLocation, setPlantLocation] = useState(user.plantLocation || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatarInitials, setAvatarInitials] = useState(
    user.avatarInitials || computeInitials(user.name),
  );
  const [emailNotifications, setEmailNotifications] = useState(user.emailNotifications ?? true);
  const [inAppNotifications, setInAppNotifications] = useState(user.inAppNotifications ?? true);

  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone || '');
    setTitle(user.title);
    setDepartment(user.department);
    setFacility(user.facility);
    setPlantLocation(user.plantLocation || '');
    setBio(user.bio || '');
    setAvatarInitials(user.avatarInitials || computeInitials(user.name));
    setEmailNotifications(user.emailNotifications ?? true);
    setInAppNotifications(user.inAppNotifications ?? true);
    setProfileErrors({});
  }, [user]);

  const previewInitials = computeInitials(name, avatarInitials);

  function clearProfileError(field: string) {
    setProfileErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleResetForm() {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone || '');
    setTitle(user.title);
    setDepartment(user.department);
    setFacility(user.facility);
    setPlantLocation(user.plantLocation || '');
    setBio(user.bio || '');
    setAvatarInitials(user.avatarInitials || computeInitials(user.name));
    setEmailNotifications(user.emailNotifications ?? true);
    setInAppNotifications(user.inAppNotifications ?? true);
    setProfileErrors({});
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();

    const errs: Record<string, string> = {};
    if (name.trim().length < 2) {
      errs.name = isCompany ? 'Enter a valid customer name.' : 'Enter a valid full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Enter a valid email address.';
    if (!title.trim()) {
      errs.title = isCompany ? 'Portal scope / title is required.' : 'Job title is required.';
    }
    if (!department.trim()) {
      errs.department = isCompany ? 'Division / unit is required.' : 'Department is required.';
    }

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      notifyError('Check highlighted required fields.');
      return;
    }

    setProfileSaving(true);
    try {
      await onUpdateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        department: department.trim(),
        title: title.trim(),
        facility,
        plantLocation: plantLocation.trim(),
        bio: bio.trim(),
        avatarInitials: avatarInitials
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 3),
        emailNotifications,
        inAppNotifications,
      });
      notifySuccess('Profile updated.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();

    if (!currentPassword.trim()) {
      notifyError('Enter current password.');
      return;
    }
    if (newPassword.trim().length < 4) {
      notifyError('Password min 4 characters.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      notifyError('Passwords do not match.');
      return;
    }
    if (newPassword.trim() === currentPassword.trim()) {
      notifyError('Choose a different password.');
      return;
    }

    if (!isAdmin || !onChangePassword) {
      notifyError('Admin access required.');
      return;
    }

    setPasswordSaving(true);
    try {
      await onChangePassword(currentPassword.trim(), newPassword.trim());
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notifySuccess('Password updated.');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setPasswordSaving(false);
    }
  }

  const formattedUpdatedAt = user.updatedAt
    ? new Date(user.updatedAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not updated yet';

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCompany ? 'Customer Profile' : 'Account Profile'}
        subtitle={
          isCompany
            ? 'Manage your customer portal identity, facility scope, and notification preferences'
            : 'Manage your Sakthi Auto MCMS display identity, plant details, and portal preferences'
        }
      />

      {/* Top Profile Identity Header */}
      <section className="surface-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div
              aria-label="Profile initials preview"
              className="w-16 h-16 rounded-xl bg-[#171717] text-[#F28C00] flex items-center justify-center text-xl font-extrabold tracking-wide shrink-0 font-mono"
            >
              {previewInitials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#606770]">
                <span className="font-mono font-bold text-[#D97706]">
                  {user.username || user.employeeId}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#222222]">{RoleDisplayLabel(user.role)}</span>
                <span aria-hidden="true">·</span>
                <span>{user.facility}</span>
                {user.companyCode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-[#222222]">
                      {user.companyCode}
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-xl leading-7 font-extrabold text-[#222222] mt-1 truncate">
                {name || user.name}
              </h3>
              <p className="text-xs text-[#606770] mt-0.5 truncate">
                {title || user.title} — {department || user.department}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-2 text-xs text-[#606770]">
                <span className="inline-flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#606770]" />
                  <span>{email || user.email}</span>
                </span>
                {phone && (
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <Phone className="w-4 h-4 text-[#606770]" />
                    <span>{phone}</span>
                  </span>
                )}
                {plantLocation && (
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#606770]" />
                    <span>{plantLocation}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap md:flex-col md:items-end gap-x-6 gap-y-2 pt-4 md:pt-0 border-t md:border-t-0 border-[#E5E7EB] shrink-0 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#606770]">Account Status:</span>
              <span className="font-bold text-[#16A34A]">
                {user.active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#606770]">Last Updated:</span>
              <span className="font-mono tabular-nums text-[#222222]">{formattedUpdatedAt}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Customization Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 surface-card overflow-hidden">
          <div className="surface-header flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0">
                {isCompany ? <Building2 className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#222222]">
                  {isCompany ? 'Customer Profile Details' : 'Personal & Work Profile'}
                </h3>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-full-name" className="field-label">
                  {isCompany ? 'Customer Name *' : 'Full Name *'}
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  aria-invalid={Boolean(profileErrors.name)}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearProfileError('name');
                  }}
                  placeholder={isCompany ? 'Enter customer name' : 'Enter your full name'}
                  className={`field-input ${profileErrors.name ? 'border-[#DC2626]' : ''}`}
                />
                {profileErrors.name && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {profileErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="profile-email" className="field-label">
                  {isCompany ? 'Customer Contact Email *' : 'Work Email Address *'}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  aria-invalid={Boolean(profileErrors.email)}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearProfileError('email');
                  }}
                  placeholder={isCompany ? 'sqa@company.com' : 'name@sakthiauto.com'}
                  className={`field-input ${profileErrors.email ? 'border-[#DC2626]' : ''}`}
                />
                {profileErrors.email && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {profileErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="profile-phone" className="field-label">
                  {isCompany ? 'Customer Phone / Contact' : 'Phone / Mobile Number'}
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98422 00000"
                  className="field-input font-mono tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="profile-initials" className="field-label">
                  {isCompany
                    ? 'Customer Monogram Initials (up to 3 chars)'
                    : 'Avatar Monogram Initials (up to 3 chars)'}
                </label>
                <input
                  id="profile-initials"
                  type="text"
                  maxLength={3}
                  value={avatarInitials}
                  onChange={(e) =>
                    setAvatarInitials(
                      e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3),
                    )
                  }
                  placeholder={isCompany ? 'e.g., AL' : 'e.g., RK'}
                  className="field-input font-mono uppercase"
                />
              </div>

              <div>
                <label htmlFor="profile-title" className="field-label">
                  {isCompany ? 'Portal Scope / Title *' : 'Designation / Job Title *'}
                </label>
                <input
                  id="profile-title"
                  type="text"
                  aria-invalid={Boolean(profileErrors.title)}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearProfileError('title');
                  }}
                  placeholder={
                    isCompany
                      ? 'e.g., Commercial Vehicles — Customer Portal'
                      : 'e.g., Senior Process Engineer'
                  }
                  className={`field-input ${profileErrors.title ? 'border-[#DC2626]' : ''}`}
                />
                {profileErrors.title && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {profileErrors.title}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="profile-department" className="field-label">
                  {isCompany ? 'Division / Unit *' : 'Department *'}
                </label>
                <input
                  id="profile-department"
                  type="text"
                  aria-invalid={Boolean(profileErrors.department)}
                  value={department}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    clearProfileError('department');
                  }}
                  placeholder={isCompany ? 'e.g., Commercial Vehicles Division' : 'e.g., Machine Shop'}
                  className={`field-input ${profileErrors.department ? 'border-[#DC2626]' : ''}`}
                />
                {profileErrors.department && (
                  <p role="alert" className="text-[11px] font-medium text-[#DC2626] mt-1">
                    {profileErrors.department}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="profile-facility" className="field-label">
                  {isCompany ? 'Supplied Facility Scope' : 'Primary Facility'}
                </label>
                <Select
                  id="profile-facility"
                  value={facility}
                  onChange={(e) => setFacility(e.target.value as UserAccount['facility'])}
                  className="field-input"
                >
                  {FACILITIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label htmlFor="profile-location" className="field-label">
                  {isCompany ? 'Customer Location / Plant' : 'Plant / Office Location'}
                </label>
                <input
                  id="profile-location"
                  type="text"
                  value={plantLocation}
                  onChange={(e) => setPlantLocation(e.target.value)}
                  placeholder={
                    isCompany ? 'e.g., Ennore / Hosur, Tamil Nadu' : 'e.g., Pollachi Machine Shop Unit I, TN'
                  }
                  className="field-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-bio" className="field-label">
                {isCompany ? 'Customer Notes & Supply Scope' : 'Role Scope & Engineering Notes'}
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={
                  isCompany
                    ? 'Describe supplied product lines, quality expectations, or portal coordination notes...'
                    : 'Describe your manufacturing area, CFT responsibilities, or approval scope...'
                }
                className="field-textarea resize-none"
              />
              <p className="text-[11px] text-[#606770] mt-2 text-right font-mono tabular-nums">
                {bio.length} / 500
              </p>
            </div>

            <div className="pt-6 border-t border-[#E5E7EB] space-y-4">
              <p className="text-xs font-bold text-[#222222]">Notification Preferences</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label
                  htmlFor="pref-email-notif"
                  className="flex items-start gap-4 p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] cursor-pointer hover:border-[#D1D5DB] transition-colors"
                >
                  <input
                    id="pref-email-notif"
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                    className="mt-1 accent-[#F28C00] w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="block text-xs font-bold text-[#222222]">
                      Email Notifications
                    </span>
                    <span className="block text-[11px] text-[#606770] mt-1 leading-4">
                      Receive email alerts for change request updates and approvals.
                    </span>
                  </div>
                </label>

                <label
                  htmlFor="pref-inapp-notif"
                  className="flex items-start gap-4 p-4 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] cursor-pointer hover:border-[#D1D5DB] transition-colors"
                >
                  <input
                    id="pref-inapp-notif"
                    type="checkbox"
                    checked={inAppNotifications}
                    onChange={(e) => setInAppNotifications(e.target.checked)}
                    className="mt-1 accent-[#F28C00] w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="block text-xs font-bold text-[#222222]">
                      In-App Notifications
                    </span>
                    <span className="block text-[11px] text-[#606770] mt-1 leading-4">
                      Receive portal notifications for workflow updates.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="pt-6 border-t border-[#E5E7EB] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleResetForm}
                disabled={profileSaving}
                className="btn-secondary"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Changes</span>
              </button>
              <button type="submit" disabled={profileSaving} className="btn-primary">
                <Save className="w-4 h-4" />
                <span>{profileSaving ? 'Saving Profile...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </form>
        </section>

        <div className="space-y-6">
          {isAdmin && onChangePassword && (
            <section className="surface-card overflow-hidden">
              <div className="surface-header flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#F28C00] shrink-0" />
                  <h3 className="text-sm font-bold text-[#222222]">Change My Password</h3>
                </div>
                <button
                  type="button"
                  aria-label={showPasswords ? 'Hide password fields' : 'Show password fields'}
                  onClick={() => setShowPasswords((v) => !v)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#606770] hover:text-[#222222] hover:bg-[#F5F6F7] cursor-pointer shrink-0"
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="p-6 space-y-4">
                <div>
                  <label htmlFor="profile-current-password" className="field-label">
                    Current Password *
                  </label>
                  <input
                    id="profile-current-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="profile-new-password" className="field-label">
                    New Password * (min 4 chars)
                  </label>
                  <input
                    id="profile-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="profile-confirm-password" className="field-label">
                    Confirm New Password *
                  </label>
                  <input
                    id="profile-confirm-password"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="field-input"
                  />
                </div>

                <button type="submit" disabled={passwordSaving} className="w-full btn-dark">
                  <KeyRound className="w-4 h-4" />
                  <span>{passwordSaving ? 'Updating Password...' : 'Update Password'}</span>
                </button>
              </form>
            </section>
          )}

          <section className="surface-card overflow-hidden">
            <div className="surface-header flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#F28C00] shrink-0" />
              <h3 className="text-sm font-bold text-[#222222]">Account Access Scope</h3>
            </div>
            <dl className="divide-y divide-[#E5E7EB] text-xs">
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <dt className="text-[#606770]">
                  {isCompany ? 'Customer Login ID' : 'Employee ID'}
                </dt>
                <dd className="font-mono font-bold text-[#222222]">{user.employeeId}</dd>
              </div>
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <dt className="text-[#606770]">Login Username</dt>
                <dd className="font-mono font-semibold text-[#222222]">
                  {user.username || user.employeeId}
                </dd>
              </div>
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <dt className="text-[#606770]">Role</dt>
                <dd className="font-bold text-[#D97706]">{RoleDisplayLabel(user.role)}</dd>
              </div>
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <dt className="text-[#606770]">Password Access</dt>
                <dd className={`font-semibold ${isAdmin ? 'text-[#16A34A]' : 'text-[#606770]'}`}>
                  {isAdmin ? 'Administrator Enabled' : 'Administrator Only'}
                </dd>
              </div>
              <div className="px-6 py-4 flex items-center justify-between gap-4">
                <dt className="text-[#606770] inline-flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#606770]" />
                  <span>{user.role === 'COMPANY' ? 'Customer' : 'Organization'}</span>
                </dt>
                <dd className="font-semibold text-[#222222] text-right truncate max-w-[180px]">
                  {user.companyName || 'Sakthi Auto Component Limited'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
