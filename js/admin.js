/* ==========================================================================
   Vivi Nails Studio — Admin Panel (Full CRUD, Bank Config, Hours, Database)
   ========================================================================== */

(function (global) {
  'use strict';

  const Store = global.ViviStore;
  const UI = global.ViviUI;

  const adminState = {
    authTab: 'login', // 'login' | 'register'
    panelTab: 'appointments', // 'appointments' | 'services' | 'employees' | 'hours' | 'bank' | 'data'
    authError: '',
    search: '',
    statusFilter: 'all',
    employeeFilter: 'all',
    serviceCatFilter: 'Todos',
  };

  function render() {
    const root = document.getElementById('view-admin');
    if (!root) return;

    const currentAdmin = Store.getCurrentAdmin();
    if (!currentAdmin) {
      root.innerHTML = renderAuthScreen();
      bindAuthEvents(root);
      return;
    }

    const st = Store.getState();
    const pendingCount = st.appointments.filter((a) => a.status === 'pendiente_verificacion').length;

    root.innerHTML = `
      <div class="container panel-wrap">
        <div class="panel-header">
          <div class="panel-user">
            <div class="avatar" style="background:#3a2b28;">${UI.esc(Store.initials(currentAdmin.name))}</div>
            <div>
              <h2>Panel Administrador</h2>
              <p>${UI.esc(currentAdmin.name)} · ${UI.esc(currentAdmin.email)}</p>
            </div>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-soft btn-sm" id="admGoBankBtn">🏦 Cuenta bancaria</button>
            <button type="button" class="btn btn-secondary btn-sm" id="admLogoutBtn">Cerrar sesión</button>
          </div>
        </div>

        ${renderKpis(st)}

        <nav class="panel-tabs" aria-label="Secciones de administrador">
          <button type="button" class="panel-tab ${adminState.panelTab === 'appointments' ? 'is-active' : ''}" data-adm-tab="appointments">
            📋 Citas (${st.appointments.length})
            ${pendingCount > 0 ? `<span class="badge-count">${pendingCount}</span>` : ''}
          </button>
          <button type="button" class="panel-tab ${adminState.panelTab === 'services' ? 'is-active' : ''}" data-adm-tab="services">
            💅 Servicios y Copagos
          </button>
          <button type="button" class="panel-tab ${adminState.panelTab === 'employees' ? 'is-active' : ''}" data-adm-tab="employees">
            👩 Empleados (${st.employees.length})
          </button>
          <button type="button" class="panel-tab ${adminState.panelTab === 'hours' ? 'is-active' : ''}" data-adm-tab="hours">
            🕒 Horarios
          </button>
          <button type="button" class="panel-tab ${adminState.panelTab === 'bank' ? 'is-active' : ''}" data-adm-tab="bank">
            🏦 Cuenta Bancaria
          </button>
          <button type="button" class="panel-tab ${adminState.panelTab === 'data' ? 'is-active' : ''}" data-adm-tab="data">
            🗄 Base de Datos
          </button>
        </nav>

        <div>
          ${adminState.panelTab === 'appointments' ? renderAppointmentsTab(st) : ''}
          ${adminState.panelTab === 'services' ? renderServicesTab(st) : ''}
          ${adminState.panelTab === 'employees' ? renderEmployeesTab(st) : ''}
          ${adminState.panelTab === 'hours' ? renderHoursTab(st) : ''}
          ${adminState.panelTab === 'bank' ? renderBankTab(st) : ''}
          ${adminState.panelTab === 'data' ? renderDataTab(st) : ''}
        </div>
      </div>
    `;

    bindPanelEvents(root, st);
  }

  /* ---------------------------- Auth Screen ------------------------------ */
  function renderAuthScreen() {
    return `
      <div class="auth-wrap">
        <div class="card auth-card">
          <div class="auth-header">
            <div class="auth-icon" style="background:#f2ebe9; color:#3a2b28;">🛡️</div>
            <h2>Panel Administrador</h2>
            <p>Acceso seguro para gestionar servicios, empleados, horarios, citas y la cuenta bancaria única.</p>
          </div>

          <div class="segmented" role="tablist">
            <button type="button" class="${adminState.authTab === 'login' ? 'is-active' : ''}" data-adm-auth="login">Iniciar sesión</button>
            <button type="button" class="${adminState.authTab === 'register' ? 'is-active' : ''}" data-adm-auth="register">Registrar admin</button>
          </div>

          ${adminState.authError ? `<div class="alert alert-danger">${UI.esc(adminState.authError)}</div>` : ''}

          ${
            adminState.authTab === 'login'
              ? `<form id="admLoginForm">
                  <div class="field">
                    <label for="admLoginEmail">Correo electrónico</label>
                    <input type="email" class="input" id="admLoginEmail" placeholder="admin@vivinails.com" required />
                  </div>
                  <div class="field">
                    <label for="admLoginPass">Contraseña</label>
                    <input type="password" class="input" id="admLoginPass" placeholder="••••••••" required />
                  </div>
                  <button type="submit" class="btn btn-primary btn-block btn-lg">Ingresar como Administrador</button>
                </form>
                <div class="demo-creds-box">
                  <strong>Cuenta demo de administrador:</strong>
                  <div>Correo: <code>admin@vivinails.com</code> · Clave: <code>admin123</code></div>
                  <div class="demo-cred-chips">
                    <button type="button" class="chip-btn" id="fillAdminDemoBtn">Autocompletar credenciales</button>
                  </div>
                </div>`
              : `<form id="admRegisterForm">
                  <div class="field">
                    <label for="admRegName">Nombre completo *</label>
                    <input type="text" class="input" id="admRegName" placeholder="Ej. Viviana Herrera" required />
                  </div>
                  <div class="field">
                    <label for="admRegEmail">Correo electrónico *</label>
                    <input type="email" class="input" id="admRegEmail" placeholder="correo@vivinails.com" required />
                  </div>
                  <div class="field">
                    <label for="admRegPass">Contraseña * (mín. 6 caracteres)</label>
                    <input type="password" class="input" id="admRegPass" required minlength="6" />
                  </div>
                  <button type="submit" class="btn btn-primary btn-block btn-lg">Crear cuenta administradora</button>
                </form>`
          }
        </div>
      </div>
    `;
  }

  function bindAuthEvents(root) {
    root.querySelectorAll('[data-adm-auth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminState.authTab = btn.dataset.admAuth;
        adminState.authError = '';
        render();
      });
    });

    root.querySelector('#fillAdminDemoBtn')?.addEventListener('click', () => {
      root.querySelector('#admLoginEmail').value = 'admin@vivinails.com';
      root.querySelector('#admLoginPass').value = 'admin123';
    });

    root.querySelector('#admLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      adminState.authError = '';
      const res = await Store.loginAdmin(
        root.querySelector('#admLoginEmail').value,
        root.querySelector('#admLoginPass').value
      );
      if (!res.ok) {
        adminState.authError = res.error;
        render();
        return;
      }
      UI.toast({ title: `Bienvenida, ${res.admin.name}`, message: 'Acceso total habilitado.', type: 'success' });
      render();
    });

    root.querySelector('#admRegisterForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      adminState.authError = '';
      const res = await Store.registerAdmin({
        name: root.querySelector('#admRegName').value,
        email: root.querySelector('#admRegEmail').value,
        password: root.querySelector('#admRegPass').value,
      });
      if (!res.ok) {
        adminState.authError = res.error;
        render();
        return;
      }
      UI.toast({ title: 'Cuenta administradora creada', type: 'success' });
      render();
    });
  }

  /* -------------------------------- KPIs --------------------------------- */
  function renderKpis(st) {
    const todayStr = Store.toDateStr(new Date());
    const activeApts = st.appointments.filter((a) => a.status !== 'cancelada');
    const pendingVerify = st.appointments.filter((a) => a.status === 'pendiente_verificacion').length;
    const totalCopagos = activeApts.reduce((sum, a) => sum + Number(a.totalCopago || 0), 0);
    const totalRevenue = activeApts.reduce((sum, a) => sum + Number(a.totalPrice || 0), 0);
    const todayApts = activeApts.filter((a) => a.date === todayStr).length;

    return `
      <div class="kpi-grid">
        <div class="card kpi-card">
          <div class="kpi-label">Citas hoy</div>
          <div class="kpi-value">${todayApts}</div>
          <div class="kpi-sub">${activeApts.length} activas en total</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Por verificar copago</div>
          <div class="kpi-value" style="color:${pendingVerify ? 'var(--warning)' : 'var(--ink)'};">${pendingVerify}</div>
          <div class="kpi-sub">Pagos pendientes de revisión</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Copagos registrados</div>
          <div class="kpi-value" style="font-size:26px;">${UI.formatMoney(totalCopagos)}</div>
          <div class="kpi-sub">Anticipos bancarios activos</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Ingresos proyectados</div>
          <div class="kpi-value" style="font-size:26px;">${UI.formatMoney(totalRevenue)}</div>
          <div class="kpi-sub">${st.services.filter((s) => s.active).length} servicios · ${st.employees.filter((e) => e.active).length} empleados</div>
        </div>
      </div>
    `;
  }

  /* -------------------------- Appointments Tab --------------------------- */
  function renderAppointmentsTab(st) {
    const q = adminState.search.trim().toLowerCase();
    const list = st.appointments.filter((a) => {
      if (adminState.statusFilter !== 'all' && a.status !== adminState.statusFilter) return false;
      if (adminState.employeeFilter !== 'all' && a.employeeId !== adminState.employeeFilter) return false;
      if (q) {
        const hay = `${a.code} ${a.clientName} ${a.clientPhone} ${a.clientEmail} ${a.employeeName} ${a.services.map((s) => s.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return `
      <div class="toolbar">
        <div class="toolbar-filters">
          <input type="search" class="input" id="admSearchInput" placeholder="Buscar cliente, código, servicio..." value="${UI.esc(adminState.search)}" style="min-width:230px;" />
          <select class="select" id="admStatusFilter">
            <option value="all" ${adminState.statusFilter === 'all' ? 'selected' : ''}>Todos los estados</option>
            ${Object.entries(Store.STATUS_LABELS)
              .map(([val, lbl]) => `<option value="${val}" ${adminState.statusFilter === val ? 'selected' : ''}>${lbl}</option>`)
              .join('')}
          </select>
          <select class="select" id="admEmpFilter">
            <option value="all" ${adminState.employeeFilter === 'all' ? 'selected' : ''}>Todos los empleados</option>
            ${st.employees
              .map((e) => `<option value="${UI.esc(e.id)}" ${adminState.employeeFilter === e.id ? 'selected' : ''}>${UI.esc(e.name)}</option>`)
              .join('')}
          </select>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="exportCsvBtn">Exportar CSV</button>
      </div>

      <div class="card table-wrap">
        ${
          list.length === 0
            ? `<div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <h4>Sin reservas que coincidan con el filtro</h4>
              </div>`
            : `<table class="data-table">
                <thead>
                  <tr>
                    <th>Código / Cliente</th>
                    <th>Servicio(s)</th>
                    <th>Fecha y hora</th>
                    <th>Especialista</th>
                    <th>Copago / Total</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${list
                    .map(
                      (a) => `
                    <tr>
                      <td>
                        <strong>${UI.esc(a.code)}</strong> · ${UI.esc(a.clientName)}
                        <div style="font-size:12px; color:var(--ink-muted);">${UI.esc(a.clientPhone)}</div>
                        ${a.clientEmail ? `<div style="font-size:11.5px; color:var(--ink-muted);">${UI.esc(a.clientEmail)}</div>` : ''}
                      </td>
                      <td>
                        ${UI.esc(a.services.map((s) => s.name).join(', '))}
                        <div style="font-size:11.5px; color:var(--ink-muted);">${UI.formatDuration(a.totalDuration)}</div>
                      </td>
                      <td style="white-space:nowrap;">
                        <strong>${UI.esc(UI.formatDateShort(a.date))}</strong>
                        <div style="font-size:12px; color:var(--ink-secondary);">${UI.formatTime12(a.startTime)} – ${UI.formatTime12(a.endTime)}</div>
                      </td>
                      <td>${UI.esc(a.employeeName)}</td>
                      <td style="white-space:nowrap;">
                        <strong style="color:var(--primary-hover);">${UI.formatMoney(a.totalCopago)}</strong>
                        <div style="font-size:11.5px; color:var(--ink-muted);">de ${UI.formatMoney(a.totalPrice)}</div>
                        ${
                          a.receiptName || a.receiptDataUrl
                            ? `<button type="button" class="link-btn" style="font-size:11.5px;" data-adm-receipt="${UI.esc(a.id)}">Ver comprobante</button>`
                            : `<span style="font-size:11px; color:var(--ink-muted);">Confirm. manual</span>`
                        }
                      </td>
                      <td>${UI.statusBadge(a.status)}</td>
                      <td>
                        <div class="table-actions">
                          ${
                            a.status === 'pendiente_verificacion'
                              ? `<button type="button" class="btn btn-success btn-sm" data-adm-status="${UI.esc(a.id)}" data-new-status="confirmada">Aprobar</button>`
                              : ''
                          }
                          ${
                            a.status === 'confirmada'
                              ? `<button type="button" class="btn btn-soft btn-sm" data-adm-status="${UI.esc(a.id)}" data-new-status="completada">Completar</button>`
                              : ''
                          }
                          <button type="button" class="btn btn-secondary btn-sm" data-adm-edit-apt="${UI.esc(a.id)}">Editar</button>
                          <button type="button" class="btn btn-danger btn-sm" data-adm-del-apt="${UI.esc(a.id)}">Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>`
        }
      </div>
    `;
  }

  /* ---------------------------- Services Tab ----------------------------- */
  function renderServicesTab(st) {
    const cats = ['Todos', ...Store.CATEGORIES];
    const filtered =
      adminState.serviceCatFilter === 'Todos'
        ? st.services
        : st.services.filter((s) => s.category === adminState.serviceCatFilter);

    return `
      <div class="toolbar">
        <div class="category-pills" style="margin-bottom:0;">
          ${cats
            .map(
              (c) => `<button type="button" class="cat-pill ${adminState.serviceCatFilter === c ? 'is-active' : ''}" data-adm-svc-cat="${UI.esc(c)}">${UI.esc(c)}</button>`
            )
            .join('')}
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="addServiceBtn">+ Nuevo servicio</button>
      </div>

      <div class="admin-cards-grid">
        ${filtered
          .map(
            (s) => `
          <div class="card admin-service-card ${s.active ? '' : 'is-inactive'}">
            <div style="display:flex; gap:12px; align-items:flex-start;">
              <div class="service-thumb" style="width:64px; height:64px;">
                ${s.image ? `<img src="${UI.esc(s.image)}" alt="${UI.esc(s.name)}" />` : UI.esc(s.name[0])}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                  <span class="service-cat">${UI.esc(s.category)}</span>
                  <span class="pill" style="background:${s.active ? 'var(--success-bg)' : 'var(--bg-soft)'}; color:${s.active ? 'var(--success)' : 'var(--ink-muted)'};">
                    ${s.active ? 'Activo' : 'Oculto'}
                  </span>
                </div>
                <strong style="display:block; font-size:15px;">${UI.esc(s.name)}</strong>
                <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">${UI.esc(s.description)}</div>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-top:10px; border-top:1px solid var(--border);">
              <div style="display:flex; gap:10px; font-size:13px; align-items:center; flex-wrap:wrap;">
                <strong>${UI.formatMoney(s.price)}</strong>
                <span class="service-copago">Copago ${UI.formatMoney(s.copago)}</span>
                <span class="pill">${UI.formatDuration(s.durationMin)}</span>
              </div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-svc="${UI.esc(s.id)}">Editar</button>
                <button type="button" class="btn btn-ghost-sm" data-toggle-svc="${UI.esc(s.id)}">${s.active ? 'Ocultar' : 'Activar'}</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-svc="${UI.esc(s.id)}">Eliminar</button>
              </div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  /* --------------------------- Employees Tab ----------------------------- */
  function renderEmployeesTab(st) {
    return `
      <div class="toolbar">
        <div>
          <h3 style="font-family:var(--font-serif); font-size:24px;">Cuentas de Empleados</h3>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-secondary);">Crea, edita, activa/desactiva o elimina especialistas.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="addEmpBtn">+ Nuevo empleado</button>
      </div>

      <div class="admin-cards-grid">
        ${st.employees
          .map((e) => {
            const aptCount = st.appointments.filter((a) => a.employeeId === e.id && a.status !== 'cancelada').length;
            const unread = Store.getUnreadCountForEmployee(e.id);
            return `
            <div class="card card-pad ${e.active ? '' : 'is-inactive'}" style="${e.active ? '' : 'opacity:0.65;'}">
              <div style="display:flex; gap:12px; align-items:flex-start; margin-bottom:12px;">
                <div class="avatar" style="background:${UI.esc(e.avatarColor)};">${UI.esc(Store.initials(e.name))}</div>
                <div style="flex:1; min-width:0;">
                  <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                    <strong style="font-size:15.5px;">${UI.esc(e.name)}</strong>
                    <span class="pill" style="background:${e.active ? 'var(--success-bg)' : 'var(--bg-soft)'}; color:${e.active ? 'var(--success)' : 'var(--ink-muted)'};">
                      ${e.active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <div style="font-size:12.5px; color:var(--ink-secondary);">${UI.esc(e.roleTitle || 'Especialista')}</div>
                  <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">${UI.esc(e.email)}${e.phone ? ` · ${UI.esc(e.phone)}` : ''}</div>
                </div>
              </div>
              <div class="emp-cats" style="margin-bottom:12px;">
                ${(e.serviceCategories || []).map((c) => `<span class="pill pill-rose">${UI.esc(c.split('(')[0].trim())}</span>`).join('')}
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-top:10px; border-top:1px solid var(--border); font-size:12.5px;">
                <span style="color:var(--ink-secondary);"><strong>${aptCount}</strong> citas · <strong>${unread}</strong> notif. sin leer</span>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-emp="${UI.esc(e.id)}">Editar</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-emp="${UI.esc(e.id)}">Eliminar</button>
                </div>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>
    `;
  }

  /* ----------------------------- Hours Tab ------------------------------- */
  function renderHoursTab(st) {
    const bh = st.businessHours;
    return `
      <div class="card card-pad" style="max-width:680px;">
        <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:4px;">Horarios de Atención del Estudio</h3>
        <p style="margin:0 0 16px; font-size:13px; color:var(--ink-secondary);">
          Define los días y franjas en que el negocio abre. Ningún cliente podrá agendar fuera de este horario.
        </p>

        <form id="admHoursForm">
          <div class="field" style="max-width:240px;">
            <label for="slotIntervalSel">Intervalo entre franjas horarias</label>
            <select class="select" id="slotIntervalSel">
              <option value="15" ${bh.slotIntervalMin === 15 ? 'selected' : ''}>Cada 15 minutos</option>
              <option value="30" ${bh.slotIntervalMin === 30 ? 'selected' : ''}>Cada 30 minutos</option>
              <option value="45" ${bh.slotIntervalMin === 45 ? 'selected' : ''}>Cada 45 minutos</option>
              <option value="60" ${bh.slotIntervalMin === 60 ? 'selected' : ''}>Cada 60 minutos</option>
            </select>
          </div>

          ${[1, 2, 3, 4, 5, 6, 0]
            .map((dayIdx) => {
              const d = bh.days[dayIdx] || { enabled: false, open: '09:00', close: '18:00' };
              return `
              <div class="schedule-row" data-biz-day="${dayIdx}">
                <label class="schedule-day-toggle">
                  <input type="checkbox" class="biz-enabled" ${d.enabled ? 'checked' : ''} />
                  <span>${Store.DAY_NAMES[dayIdx]}</span>
                </label>
                <div class="schedule-times">
                  <input type="time" class="input biz-open" value="${UI.esc(d.open)}" ${d.enabled ? '' : 'disabled'} />
                  <span>a</span>
                  <input type="time" class="input biz-close" value="${UI.esc(d.close)}" ${d.enabled ? '' : 'disabled'} />
                </div>
              </div>
            `;
            })
            .join('')}

          <button type="submit" class="btn btn-primary" style="margin-top:18px;">Guardar horarios de atención</button>
        </form>
      </div>
    `;
  }

  /* ------------------------------ Bank Tab ------------------------------- */
  function renderBankTab(st) {
    const bank = st.bankConfig;
    return `
      <div class="split-grid">
        <div class="card card-pad">
          <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:4px;">Configuración de Cuenta Bancaria Única</h3>
          <p style="margin:0 0 16px; font-size:13px; color:var(--ink-secondary);">
            Esta es la única cuenta mostrada a todos los clientes en el paso de pago del copago. Los cambios aplican de inmediato.
          </p>
          <form id="admBankForm">
            <div class="form-grid">
              <div class="field">
                <label for="bkName">Entidad bancaria *</label>
                <input type="text" class="input" id="bkName" value="${UI.esc(bank.bankName)}" required />
              </div>
              <div class="field">
                <label for="bkType">Tipo de cuenta *</label>
                <select class="select" id="bkType">
                  <option value="Ahorros" ${bank.accountType === 'Ahorros' ? 'selected' : ''}>Ahorros</option>
                  <option value="Corriente" ${bank.accountType === 'Corriente' ? 'selected' : ''}>Corriente</option>
                  <option value="Billetera digital (Nequi / Daviplata)" ${bank.accountType.includes('Billetera') ? 'selected' : ''}>Billetera digital (Nequi / Daviplata)</option>
                </select>
              </div>
              <div class="field span-2">
                <label for="bkNumber">Número de cuenta *</label>
                <input type="text" class="input" id="bkNumber" value="${UI.esc(bank.accountNumber)}" required />
              </div>
              <div class="field">
                <label for="bkHolder">Titular de la cuenta *</label>
                <input type="text" class="input" id="bkHolder" value="${UI.esc(bank.accountHolder)}" required />
              </div>
              <div class="field">
                <label for="bkDoc">Documento / NIT *</label>
                <input type="text" class="input" id="bkDoc" value="${UI.esc(bank.documentId)}" required />
              </div>
              <div class="field span-2">
                <label for="bkInstr">Instrucciones para el cliente</label>
                <textarea class="textarea" id="bkInstr">${UI.esc(bank.instructions)}</textarea>
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-lg">Actualizar cuenta bancaria única</button>
            <div style="margin-top:8px; font-size:11.5px; color:var(--ink-muted);">
              Última actualización: ${new Date(bank.updatedAt).toLocaleString('es-ES')}
            </div>
          </form>
        </div>

        <div>
          <h4 style="margin-bottom:10px; color:var(--ink-secondary); font-size:13px; text-transform:uppercase; letter-spacing:0.06em;">
            Vista previa para el cliente
          </h4>
          <div class="bank-card" id="bankPreviewCard">
            <div class="bank-card-top">
              <div>
                <div class="bank-chip">Cuenta bancaria única del estudio</div>
                <div class="bank-name" id="prevBkName">${UI.esc(bank.bankName)}</div>
              </div>
              <div class="bank-copago-pill">Copago ejemplo</div>
            </div>
            <div class="bank-number-row">
              <span class="bank-number" id="prevBkNum">${UI.esc(bank.accountNumber)}</span>
              <span class="bank-copy-btn">Copiar cuenta</span>
            </div>
            <div class="bank-details-grid">
              <div class="bank-detail-item"><small>Tipo</small><strong id="prevBkType">${UI.esc(bank.accountType)}</strong></div>
              <div class="bank-detail-item"><small>Titular</small><strong id="prevBkHolder">${UI.esc(bank.accountHolder)}</strong></div>
              <div class="bank-detail-item"><small>Documento</small><strong id="prevBkDoc">${UI.esc(bank.documentId)}</strong></div>
            </div>
            <div class="bank-instructions" id="prevBkInstr">${UI.esc(bank.instructions)}</div>
          </div>
          <div class="alert alert-info">
            Solo puede existir <strong>una cuenta bancaria activa</strong> en el sistema para garantizar que todos los pagos de copago lleguen centralizados al estudio.
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------------------ Data Tab ------------------------------- */
  function renderDataTab(st) {
    return `
      <div class="split-grid">
        <div class="card card-pad">
          <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:8px;">Resumen de Base de Datos Local</h3>
          <p style="font-size:13px; color:var(--ink-secondary); margin-top:0;">
            Todo el estado del prototipo se almacena en <code>localStorage</code> de tu navegador para que puedas probar el flujo completo sin servidor.
          </p>
          <div class="summary-meta-box" style="margin-bottom:16px;">
            <div class="summary-meta-row"><span>Servicios registrados</span><strong>${st.services.length}</strong></div>
            <div class="summary-meta-row"><span>Empleados registrados</span><strong>${st.employees.length}</strong></div>
            <div class="summary-meta-row"><span>Administradores</span><strong>${st.admins.length}</strong></div>
            <div class="summary-meta-row"><span>Citas históricas</span><strong>${st.appointments.length}</strong></div>
            <div class="summary-meta-row"><span>Notificaciones emitidas</span><strong>${st.notifications.length}</strong></div>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="exportJsonBtn">Descargar respaldo JSON</button>
            <label class="btn btn-soft" style="cursor:pointer;">
              Importar respaldo JSON
              <input type="file" id="importJsonInput" accept=".json,application/json" class="hidden" />
            </label>
          </div>
        </div>

        <div class="card card-pad">
          <h3 style="font-family:var(--font-serif); font-size:24px; margin-bottom:8px;">Restablecer prototipo</h3>
          <p style="font-size:13px; color:var(--ink-secondary); margin-top:0;">
            Borra los cambios realizados y restaura los servicios, empleados, cuenta bancaria y citas de ejemplo iniciales.
          </p>
          <button type="button" class="btn btn-danger" id="admResetDemoBtn">Restablecer datos demo</button>
        </div>
      </div>
    `;
  }

  /* ------------------------------- Modals -------------------------------- */
  function openServiceModal(existing = null) {
    UI.openModal({
      title: existing ? 'Editar servicio' : 'Nuevo servicio',
      bodyHtml: `
        <form id="svcModalForm">
          <div class="field">
            <label for="svcName">Nombre del servicio *</label>
            <input type="text" class="input" id="svcName" value="${UI.esc(existing?.name || '')}" required />
          </div>
          <div class="field">
            <label for="svcCat">Categoría *</label>
            <select class="select" id="svcCat">
              ${Store.CATEGORIES.map((c) => `<option value="${UI.esc(c)}" ${existing?.category === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="svcDesc">Descripción</label>
            <textarea class="textarea" id="svcDesc">${UI.esc(existing?.description || '')}</textarea>
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="svcDur">Duración (min) *</label>
              <input type="number" class="input" id="svcDur" min="15" step="15" value="${existing?.durationMin || 60}" required />
            </div>
            <div class="field">
              <label for="svcPrice">Precio total (COP) *</label>
              <input type="number" class="input" id="svcPrice" min="0" step="1000" value="${existing?.price ?? 50000}" required />
            </div>
            <div class="field">
              <label for="svcCopago">Copago / Anticipo (COP) *</label>
              <input type="number" class="input" id="svcCopago" min="0" step="1000" value="${existing?.copago ?? 15000}" required />
            </div>
            <div class="field" style="justify-content:center;">
              <label class="checkbox-row" style="margin-top:0;">
                <input type="checkbox" id="svcActive" ${existing?.active !== false ? 'checked' : ''} />
                <span>Visible para clientes</span>
              </label>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
        <button type="submit" form="svcModalForm" class="btn btn-primary">${existing ? 'Guardar cambios' : 'Crear servicio'}</button>
      `,
      onMount: (body, footer, close) => {
        footer.querySelector('[data-close-modal]').addEventListener('click', close);
        body.querySelector('#svcModalForm').addEventListener('submit', (e) => {
          e.preventDefault();
          Store.saveService({
            id: existing?.id,
            name: body.querySelector('#svcName').value.trim(),
            category: body.querySelector('#svcCat').value,
            description: body.querySelector('#svcDesc').value.trim(),
            durationMin: Number(body.querySelector('#svcDur').value),
            price: Number(body.querySelector('#svcPrice').value),
            copago: Number(body.querySelector('#svcCopago').value),
            active: body.querySelector('#svcActive').checked,
          });
          UI.toast({ title: existing ? 'Servicio actualizado' : 'Servicio creado', type: 'success' });
          close();
        });
      },
    });
  }

  function openEmployeeModal(existing = null) {
    UI.openModal({
      title: existing ? 'Editar empleado' : 'Nuevo empleado',
      bodyHtml: `
        <form id="empModalForm">
          <div id="empModalErr"></div>
          <div class="form-grid">
            <div class="field span-2">
              <label for="emName">Nombre completo *</label>
              <input type="text" class="input" id="emName" value="${UI.esc(existing?.name || '')}" required />
            </div>
            <div class="field">
              <label for="emEmail">Correo electrónico *</label>
              <input type="email" class="input" id="emEmail" value="${UI.esc(existing?.email || '')}" required />
            </div>
            <div class="field">
              <label for="emPhone">Teléfono</label>
              <input type="tel" class="input" id="emPhone" value="${UI.esc(existing?.phone || '')}" />
            </div>
            <div class="field">
              <label for="emRole">Cargo / Especialidad</label>
              <input type="text" class="input" id="emRole" value="${UI.esc(existing?.roleTitle || '')}" />
            </div>
            <div class="field">
              <label for="emPass">${existing ? 'Nueva contraseña (opcional)' : 'Contraseña *'}</label>
              <input type="password" class="input" id="emPass" placeholder="Mínimo 6 caracteres" ${existing ? '' : 'required minlength="6"'} />
            </div>
          </div>
          <div class="field">
            <label>Categorías que atiende *</label>
            <div class="check-grid" id="emModalCats">
              ${Store.CATEGORIES.map((c) => {
                const chk = (existing?.serviceCategories || []).includes(c);
                return `<label class="check-chip ${chk ? 'is-checked' : ''}"><input type="checkbox" value="${UI.esc(c)}" ${chk ? 'checked' : ''} /><span>${UI.esc(c)}</span></label>`;
              }).join('')}
            </div>
          </div>
          <label class="checkbox-row">
            <input type="checkbox" id="emActive" ${existing?.active !== false ? 'checked' : ''} />
            <span>Cuenta activa (puede iniciar sesión y recibir citas)</span>
          </label>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
        <button type="submit" form="empModalForm" class="btn btn-primary">${existing ? 'Guardar cambios' : 'Crear empleado'}</button>
      `,
      onMount: (body, footer, close) => {
        footer.querySelector('[data-close-modal]').addEventListener('click', close);
        body.querySelectorAll('#emModalCats input').forEach((chk) => {
          chk.addEventListener('change', () => chk.closest('.check-chip')?.classList.toggle('is-checked', chk.checked));
        });
        body.querySelector('#empModalForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const cats = Array.from(body.querySelectorAll('#emModalCats input:checked')).map((i) => i.value);
          if (cats.length === 0) {
            body.querySelector('#empModalErr').innerHTML = `<div class="alert alert-warning">Selecciona al menos una categoría.</div>`;
            return;
          }
          const res = await Store.saveEmployeeAdmin({
            id: existing?.id,
            name: body.querySelector('#emName').value,
            email: body.querySelector('#emEmail').value,
            phone: body.querySelector('#emPhone').value,
            roleTitle: body.querySelector('#emRole').value,
            newPassword: body.querySelector('#emPass').value,
            serviceCategories: cats,
            active: body.querySelector('#emActive').checked,
          });
          if (!res.ok) {
            body.querySelector('#empModalErr').innerHTML = `<div class="alert alert-danger">${UI.esc(res.error)}</div>`;
            return;
          }
          UI.toast({ title: existing ? 'Empleado actualizado' : 'Empleado creado', type: 'success' });
          close();
        });
      },
    });
  }

  function openEditAppointmentModal(apt) {
    const emps = Store.getState().employees;
    UI.openModal({
      title: `Editar cita · ${apt.code}`,
      bodyHtml: `
        <form id="aptModalForm">
          <div class="form-grid">
            <div class="field span-2">
              <label for="apName">Cliente</label>
              <input type="text" class="input" id="apName" value="${UI.esc(apt.clientName)}" required />
            </div>
            <div class="field">
              <label for="apPhone">Teléfono</label>
              <input type="text" class="input" id="apPhone" value="${UI.esc(apt.clientPhone)}" required />
            </div>
            <div class="field">
              <label for="apStatus">Estado</label>
              <select class="select" id="apStatus">
                ${Object.entries(Store.STATUS_LABELS)
                  .map(([v, l]) => `<option value="${v}" ${apt.status === v ? 'selected' : ''}>${l}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="apDate">Fecha</label>
              <input type="date" class="input" id="apDate" value="${UI.esc(apt.date)}" required />
            </div>
            <div class="field">
              <label for="apStart">Hora inicio</label>
              <input type="time" class="input" id="apStart" value="${UI.esc(apt.startTime)}" required />
            </div>
            <div class="field span-2">
              <label for="apEmp">Especialista asignada</label>
              <select class="select" id="apEmp">
                ${emps.map((e) => `<option value="${UI.esc(e.id)}" ${apt.employeeId === e.id ? 'selected' : ''}>${UI.esc(e.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field span-2">
              <label for="apNotes">Notas</label>
              <textarea class="textarea" id="apNotes">${UI.esc(apt.notes || '')}</textarea>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancelar</button>
        <button type="submit" form="aptModalForm" class="btn btn-primary">Guardar cambios</button>
      `,
      onMount: (body, footer, close) => {
        footer.querySelector('[data-close-modal]').addEventListener('click', close);
        body.querySelector('#aptModalForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const start = body.querySelector('#apStart').value;
          const end = Store.minToTime(Store.timeToMin(start) + Number(apt.totalDuration || 60));
          Store.updateAppointment(apt.id, {
            clientName: body.querySelector('#apName').value.trim(),
            clientPhone: body.querySelector('#apPhone').value.trim(),
            status: body.querySelector('#apStatus').value,
            date: body.querySelector('#apDate').value,
            startTime: start,
            endTime: end,
            employeeId: body.querySelector('#apEmp').value,
            notes: body.querySelector('#apNotes').value.trim(),
          });
          UI.toast({ title: `Cita ${apt.code} actualizada`, type: 'success' });
          close();
        });
      },
    });
  }

  /* ---------------------------- Panel Events ----------------------------- */
  function bindPanelEvents(root, st) {
    root.querySelector('#admLogoutBtn')?.addEventListener('click', () => {
      Store.logoutAdmin();
      UI.toast({ title: 'Sesión administradora cerrada', duration: 2200 });
    });

    root.querySelector('#admGoBankBtn')?.addEventListener('click', () => {
      adminState.panelTab = 'bank';
      render();
    });

    root.querySelectorAll('[data-adm-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        adminState.panelTab = tab.dataset.admTab;
        render();
      });
    });

    // Appointments filters & actions
    const searchInput = root.querySelector('#admSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        adminState.search = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('admSearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }
    root.querySelector('#admStatusFilter')?.addEventListener('change', (e) => {
      adminState.statusFilter = e.target.value;
      render();
    });
    root.querySelector('#admEmpFilter')?.addEventListener('change', (e) => {
      adminState.employeeFilter = e.target.value;
      render();
    });
    root.querySelector('#exportCsvBtn')?.addEventListener('click', () => downloadCsv(st.appointments));

    root.querySelectorAll('[data-adm-receipt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const apt = st.appointments.find((a) => a.id === btn.dataset.admReceipt);
        if (apt) UI.openReceiptModal(apt);
      });
    });
    root.querySelectorAll('[data-adm-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.updateAppointment(btn.dataset.admStatus, { status: btn.dataset.newStatus });
        UI.toast({ title: 'Estado de cita actualizado', type: 'success' });
      });
    });
    root.querySelectorAll('[data-adm-edit-apt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const apt = st.appointments.find((a) => a.id === btn.dataset.admEditApt);
        if (apt) openEditAppointmentModal(apt);
      });
    });
    root.querySelectorAll('[data-adm-del-apt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('¿Seguro que deseas eliminar esta cita del historial?')) {
          Store.deleteAppointment(btn.dataset.admDelApt);
          UI.toast({ title: 'Cita eliminada', type: 'default' });
        }
      });
    });

    // Services CRUD
    root.querySelectorAll('[data-adm-svc-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminState.serviceCatFilter = btn.dataset.admSvcCat;
        render();
      });
    });
    root.querySelector('#addServiceBtn')?.addEventListener('click', () => openServiceModal(null));
    root.querySelectorAll('[data-edit-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const svc = st.services.find((s) => s.id === btn.dataset.editSvc);
        if (svc) openServiceModal(svc);
      });
    });
    root.querySelectorAll('[data-toggle-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const svc = st.services.find((s) => s.id === btn.dataset.toggleSvc);
        if (svc) Store.saveService(Object.assign({}, svc, { active: !svc.active }));
      });
    });
    root.querySelectorAll('[data-del-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('¿Eliminar este servicio definitivamente?')) {
          Store.deleteService(btn.dataset.delSvc);
          UI.toast({ title: 'Servicio eliminado' });
        }
      });
    });

    // Employees CRUD
    root.querySelector('#addEmpBtn')?.addEventListener('click', () => openEmployeeModal(null));
    root.querySelectorAll('[data-edit-emp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emp = st.employees.find((e) => e.id === btn.dataset.editEmp);
        if (emp) openEmployeeModal(emp);
      });
    });
    root.querySelectorAll('[data-del-emp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('¿Eliminar esta cuenta de empleado?')) {
          Store.deleteEmployee(btn.dataset.delEmp);
          UI.toast({ title: 'Empleado eliminado' });
        }
      });
    });

    // Hours
    root.querySelectorAll('[data-biz-day]').forEach((row) => {
      const chk = row.querySelector('.biz-enabled');
      chk?.addEventListener('change', () => {
        row.querySelector('.biz-open').disabled = !chk.checked;
        row.querySelector('.biz-close').disabled = !chk.checked;
      });
    });
    root.querySelector('#admHoursForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const days = {};
      root.querySelectorAll('[data-biz-day]').forEach((row) => {
        days[row.dataset.bizDay] = {
          enabled: row.querySelector('.biz-enabled').checked,
          open: row.querySelector('.biz-open').value,
          close: row.querySelector('.biz-close').value,
        };
      });
      Store.updateBusinessHours({
        slotIntervalMin: Number(root.querySelector('#slotIntervalSel').value) || 30,
        days,
      });
      UI.toast({ title: 'Horarios guardados', message: 'El calendario de reservas ya refleja el cambio.', type: 'success' });
    });

    // Bank Config + Live preview
    const bindPreview = (inputId, prevId) => {
      const el = root.querySelector(inputId);
      const pv = root.querySelector(prevId);
      if (el && pv) el.addEventListener('input', () => { pv.textContent = el.value; });
    };
    bindPreview('#bkName', '#prevBkName');
    bindPreview('#bkType', '#prevBkType');
    bindPreview('#bkNumber', '#prevBkNum');
    bindPreview('#bkHolder', '#prevBkHolder');
    bindPreview('#bkDoc', '#prevBkDoc');
    bindPreview('#bkInstr', '#prevBkInstr');

    root.querySelector('#admBankForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      Store.updateBankConfig({
        bankName: root.querySelector('#bkName').value,
        accountType: root.querySelector('#bkType').value,
        accountNumber: root.querySelector('#bkNumber').value,
        accountHolder: root.querySelector('#bkHolder').value,
        documentId: root.querySelector('#bkDoc').value,
        instructions: root.querySelector('#bkInstr').value,
      });
      UI.toast({
        title: 'Cuenta bancaria única actualizada',
        message: 'Todos los clientes verán estos nuevos datos en el paso de pago.',
        type: 'success',
      });
    });

    // Data tab
    root.querySelector('#exportJsonBtn')?.addEventListener('click', () => {
      downloadFile(Store.exportJson(), 'vivinails-backup.json', 'application/json');
    });
    root.querySelector('#importJsonInput')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = Store.importJson(reader.result);
        if (res.ok) UI.toast({ title: 'Respaldo importado con éxito', type: 'success' });
        else UI.toast({ title: 'Error al importar', message: res.error, type: 'danger' });
      };
      reader.readAsText(file);
    });
    root.querySelector('#admResetDemoBtn')?.addEventListener('click', () => {
      if (confirm('Esto restaurará todos los datos de ejemplo iniciales. ¿Continuar?')) {
        Store.resetDemo();
        UI.toast({ title: 'Datos demo restablecidos', type: 'success' });
      }
    });
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function downloadCsv(appointments) {
    const header = ['Codigo', 'Cliente', 'Telefono', 'Correo', 'Fecha', 'Inicio', 'Fin', 'Especialista', 'Servicios', 'Copago', 'Total', 'Estado'];
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = appointments.map((a) => [
      a.code,
      a.clientName,
      a.clientPhone,
      a.clientEmail,
      a.date,
      a.startTime,
      a.endTime,
      a.employeeName,
      a.services.map((s) => s.name).join(' | '),
      a.totalCopago,
      a.totalPrice,
      Store.STATUS_LABELS[a.status] || a.status,
    ].map(escCsv).join(','));
    downloadFile('\uFEFF' + [header.join(','), ...rows].join('\n'), 'citas-vivinails.csv', 'text/csv;charset=utf-8');
    UI.toast({ title: 'Archivo CSV descargado', type: 'success', duration: 2400 });
  }

  global.ViviAdmin = {
    render,
  };
})(window);
