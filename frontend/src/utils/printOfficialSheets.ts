export interface PrintOfficialSheetsOptions {
  container: HTMLElement;
  documentTitle?: string;
  defaultOrientation?: 'portrait' | 'landscape';
}

function toAbsoluteUrl(url: string): string {
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

function collectHeadStylesHtml(): string {
  const parts: string[] = [];
  const headNodes = document.head.querySelectorAll('link[rel="stylesheet"], style');

  headNodes.forEach((node) => {
    if (node.tagName === 'LINK') {
      const link = node as HTMLLinkElement;
      const href = link.getAttribute('href');
      if (href) {
        parts.push(`<link rel="stylesheet" href="${toAbsoluteUrl(href)}" />`);
      }
    } else if (node.tagName === 'STYLE') {
      parts.push(`<style>${node.textContent || ''}</style>`);
    }
  });

  return parts.join('\n');
}

function cloneAndPrepareSheetsHtml(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;

  // Strip any interactive/screen-only chrome inside the container
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  // Resolve all image URLs to absolute paths so logos always load inside the print frame
  clone.querySelectorAll('img').forEach((img) => {
    const rawSrc = img.getAttribute('src');
    if (rawSrc) {
      img.setAttribute('src', toAbsoluteUrl(rawSrc));
    }
  });

  // Reset any screen-only CSS zoom/transform applied by the preview toolbar
  clone.style.transform = '';
  clone.style.zoom = '';

  return clone.innerHTML;
}

export async function printOfficialSheets({
  container,
  documentTitle = 'Sakthi Auto — Official Change Management Form',
  defaultOrientation = 'portrait',
}: PrintOfficialSheetsOptions): Promise<void> {
  const stylesHtml = collectHeadStylesHtml();
  const sheetsHtml = cloneAndPrepareSheetsHtml(container);

  const printOverrideCss = `
    @page {
      size: A4 ${defaultOrientation};
      margin: 0;
    }
    @page a4-portrait {
      size: A4 portrait;
      margin: 0;
    }
    @page a4-landscape {
      size: A4 landscape;
      margin: 0;
    }
    html,
    body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: auto !important;
      background: #ffffff !important;
      color: #111111 !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      box-sizing: border-box;
    }
    .official-sheets-stack {
      display: block !important;
      gap: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .official-paper-sheet {
      margin: 0 !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
      height: auto !important;
      background: #ffffff !important;
      break-after: page;
      page-break-after: always;
      break-inside: avoid-page;
    }
    .official-sheets-stack > .official-paper-sheet:last-child,
    .official-paper-sheet:last-of-type {
      break-after: auto !important;
      page-break-after: auto !important;
    }
    .official-page-portrait {
      page: a4-portrait;
      width: 210mm !important;
      height: auto !important;
      min-height: 295.5mm !important;
      padding: 8mm !important;
    }
    .official-page-landscape {
      page: a4-landscape;
      width: 297mm !important;
      height: auto !important;
      min-height: 208.5mm !important;
      padding: 8mm !important;
    }
    .official-paper-sheet.official-sheet-dynamic {
      min-height: 0 !important;
      height: auto !important;
    }
    .official-form-frame.official-form-frame-dynamic {
      flex: 0 0 auto !important;
    }
    .official-paper-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .official-paper-table thead {
      display: table-header-group;
    }
  `;

  return new Promise<void>((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
        resolve();
      }, 300);
    };

    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    const frameWin = iframe.contentWindow;

    if (!frameDoc || !frameWin) {
      cleanup();
      window.print();
      return;
    }

    const safeTitle = documentTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    frameDoc.open();
    frameDoc.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    ${stylesHtml}
    <style>${printOverrideCss}</style>
  </head>
  <body>
    ${sheetsHtml}
  </body>
</html>`);
    frameDoc.close();

    const waitForAssets = async () => {
      // Wait for stylesheet links to finish loading
      const links = Array.from(frameDoc.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
      await Promise.all(
        links.map(
          (link) =>
            new Promise<void>((res) => {
              if (link.sheet) {
                res();
                return;
              }
              const timer = window.setTimeout(res, 1500);
              link.onload = () => {
                window.clearTimeout(timer);
                res();
              };
              link.onerror = () => {
                window.clearTimeout(timer);
                res();
              };
            }),
        ),
      );

      // Wait for images (Sakthi Auto logo) to load
      const images = Array.from(frameDoc.querySelectorAll('img'));
      await Promise.all(
        images.map(
          (img) =>
            new Promise<void>((res) => {
              if (img.complete) {
                res();
                return;
              }
              const timer = window.setTimeout(res, 1500);
              img.onload = () => {
                window.clearTimeout(timer);
                res();
              };
              img.onerror = () => {
                window.clearTimeout(timer);
                res();
              };
            }),
        ),
      );

      // Allow layout paint to settle before invoking print
      await new Promise<void>((res) => {
        frameWin.requestAnimationFrame(() => {
          frameWin.requestAnimationFrame(() => res());
        });
      });
    };

    waitForAssets()
      .then(() => {
        frameWin.addEventListener('afterprint', cleanup, { once: true });
        try {
          frameWin.focus();
          frameWin.print();
        } catch {
          cleanup();
          window.print();
          return;
        }
        // Fallback cleanup if afterprint doesn't fire in embedded environments
        window.setTimeout(cleanup, 4000);
      })
      .catch(() => {
        cleanup();
        window.print();
      });
  });
}
