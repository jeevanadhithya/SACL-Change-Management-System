import React from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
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

async function waitForImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Safe fallback if image decoding fails
        }
      }
    }),
  );
}

export async function downloadOfficialFormDocument({
  record,
  formKey,
  isBlankTemplate = false,
}: {
  record: ChangeRequestRecord;
  formKey: PrintFormSelection;
  isBlankTemplate?: boolean;
}): Promise<void> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = 'auto';
  host.style.background = '#ffffff';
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

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      await document.fonts.ready;
    }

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

    await waitForImages(host);

    const safePcrf = (isBlankTemplate ? 'Blank_Template' : record.pcrfNo || 'PCRF').replace(
      /[^a-zA-Z0-9._-]+/g,
      '_',
    );
    const formSuffix = FORM_FILE_LABELS[formKey] || formKey;
    const documentTitle = `Sakthi_Auto_${safePcrf}_${formSuffix}`;

    const sheetNodes = Array.from(host.querySelectorAll<HTMLElement>('.official-paper-sheet'));
    const targets = sheetNodes.length > 0 ? sheetNodes : [host];

    let pdf: jsPDF | null = null;

    for (let i = 0; i < targets.length; i += 1) {
      const sheet = targets[i];
      sheet.style.boxShadow = 'none';
      sheet.style.margin = '0';
      sheet.style.borderRadius = '0';
      sheet.style.backgroundColor = '#ffffff';

      const sheetIsLandscape =
        sheet.classList.contains('official-page-landscape') ||
        (sheetNodes.length === 0
          ? formKey === 'form4' || formKey === 'form5'
          : sheet.offsetWidth > sheet.offsetHeight);

      const orientation: 'portrait' | 'landscape' = sheetIsLandscape ? 'landscape' : 'portrait';
      const pageWidthMm = sheetIsLandscape ? 297 : 210;
      const pageHeightMm = sheetIsLandscape ? 210 : 297;

      const rect = sheet.getBoundingClientRect();
      const sheetWidth = Math.max(Math.ceil(rect.width), sheet.scrollWidth, sheet.offsetWidth, 1);
      const sheetHeight = Math.max(Math.ceil(rect.height), sheet.scrollHeight, sheet.offsetHeight, 1);

      const canvas = await html2canvas(sheet, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        width: sheetWidth,
        height: sheetHeight,
        windowWidth: Math.max(document.documentElement.clientWidth, sheetWidth),
        windowHeight: Math.max(document.documentElement.clientHeight, sheetHeight),
      });

      const addPdfPage = (current: jsPDF | null): jsPDF => {
        if (!current) {
          return new jsPDF({
            orientation,
            unit: 'mm',
            format: 'a4',
            compress: true,
          });
        }
        current.addPage('a4', orientation);
        return current;
      };

      const naturalHeightMm = (canvas.height * pageWidthMm) / canvas.width;
      const isSinglePageSheet =
        sheetNodes.length > 0 || ['form1', 'form2', 'form3', 'form6', 'form7'].includes(formKey);

      if (isSinglePageSheet || naturalHeightMm <= pageHeightMm * 1.15) {
        pdf = addPdfPage(pdf);
        const ratio = Math.min(pageWidthMm / canvas.width, pageHeightMm / canvas.height);
        const drawWidthMm = canvas.width * ratio;
        const drawHeightMm = canvas.height * ratio;
        const offsetX = (pageWidthMm - drawWidthMm) / 2;
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', offsetX, 0, drawWidthMm, drawHeightMm, undefined, 'FAST');
      } else {
        const pxPerMm = canvas.width / pageWidthMm;
        const sliceHeightPx = Math.max(Math.floor(pageHeightMm * pxPerMm), 1);
        let yOffset = 0;
        while (yOffset < canvas.height) {
          const chunkHeight = Math.min(sliceHeightPx, canvas.height - yOffset);
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = chunkHeight;
          const ctx = sliceCanvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            ctx.drawImage(
              canvas,
              0,
              yOffset,
              canvas.width,
              chunkHeight,
              0,
              0,
              canvas.width,
              chunkHeight,
            );
          }
          pdf = addPdfPage(pdf);
          const chunkHeightMm = chunkHeight / pxPerMm;
          const chunkData = sliceCanvas.toDataURL('image/png');
          pdf.addImage(chunkData, 'PNG', 0, 0, pageWidthMm, chunkHeightMm, undefined, 'FAST');
          yOffset += chunkHeight;
        }
      }
    }

    if (!pdf) {
      throw new Error('Unable to generate PDF pages.');
    }

    pdf.save(`${documentTitle}.pdf`);
  } finally {
    root.unmount();
    host.remove();
  }
}
