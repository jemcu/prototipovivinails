/* ==========================================================================
   Vivi Nails Studio — State Store, Persistence, Auth & Availability Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'vivinails_studio_v1';
  const SESSION_KEY = 'vivinails_session_v1';

  const CATEGORIES = [
    'Uñas de manos (Manicure)',
    'Uñas de pies (Pedicure)',
    'Limpieza facial',
    'Pigmentación de cejas',
    'Pigmentación de labios',
  ];

  const CATEGORY_IMAGES = {
    'Uñas de manos (Manicure)': 'assets/svc-manicure.jpg',
    'Uñas de pies (Pedicure)': 'assets/svc-pedicure.jpg',
    'Limpieza facial': 'assets/svc-facial.jpg',
    'Pigmentación de cejas': 'assets/svc-cejas.jpg',
    'Pigmentación de labios': 'assets/svc-labios.svg',
  };

  const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const AVATAR_COLORS = ['#b0656a', '#8c6d62', '#6d7f76', '#9b7b56', '#7b6888', '#5b768c'];

  const STATUS_LABELS = {
    pendiente_verificacion: 'Pendiente verificación',
    confirmada: 'Confirmada',
    completada: 'Completada',
    cancelada: 'Cancelada',
  };

  /* --------------------------- Utility Helpers --------------------------- */
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(base, days) {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d;
  }

  function getWeekday(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).getDay();
  }

  function timeToMin(hhmm) {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    return h * 60 + m;
  }

  function minToTime(totalMin) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function overlaps(startA, endA, startB, endB) {
    return startA < endB && startB < endA;
  }

  function initials(name) {
    return (name || 'VN')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }

  function simpleHash(str) {
    // Fallback deterministic hash for environments where SubtleCrypto is restricted (e.g. file://)
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 'sh_' + (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  async function hashPassword(password) {
    const raw = `vivinails::${password}`;
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      try {
        const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return 'sha_' + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch (_err) {
        return simpleHash(raw);
      }
    }
    return simpleHash(raw);
  }

  function defaultSchedule(overrides = {}) {
    const base = {
      0: { enabled: false, start: '09:00', end: '14:00' }, // Domingo cerrado
      1: { enabled: true, start: '09:00', end: '19:00' },
      2: { enabled: true, start: '09:00', end: '19:00' },
      3: { enabled: true, start: '09:00', end: '19:00' },
      4: { enabled: true, start: '09:00', end: '19:00' },
      5: { enabled: true, start: '09:00', end: '19:00' },
      6: { enabled: true, start: '09:00', end: '17:00' },
    };
    return Object.assign(base, overrides);
  }

  function defaultBusinessHours() {
    return {
      slotIntervalMin: 30,
      days: {
        0: { enabled: false, open: '09:00', close: '14:00' },
        1: { enabled: true, open: '09:00', close: '19:00' },
        2: { enabled: true, open: '09:00', close: '19:00' },
        3: { enabled: true, open: '09:00', close: '19:00' },
        4: { enabled: true, open: '09:00', close: '19:00' },
        5: { enabled: true, open: '09:00', close: '19:00' },
        6: { enabled: true, open: '09:00', close: '17:00' },
      },
    };
  }

  /* ------------------------------ Seed Data ------------------------------ */
  function createSeedState() {
    const today = new Date();
    const tomorrow = toDateStr(addDays(today, 1));
    const inTwoDays = toDateStr(addDays(today, 2));
    // Ensure seed appointment dates fall on an open day (skip Sunday)
    const nextOpen1 = getWeekday(tomorrow) === 0 ? toDateStr(addDays(today, 2)) : tomorrow;
    const nextOpen2 = getWeekday(inTwoDays) === 0 ? toDateStr(addDays(today, 3)) : inTwoDays;

    const services = [
      {
        id: 'svc_mani_clasico',
        name: 'Manicure Clásico & Hidratación',
        category: 'Uñas de manos (Manicure)',
        description: 'Limado, retiro de cutícula, exfoliación suave, hidratación y esmaltado tradicional.',
        durationMin: 45,
        price: 38000,
        copago: 12000,
        active: true,
        image: CATEGORY_IMAGES['Uñas de manos (Manicure)'],
      },
      {
        id: 'svc_mani_semi',
        name: 'Manicure Semipermanente',
        category: 'Uñas de manos (Manicure)',
        description: 'Preparación profesional de uña natural y esmaltado en gel de larga duración (hasta 21 días).',
        durationMin: 60,
        price: 55000,
        copago: 18000,
        active: true,
        image: CATEGORY_IMAGES['Uñas de manos (Manicure)'],
      },
      {
        id: 'svc_mani_softgel',
        name: 'Extensiones Soft Gel',
        category: 'Uñas de manos (Manicure)',
        description: 'Extensiones ligeras de aspecto natural con diseño minimalista y brillo espejo.',
        durationMin: 90,
        price: 95000,
        copago: 30000,
        active: true,
        image: CATEGORY_IMAGES['Uñas de manos (Manicure)'],
      },
      {
        id: 'svc_pedi_spa',
        name: 'Pedicure Spa Relajante',
        category: 'Uñas de pies (Pedicure)',
        description: 'Baño aromático con sales, exfoliación, retiro de durezas, masaje y esmaltado tradicional.',
        durationMin: 60,
        price: 52000,
        copago: 15000,
        active: true,
        image: CATEGORY_IMAGES['Uñas de pies (Pedicure)'],
      },
      {
        id: 'svc_pedi_semi',
        name: 'Pedicure Semipermanente',
        category: 'Uñas de pies (Pedicure)',
        description: 'Limpieza profunda de uñas de pies con esmaltado en gel de secado rápido y brillo duradero.',
        durationMin: 60,
        price: 68000,
        copago: 20000,
        active: true,
        image: CATEGORY_IMAGES['Uñas de pies (Pedicure)'],
      },
      {
        id: 'svc_facial_prof',
        name: 'Limpieza Facial Profunda',
        category: 'Limpieza facial',
        description: 'Doble limpieza, vaporización, extracción delicada, mascarilla calmante y protección solar.',
        durationMin: 75,
        price: 110000,
        copago: 35000,
        active: true,
        image: CATEGORY_IMAGES['Limpieza facial'],
      },
      {
        id: 'svc_facial_glow',
        name: 'Hidratación Facial Glow',
        category: 'Limpieza facial',
        description: 'Protocolo revitalizante con ácido hialurónico, vitaminas y masaje drenante facial.',
        durationMin: 60,
        price: 95000,
        copago: 28000,
        active: true,
        image: CATEGORY_IMAGES['Limpieza facial'],
      },
      {
        id: 'svc_cejas_henna',
        name: 'Diseño & Pigmentación con Henna',
        category: 'Pigmentación de cejas',
        description: 'Visagismo según tu rostro, perfilado delicado y sombreado natural con henna.',
        durationMin: 45,
        price: 48000,
        copago: 15000,
        active: true,
        image: CATEGORY_IMAGES['Pigmentación de cejas'],
      },
      {
        id: 'svc_cejas_micro',
        name: 'Micropigmentación de Cejas',
        category: 'Pigmentación de cejas',
        description: 'Técnica pelo a pelo o efecto polvo sutil para cejas definidas de aspecto natural.',
        durationMin: 120,
        price: 360000,
        copago: 100000,
        active: true,
        image: CATEGORY_IMAGES['Pigmentación de cejas'],
      },
      {
        id: 'svc_labios_blush',
        name: 'Pigmentación de Labios (Lip Blush)',
        category: 'Pigmentación de labios',
        description: 'Neutralización y realce sutil del tono natural de tus labios con acabado aterciopelado.',
        durationMin: 120,
        price: 380000,
        copago: 110000,
        active: true,
        image: CATEGORY_IMAGES['Pigmentación de labios'],
      },
    ];

    const employees = [
      {
        id: 'emp_valeria',
        name: 'Valeria Gómez',
        email: 'valeria@vivinails.com',
        phone: '300 412 8821',
        passwordHash: simpleHash('vivinails::demo123'),
        roleTitle: 'Nail Artist Senior',
        avatarColor: '#b0656a',
        serviceCategories: ['Uñas de manos (Manicure)', 'Uñas de pies (Pedicure)'],
        active: true,
        schedule: defaultSchedule(),
        blockedDates: [],
        blockedSlots: [],
      },
      {
        id: 'emp_camila',
        name: 'Camila Rojas',
        email: 'camila@vivinails.com',
        phone: '311 558 4302',
        passwordHash: simpleHash('vivinails::demo123'),
        roleTitle: 'Especialista en Estética & Facial',
        avatarColor: '#6d7f76',
        serviceCategories: ['Limpieza facial', 'Pigmentación de cejas', 'Uñas de manos (Manicure)'],
        active: true,
        schedule: defaultSchedule({
          1: { enabled: true, start: '10:00', end: '19:00' },
          6: { enabled: true, start: '09:00', end: '16:00' },
        }),
        blockedDates: [],
        blockedSlots: [],
      },
      {
        id: 'emp_sofia',
        name: 'Sofía Martínez',
        email: 'sofia@vivinails.com',
        phone: '320 914 6670',
        passwordHash: simpleHash('vivinails::demo123'),
        roleTitle: 'Master en Micropigmentación',
        avatarColor: '#9b7b56',
        serviceCategories: ['Pigmentación de cejas', 'Pigmentación de labios', 'Uñas de pies (Pedicure)', 'Limpieza facial'],
        active: true,
        schedule: defaultSchedule({
          1: { enabled: false, start: '09:00', end: '19:00' }, // Lunes descansa
          2: { enabled: true, start: '09:30', end: '19:00' },
          3: { enabled: true, start: '09:30', end: '19:00' },
          4: { enabled: true, start: '09:30', end: '19:00' },
          5: { enabled: true, start: '09:30', end: '19:00' },
          6: { enabled: true, start: '09:00', end: '17:00' },
        }),
        blockedDates: [],
        blockedSlots: [],
      },
    ];

    const admins = [
      {
        id: 'adm_viviana',
        name: 'Viviana Herrera',
        email: 'admin@vivinails.com',
        passwordHash: simpleHash('vivinails::admin123'),
        role: 'Propietaria / Administradora',
        createdAt: new Date().toISOString(),
      },
    ];

    const bankConfig = {
      bankName: 'Bancolombia',
      accountType: 'Ahorros',
      accountNumber: '245-000841-92',
      accountHolder: 'Vivi Nails Studio S.A.S.',
      documentId: 'NIT 901.482.310-4',
      instructions:
        'Realiza la transferencia del copago/anticipo antes de confirmar tu cita y adjunta el comprobante. El saldo restante se paga en el estudio el día de tu atención.',
      updatedAt: new Date().toISOString(),
    };

    const appointments = [
      {
        id: 'apt_seed_1',
        code: 'VN-1021',
        clientName: 'Mariana Salazar',
        clientPhone: '315 782 1190',
        clientEmail: 'mariana.salazar@correo.com',
        notes: 'Prefiere tonos nude rosados.',
        services: [
          {
            id: 'svc_mani_semi',
            name: 'Manicure Semipermanente',
            category: 'Uñas de manos (Manicure)',
            durationMin: 60,
            price: 55000,
            copago: 18000,
          },
        ],
        totalPrice: 55000,
        totalCopago: 18000,
        totalDuration: 60,
        date: nextOpen1,
        startTime: '10:00',
        endTime: '11:00',
        employeeId: 'emp_valeria',
        employeeName: 'Valeria Gómez',
        paymentMethod: 'transferencia',
        receiptName: 'comprobante-mariana.png',
        receiptDataUrl: null,
        paymentConfirmed: true,
        status: 'confirmada',
        createdAt: addDays(today, -1).toISOString(),
      },
      {
        id: 'apt_seed_2',
        code: 'VN-1022',
        clientName: 'Laura Méndez',
        clientPhone: '301 664 2034',
        clientEmail: 'laura.mendez@correo.com',
        notes: 'Primera vez en limpieza facial.',
        services: [
          {
            id: 'svc_facial_prof',
            name: 'Limpieza Facial Profunda',
            category: 'Limpieza facial',
            durationMin: 75,
            price: 110000,
            copago: 35000,
          },
        ],
        totalPrice: 110000,
        totalCopago: 35000,
        totalDuration: 75,
        date: nextOpen1,
        startTime: '11:30',
        endTime: '12:45',
        employeeId: 'emp_camila',
        employeeName: 'Camila Rojas',
        paymentMethod: 'transferencia',
        receiptName: 'transferencia-laura.jpg',
        receiptDataUrl: null,
        paymentConfirmed: true,
        status: 'pendiente_verificacion',
        createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
      },
      {
        id: 'apt_seed_3',
        code: 'VN-1023',
        clientName: 'Daniela Ortiz',
        clientPhone: '318 409 7751',
        clientEmail: 'daniela.o@correo.com',
        notes: 'Consulta previa para Lip Blush.',
        services: [
          {
            id: 'svc_labios_blush',
            name: 'Pigmentación de Labios (Lip Blush)',
            category: 'Pigmentación de labios',
            durationMin: 120,
            price: 380000,
            copago: 110000,
          },
        ],
        totalPrice: 380000,
        totalCopago: 110000,
        totalDuration: 120,
        date: nextOpen2,
        startTime: '14:00',
        endTime: '16:00',
        employeeId: 'emp_sofia',
        employeeName: 'Sofía Martínez',
        paymentMethod: 'transferencia',
        receiptName: 'pago-daniela.png',
        receiptDataUrl: null,
        paymentConfirmed: true,
        status: 'confirmada',
        createdAt: new Date(Date.now() - 3600 * 1000 * 6).toISOString(),
      },
    ];

    const notifications = [
      {
        id: 'ntf_seed_1',
        employeeId: 'emp_valeria',
        appointmentId: 'apt_seed_1',
        type: 'new_booking',
        title: 'Nueva cita asignada',
        clientName: 'Mariana Salazar',
        servicesSummary: 'Manicure Semipermanente',
        date: nextOpen1,
        startTime: '10:00',
        endTime: '11:00',
        copago: 18000,
        read: false,
        createdAt: addDays(today, -1).toISOString(),
      },
      {
        id: 'ntf_seed_2',
        employeeId: 'emp_camila',
        appointmentId: 'apt_seed_2',
        type: 'new_booking',
        title: 'Nueva cita asignada',
        clientName: 'Laura Méndez',
        servicesSummary: 'Limpieza Facial Profunda',
        date: nextOpen1,
        startTime: '11:30',
        endTime: '12:45',
        copago: 35000,
        read: false,
        createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
      },
      {
        id: 'ntf_seed_3',
        employeeId: 'emp_sofia',
        appointmentId: 'apt_seed_3',
        type: 'new_booking',
        title: 'Nueva cita asignada',
        clientName: 'Daniela Ortiz',
        servicesSummary: 'Pigmentación de Labios (Lip Blush)',
        date: nextOpen2,
        startTime: '14:00',
        endTime: '16:00',
        copago: 110000,
        read: false,
        createdAt: new Date(Date.now() - 3600 * 1000 * 6).toISOString(),
      },
    ];

    return {
      version: 1,
      nextCodeNumber: 1024,
      services,
      employees,
      admins,
      bankConfig,
      businessHours: defaultBusinessHours(),
      appointments,
      notifications,
    };
  }

  /* --------------------------- Store Management -------------------------- */
  let state = loadState();
  let session = loadSession();
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.services && parsed.employees && parsed.bankConfig) {
          return parsed;
        }
      }
    } catch (_err) {
      // Fallback to seed
    }
    const seed = createSeedState();
    saveStateRaw(seed);
    return seed;
  }

  function saveStateRaw(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      // If quota exceeded due to large base64 receipt image, strip dataUrls from oldest records and retry
      try {
        const cloned = JSON.parse(JSON.stringify(data));
        cloned.appointments.forEach((a) => {
          if (a.receiptDataUrl && a.receiptDataUrl.length > 100000) {
            a.receiptDataUrl = null;
          }
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloned));
        state = cloned;
        return true;
      } catch (_err2) {
        return false;
      }
    }
  }

  function commit(reason = 'update') {
    saveStateRaw(state);
    listeners.forEach((fn) => fn(state, reason));
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_err) {}
    return { employeeId: null, adminId: null };
  }

  function saveSession() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_err) {}
  }

  /* ------------------------- Cross-tab Live Sync ------------------------- */
  global.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        const prevNotifIds = new Set(state.notifications.map((n) => n.id));
        state = JSON.parse(e.newValue);
        const newNotifs = state.notifications.filter((n) => !prevNotifIds.has(n.id));
        listeners.forEach((fn) => fn(state, 'external', newNotifs));
      } catch (_err) {}
    }
  });

  /* ------------------------- Availability Engine ------------------------- */
  function isBusinessOpenOn(dateStr) {
    const dayCfg = state.businessHours.days[getWeekday(dateStr)];
    return Boolean(dayCfg && dayCfg.enabled);
  }

  function getSelectedServicesMeta(serviceIds) {
    const selected = serviceIds
      .map((id) => state.services.find((s) => s.id === id && s.active))
      .filter(Boolean);
    const totalDuration = selected.reduce((sum, s) => sum + Number(s.durationMin || 0), 0);
    const totalPrice = selected.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const totalCopago = selected.reduce((sum, s) => sum + Number(s.copago || 0), 0);
    const requiredCategories = Array.from(new Set(selected.map((s) => s.category)));
    return { selected, totalDuration, totalPrice, totalCopago, requiredCategories };
  }

  function isEmployeeAvailableForSlot(emp, requiredCategories, dateStr, startTime, durationMin, ignoreAppointmentId = null) {
    if (!emp || !emp.active) return false;
    // Must perform ALL required service categories
    const canDoAll = requiredCategories.every((cat) => (emp.serviceCategories || []).includes(cat));
    if (!canDoAll) return false;

    // Must not have blocked the entire date
    if ((emp.blockedDates || []).includes(dateStr)) return false;

    // Must fit within business hours
    const weekday = getWeekday(dateStr);
    const bizDay = state.businessHours.days[weekday];
    if (!bizDay || !bizDay.enabled) return false;
    const slotStart = timeToMin(startTime);
    const slotEnd = slotStart + durationMin;
    if (slotStart < timeToMin(bizDay.open) || slotEnd > timeToMin(bizDay.close)) return false;

    // Must fit within employee weekly schedule
    const empDay = emp.schedule && emp.schedule[weekday];
    if (!empDay || !empDay.enabled) return false;
    if (slotStart < timeToMin(empDay.start) || slotEnd > timeToMin(empDay.end)) return false;

    // Must not be in the past if today
    const now = new Date();
    if (dateStr === toDateStr(now)) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (slotStart <= nowMin + 15) return false;
    }

    // Must not overlap any employee blocked slot on this date
    const hasBlockedOverlap = (emp.blockedSlots || []).some((bs) => {
      if (bs.date !== dateStr) return false;
      return overlaps(slotStart, slotEnd, timeToMin(bs.start), timeToMin(bs.end));
    });
    if (hasBlockedOverlap) return false;

    // Must not overlap any active (non-cancelled) appointment
    const hasApptOverlap = state.appointments.some((apt) => {
      if (apt.id === ignoreAppointmentId) return false;
      if (apt.status === 'cancelada') return false;
      if (apt.employeeId !== emp.id || apt.date !== dateStr) return false;
      return overlaps(slotStart, slotEnd, timeToMin(apt.startTime), timeToMin(apt.endTime));
    });
    if (hasApptOverlap) return false;

    return true;
  }

  function getAvailableEmployeesForSlot(serviceIds, dateStr, startTime, ignoreAppointmentId = null) {
    const { totalDuration, requiredCategories } = getSelectedServicesMeta(serviceIds);
    if (!totalDuration || !dateStr || !startTime) return [];
    return state.employees.filter((emp) =>
      isEmployeeAvailableForSlot(emp, requiredCategories, dateStr, startTime, totalDuration, ignoreAppointmentId)
    );
  }

  function getAvailableTimeSlots(serviceIds, dateStr) {
    const { totalDuration } = getSelectedServicesMeta(serviceIds);
    if (!totalDuration || !dateStr) return [];
    const bizDay = state.businessHours.days[getWeekday(dateStr)];
    if (!bizDay || !bizDay.enabled) return [];

    const openMin = timeToMin(bizDay.open);
    const closeMin = timeToMin(bizDay.close);
    const step = Number(state.businessHours.slotIntervalMin) || 30;
    const slots = [];

    for (let t = openMin; t + totalDuration <= closeMin; t += step) {
      const startTime = minToTime(t);
      const emps = getAvailableEmployeesForSlot(serviceIds, dateStr, startTime);
      if (emps.length > 0) {
        slots.push({
          time: startTime,
          endTime: minToTime(t + totalDuration),
          availableCount: emps.length,
        });
      }
    }
    return slots;
  }

  function hasAnyAvailabilityOnDate(serviceIds, dateStr) {
    return getAvailableTimeSlots(serviceIds, dateStr).length > 0;
  }

  /* ------------------------------ Auth API ------------------------------- */
  function getCurrentEmployee() {
    if (!session.employeeId) return null;
    const emp = state.employees.find((e) => e.id === session.employeeId);
    if (!emp) {
      session.employeeId = null;
      saveSession();
      return null;
    }
    return emp;
  }

  function getCurrentAdmin() {
    if (!session.adminId) return null;
    const adm = state.admins.find((a) => a.id === session.adminId);
    if (!adm) {
      session.adminId = null;
      saveSession();
      return null;
    }
    return adm;
  }

  async function verifyHash(plain, storedHash) {
    const sha = await hashPassword(plain);
    if (sha === storedHash) return true;
    const fallback = simpleHash(`vivinails::${plain}`);
    return fallback === storedHash;
  }

  async function loginEmployee(email, password) {
    const norm = (email || '').trim().toLowerCase();
    const emp = state.employees.find((e) => e.email.toLowerCase() === norm);
    if (!emp) return { ok: false, error: 'No encontramos una cuenta de empleado con ese correo.' };
    if (!emp.active) return { ok: false, error: 'Esta cuenta de empleado está desactivada. Contacta al administrador.' };
    const valid = await verifyHash(password, emp.passwordHash);
    if (!valid) return { ok: false, error: 'Contraseña incorrecta.' };
    session.employeeId = emp.id;
    saveSession();
    listeners.forEach((fn) => fn(state, 'auth'));
    return { ok: true, employee: emp };
  }

  async function registerEmployee({ name, email, phone, password, roleTitle, serviceCategories }) {
    const norm = (email || '').trim().toLowerCase();
    if (!name.trim() || !norm || !password) {
      return { ok: false, error: 'Completa todos los campos obligatorios.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }
    if (state.employees.some((e) => e.email.toLowerCase() === norm)) {
      return { ok: false, error: 'Ya existe un empleado registrado con ese correo.' };
    }
    if (!serviceCategories || serviceCategories.length === 0) {
      return { ok: false, error: 'Selecciona al menos una categoría de servicio.' };
    }
    const emp = {
      id: uid('emp'),
      name: name.trim(),
      email: norm,
      phone: (phone || '').trim(),
      passwordHash: await hashPassword(password),
      roleTitle: (roleTitle || 'Especialista en Belleza').trim(),
      avatarColor: AVATAR_COLORS[state.employees.length % AVATAR_COLORS.length],
      serviceCategories,
      active: true,
      schedule: defaultSchedule(),
      blockedDates: [],
      blockedSlots: [],
    };
    state.employees.push(emp);
    session.employeeId = emp.id;
    saveSession();
    commit('employee_registered');
    return { ok: true, employee: emp };
  }

  function logoutEmployee() {
    session.employeeId = null;
    saveSession();
    listeners.forEach((fn) => fn(state, 'auth'));
  }

  async function loginAdmin(email, password) {
    const norm = (email || '').trim().toLowerCase();
    const adm = state.admins.find((a) => a.email.toLowerCase() === norm);
    if (!adm) return { ok: false, error: 'No encontramos una cuenta administradora con ese correo.' };
    const valid = await verifyHash(password, adm.passwordHash);
    if (!valid) return { ok: false, error: 'Contraseña incorrecta.' };
    session.adminId = adm.id;
    saveSession();
    listeners.forEach((fn) => fn(state, 'auth'));
    return { ok: true, admin: adm };
  }

  async function registerAdmin({ name, email, password }) {
    const norm = (email || '').trim().toLowerCase();
    if (!name.trim() || !norm || !password) {
      return { ok: false, error: 'Completa todos los campos obligatorios.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }
    if (state.admins.some((a) => a.email.toLowerCase() === norm)) {
      return { ok: false, error: 'Ya existe un administrador con ese correo.' };
    }
    const adm = {
      id: uid('adm'),
      name: name.trim(),
      email: norm,
      passwordHash: await hashPassword(password),
      role: 'Administrador',
      createdAt: new Date().toISOString(),
    };
    state.admins.push(adm);
    session.adminId = adm.id;
    saveSession();
    commit('admin_registered');
    return { ok: true, admin: adm };
  }

  function logoutAdmin() {
    session.adminId = null;
    saveSession();
    listeners.forEach((fn) => fn(state, 'auth'));
  }

  /* --------------------------- Appointments API -------------------------- */
  function createAppointment(payload) {
    const {
      serviceIds,
      date,
      startTime,
      employeeId,
      clientName,
      clientPhone,
      clientEmail,
      notes,
      receiptName,
      receiptDataUrl,
      paymentConfirmed,
    } = payload;

    const meta = getSelectedServicesMeta(serviceIds);
    if (meta.selected.length === 0) {
      return { ok: false, error: 'Debes seleccionar al menos un servicio.' };
    }
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp || !isEmployeeAvailableForSlot(emp, meta.requiredCategories, date, startTime, meta.totalDuration)) {
      return { ok: false, error: 'El empleado seleccionado ya no está disponible en ese horario. Elige otro horario o especialista.' };
    }

    const endTime = minToTime(timeToMin(startTime) + meta.totalDuration);
    const code = `VN-${state.nextCodeNumber++}`;
    const apt = {
      id: uid('apt'),
      code,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: (clientEmail || '').trim(),
      notes: (notes || '').trim(),
      services: meta.selected.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        durationMin: s.durationMin,
        price: s.price,
        copago: s.copago,
      })),
      totalPrice: meta.totalPrice,
      totalCopago: meta.totalCopago,
      totalDuration: meta.totalDuration,
      date,
      startTime,
      endTime,
      employeeId: emp.id,
      employeeName: emp.name,
      paymentMethod: 'transferencia',
      receiptName: receiptName || null,
      receiptDataUrl: receiptDataUrl || null,
      paymentConfirmed: Boolean(paymentConfirmed),
      status: 'pendiente_verificacion',
      createdAt: new Date().toISOString(),
    };

    state.appointments.unshift(apt);

    // Immediate Notification for the assigned employee
    const notif = {
      id: uid('ntf'),
      employeeId: emp.id,
      appointmentId: apt.id,
      type: 'new_booking',
      title: 'Nueva cita reservada',
      clientName: apt.clientName,
      servicesSummary: apt.services.map((s) => s.name).join(', '),
      date: apt.date,
      startTime: apt.startTime,
      endTime: apt.endTime,
      copago: apt.totalCopago,
      read: false,
      createdAt: new Date().toISOString(),
    };
    state.notifications.unshift(notif);

    commit('appointment_created');
    return { ok: true, appointment: apt, notification: notif };
  }

  function updateAppointment(id, updates) {
    const idx = state.appointments.findIndex((a) => a.id === id);
    if (idx === -1) return { ok: false, error: 'Cita no encontrada.' };
    const current = state.appointments[idx];
    const next = Object.assign({}, current, updates);

    if (updates.employeeId && updates.employeeId !== current.employeeId) {
      const emp = state.employees.find((e) => e.id === updates.employeeId);
      if (emp) {
        next.employeeName = emp.name;
        state.notifications.unshift({
          id: uid('ntf'),
          employeeId: emp.id,
          appointmentId: next.id,
          type: 'reassigned',
          title: 'Cita reasignada a tu agenda',
          clientName: next.clientName,
          servicesSummary: next.services.map((s) => s.name).join(', '),
          date: next.date,
          startTime: next.startTime,
          endTime: next.endTime,
          copago: next.totalCopago,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (updates.status && updates.status !== current.status && updates.status === 'cancelada') {
      state.notifications.unshift({
        id: uid('ntf'),
        employeeId: next.employeeId,
        appointmentId: next.id,
        type: 'cancelled',
        title: 'Cita cancelada',
        clientName: next.clientName,
        servicesSummary: next.services.map((s) => s.name).join(', '),
        date: next.date,
        startTime: next.startTime,
        endTime: next.endTime,
        copago: next.totalCopago,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    state.appointments[idx] = next;
    commit('appointment_updated');
    return { ok: true, appointment: next };
  }

  function deleteAppointment(id) {
    state.appointments = state.appointments.filter((a) => a.id !== id);
    state.notifications = state.notifications.filter((n) => n.appointmentId !== id);
    commit('appointment_deleted');
  }

  function lookupAppointments(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return [];
    const digits = q.replace(/\D/g, '');
    return state.appointments.filter((a) => {
      if (a.code.toLowerCase() === q) return true;
      if (a.clientEmail && a.clientEmail.toLowerCase() === q) return true;
      if (digits.length >= 6 && (a.clientPhone || '').replace(/\D/g, '').includes(digits)) return true;
      return false;
    });
  }

  /* -------------------------- Notifications API -------------------------- */
  function getNotificationsForEmployee(empId) {
    return state.notifications.filter((n) => n.employeeId === empId);
  }

  function getUnreadCountForEmployee(empId) {
    return state.notifications.filter((n) => n.employeeId === empId && !n.read).length;
  }

  function getTotalUnreadNotifications() {
    const emp = getCurrentEmployee();
    if (emp) return getUnreadCountForEmployee(emp.id);
    return state.notifications.filter((n) => !n.read).length;
  }

  function markNotificationRead(id) {
    const n = state.notifications.find((item) => item.id === id);
    if (n && !n.read) {
      n.read = true;
      commit('notif_read');
    }
  }

  function markAllNotificationsRead(empId) {
    let changed = false;
    state.notifications.forEach((n) => {
      if (n.employeeId === empId && !n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (changed) commit('notif_read_all');
  }

  /* ---------------------------- Services CRUD ---------------------------- */
  function saveService(data) {
    if (data.id) {
      const idx = state.services.findIndex((s) => s.id === data.id);
      if (idx !== -1) {
        state.services[idx] = Object.assign({}, state.services[idx], data, {
          image: CATEGORY_IMAGES[data.category] || state.services[idx].image,
        });
        commit('service_updated');
        return state.services[idx];
      }
    }
    const created = {
      id: uid('svc'),
      name: data.name,
      category: data.category,
      description: data.description || '',
      durationMin: Number(data.durationMin) || 60,
      price: Number(data.price) || 0,
      copago: Number(data.copago) || 0,
      active: data.active !== false,
      image: CATEGORY_IMAGES[data.category] || '',
    };
    state.services.push(created);
    commit('service_created');
    return created;
  }

  function deleteService(id) {
    state.services = state.services.filter((s) => s.id !== id);
    commit('service_deleted');
  }

  /* --------------------------- Employees CRUD ---------------------------- */
  async function saveEmployeeAdmin(data) {
    const normEmail = (data.email || '').trim().toLowerCase();
    if (data.id) {
      const idx = state.employees.findIndex((e) => e.id === data.id);
      if (idx === -1) return { ok: false, error: 'Empleado no encontrado.' };
      const dup = state.employees.some((e) => e.id !== data.id && e.email.toLowerCase() === normEmail);
      if (dup) return { ok: false, error: 'Ya existe otro empleado con ese correo.' };
      const updated = Object.assign({}, state.employees[idx], {
        name: data.name.trim(),
        email: normEmail,
        phone: (data.phone || '').trim(),
        roleTitle: (data.roleTitle || '').trim(),
        serviceCategories: data.serviceCategories || [],
        active: data.active !== false,
      });
      if (data.newPassword && data.newPassword.length >= 6) {
        updated.passwordHash = await hashPassword(data.newPassword);
      }
      state.employees[idx] = updated;
      commit('employee_updated');
      return { ok: true, employee: updated };
    } else {
      if (!data.newPassword || data.newPassword.length < 6) {
        return { ok: false, error: 'Ingresa una contraseña de al menos 6 caracteres.' };
      }
      if (state.employees.some((e) => e.email.toLowerCase() === normEmail)) {
        return { ok: false, error: 'Ya existe un empleado con ese correo.' };
      }
      const created = {
        id: uid('emp'),
        name: data.name.trim(),
        email: normEmail,
        phone: (data.phone || '').trim(),
        roleTitle: (data.roleTitle || 'Especialista').trim(),
        passwordHash: await hashPassword(data.newPassword),
        avatarColor: AVATAR_COLORS[state.employees.length % AVATAR_COLORS.length],
        serviceCategories: data.serviceCategories || [],
        active: data.active !== false,
        schedule: defaultSchedule(),
        blockedDates: [],
        blockedSlots: [],
      };
      state.employees.push(created);
      commit('employee_created');
      return { ok: true, employee: created };
    }
  }

  function updateEmployeeSelf(empId, updates) {
    const idx = state.employees.findIndex((e) => e.id === empId);
    if (idx === -1) return null;
    state.employees[idx] = Object.assign({}, state.employees[idx], updates);
    commit('employee_self_updated');
    return state.employees[idx];
  }

  function deleteEmployee(id) {
    state.employees = state.employees.filter((e) => e.id !== id);
    if (session.employeeId === id) {
      session.employeeId = null;
      saveSession();
    }
    commit('employee_deleted');
  }

  /* ------------------------- Bank & Hours Config ------------------------- */
  function updateBankConfig(cfg) {
    state.bankConfig = {
      bankName: (cfg.bankName || '').trim(),
      accountType: (cfg.accountType || 'Ahorros').trim(),
      accountNumber: (cfg.accountNumber || '').trim(),
      accountHolder: (cfg.accountHolder || '').trim(),
      documentId: (cfg.documentId || '').trim(),
      instructions: (cfg.instructions || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    commit('bank_updated');
  }

  function updateBusinessHours(hoursCfg) {
    state.businessHours = hoursCfg;
    commit('hours_updated');
  }

  /* -------------------------- Reset / Backup ----------------------------- */
  function resetDemo() {
    state = createSeedState();
    session = { employeeId: null, adminId: null };
    saveSession();
    commit('reset');
  }

  function exportJson() {
    return JSON.stringify(state, null, 2);
  }

  function importJson(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.services) || !Array.isArray(parsed.employees) || !parsed.bankConfig) {
        return { ok: false, error: 'El archivo no tiene una estructura válida de Vivi Nails.' };
      }
      state = parsed;
      commit('import');
      return { ok: true };
    } catch (_err) {
      return { ok: false, error: 'El archivo JSON no pudo leerse correctamente.' };
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  global.ViviStore = {
    CATEGORIES,
    CATEGORY_IMAGES,
    DAY_NAMES,
    STATUS_LABELS,
    toDateStr,
    addDays,
    getWeekday,
    timeToMin,
    minToTime,
    initials,
    getState: () => state,
    subscribe,
    // Availability
    isBusinessOpenOn,
    getSelectedServicesMeta,
    getAvailableEmployeesForSlot,
    getAvailableTimeSlots,
    hasAnyAvailabilityOnDate,
    // Auth
    getCurrentEmployee,
    getCurrentAdmin,
    loginEmployee,
    registerEmployee,
    logoutEmployee,
    loginAdmin,
    registerAdmin,
    logoutAdmin,
    // Appointments
    createAppointment,
    updateAppointment,
    deleteAppointment,
    lookupAppointments,
    // Notifications
    getNotificationsForEmployee,
    getUnreadCountForEmployee,
    getTotalUnreadNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    // CRUD
    saveService,
    deleteService,
    saveEmployeeAdmin,
    updateEmployeeSelf,
    deleteEmployee,
    updateBankConfig,
    updateBusinessHours,
    // Utils
    resetDemo,
    exportJson,
    importJson,
  };
})(window);
