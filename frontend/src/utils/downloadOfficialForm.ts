import React from 'react';
import { createRoot } from 'react-dom/client';
import type { ChangeRequestRecord } from '../types/pcms';
import {
  OfficialFormRenderer,
  type PrintFormSelection,
} from '../components/print/OfficialFormsPrintTemplates';

let cachedLogoDataUrl: string | null = null;

async function getEmbeddedSakthiLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch('/assets/aistudio/SakthiLogo_37b22494.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (dataUrl) {
      cachedLogoDataUrl = dataUrl;
    }
    return dataUrl;
  } catch {
    return null;
  }
}

function collectActiveStyles(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        chunks.push(rule.cssText);
      }
    } catch {
      // Cross-origin stylesheet (e.g. external font CSS); safe to ignore
    }
  }
  if (chunks.length === 0) {
    document.querySelectorAll('style').forEach((styleEl) => {
      if (styleEl.textContent) {
        chunks.push(styleEl.textContent);
      }
    });
  }
  return chunks.join('\n');
}

const FORM_FILE_LABELS: Record<PrintFormSelection, string> = {
  complete: 'Complete_Change_Process_Report',
  form1: '01_PCRF_QF-07-MRO-15',
  form2: '02_Feasibility_QF-07-MRO-02',
  form3: '03_Risk_Analysis_QF-07-MKT-14',
  form4: '05_Timing_Plan_QF-07-MKT-08',
  form5: '04_Change_Tracking_QF-07-MRO-03',
  form6: '06_PTR_QF-07-MRO-16',
  form7: '07_PPAP_QF-07-MRO-05',
};

export async function downloadOfficialFormDocument({
  record,
  formKey,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  formKey: PrintFormSelection;
  isBlankTemplate?: boolean;
}): Promise<void> {
  const isLandscape = formKey === 'form4' || formKey === 'form5';
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = isLandscape ? '297mm' : '210mm';
  host.style.visibility = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);
  try {
    const logoPromise = getEmbeddedSakthiLogoDataUrl();
    root.render(
      React.createElement(OfficialFormRenderer, {
        record,
        formKey,
        isBlankTemplate,
      }),
    );

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });

    const logoDataUrl = await logoPromise;
    if (logoDataUrl) {
      host.querySelectorAll('img').forEach((img) => {
        const srcAttr = img.getAttribute('src') || '';
        if (srcAttr.includes('SakthiLogo_37b22494.png') || srcAttr.startsWith('/')) {
          img.setAttribute('src', logoDataUrl);
        }
      });
    }

    const bodyHtml = host.innerHTML;
    const baseStyles = collectActiveStyles();
    const safePcrf = (isBlankTemplate ? 'Blank_Template' : record.pcrfNo || 'PCRF').replace(
      /[^a-zA-Z0-9._-]+/g,
      '_',
    );
    const formSuffix = FORM_FILE_LABELS[formKey] || formKey;
    const documentTitle = `Sakthi_Auto_${safePcrf}_${formSuffix}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${documentTitle}</title>
  <style>
${baseStyles}

@page a4-portrait {
  size: A4 portrait;
  margin: 0;
}
@page a4-landscape {
  size: A4 landscape;
  margin: 0;
}
@page {
  size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'};
  margin: 0;
}

html, body {
  margin: 0;
  padding: 0;
  background: #e9edf2;
  font-family: Arial, Helvetica, sans-serif;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

.download-doc-canvas {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px;
  gap: 24px;
  min-width: fit-content;
}

.official-paper-sheet {
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.14);
}

.official-page-portrait {
  width: 210mm !important;
  min-height: 297mm !important;
  padding: 8mm !important;
}

.official-page-landscape {
  width: 297mm !important;
  min-height: 210mm !important;
  padding: 8mm !important;
}

.official-form-frame {
  flex: 1 1 auto !important;
}

@media print {
  html, body {
    background: #ffffff !important;
  }
  .download-doc-canvas {
    padding: 0 !important;
    gap: 0 !important;
    display: block !important;
  }
  .official-paper-sheet {
    box-shadow: none !important;
    margin: 0 !important;
    height: auto !important;
    break-after: page;
    page-break-after: always;
    break-inside: avoid-page;
  }
  .official-page-portrait {
    page: a4-portrait;
    width: 210mm !important;
    min-height: 295.5mm !important;
    padding: 8mm !important;
  }
  .official-page-landscape {
    page: a4-landscape;
    width: 297mm !important;
    min-height: 208.5mm !important;
    padding: 8mm !important;
  }
  .official-sheets-stack > .official-paper-sheet:last-child,
  .official-paper-sheet:last-child {
    break-after: auto !important;
    page-break-after: auto !important;
  }
}
  </style>
</head>
<body>
  <div class="download-doc-canvas">
    ${bodyHtml}
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${documentTitle}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } finally {
    root.unmount();
    host.remove();
  }
}
