/* ==========================================================================
   Vivi Nails Studio — Shared UI Helpers (Formatting, Escape, Toast, Modal)
   ========================================================================== */

(function (global) {
  'use strict';

  const moneyFmt = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  });

  function formatMoney(value) {
    return moneyFmt.format(Number(value || 0));
  }

  function formatDuration(mins) {
    const m = Number(mins || 0);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? `${h} h ${rem} min` : `${h} h`;
  }

  function formatTime12(hhmm) {
    if (!hhmm) return '';
    const [hStr, mStr] = hhmm.split(':');
    let h = Number(hStr);
    const suffix = h >= 12 ? 'p. m.' : 'a. m.';
    h = h % 12 || 12;
    return `${h}:${mStr} ${suffix}`;
  }

  function formatDateLong(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  function formatRelativeTime(iso) {
    if (!iso) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'Hace unos segundos';
    if (diffSec < 3600) return `Hace ${Math.floor(diffSec / 60)} min`;
    if (diffSec < 86400) return `Hace ${Math.floor(diffSec / 3600)} h`;
    return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    const label = global.ViviStore.STATUS_LABELS[status] || status;
    return `<span class="status-badge status-${esc(status)}">${esc(label)}</span>`;
  }

  /* ------------------------------- Toast --------------------------------- */
  function toast({ title, message = '', type = 'default', duration = 4500 }) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type !== 'default' ? 'toast-' + type : ''}`;
    el.innerHTML = `
      <div class="toast-body">
        <strong>${esc(title)}</strong>
        ${message ? `<div>${esc(message)}</div>` : ''}
      </div>
      <button type="button" class="toast-close" aria-label="Cerrar">&times;</button>
    `;
    container.appendChild(el);
    const remove = () => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = '180ms ease';
      setTimeout(() => el.remove(), 190);
    };
    el.querySelector('.toast-close').addEventListener('click', remove);
    if (duration > 0) setTimeout(remove, duration);
  }

  /* ------------------------------- Modal --------------------------------- */
  let currentModalCleanup = null;

  function openModal({ title, bodyHtml, footerHtml = '', onMount = null, width = '' }) {
    const root = document.getElementById('modalRoot');
    const dialog = document.getElementById('modalDialog');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');

    if (currentModalCleanup) {
      currentModalCleanup();
      currentModalCleanup = null;
    }

    titleEl.textContent = title || '';
    bodyEl.innerHTML = bodyHtml || '';
    dialog.style.maxWidth = width || '';

    if (footerHtml) {
      footerEl.innerHTML = footerHtml;
      footerEl.classList.remove('hidden');
    } else {
      footerEl.innerHTML = '';
      footerEl.classList.add('hidden');
    }

    root.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    if (typeof onMount === 'function') {
      currentModalCleanup = onMount(bodyEl, footerEl, closeModal) || null;
    }
  }

  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) root.classList.add('hidden');
    document.body.style.overflow = '';
    if (currentModalCleanup) {
      currentModalCleanup();
      currentModalCleanup = null;
    }
  }

  function openReceiptModal(apt) {
    const hasImg = apt.receiptDataUrl && apt.receiptDataUrl.startsWith('data:image/');
    openModal({
      title: `Comprobante · ${apt.code}`,
      bodyHtml: `
        <div style="margin-bottom:14px; font-size:13px; color:var(--ink-secondary);">
          <strong>${esc(apt.clientName)}</strong> · Copago: <strong style="color:var(--primary-hover)">${formatMoney(apt.totalCopago)}</strong>
          ${apt.receiptName ? `<div style="margin-top:4px;">Archivo adjunto: <code>${esc(apt.receiptName)}</code></div>` : ''}
        </div>
        ${
          hasImg
            ? `<img src="${apt.receiptDataUrl}" alt="Comprobante de pago" class="receipt-full-img" />`
            : `<div class="alert alert-info">
                ${
                  apt.receiptName
                    ? `El comprobante <strong>${esc(apt.receiptName)}</strong> fue registrado en la reserva (en modo demo/archivo no imagen no se guarda vista previa).`
                    : 'El cliente confirmó el pago manualmente sin adjuntar archivo de imagen.'
                }
               </div>`
        }
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Cerrar</button>`,
      onMount: (_b, footer, close) => {
        footer.querySelector('[data-close-modal]')?.addEventListener('click', close);
      },
    });
  }

  function copyText(text, label = 'Copiado al portapapeles') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast({ title: label, message: text, type: 'success', duration: 2400 }),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast({ title: label, message: text, type: 'success', duration: 2400 });
    } catch (_e) {
      toast({ title: 'No se pudo copiar automáticamente', message: text, type: 'warning' });
    }
    ta.remove();
  }

  global.ViviUI = {
    formatMoney,
    formatDuration,
    formatTime12,
    formatDateLong,
    formatDateShort,
    formatRelativeTime,
    esc,
    statusBadge,
    toast,
    openModal,
    closeModal,
    openReceiptModal,
    copyText,
  };
})(window);
