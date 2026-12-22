/* ==========================================================================
   Vivi Nails Studio — Client View (No Registration Required)
   ========================================================================== */

(function (global) {
  'use strict';

  const Store = global.ViviStore;
  const UI = global.ViviUI;

  const clientState = {
    step: 1, // 1: Servicios, 2: Fecha y Hora, 3: Especialista, 4: Datos y Pago, 5: Confirmación
    categoryFilter: 'Todos',
    selectedServiceIds: [],
    calendarMonth: null, // Date pointing to 1st of displayed month
    selectedDate: null,
    selectedTime: null,
    selectedEmployeeId: null,
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    notes: '',
    receiptName: null,
    receiptDataUrl: null,
    paymentConfirmed: false,
    confirmedAppointment: null,
  };

  function ensureCalendarInit() {
    if (!clientState.calendarMonth) {
      const now = new Date();
      clientState.calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    }
  }

  function formatStudioHoursSummary() {
    const bh = Store.getState().businessHours.days;
    const active = [1, 2, 3, 4, 5].filter((d) => bh[d]?.enabled);
    if (active.length === 0) return 'Horario configurable';
    const sample = bh[active[0]];
    const sat = bh[6]?.enabled ? ` · Sáb ${bh[6].open}–${bh[6].close}` : '';
    return `Lun–Vie ${sample.open}–${sample.close}${sat}`;
  }

  function render() {
    const root = document.getElementById('view-client');
    if (!root) return;
    ensureCalendarInit();

    if (clientState.step === 5 && clientState.confirmedAppointment) {
      root.innerHTML = renderConfirmation(clientState.confirmedAppointment);
      bindConfirmationEvents(root);
      return;
    }

    const meta = Store.getSelectedServicesMeta(clientState.selectedServiceIds);
    // Clean up stale selections if services/schedules changed
    if (clientState.selectedDate && clientState.selectedTime && meta.selected.length > 0) {
      const emps = Store.getAvailableEmployeesForSlot(
        clientState.selectedServiceIds,
        clientState.selectedDate,
        clientState.selectedTime
      );
      if (emps.length === 0) {
        clientState.selectedTime = null;
        clientState.selectedEmployeeId = null;
      } else if (clientState.selectedEmployeeId && !emps.some((e) => e.id === clientState.selectedEmployeeId)) {
        clientState.selectedEmployeeId = null;
      }
    }

    root.innerHTML = `
      ${clientState.step === 1 ? renderHero() : ''}
      <div class="container booking-section" id="bookingSection">
        ${renderStepper(meta)}
        <div class="booking-layout">
          <div class="booking-main">
            ${clientState.step === 1 ? renderStepServices() : ''}
            ${clientState.step === 2 ? renderStepDateTime(meta) : ''}
            ${clientState.step === 3 ? renderStepEmployee(meta) : ''}
            ${clientState.step === 4 ? renderStepPayment(meta) : ''}
          </div>
          <aside class="card summary-card" aria-label="Resumen de tu reserva">
            ${renderSummarySidebar(meta)}
          </aside>
        </div>
      </div>
    `;

    bindEvents(root, meta);
  }

  function renderHero() {
    return `
      <section class="hero">
        <div class="container hero-inner">
          <div>
            <div class="hero-eyebrow">Reserva en línea · Sin crear cuenta</div>
            <h1 class="hero-title">Tu momento de <em>belleza</em> y cuidado personal</h1>
            <p class="hero-desc">
              Agenda manicure, pedicure, limpieza facial y pigmentación con nuestras especialistas.
              Elige tu horario en tiempo real y asegura tu cita mediante copago bancario.
            </p>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-lg" id="heroBookBtn">Reservar una cita</button>
              <button type="button" class="btn btn-secondary btn-lg" id="heroLookupBtn">Consultar mi reserva</button>
            </div>
            <div class="hero-meta">
              <span class="hero-meta-item">🕒 ${UI.esc(formatStudioHoursSummary())}</span>
              <span class="hero-meta-item">✨ ${Store.getState().employees.filter((e) => e.active).length} especialistas activas</span>
              <span class="hero-meta-item">💳 Copago seguro por transferencia</span>
            </div>
          </div>
          <div class="hero-visual">
            <img src="assets/hero-studio.jpg" alt="Vivi Nails Estudio de Belleza" />
            <div class="hero-floating-card">
              <span class="hero-floating-dot"></span>
              <div>
                <strong>Disponibilidad en tiempo real</strong>
                <div style="font-size:11.5px; color:var(--ink-muted);">Notificación inmediata al especialista</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderStepper(meta) {
    const can2 = meta.selected.length > 0;
    const can3 = can2 && Boolean(clientState.selectedDate && clientState.selectedTime);
    const can4 = can3 && Boolean(clientState.selectedEmployeeId);

    const steps = [
      { n: 1, title: 'Servicios', sub: meta.selected.length ? `${meta.selected.length} eleg.` : 'Paso 1', enabled: true },
      { n: 2, title: 'Fecha y hora', sub: clientState.selectedTime ? `${UI.formatTime12(clientState.selectedTime)}` : 'Paso 2', enabled: can2 },
      { n: 3, title: 'Especialista', sub: clientState.selectedEmployeeId ? 'Elegida' : 'Paso 3', enabled: can3 },
      { n: 4, title: 'Datos y copago', sub: 'Confirmar', enabled: can4 },
    ];

    return `
      <nav class="stepper" aria-label="Pasos de reserva">
        ${steps
          .map((s) => {
            const active = clientState.step === s.n;
            const done = clientState.step > s.n;
            return `
              <button type="button" class="step-btn ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}"
                data-goto-step="${s.n}" ${!s.enabled ? 'disabled' : ''}>
                <span class="step-num">${done ? '✓' : s.n}</span>
                <span class="step-label">
                  <small>${UI.esc(s.sub)}</small>
                  <strong>${UI.esc(s.title)}</strong>
                </span>
              </button>
            `;
          })
          .join('')}
      </nav>
    `;
  }

  function renderStepServices() {
    const allActive = Store.getState().services.filter((s) => s.active);
    const filtered =
      clientState.categoryFilter === 'Todos'
        ? allActive
        : allActive.filter((s) => s.category === clientState.categoryFilter);

    const cats = ['Todos', ...Store.CATEGORIES];

    return `
      <div class="booking-main-header">
        <h2>Elige tus servicios</h2>
        <p>Puedes seleccionar uno o combinar varios tratamientos en una misma cita.</p>
      </div>

      <div class="category-pills" role="tablist" aria-label="Categorías de servicio">
        ${cats
          .map(
            (cat) => `
          <button type="button" class="cat-pill ${clientState.categoryFilter === cat ? 'is-active' : ''}"
            data-cat="${UI.esc(cat)}">${UI.esc(cat)}</button>
        `
          )
          .join('')}
      </div>

      ${
        filtered.length === 0
          ? `<div class="card empty-state">
              <div class="empty-state-icon">✦</div>
              <h4>No hay servicios activos en esta categoría</h4>
              <p>Prueba otra categoría o activa servicios desde el Panel de Administrador.</p>
            </div>`
          : `<div class="services-grid">
              ${filtered
                .map((svc) => {
                  const selected = clientState.selectedServiceIds.includes(svc.id);
                  return `
                  <button type="button" class="service-card ${selected ? 'is-selected' : ''}" data-service-id="${UI.esc(svc.id)}">
                    <span class="service-check" aria-hidden="true">✓</span>
                    <div class="service-thumb">
                      ${
                        svc.image
                          ? `<img src="${UI.esc(svc.image)}" alt="${UI.esc(svc.name)}" loading="lazy" />`
                          : UI.esc(svc.name[0])
                      }
                    </div>
                    <div class="service-info">
                      <span class="service-cat">${UI.esc(svc.category)}</span>
                      <span class="service-name">${UI.esc(svc.name)}</span>
                      <span class="service-desc">${UI.esc(svc.description)}</span>
                      <div class="service-meta">
                        <span class="service-price">${UI.formatMoney(svc.price)}</span>
                        <span class="pill">${UI.formatDuration(svc.durationMin)}</span>
                        <span class="service-copago">Copago ${UI.formatMoney(svc.copago)}</span>
                      </div>
                    </div>
                  </button>
                `;
                })
                .join('')}
            </div>`
      }

      <div class="step-nav-bar">
        <span style="font-size:13px; color:var(--ink-muted);">
          ${
            clientState.selectedServiceIds.length
              ? `${clientState.selectedServiceIds.length} servicio(s) seleccionado(s)`
              : 'Selecciona al menos un servicio para continuar'
          }
        </span>
        <button type="button" class="btn btn-primary" data-next-step="2" ${clientState.selectedServiceIds.length === 0 ? 'disabled' : ''}>
          Elegir fecha y hora →
        </button>
      </div>
    `;
  }

  function renderStepDateTime(meta) {
    const year = clientState.calendarMonth.getFullYear();
    const month = clientState.calendarMonth.getMonth();
    const monthLabel = clientState.calendarMonth.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    const firstDayIdx = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = Store.toDateStr(new Date());

    const dayCells = [];
    for (let i = 0; i < firstDayIdx; i++) {
      dayCells.push(`<span class="cal-day is-empty"></span>`);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isPast = dateStr < todayStr;
      const isOpen = Store.isBusinessOpenOn(dateStr);
      const hasSlots = !isPast && isOpen && Store.hasAnyAvailabilityOnDate(clientState.selectedServiceIds, dateStr);
      const disabled = isPast || !isOpen || !hasSlots;
      const selected = clientState.selectedDate === dateStr;
      const isToday = dateStr === todayStr;

      dayCells.push(`
        <button type="button"
          class="cal-day ${selected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}"
          data-date="${dateStr}"
          ${disabled ? 'disabled' : ''}
          title="${isPast ? 'Fecha pasada' : !isOpen ? 'Estudio cerrado' : !hasSlots ? 'Sin especialistas disponibles' : 'Disponible'}">
          ${d}
        </button>
      `);
    }

    const slots = clientState.selectedDate
      ? Store.getAvailableTimeSlots(clientState.selectedServiceIds, clientState.selectedDate)
      : [];

    const now = new Date();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

    return `
      <div class="booking-main-header">
        <h2>Fecha y horario</h2>
        <p>Solo mostramos las franjas con especialistas disponibles para tus servicios (${UI.formatDuration(meta.totalDuration)} en total).</p>
      </div>

      <div class="datetime-grid">
        <div class="card card-pad">
          <div class="calendar-header">
            <button type="button" class="icon-btn" id="calPrevBtn" ${isCurrentMonth ? 'disabled style="opacity:.35;cursor:not-allowed;"' : ''} aria-label="Mes anterior">‹</button>
            <div class="calendar-month">${UI.esc(monthLabel)}</div>
            <button type="button" class="icon-btn" id="calNextBtn" aria-label="Mes siguiente">›</button>
          </div>
          <div class="calendar-weekdays">
            <span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span>
          </div>
          <div class="calendar-days">
            ${dayCells.join('')}
          </div>
          <div style="margin-top:12px; font-size:11.5px; color:var(--ink-muted);">
            Los días tachados están cerrados o no tienen disponibilidad para la combinación de servicios elegida.
          </div>
        </div>

        <div class="card card-pad">
          <h3 style="font-family:var(--font-serif); font-size:22px; margin-bottom:6px;">
            ${clientState.selectedDate ? UI.formatDateShort(clientState.selectedDate) : 'Selecciona una fecha'}
          </h3>
          <p style="margin:0 0 14px; font-size:12.5px; color:var(--ink-muted);">
            ${
              clientState.selectedDate
                ? `${slots.length} horario(s) disponible(s)`
                : 'Elige un día en el calendario para ver las horas libres.'
            }
          </p>

          ${
            !clientState.selectedDate
              ? `<div class="empty-state" style="padding:26px 10px;">
                  <div class="empty-state-icon">📅</div>
                  <p style="margin:0;">Primero haz clic en un día disponible.</p>
                </div>`
              : slots.length === 0
              ? `<div class="alert alert-warning">
                  No hay horarios disponibles para esta fecha. Prueba otro día o revisa si hay especialistas asignados a todas las categorías elegidas.
                </div>`
              : `<div class="slots-grid">
                  ${slots
                    .map(
                      (sl) => `
                    <button type="button" class="slot-btn ${clientState.selectedTime === sl.time ? 'is-selected' : ''}" data-time="${sl.time}">
                      <span>${UI.formatTime12(sl.time)}</span>
                      <small>${sl.availableCount} disp.</small>
                    </button>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>

      <div class="step-nav-bar">
        <button type="button" class="btn btn-secondary" data-goto-step="1">← Servicios</button>
        <button type="button" class="btn btn-primary" data-next-step="3" ${!(clientState.selectedDate && clientState.selectedTime) ? 'disabled' : ''}>
          Elegir especialista →
        </button>
      </div>
    `;
  }

  function renderStepEmployee(meta) {
    const availableEmps = Store.getAvailableEmployeesForSlot(
      clientState.selectedServiceIds,
      clientState.selectedDate,
      clientState.selectedTime
    );
    const endTime = Store.minToTime(Store.timeToMin(clientState.selectedTime) + meta.totalDuration);

    return `
      <div class="booking-main-header">
        <h2>Elige tu especialista</h2>
        <p>
          Mostrando únicamente el personal disponible el
          <strong>${UI.esc(UI.formatDateLong(clientState.selectedDate))}</strong>
          de <strong>${UI.formatTime12(clientState.selectedTime)}</strong> a <strong>${UI.formatTime12(endTime)}</strong>
          para tus servicios seleccionados.
        </p>
      </div>

      ${
        availableEmps.length === 0
          ? `<div class="alert alert-warning">
              Ningún especialista cumple con disponibilidad y categoría para este horario. Regresa y elige otra fecha u hora.
            </div>`
          : `<div class="employees-grid">
              ${availableEmps
                .map((emp) => {
                  const selected = clientState.selectedEmployeeId === emp.id;
                  return `
                  <button type="button" class="emp-select-card ${selected ? 'is-selected' : ''}" data-emp-id="${UI.esc(emp.id)}">
                    <span class="service-check" aria-hidden="true">✓</span>
                    <div class="avatar" style="background:${UI.esc(emp.avatarColor)};">${UI.esc(Store.initials(emp.name))}</div>
                    <div class="emp-select-body">
                      <div class="emp-select-name">${UI.esc(emp.name)}</div>
                      <div class="emp-select-role">${UI.esc(emp.roleTitle || 'Especialista')}</div>
                      <div class="emp-cats">
                        <span class="pill" style="background:var(--success-bg); color:var(--success);">Disponible</span>
                        ${(emp.serviceCategories || [])
                          .map((cat) => `<span class="pill">${UI.esc(cat.split('(')[0].trim())}</span>`)
                          .join('')}
                      </div>
                    </div>
                  </button>
                `;
                })
                .join('')}
            </div>`
      }

      <div class="step-nav-bar">
        <button type="button" class="btn btn-secondary" data-goto-step="2">← Fecha y hora</button>
        <button type="button" class="btn btn-primary" data-next-step="4" ${!clientState.selectedEmployeeId ? 'disabled' : ''}>
          Datos y copago →
        </button>
      </div>
    `;
  }

  function renderStepPayment(meta) {
    const bank = Store.getState().bankConfig;
    const hasReceipt = Boolean(clientState.receiptName);

    return `
      <div class="booking-main-header">
        <h2>Tus datos y pago del copago</h2>
        <p>No necesitas registrarte ni crear una cuenta. Completa tu contacto y realiza el anticipo en la cuenta oficial del estudio.</p>
      </div>

      <div class="card card-pad" style="margin-bottom:18px;">
        <h3 style="font-family:var(--font-serif); font-size:22px; margin-bottom:14px;">Datos de contacto</h3>
        <div class="form-grid">
          <div class="field span-2">
            <label for="cliName">Nombre completo *</label>
            <input class="input" id="cliName" type="text" placeholder="Ej. Valentina Torres" value="${UI.esc(clientState.clientName)}" required />
          </div>
          <div class="field">
            <label for="cliPhone">Teléfono / WhatsApp *</label>
            <input class="input" id="cliPhone" type="tel" placeholder="Ej. 300 123 4567" value="${UI.esc(clientState.clientPhone)}" required />
          </div>
          <div class="field">
            <label for="cliEmail">Correo electrónico *</label>
            <input class="input" id="cliEmail" type="email" placeholder="Ej. valentina@correo.com" value="${UI.esc(clientState.clientEmail)}" required />
          </div>
          <div class="field span-2" style="margin-bottom:0;">
            <label for="cliNotes">Notas o preferencias (opcional)</label>
            <textarea class="textarea" id="cliNotes" placeholder="Color deseado, retiro previo de esmalte, sensibilidad, etc.">${UI.esc(clientState.notes)}</textarea>
          </div>
        </div>
      </div>

      <div class="bank-card">
        <div class="bank-card-top">
          <div>
            <div class="bank-chip">Cuenta bancaria única del estudio</div>
            <div class="bank-name">${UI.esc(bank.bankName)}</div>
          </div>
          <div class="bank-copago-pill">Copago: ${UI.formatMoney(meta.totalCopago)}</div>
        </div>

        <div class="bank-number-row">
          <span class="bank-number">${UI.esc(bank.accountNumber)}</span>
          <button type="button" class="bank-copy-btn" id="copyBankBtn">Copiar cuenta</button>
        </div>

        <div class="bank-details-grid">
          <div class="bank-detail-item">
            <small>Tipo de cuenta</small>
            <strong>${UI.esc(bank.accountType)}</strong>
          </div>
          <div class="bank-detail-item">
            <small>Titular</small>
            <strong>${UI.esc(bank.accountHolder)}</strong>
          </div>
          <div class="bank-detail-item">
            <small>Documento / NIT</small>
            <strong>${UI.esc(bank.documentId)}</strong>
          </div>
        </div>

        ${bank.instructions ? `<div class="bank-instructions">${UI.esc(bank.instructions)}</div>` : ''}
      </div>

      <div class="card card-pad">
        <h3 style="font-family:var(--font-serif); font-size:22px; margin-bottom:6px;">Comprobante de pago (Copago)</h3>
        <p style="margin:0 0 12px; font-size:13px; color:var(--ink-secondary);">
          Adjunta la captura o PDF de tu transferencia bancaria, o marca la casilla de confirmación para enviar tu reserva.
        </p>

        <input type="file" id="receiptFileInput" accept="image/*,.pdf" class="hidden" />
        <div class="dropzone" id="receiptDropzone" role="button" tabindex="0" aria-label="Adjuntar comprobante de pago">
          ${
            hasReceipt
              ? `<div class="dropzone-preview">
                  ${
                    clientState.receiptDataUrl && clientState.receiptDataUrl.startsWith('data:image/')
                      ? `<img src="${clientState.receiptDataUrl}" alt="Vista previa comprobante" />`
                      : `<div style="width:56px;height:56px;border-radius:8px;background:var(--primary-soft);color:var(--primary-hover);display:grid;place-items:center;font-weight:700;">PDF</div>`
                  }
                  <div style="flex:1; min-width:0;">
                    <strong style="display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${UI.esc(clientState.receiptName)}</strong>
                    <small style="color:var(--success);">Comprobante listo para enviar</small>
                  </div>
                  <button type="button" class="btn btn-danger btn-sm" id="removeReceiptBtn">Quitar</button>
                </div>`
              : `<div style="font-size:26px; color:var(--primary);">⬆</div>
                 <strong>Haz clic para adjuntar comprobante</strong>
                 <span style="font-size:12px; color:var(--ink-muted);">PNG, JPG o PDF · Opcional si confirmas manualmente abajo</span>`
          }
        </div>

        <label class="checkbox-row">
          <input type="checkbox" id="paymentConfirmedChk" ${clientState.paymentConfirmed ? 'checked' : ''} />
          <span>
            Confirmo que he realizado (o realizaré de inmediato) la transferencia del copago por
            <strong>${UI.formatMoney(meta.totalCopago)}</strong> a la cuenta <strong>${UI.esc(bank.bankName)} ${UI.esc(bank.accountNumber)}</strong>.
          </span>
        </label>
      </div>

      <div class="step-nav-bar">
        <button type="button" class="btn btn-secondary" data-goto-step="3">← Especialista</button>
        <button type="button" class="btn btn-primary btn-lg" id="confirmBookingBtn">
          Confirmar reserva
        </button>
      </div>
    `;
  }

  function renderSummarySidebar(meta) {
    const emp = clientState.selectedEmployeeId
      ? Store.getState().employees.find((e) => e.id === clientState.selectedEmployeeId)
      : null;
    const endTime = clientState.selectedTime && meta.totalDuration
      ? Store.minToTime(Store.timeToMin(clientState.selectedTime) + meta.totalDuration)
      : null;

    return `
      <div class="summary-title">Resumen de cita</div>
      ${
        meta.selected.length === 0
          ? `<div style="color:var(--ink-muted); font-size:13px; padding:12px 0;">
              Aún no has seleccionado servicios. Elige uno o varios para ver la duración y el copago requerido.
            </div>`
          : `<div class="summary-items">
              ${meta.selected
                .map(
                  (s) => `
                <div class="summary-item">
                  <div class="summary-item-left">
                    <strong>${UI.esc(s.name)}</strong>
                    <small>${UI.formatDuration(s.durationMin)} · Copago ${UI.formatMoney(s.copago)}</small>
                  </div>
                  <span>${UI.formatMoney(s.price)}</span>
                </div>
              `
                )
                .join('')}
            </div>`
      }

      ${
        clientState.selectedDate || emp
          ? `<div class="summary-meta-box">
              ${
                clientState.selectedDate
                  ? `<div class="summary-meta-row"><span>Fecha</span><strong>${UI.esc(UI.formatDateShort(clientState.selectedDate))}</strong></div>`
                  : ''
              }
              ${
                clientState.selectedTime
                  ? `<div class="summary-meta-row"><span>Horario</span><strong>${UI.formatTime12(clientState.selectedTime)}${endTime ? ` – ${UI.formatTime12(endTime)}` : ''}</strong></div>`
                  : ''
              }
              ${
                emp
                  ? `<div class="summary-meta-row"><span>Especialista</span><strong>${UI.esc(emp.name)}</strong></div>`
                  : ''
              }
            </div>`
          : ''
      }

      <div class="summary-totals">
        <div class="summary-total-row">
          <span style="color:var(--ink-secondary);">Duración total</span>
          <strong>${UI.formatDuration(meta.totalDuration)}</strong>
        </div>
        <div class="summary-total-row">
          <span style="color:var(--ink-secondary);">Total servicios</span>
          <strong>${UI.formatMoney(meta.totalPrice)}</strong>
        </div>
        <div class="summary-total-row">
          <span style="color:var(--ink-secondary);">Saldo en estudio</span>
          <strong>${UI.formatMoney(Math.max(0, meta.totalPrice - meta.totalCopago))}</strong>
        </div>
        <div class="summary-total-copago">
          <span>Copago anticipado</span>
          <strong>${UI.formatMoney(meta.totalCopago)}</strong>
        </div>
      </div>
    `;
  }

  function renderConfirmation(apt) {
    return `
      <div class="container">
        <div class="card confirmation-card">
          <div class="confirm-icon">✓</div>
          <h2 style="font-family:var(--font-serif); font-size:36px;">¡Reserva recibida!</h2>
          <p style="color:var(--ink-secondary); margin:6px 0 4px;">
            Tu cita está registrada y hemos enviado una <strong>notificación inmediata a ${UI.esc(apt.employeeName)}</strong>.
          </p>
          <div class="confirm-code">${UI.esc(apt.code)}</div>
          <div>${UI.statusBadge(apt.status)}</div>

          <div class="confirm-summary">
            <div>
              <small>Cliente</small>
              <strong>${UI.esc(apt.clientName)}</strong>
              <div style="color:var(--ink-muted); font-size:12px;">${UI.esc(apt.clientPhone)} · ${UI.esc(apt.clientEmail)}</div>
            </div>
            <div>
              <small>Especialista asignada</small>
              <strong>${UI.esc(apt.employeeName)}</strong>
            </div>
            <div>
              <small>Fecha y horario</small>
              <strong>${UI.esc(UI.formatDateLong(apt.date))}</strong>
              <div style="color:var(--ink-muted); font-size:12px;">${UI.formatTime12(apt.startTime)} – ${UI.formatTime12(apt.endTime)} (${UI.formatDuration(apt.totalDuration)})</div>
            </div>
            <div>
              <small>Copago / Total</small>
              <strong>${UI.formatMoney(apt.totalCopago)}</strong>
              <div style="color:var(--ink-muted); font-size:12px;">Total servicios: ${UI.formatMoney(apt.totalPrice)}</div>
            </div>
            <div style="grid-column: span 2;">
              <small>Servicios agendados</small>
              <strong>${UI.esc(apt.services.map((s) => s.name).join(' · '))}</strong>
            </div>
          </div>

          <div class="alert alert-info" style="text-align:left;">
            Para probar el flujo completo, cambia a la vista <strong>Empleado</strong> (inicia sesión con el especialista elegido)
            para ver la notificación recién llegada, o entra al panel <strong>Administrador</strong> para aprobar el comprobante de copago.
          </div>

          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="newBookingBtn">Agendar otra cita</button>
            <button type="button" class="btn btn-soft" id="goToEmployeeViewBtn">Ver notificación en Empleado</button>
            <button type="button" class="btn btn-secondary" id="goToAdminViewBtn">Validar en Administrador</button>
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------- Event Binding ----------------------------- */
  function bindEvents(root, meta) {
    root.querySelector('#heroBookBtn')?.addEventListener('click', () => {
      document.getElementById('bookingSection')?.scrollIntoView({ behavior: 'smooth' });
    });

    root.querySelector('#heroLookupBtn')?.addEventListener('click', openLookupModal);

    root.querySelectorAll('[data-goto-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        clientState.step = Number(btn.dataset.gotoStep);
        render();
        scrollToStepper();
      });
    });

    root.querySelectorAll('[data-next-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        clientState.step = Number(btn.dataset.nextStep);
        render();
        scrollToStepper();
      });
    });

    // Step 1: Categories & Service selection
    root.querySelectorAll('[data-cat]').forEach((pill) => {
      pill.addEventListener('click', () => {
        clientState.categoryFilter = pill.dataset.cat;
        render();
      });
    });

    root.querySelectorAll('[data-service-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.serviceId;
        const idx = clientState.selectedServiceIds.indexOf(id);
        if (idx === -1) clientState.selectedServiceIds.push(id);
        else clientState.selectedServiceIds.splice(idx, 1);
        // Reset downstream slot if combination changed
        clientState.selectedTime = null;
        clientState.selectedEmployeeId = null;
        render();
      });
    });

    // Step 2: Calendar & Time Slots
    root.querySelector('#calPrevBtn')?.addEventListener('click', () => {
      const m = clientState.calendarMonth;
      clientState.calendarMonth = new Date(m.getFullYear(), m.getMonth() - 1, 1);
      render();
    });

    root.querySelector('#calNextBtn')?.addEventListener('click', () => {
      const m = clientState.calendarMonth;
      clientState.calendarMonth = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      render();
    });

    root.querySelectorAll('[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clientState.selectedDate = btn.dataset.date;
        clientState.selectedTime = null;
        clientState.selectedEmployeeId = null;
        render();
      });
    });

    root.querySelectorAll('[data-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clientState.selectedTime = btn.dataset.time;
        clientState.selectedEmployeeId = null;
        render();
      });
    });

    // Step 3: Employee selection
    root.querySelectorAll('[data-emp-id]').forEach((card) => {
      card.addEventListener('click', () => {
        clientState.selectedEmployeeId = card.dataset.empId;
        render();
      });
    });

    // Step 4: Form & Bank Copy & File Upload
    const syncField = (id, key) => {
      const el = root.querySelector(id);
      if (el) el.addEventListener('input', (e) => { clientState[key] = e.target.value; });
    };
    syncField('#cliName', 'clientName');
    syncField('#cliPhone', 'clientPhone');
    syncField('#cliEmail', 'clientEmail');
    syncField('#cliNotes', 'notes');

    root.querySelector('#paymentConfirmedChk')?.addEventListener('change', (e) => {
      clientState.paymentConfirmed = e.target.checked;
    });

    root.querySelector('#copyBankBtn')?.addEventListener('click', () => {
      UI.copyText(Store.getState().bankConfig.accountNumber, 'Número de cuenta copiado');
    });

    const fileInput = root.querySelector('#receiptFileInput');
    const dropzone = root.querySelector('#receiptDropzone');
    if (fileInput && dropzone) {
      const handleFile = (file) => {
        if (!file) return;
        clientState.receiptName = file.name;
        if (file.type.startsWith('image/') && file.size <= 1500000) {
          const reader = new FileReader();
          reader.onload = () => {
            clientState.receiptDataUrl = reader.result;
            clientState.paymentConfirmed = true;
            render();
          };
          reader.readAsDataURL(file);
        } else {
          clientState.receiptDataUrl = null;
          clientState.paymentConfirmed = true;
          if (file.size > 1500000) {
            UI.toast({
              title: 'Archivo adjunto',
              message: 'Se guardó el nombre del archivo (la imagen es grande para vista previa local).',
              type: 'warning',
            });
          }
          render();
        }
      };

      dropzone.addEventListener('click', (e) => {
        if (e.target.closest('#removeReceiptBtn')) return;
        fileInput.click();
      });
      dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInput.click();
        }
      });
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('is-drag');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-drag'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-drag');
        handleFile(e.dataTransfer.files[0]);
      });
      fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
    }

    root.querySelector('#removeReceiptBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      clientState.receiptName = null;
      clientState.receiptDataUrl = null;
      render();
    });

    root.querySelector('#confirmBookingBtn')?.addEventListener('click', () => handleConfirm(meta));
  }

  function handleConfirm() {
    if (!clientState.clientName.trim()) {
      UI.toast({ title: 'Falta tu nombre', message: 'Ingresa tu nombre completo para continuar.', type: 'warning' });
      document.getElementById('cliName')?.focus();
      return;
    }
    if (!clientState.clientPhone.trim()) {
      UI.toast({ title: 'Falta tu teléfono', message: 'Ingresa un número de contacto o WhatsApp.', type: 'warning' });
      document.getElementById('cliPhone')?.focus();
      return;
    }
    if (!clientState.clientEmail.trim() || !clientState.clientEmail.includes('@')) {
      UI.toast({ title: 'Correo inválido', message: 'Ingresa un correo electrónico válido.', type: 'warning' });
      document.getElementById('cliEmail')?.focus();
      return;
    }
    if (!clientState.receiptName && !clientState.paymentConfirmed) {
      UI.toast({
        title: 'Confirma el copago',
        message: 'Adjunta el comprobante bancario o marca la casilla de confirmación del pago.',
        type: 'warning',
      });
      return;
    }

    const res = Store.createAppointment({
      serviceIds: clientState.selectedServiceIds,
      date: clientState.selectedDate,
      startTime: clientState.selectedTime,
      employeeId: clientState.selectedEmployeeId,
      clientName: clientState.clientName,
      clientPhone: clientState.clientPhone,
      clientEmail: clientState.clientEmail,
      notes: clientState.notes,
      receiptName: clientState.receiptName,
      receiptDataUrl: clientState.receiptDataUrl,
      paymentConfirmed: clientState.paymentConfirmed || Boolean(clientState.receiptName),
    });

    if (!res.ok) {
      UI.toast({ title: 'No se pudo completar la reserva', message: res.error, type: 'danger' });
      render();
      return;
    }

    clientState.confirmedAppointment = res.appointment;
    clientState.step = 5;
    UI.toast({
      title: `Cita ${res.appointment.code} confirmada`,
      message: `Se notificó de inmediato a ${res.appointment.employeeName}.`,
      type: 'success',
      duration: 5500,
    });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindConfirmationEvents(root) {
    root.querySelector('#newBookingBtn')?.addEventListener('click', resetBookingFlow);
    root.querySelector('#goToEmployeeViewBtn')?.addEventListener('click', () => global.ViviApp.switchRole('employee'));
    root.querySelector('#goToAdminViewBtn')?.addEventListener('click', () => global.ViviApp.switchRole('admin'));
  }

  function resetBookingFlow() {
    clientState.step = 1;
    clientState.categoryFilter = 'Todos';
    clientState.selectedServiceIds = [];
    clientState.selectedDate = null;
    clientState.selectedTime = null;
    clientState.selectedEmployeeId = null;
    clientState.clientName = '';
    clientState.clientPhone = '';
    clientState.clientEmail = '';
    clientState.notes = '';
    clientState.receiptName = null;
    clientState.receiptDataUrl = null;
    clientState.paymentConfirmed = false;
    clientState.confirmedAppointment = null;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function scrollToStepper() {
    const el = document.getElementById('bookingSection');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ----------------------- Client Lookup Modal --------------------------- */
  function openLookupModal() {
    UI.openModal({
      title: 'Consultar mi reserva',
      bodyHtml: `
        <p style="margin-top:0; font-size:13px; color:var(--ink-secondary);">
          Ingresa tu código de reserva (ej. <code>VN-1021</code>), correo electrónico o teléfono para ver el estado de tu cita sin iniciar sesión.
        </p>
        <div style="display:flex; gap:8px; margin-bottom:14px;">
          <input type="text" class="input" id="lookupInput" placeholder="VN-1021 o correo o teléfono" />
          <button type="button" class="btn btn-primary" id="lookupSearchBtn">Buscar</button>
        </div>
        <div id="lookupResults"></div>
      `,
      onMount: (bodyEl) => {
        const input = bodyEl.querySelector('#lookupInput');
        const resultsEl = bodyEl.querySelector('#lookupResults');
        const runSearch = () => {
          const list = Store.lookupAppointments(input.value);
          if (!input.value.trim()) {
            resultsEl.innerHTML = '';
            return;
          }
          if (list.length === 0) {
            resultsEl.innerHTML = `<div class="alert alert-warning">No encontramos reservas que coincidan con "${UI.esc(input.value)}".</div>`;
            return;
          }
          resultsEl.innerHTML = list
            .map(
              (a) => `
              <div class="card card-pad" style="margin-bottom:10px; padding:14px;">
                <div style="display:flex; justify-content:space-between; gap:8px; align-items:center; margin-bottom:6px;">
                  <strong>${UI.esc(a.code)} · ${UI.esc(a.clientName)}</strong>
                  ${UI.statusBadge(a.status)}
                </div>
                <div style="font-size:13px; color:var(--ink-secondary);">
                  <div>📅 ${UI.esc(UI.formatDateLong(a.date))} · ${UI.formatTime12(a.startTime)} – ${UI.formatTime12(a.endTime)}</div>
                  <div>💅 ${UI.esc(a.services.map((s) => s.name).join(', '))}</div>
                  <div>👩 Especialista: <strong>${UI.esc(a.employeeName)}</strong></div>
                  <div>💳 Copago: <strong>${UI.formatMoney(a.totalCopago)}</strong> / Total: ${UI.formatMoney(a.totalPrice)}</div>
                </div>
              </div>
            `
            )
            .join('');
        };
        bodyEl.querySelector('#lookupSearchBtn').addEventListener('click', runSearch);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') runSearch();
        });
        input.focus();
      },
    });
  }

  global.ViviClient = {
    render,
    resetBookingFlow,
    openLookupModal,
  };
})(window);
