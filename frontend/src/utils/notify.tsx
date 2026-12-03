import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const SUCCESS_DURATION_MS = 3800;
const ERROR_DURATION_MS = 4200;

export function notifySuccess(message: string) {
  toast.success(message, {
    duration: SUCCESS_DURATION_MS,
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
  });
}

export function notifyError(message: string) {
  toast.error(message, {
    duration: ERROR_DURATION_MS,
    icon: <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />,
  });
}
