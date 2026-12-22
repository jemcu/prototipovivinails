/* ==========================================================================
   Vivi Nails Studio — Main App Orchestrator & Role Switcher
   ========================================================================== */

(function (global) {
  'use strict';

  const Store = global.ViviStore;
  const UI = global.ViviUI;

  let currentRole = 'client';

  const ROLE_HINTS = {
    client: 'Modo <strong>Cliente</strong> · Reserva sin registro en 4 simples pasos.',
    employee: 'Modo <strong>Empleado</strong> · Inicia sesión para ver tu agenda, disponibilidad y notificaciones en tiempo real.',
    admin: 'Modo <strong>Administrador</strong> · Gestión integral (CRUD), citas y cuenta bancaria única.',
  };

  function switchRole(role) {
    if (!['client', 'employee', 'admin'].includes(role)) role = 'client';
    currentRole = role;

    document.querySelectorAll('.role-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.role === role);
    });

    ['client', 'employee', 'admin'].forEach((r) => {
      const view = document.getElementById(`view-${r}`);
      if (view) {
        view.classList.toggle('hidden', r !== role);
        view.classList.toggle('is-active', r === role);
      }
    });

    const hintText = document.getElementById('roleHintText');
    const quickBtn = document.getElementById('quickLookupBtn');
    if (hintText) hintText.innerHTML = ROLE_HINTS[role];
    if (quickBtn) quickBtn.classList.toggle('hidden', role !== 'client');

    renderCurrentRole();
    updateNavBadges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCurrentRole() {
    if (currentRole === 'client') global.ViviClient.render();
    else if (currentRole === 'employee') global.ViviEmployee.render();
    else if (currentRole === 'admin') global.ViviAdmin.render();
  }

  function updateNavBadges() {
    const badge = document.getElementById('navEmployeeNotifBadge');
    if (!badge) return;
    const count = Store.getTotalUnreadNotifications();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function init() {
    // Role tabs
    document.querySelectorAll('.role-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchRole(btn.dataset.role));
    });

    document.getElementById('brandLink')?.addEventListener('click', (e) => {
      e.preventDefault();
      switchRole('client');
    });

    document.getElementById('quickLookupBtn')?.addEventListener('click', () => {
      global.ViviClient.openLookupModal();
    });

    document.getElementById('footerResetBtn')?.addEventListener('click', () => {
      if (confirm('¿Restablecer todos los datos demo a su estado inicial?')) {
        Store.resetDemo();
        global.ViviClient.resetBookingFlow();
        UI.toast({ title: 'Prototipo restablecido', type: 'success' });
      }
    });

    // Global Modal close handlers
    document.getElementById('modalCloseBtn')?.addEventListener('click', UI.closeModal);
    document.getElementById('modalRoot')?.addEventListener('click', (e) => {
      if (e.target.id === 'modalRoot') UI.closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') UI.closeModal();
    });

    // Subscribe to store updates (including cross-tab real-time notifications!)
    Store.subscribe((_state, reason, newNotifs) => {
      updateNavBadges();
      renderCurrentRole();

      if (reason === 'external' && Array.isArray(newNotifs) && newNotifs.length > 0) {
        const currentEmp = Store.getCurrentEmployee();
        newNotifs.forEach((n) => {
          if (currentEmp && n.employeeId === currentEmp.id) {
            UI.toast({
              title: `🔔 ${n.title}`,
              message: `${n.clientName} · ${n.servicesSummary} (${UI.formatDateShort(n.date)} ${UI.formatTime12(n.startTime)})`,
              type: 'notif',
              duration: 7000,
            });
          }
        });
      }
    });

    // Check URL hash
    const hash = window.location.hash.replace('#', '');
    if (hash === 'empleado' || hash === 'employee') currentRole = 'employee';
    else if (hash === 'admin' || hash === 'administrador') currentRole = 'admin';
    else currentRole = 'client';

    switchRole(currentRole);
  }

  global.ViviApp = {
    switchRole,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
