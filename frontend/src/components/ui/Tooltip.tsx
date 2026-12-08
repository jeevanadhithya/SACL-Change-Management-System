import React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as HoverCardPrimitive from '@radix-ui/react-hover-card';
import { Bell, Clock, FileText, Users } from 'lucide-react';
import type { NotificationItem } from '../../types/pcms';
import { RoleDisplayLabel } from './StatusBadge';

export function AppTooltipProvider({ children }: { children: React.ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={180} skipDelayDuration={100}>
      {children}
    </TooltipPrimitive.Provider>
  );
}

export interface AppTooltipProps {
  content: React.ReactNode;
  description?: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  disabled?: boolean;
  children: React.ReactElement;
}

export function AppTooltip({
  content,
  description,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  disabled = false,
  children,
}: AppTooltipProps) {
  if (disabled || !content) {
    return children;
  }

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={12}
          className="z-[100] max-w-[260px] rounded-md bg-[#121417] px-2.5 py-1.5 text-xs text-white shadow-lg border border-white/10 select-none pointer-events-none leading-snug"
        >
          <div className="font-semibold text-white">{content}</div>
          {description && (
            <div className="mt-0.5 text-[11px] font-normal text-neutral-300 leading-4">
              {description}
            </div>
          )}
          <TooltipPrimitive.Arrow className="fill-[#121417]" width={10} height={5} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export interface NotificationHoverCardProps {
  notification: NotificationItem;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  children: React.ReactElement;
}

export function NotificationHoverCard({
  notification,
  side = 'left',
  align = 'start',
  children,
}: NotificationHoverCardProps) {
  const formattedTime = (() => {
    try {
      return new Date(notification.createdAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return notification.createdAt;
    }
  })();

  const recipientLabels =
    notification.targetRoles && notification.targetRoles.length > 0
      ? notification.targetRoles.map((r) => RoleDisplayLabel(r)).join(', ')
      : 'All Stakeholders';

  return (
    <HoverCardPrimitive.Root openDelay={160} closeDelay={100}>
      <HoverCardPrimitive.Trigger asChild>{children}</HoverCardPrimitive.Trigger>
      <HoverCardPrimitive.Portal>
        <HoverCardPrimitive.Content
          side={side}
          align={align}
          sideOffset={10}
          collisionPadding={16}
          className="z-[110] w-[340px] max-w-[calc(100vw-2rem)] rounded-lg bg-white border border-[#D4D8E0] shadow-xl p-4 text-left"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#EAECF0]">
            <div className="flex items-center gap-2 min-w-0">
              <Bell
                className={`w-3.5 h-3.5 shrink-0 ${
                  notification.read ? 'text-[#8A94A6]' : 'text-[#F28C00]'
                }`}
              />
              <span className="text-[11px] font-bold text-[#D97700] uppercase tracking-wide">
                {notification.type}
              </span>
            </div>
            <span
              className={`text-[10px] font-bold uppercase shrink-0 ${
                notification.read ? 'text-[#8A94A6]' : 'text-[#D97700]'
              }`}
            >
              {notification.read ? 'Read' : 'Unread'}
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <p className="text-xs font-bold text-[#111318] leading-5 break-words">
              {notification.title}
            </p>
            <p className="text-xs text-[#344054] leading-5 break-words whitespace-pre-wrap">
              {notification.message}
            </p>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#EAECF0] space-y-1.5 text-[11px] text-[#5C6470]">
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-[#F28C00] shrink-0" />
              <span className="font-mono font-semibold text-[#111318]">{notification.pcrfNo}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#8A94A6] shrink-0" />
              <span className="tabular-nums">{formattedTime}</span>
            </div>
            <div className="flex items-start gap-2">
              <Users className="w-3.5 h-3.5 text-[#8A94A6] shrink-0 mt-0.5" />
              <span className="leading-4">{recipientLabels}</span>
            </div>
          </div>

          <HoverCardPrimitive.Arrow
            className="fill-white stroke-[#D4D8E0]"
            width={12}
            height={6}
          />
        </HoverCardPrimitive.Content>
      </HoverCardPrimitive.Portal>
    </HoverCardPrimitive.Root>
  );
}
