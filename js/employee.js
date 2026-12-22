/* ==========================================================================
   Vivi Nails Studio — Employee Panel (Auth, Agenda, Notifications, Availability)
   ========================================================================== */

(function (global) {
  'use strict';

  const Store = global.ViviStore;
  const UI = global.ViviUI;

  const empState = {
    authTab: 'login', // 'login' | 'register'
    panelTab: 'agenda', // 'agenda' | 'notifications' | 'availability' | 'profile'
    agendaFilter: 'upcoming', // 'today' | 'upcoming' | 'all' | 'completed'
    authError: '',
  };

  function render() {
    const root = document.getElementById('view-employee');
    if (!root) return;

    const currentEmp = Store.getCurrentEmployee();
    if (!currentEmp) {
      root.innerHTML = renderAuthScreen();
      bindAuthEvents(root);
      return;
    }

    const myAppointments = Store.getState().appointments.filter((a) => a.employeeId === currentEmp.id);
    const myNotifs = Store.getNotificationsForEmployee(currentEmp.id);
    const unreadCount = myNotifs.filter((n) => !n.read).length;

    root.innerHTML = `
      <div class="container panel-wrap">
        <div class="panel-header">
          <div class="panel-user">
            <div class="avatar" style="background:${UI.esc(currentEmp.avatarColor)};">${UI.esc(Store.initials(currentEmp.name))}</div>
            <div>
              <h2>${UI.esc(currentEmp.name)}</h2>
              <p>${UI.esc(currentEmp.roleTitle || 'Especialista')} · ${UI.esc(currentEmp.email)}</p>
            </div>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-soft btn-sm" id="empQuickNotifBtn">
              🔔 Notificaciones ${unreadCount ? `(${unreadCount})` : ''}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="empLogoutBtn">Cerrar sesión</button>
          </div>
        </div>

        <nav class="panel-tabs" aria-label="Secciones de empleado">
          <button type="button" class="panel-tab ${empState.panelTab === 'agenda' ? 'is-active' : ''}" data-emp-tab="agenda">
            📅 Mi Agenda (${myAppointments.filter((a) => a.status !== 'cancelada').length})
          </button>
          <button type="button" class="panel-tab ${empState.panelTab === 'notifications' ? 'is-active' : ''}" data-emp-tab="notifications">
            🔔 Notificaciones
            ${unreadCount > 0 ? `<span class="badge-count">${unreadCount}</span>` : ''}
          </button>
          <button type="button" class="panel-tab ${empState.panelTab === 'availability' ? 'is-active' : ''}" data-emp-tab="availability">
            🕒 Mi Disponibilidad
          </button>
          <button type="button" class="panel-tab ${empState.panelTab === 'profile' ? 'is-active' : ''}" data-emp-tab="profile">
            👤 Mi Perfil
          </button>
        </nav>

        <div id="empTabBody">
          ${empState.panelTab === 'agenda' ? renderAgenda(myAppointments) : ''}
          ${empState.panelTab === 'notifications' ? renderNotifications(myNotifs, unreadCount) : ''}
          ${empState.panelTab === 'availability' ? renderAvailability(currentEmp) : ''}
          ${empState.panelTab === 'profile' ? renderProfile(currentEmp) : ''}
        </div>
      </div>
    `;

    bindPanelEvents(root, currentEmp);
  }

  /* ---------------------------- Auth Screen ------------------------------ */
  function renderAuthScreen() {
    const demoEmps = Store.getState().employees.slice(0, 3);
    return `
      <div class="auth-wrap">
        <div class="card auth-card">
          <div class="auth-header">
            <div class="auth-icon">💅</div>
            <h2>Portal de Empleados</h2>
            <p>Inicia sesión o regístrate para gestionar tu disponibilidad y recibir notificaciones de citas.</p>
          </div>

          <div class="segmented" role="tablist">
            <button type="button" class="${empState.authTab === 'login' ? 'is-active' : ''}" data-auth-tab="login">Iniciar sesión</button>
            <button type="button" class="${empState.authTab === 'register' ? 'is-active' : ''}" data-auth-tab="register">Crear cuenta</button>
          </div>

          ${empState.authError ? `<div class="alert alert-danger">${UI.esc(empState.authError)}</div>` : ''}

          ${
            empState.authTab === 'login'
              ? `<form id="empLoginForm">
                  <div class="field">
                    <label for="empLoginEmail">Correo electrónico</label>
                    <input type="email" class="input" id="empLoginEmail" placeholder="valeria@vivinails.com" required />
                  </div>
                  <div class="field">
                    <label for="empLoginPass">Contraseña</label>
                    <input type="password" class="input" id="empLoginPass" placeholder="••••••••" required />
                  </div>
                  <button type="submit" class="btn btn-primary btn-block btn-lg">Entrar a mi panel</button>
                </form>

                <div class="demo-creds-box">
                  <strong>Cuentas demo de empleados (clave: <code>demo123</code>):</strong>
                  <div class="demo-cred-chips">
                    ${demoEmps
                      .map(
                        (e) => `<button type="button" class="chip-btn" data-fill-emp="${UI.esc(e.email)}">${UI.esc(e.name.split(' ')[0])} · ${Store.getUnreadCountForEmployee(e.id)} notif.</button>`
                      )
                      .join('')}
                  </div>
                </div>`
              : `<form id="empRegisterForm">
                  <div class="field">
                    <label for="empRegName">Nombre completo *</label>
                    <input type="text" class="input" id="empRegName" placeholder="Ej. Andrea Castillo" required />
                  </div>
                  <div class="form-grid">
                    <div class="field">
                      <label for="empRegEmail">Correo electrónico *</label>
                      <input type="email" class="input" id="empRegEmail" placeholder="andrea@vivinails.com" required />
                    </div>
                    <div class="field">
                      <label for="empRegPhone">Teléfono</label>
                      <input type="tel" class="input" id="empRegPhone" placeholder="300 000 0000" />
                    </div>
                  </div>
                  <div class="field">
                    <label for="empRegRole">Especialidad / Cargo</label>
                    <input type="text" class="input" id="empRegRole" placeholder="Ej. Nail Artist & Cejas" />
                  </div>
                  <div class="field">
                    <label for="empRegPass">Contraseña * (mín. 6 caracteres)</label>
                    <input type="password" class="input" id="empRegPass" required minlength="6" />
                  </div>
                  <div class="field">
                    <label>Categorías de servicios que realizas *</label>
                    <div class="check-grid" id="empRegCats">
                      ${Store.CATEGORIES.map(
                        (cat) => `
                        <label class="check-chip">
                          <input type="checkbox" value="${UI.esc(cat)}" />
                          <span>${UI.esc(cat)}</span>
                        </label>
                      `
                      ).join('')}
                    </div>
                  </div>
                  <button type="submit" class="btn btn-primary btn-block btn-lg">Registrarme e ingresar</button>
                </form>`
          }
        </div>
      </div>
    `;
  }

  function bindAuthEvents(root) {
    root.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        empState.authTab = btn.dataset.authTab;
        empState.authError = '';
        render();
      });
    });

    root.querySelectorAll('[data-fill-emp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const email = root.querySelector('#empLoginEmail');
        const pass = root.querySelector('#empLoginPass');
        if (email && pass) {
          email.value = btn.dataset.fillEmp;
          pass.value = 'demo123';
        }
      });
    });

    root.querySelectorAll('#empRegCats .check-chip input').forEach((chk) => {
      chk.addEventListener('change', () => {
        chk.closest('.check-chip')?.classList.toggle('is-checked', chk.checked);
      });
    });

    root.querySelector('#empLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      empState.authError = '';
      const email = root.querySelector('#empLoginEmail').value;
      const pass = root.querySelector('#empLoginPass').value;
      const res = await Store.loginEmployee(email, pass);
      if (!res.ok) {
        empState.authError = res.error;
        render();
        return;
      }
      UI.toast({ title: `Hola, ${res.employee.name}`, message: 'Sesión iniciada correctamente.', type: 'success' });
      const unread = Store.getUnreadCountForEmployee(res.employee.id);
      if (unread > 0) empState.panelTab = 'notifications';
      render();
    });

    root.querySelector('#empRegisterForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      empState.authError = '';
      const selectedCats = Array.from(root.querySelectorAll('#empRegCats input:checked')).map((i) => i.value);
      const res = await Store.registerEmployee({
        name: root.querySelector('#empRegName').value,
        email: root.querySelector('#empRegEmail').value,
        phone: root.querySelector('#empRegPhone').value,
        roleTitle: root.querySelector('#empRegRole').value,
        password: root.querySelector('#empRegPass').value,
        serviceCategories: selectedCats,
      });
      if (!res.ok) {
        empState.authError = res.error;
        render();
        return;
      }
      UI.toast({ title: '¡Bienvenida al equipo!', message: 'Tu perfil ya está activo en reservas.', type: 'success' });
      render();
    });
  }

  /* ------------------------------ Agenda Tab ----------------------------- */
  function renderAgenda(appointments) {
    const todayStr = Store.toDateStr(new Date());
    const sorted = [...appointments].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

    const filtered = sorted.filter((a) => {
      if (empState.agendaFilter === 'today') return a.date === todayStr;
      if (empState.agendaFilter === 'upcoming') return a.date >= todayStr && a.status !== 'cancelada' && a.status !== 'completada';
      if (empState.agendaFilter === 'completed') return a.status === 'completada';
      return true;
    });

    const todayCount = appointments.filter((a) => a.date === todayStr && a.status !== 'cancelada').length;
    const upcomingCount = appointments.filter((a) => a.date >= todayStr && a.status !== 'cancelada' && a.status !== 'completada').length;
    const pendingVerifyCount = appointments.filter((a) => a.status === 'pendiente_verificacion').length;

    return `
      <div class="kpi-grid" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
        <div class="card kpi-card">
          <div class="kpi-label">Citas para hoy</div>
          <div class="kpi-value">${todayCount}</div>
          <div class="kpi-sub">${UI.formatDateShort(todayStr)}</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Próximas activas</div>
          <div class="kpi-value">${upcomingCount}</div>
          <div class="kpi-sub">Confirmadas y pendientes</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Copago por validar</div>
          <div class="kpi-value">${pendingVerifyCount}</div>
          <div class="kpi-sub">En espera de admin</div>
        </div>
      </div>

      <div class="toolbar">
        <div class="category-pills" style="margin-bottom:0;">
          ${[
            ['upcoming', 'Próximas'],
            ['today', 'Hoy'],
            ['all', 'Todas'],
            ['completed', 'Completadas'],
          ]
            .map(
              ([id, label]) => `
            <button type="button" class="cat-pill ${empState.agendaFilter === id ? 'is-active' : ''}" data-agenda-filter="${id}">${label}</button>
          `
            )
            .join('')}
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card empty-state">
              <div class="empty-state-icon">📅</div>
              <h4>No hay citas en este filtro</h4>
              <p>Cuando un cliente reserve contigo desde la vista Cliente, aparecerá aquí y recibirás una notificación inmediata.</p>
            </div>`
          : `<div class="appt-list">
              ${filtered
                .map(
                  (a) => `
                <article class="card appt-card">
                  <div class="appt-time-box">
                    <small>${UI.esc(UI.formatDateShort(a.date))}</small>
                    <strong>${UI.formatTime12(a.startTime)}</strong>
                    <small>a ${UI.formatTime12(a.endTime)}</small>
                  </div>
                  <div class="appt-info">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                      <strong style="font-size:15.5px;">${UI.esc(a.clientName)}</strong>
                      <span class="pill pill-gold">${UI.esc(a.code)}</span>
                      ${UI.statusBadge(a.status)}
                    </div>
                    <div style="font-size:13.5px; margin-bottom:4px;">
                      ${UI.esc(a.services.map((s) => s.name).join(' · '))}
                      <span style="color:var(--ink-muted);">(${UI.formatDuration(a.totalDuration)})</span>
                    </div>
                    <div style="font-size:12.5px; color:var(--ink-secondary); display:flex; flex-wrap:wrap; gap:12px;">
                      <span>📞 ${UI.esc(a.clientPhone)}</span>
                      ${a.clientEmail ? `<span>✉️ ${UI.esc(a.clientEmail)}</span>` : ''}
                      <span>💳 Copago: <strong>${UI.formatMoney(a.totalCopago)}</strong></span>
                    </div>
                    ${a.notes ? `<div style="margin-top:6px; font-size:12.5px; color:var(--ink-muted); font-style:italic;">Nota: "${UI.esc(a.notes)}"</div>` : ''}
                  </div>
                  <div class="appt-actions">
                    ${
                      a.receiptName || a.receiptDataUrl
                        ? `<button type="button" class="btn btn-secondary btn-sm" data-view-receipt="${UI.esc(a.id)}">Comprobante</button>`
                        : ''
                    }
                    ${
                      a.status === 'confirmada'
                        ? `<button type="button" class="btn btn-success btn-sm" data-emp-complete="${UI.esc(a.id)}">Marcar completada</button>`
                        : ''
                    }
                    ${
                      a.status === 'pendiente_verificacion'
                        ? `<button type="button" class="btn btn-soft btn-sm" data-emp-confirm="${UI.esc(a.id)}">Confirmar cita</button>`
                        : ''
                    }
                  </div>
                </article>
              `
                )
                .join('')}
            </div>`
      }
    `;
  }

  /* -------------------------- Notifications Tab -------------------------- */
  function renderNotifications(notifs, unreadCount) {
    return `
      <div class="toolbar">
        <div>
          <h3 style="font-family:var(--font-serif); font-size:24px;">Centro de Notificaciones</h3>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-secondary);">
            Recibes una alerta inmediata cada vez que un cliente reserva contigo.
          </p>
        </div>
        ${
          unreadCount > 0
            ? `<button type="button" class="btn btn-soft btn-sm" id="markAllReadBtn">Marcar todas como leídas (${unreadCount})</button>`
            : ''
        }
      </div>

      ${
        notifs.length === 0
          ? `<div class="card empty-state">
              <div class="empty-state-icon">🔔</div>
              <h4>No tienes notificaciones todavía</h4>
              <p>Las nuevas reservas asignadas a tu agenda aparecerán aquí al instante.</p>
            </div>`
          : `<div class="notif-list">
              ${notifs
                .map(
                  (n) => `
                <div class="notif-item ${n.read ? '' : 'is-unread'}">
                  <div class="notif-main">
                    <div class="notif-title">
                      ${n.read ? '' : '<span class="notif-dot"></span>'}
                      <span>${UI.esc(n.title)}</span>
                      ${n.type === 'cancelled' ? '<span class="pill" style="background:var(--danger-bg);color:var(--danger);">Cancelación</span>' : '<span class="pill pill-rose">Nueva cita</span>'}
                    </div>
                    <div class="notif-details">
                      <span><strong>Cliente:</strong> ${UI.esc(n.clientName)}</span>
                      <span><strong>Servicio:</strong> ${UI.esc(n.servicesSummary)}</span>
                      <span><strong>Fecha y hora:</strong> ${UI.esc(UI.formatDateLong(n.date))} · ${UI.formatTime12(n.startTime)} – ${UI.formatTime12(n.endTime)}</span>
                    </div>
                    <div class="notif-time">${UI.formatRelativeTime(n.createdAt)} · Copago ${UI.formatMoney(n.copago)}</div>
                  </div>
                  <div style="display:flex; gap:6px; flex-shrink:0;">
                    ${
                      !n.read
                        ? `<button type="button" class="btn btn-secondary btn-sm" data-mark-read="${UI.esc(n.id)}">Marcar leída</button>`
                        : `<span class="pill">Leída</span>`
                    }
                  </div>
                </div>
              `
                )
                .join('')}
            </div>`
      }
    `;
  }

  /* --------------------------- Availability Tab -------------------------- */
  function renderAvailability(emp) {
    const blockedDates = emp.blockedDates || [];
    const blockedSlots = emp.blockedSlots || [];

    return `
      <div class="split-grid">
        <div class="card card-pad">
          <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:4px;">Horario semanal</h3>
          <p style="margin:0 0 14px; font-size:13px; color:var(--ink-secondary);">
            Define los días y horas en que estás disponible para recibir citas.
          </p>
          <form id="empScheduleForm">
            ${[1, 2, 3, 4, 5, 6, 0]
              .map((dayIdx) => {
                const d = (emp.schedule && emp.schedule[dayIdx]) || { enabled: false, start: '09:00', end: '18:00' };
                return `
                <div class="schedule-row" data-sched-day="${dayIdx}">
                  <label class="schedule-day-toggle">
                    <input type="checkbox" class="sched-enabled" ${d.enabled ? 'checked' : ''} />
                    <span>${Store.DAY_NAMES[dayIdx]}</span>
                  </label>
                  <div class="schedule-times">
                    <input type="time" class="input sched-start" value="${UI.esc(d.start)}" ${d.enabled ? '' : 'disabled'} />
                    <span>a</span>
                    <input type="time" class="input sched-end" value="${UI.esc(d.end)}" ${d.enabled ? '' : 'disabled'} />
                  </div>
                </div>
              `;
              })
              .join('')}

            <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
              <label style="display:block; font-size:12.5px; font-weight:600; color:var(--ink-secondary); margin-bottom:8px;">
                Categorías que realizas
              </label>
              <div class="check-grid" id="empAvailCats">
                ${Store.CATEGORIES.map((cat) => {
                  const checked = (emp.serviceCategories || []).includes(cat);
                  return `
                    <label class="check-chip ${checked ? 'is-checked' : ''}">
                      <input type="checkbox" value="${UI.esc(cat)}" ${checked ? 'checked' : ''} />
                      <span>${UI.esc(cat)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>

            <button type="submit" class="btn btn-primary" style="margin-top:18px;">Guardar disponibilidad</button>
          </form>
        </div>

        <div style="display:flex; flex-direction:column; gap:18px;">
          <div class="card card-pad">
            <h3 style="font-family:var(--font-serif); font-size:22px; margin-bottom:4px;">Bloquear fecha completa</h3>
            <p style="margin:0 0 12px; font-size:12.5px; color:var(--ink-secondary);">Vacaciones, permisos o días libres.</p>
            <div style="display:flex; gap:8px; margin-bottom:12px;">
              <input type="date" class="input" id="blockDateInput" min="${Store.toDateStr(new Date())}" />
              <button type="button" class="btn btn-secondary" id="addBlockDateBtn">Bloquear</button>
            </div>
            ${
              blockedDates.length === 0
                ? `<div style="font-size:12.5px; color:var(--ink-muted);">Sin fechas bloqueadas.</div>`
                : `<div style="display:flex; flex-wrap:wrap; gap:6px;">
                    ${blockedDates
                      .map(
                        (bd) => `
                      <span class="pill" style="background:var(--danger-bg); color:var(--danger); padding:5px 10px;">
                        ${UI.esc(UI.formatDateShort(bd))}
                        <button type="button" data-unblock-date="${UI.esc(bd)}" style="background:none;border:0;color:inherit;cursor:pointer;font-weight:700;">×</button>
                      </span>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </div>

          <div class="card card-pad">
            <h3 style="font-family:var(--font-serif); font-size:22px; margin-bottom:4px;">Bloquear franja horaria</h3>
            <p style="margin:0 0 12px; font-size:12.5px; color:var(--ink-secondary);">Ej. hora de almuerzo o cita personal.</p>
            <div class="form-grid" style="margin-bottom:10px;">
              <div class="field span-2" style="margin-bottom:0;">
                <label for="bsDate">Fecha</label>
                <input type="date" class="input" id="bsDate" min="${Store.toDateStr(new Date())}" />
              </div>
              <div class="field" style="margin-bottom:0;">
                <label for="bsStart">Desde</label>
                <input type="time" class="input" id="bsStart" value="12:00" />
              </div>
              <div class="field" style="margin-bottom:0;">
                <label for="bsEnd">Hasta</label>
                <input type="time" class="input" id="bsEnd" value="13:00" />
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="addBlockSlotBtn" style="margin-bottom:12px;">+ Agregar bloqueo</button>
            ${
              blockedSlots.length === 0
                ? `<div style="font-size:12.5px; color:var(--ink-muted);">Sin franjas bloqueadas.</div>`
                : `<div style="display:flex; flex-direction:column; gap:6px;">
                    ${blockedSlots
                      .map(
                        (bs, idx) => `
                      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:var(--surface-tint); border:1px solid var(--border); border-radius:8px; font-size:12.5px;">
                        <span><strong>${UI.esc(UI.formatDateShort(bs.date))}</strong> · ${UI.formatTime12(bs.start)} – ${UI.formatTime12(bs.end)}</span>
                        <button type="button" class="link-btn" data-unblock-slot="${idx}">Quitar</button>
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  /* ----------------------------- Profile Tab ----------------------------- */
  function renderProfile(emp) {
    return `
      <div class="card card-pad" style="max-width:560px;">
        <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:14px;">Mi Perfil</h3>
        <form id="empProfileForm">
          <div class="field">
            <label for="profName">Nombre completo</label>
            <input type="text" class="input" id="profName" value="${UI.esc(emp.name)}" required />
          </div>
          <div class="field">
            <label for="profRole">Especialidad / Cargo</label>
            <input type="text" class="input" id="profRole" value="${UI.esc(emp.roleTitle || '')}" />
          </div>
          <div class="field">
            <label for="profPhone">Teléfono</label>
            <input type="tel" class="input" id="profPhone" value="${UI.esc(emp.phone || '')}" />
          </div>
          <div class="field">
            <label>Correo electrónico</label>
            <input type="email" class="input" value="${UI.esc(emp.email)}" disabled style="background:var(--bg-soft);" />
          </div>
          <button type="submit" class="btn btn-primary">Guardar cambios</button>
        </form>
      </div>
    `;
  }

  /* ---------------------------- Panel Events ----------------------------- */
  function bindPanelEvents(root, emp) {
    root.querySelector('#empLogoutBtn')?.addEventListener('click', () => {
      Store.logoutEmployee();
      UI.toast({ title: 'Sesión cerrada', type: 'default', duration: 2200 });
    });

    root.querySelector('#empQuickNotifBtn')?.addEventListener('click', () => {
      empState.panelTab = 'notifications';
      render();
    });

    root.querySelectorAll('[data-emp-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        empState.panelTab = tab.dataset.empTab;
        render();
      });
    });

    root.querySelectorAll('[data-agenda-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        empState.agendaFilter = btn.dataset.agendaFilter;
        render();
      });
    });

    root.querySelectorAll('[data-view-receipt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const apt = Store.getState().appointments.find((a) => a.id === btn.dataset.viewReceipt);
        if (apt) UI.openReceiptModal(apt);
      });
    });

    root.querySelectorAll('[data-emp-complete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.updateAppointment(btn.dataset.empComplete, { status: 'completada' });
        UI.toast({ title: 'Cita marcada como completada', type: 'success' });
      });
    });

    root.querySelectorAll('[data-emp-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.updateAppointment(btn.dataset.empConfirm, { status: 'confirmada' });
        UI.toast({ title: 'Cita confirmada', type: 'success' });
      });
    });

    // Notifications
    root.querySelectorAll('[data-mark-read]').forEach((btn) => {
      btn.addEventListener('click', () => Store.markNotificationRead(btn.dataset.markRead));
    });
    root.querySelector('#markAllReadBtn')?.addEventListener('click', () => {
      Store.markAllNotificationsRead(emp.id);
      UI.toast({ title: 'Todas las notificaciones leídas', type: 'success', duration: 2200 });
    });

    // Availability
    root.querySelectorAll('.schedule-row').forEach((row) => {
      const chk = row.querySelector('.sched-enabled');
      chk?.addEventListener('change', () => {
        row.querySelector('.sched-start').disabled = !chk.checked;
        row.querySelector('.sched-end').disabled = !chk.checked;
      });
    });
    root.querySelectorAll('#empAvailCats .check-chip input').forEach((chk) => {
      chk.addEventListener('change', () => chk.closest('.check-chip')?.classList.toggle('is-checked', chk.checked));
    });
    root.querySelector('#empScheduleForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const schedule = {};
      root.querySelectorAll('.schedule-row').forEach((row) => {
        const dayIdx = row.dataset.schedDay;
        schedule[dayIdx] = {
          enabled: row.querySelector('.sched-enabled').checked,
          start: row.querySelector('.sched-start').value,
          end: row.querySelector('.sched-end').value,
        };
      });
      const cats = Array.from(root.querySelectorAll('#empAvailCats input:checked')).map((i) => i.value);
      if (cats.length === 0) {
        UI.toast({ title: 'Selecciona al menos una categoría', type: 'warning' });
        return;
      }
      Store.updateEmployeeSelf(emp.id, { schedule, serviceCategories: cats });
      UI.toast({ title: 'Disponibilidad actualizada', message: 'Los clientes verán tu nuevo horario de inmediato.', type: 'success' });
    });

    root.querySelector('#addBlockDateBtn')?.addEventListener('click', () => {
      const d = root.querySelector('#blockDateInput').value;
      if (!d) return;
      const list = Array.from(new Set([...(emp.blockedDates || []), d])).sort();
      Store.updateEmployeeSelf(emp.id, { blockedDates: list });
      UI.toast({ title: 'Fecha bloqueada', message: UI.formatDateShort(d), type: 'success' });
    });

    root.querySelectorAll('[data-unblock-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = (emp.blockedDates || []).filter((d) => d !== btn.dataset.unblockDate);
        Store.updateEmployeeSelf(emp.id, { blockedDates: list });
      });
    });

    root.querySelector('#addBlockSlotBtn')?.addEventListener('click', () => {
      const date = root.querySelector('#bsDate').value;
      const start = root.querySelector('#bsStart').value;
      const end = root.querySelector('#bsEnd').value;
      if (!date || !start || !end || start >= end) {
        UI.toast({ title: 'Rango inválido', message: 'Verifica la fecha y que la hora inicial sea menor a la final.', type: 'warning' });
        return;
      }
      const list = [...(emp.blockedSlots || []), { date, start, end }];
      Store.updateEmployeeSelf(emp.id, { blockedSlots: list });
      UI.toast({ title: 'Franja horaria bloqueada', type: 'success' });
    });

    root.querySelectorAll('[data-unblock-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.unblockSlot);
        const list = (emp.blockedSlots || []).filter((_, i) => i !== idx);
        Store.updateEmployeeSelf(emp.id, { blockedSlots: list });
      });
    });

    // Profile
    root.querySelector('#empProfileForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      Store.updateEmployeeSelf(emp.id, {
        name: root.querySelector('#profName').value.trim(),
        roleTitle: root.querySelector('#profRole').value.trim(),
        phone: root.querySelector('#profPhone').value.trim(),
      });
      UI.toast({ title: 'Perfil actualizado', type: 'success' });
    });
  }

  global.ViviEmployee = {
    render,
    focusNotifications: () => {
      empState.panelTab = 'notifications';
    },
  };
})(window);
