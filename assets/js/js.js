
    (() => {
      'use strict';

      const STORAGE_KEY = 'calendar_events_v1';
      const TAGS_STORAGE_KEY = 'calendar_tags_v1';
      const SIDEBAR_WIDTH_KEY = 'calendar_sidebar_width_v1';
      const SETTINGS_STORAGE_KEY = 'calendar_settings_v1';
      const AUTH_STORAGE_KEY = 'calendar_auth_v1';
      const OAUTH_STATE_KEY = 'calendar_oauth_state_v1';
      const FIRED_REMINDERS_KEY = 'calendar_fired_reminders_v1';
      const THEME_STORAGE_KEY = 'calendar_theme_v1';
      const BACKUP_FILENAME = 'calendar-events-backup.json';
      const DEFAULT_SIDEBAR_WIDTH = 360;
      const TAG_CHIPS_LIMIT = 6;

      // Чтобы кнопка «Войти с помощью Google» (или Яндекс) работала у всех посетителей сайта сразу без ввода настроек,
      // впишите свой Client ID один раз в строки ниже:
      const PRECONFIGURED_OAUTH = {
        googleClientId: '445764536800-dfc6ai2sc0q1uso8hsch9faar1a3g3l9.apps.googleusercontent.com',
        yandexClientId: '2a33579824b5423e81601a905e7c3248'
      };

      let MONTHS_RU = [
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
      ];

      let MONTHS_SHORT_RU = [
        'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
        'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'
      ];

      let MONTHS_GENITIVE_RU = [
        'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
        'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
      ];

      let WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
      let WEEKDAYS_FULL = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

      const COLOR_PALETTE = [
        '#2563eb', // Синий
        '#16a34a', // Зелёный
        '#dc2626', // Красный
        '#d97706', // Янтарный
        '#9333ea', // Фиолетовый
        '#0891b2', // Бирюзовый
        '#db2777', // Розовый
        '#475569'  // Графит
      ];

      // Curated extended palette (36 distinct colors)
      const EXTENDED_COLOR_PALETTE = [
        '#ef4444', '#dc2626', '#b91c1c', '#991b1b', '#f43f5e', '#e11d48',
        '#f97316', '#ea580c', '#c2410c', '#f59e0b', '#d97706', '#b45309',
        '#eab308', '#ca8a04', '#84cc16', '#65a30d', '#22c55e', '#16a34a',
        '#15803d', '#10b981', '#059669', '#14b8a6', '#0d9488', '#06b6d4',
        '#0891b2', '#0ea5e9', '#0284c7', '#3b82f6', '#2563eb', '#1d4ed8',
        '#6366f1', '#4f46e5', '#8b5cf6', '#9333ea', '#c026d3', '#db2777',
        '#ec4899', '#64748b', '#475569', '#334155'
      ];

      let colorPickerOpen = false;

      let PRESET_TAGS = [
        { name: 'Работа', color: '#2563eb' },
        { name: 'Личное', color: '#16a34a' },
        { name: 'Важное', color: '#dc2626' },
        { name: 'Встреча', color: '#9333ea' },
        { name: 'Поездка', color: '#0891b2' },
        { name: 'Праздник', color: '#d97706' }
      ];

      // Internationalization (ru for Russian browser language, en for all others)
      const I18N_URL = '/assets/i18n.json';
      const LANG_STORAGE_KEY = 'calendar_lang_v1';
      let i18nDict = null;

      function detectLanguage() {
        try {
          const urlLang = new URLSearchParams(window.location.search || '').get('lang');
          if (urlLang === 'ru' || urlLang === 'en') return urlLang;
        } catch {
          // Ignore URL parsing errors
        }
        try {
          const saved = localStorage.getItem(LANG_STORAGE_KEY);
          if (saved === 'ru' || saved === 'en') return saved;
        } catch {
          // Ignore storage errors
        }
        const langs = Array.isArray(navigator.languages) && navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language || navigator.userLanguage || ''];
        const first = String(langs[0] || '').toLowerCase();
        return first.startsWith('ru') ? 'ru' : 'en';
      }

      let currentLang = detectLanguage();

      function tRaw(key) {
        if (!i18nDict) return undefined;
        const langPack = i18nDict[currentLang] || i18nDict.en || i18nDict.ru;
        if (langPack && Object.prototype.hasOwnProperty.call(langPack, key)) {
          return langPack[key];
        }
        if (i18nDict.en && Object.prototype.hasOwnProperty.call(i18nDict.en, key)) {
          return i18nDict.en[key];
        }
        if (i18nDict.ru && Object.prototype.hasOwnProperty.call(i18nDict.ru, key)) {
          return i18nDict.ru[key];
        }
        return undefined;
      }

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function t(key, vars) {
        const raw = tRaw(key);
        let str = typeof raw === 'string' ? raw : key;
        if (vars && typeof vars === 'object') {
          str = str.replace(/\{(\w+)\}/g, (_, k) => (
            Object.prototype.hasOwnProperty.call(vars, k) && vars[k] !== undefined && vars[k] !== null
              ? String(vars[k])
              : ''
          ));
        }
        return str;
      }

      function getLocale() {
        return tRaw('locale') || (currentLang === 'ru' ? 'ru-RU' : 'en-US');
      }

      function applyLanguageArrays() {
        const months = tRaw('calendar.months');
        const monthsShort = tRaw('calendar.monthsShort');
        const monthsGen = tRaw('calendar.monthsGenitive');
        const wdShort = tRaw('calendar.weekdaysShort');
        const wdFull = tRaw('calendar.weekdaysFull');
        const presetTags = tRaw('presetTags');

        if (Array.isArray(months) && months.length === 12) MONTHS_RU = months;
        if (Array.isArray(monthsShort) && monthsShort.length === 12) MONTHS_SHORT_RU = monthsShort;
        if (Array.isArray(monthsGen) && monthsGen.length === 12) MONTHS_GENITIVE_RU = monthsGen;
        if (Array.isArray(wdShort) && wdShort.length === 7) WEEKDAYS_SHORT = wdShort;
        if (Array.isArray(wdFull) && wdFull.length === 7) WEEKDAYS_FULL = wdFull;
        if (Array.isArray(presetTags) && presetTags.length > 0) {
          PRESET_TAGS = presetTags.map((tag) => ({ name: tag.name, color: tag.color }));
        }
      }

      function applyDomTranslations() {
        document.documentElement.lang = currentLang;
        document.title = t('meta.title');

        document.querySelectorAll('[data-i18n]').forEach((el) => {
          const key = el.getAttribute('data-i18n');
          if (key) el.textContent = t(key);
        });
        document.querySelectorAll('[data-i18n-html]').forEach((el) => {
          const key = el.getAttribute('data-i18n-html');
          if (key) el.innerHTML = t(key);
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
          const key = el.getAttribute('data-i18n-placeholder');
          if (key) el.setAttribute('placeholder', t(key));
        });
        document.querySelectorAll('[data-i18n-title]').forEach((el) => {
          const key = el.getAttribute('data-i18n-title');
          if (key) el.setAttribute('title', t(key));
        });
        document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
          const key = el.getAttribute('data-i18n-aria-label');
          if (key) el.setAttribute('aria-label', t(key));
        });
        document.querySelectorAll('#recWeekdaysBox .wd-pill').forEach((btn) => {
          const wd = Number(btn.dataset.wd);
          if (!Number.isNaN(wd) && WEEKDAYS_SHORT[wd]) {
            btn.textContent = WEEKDAYS_SHORT[wd];
          }
        });
      }

      async function loadI18n() {
        try {
          const res = await fetch(I18N_URL, { cache: 'no-cache' });
          if (!res.ok) return;
          const data = await res.json();
          if (data && typeof data === 'object' && (data.ru || data.en)) {
            i18nDict = data;
            applyLanguageArrays();
          }
        } catch {
          // Keep built-in Russian fallback if i18n.json cannot be fetched (e.g., file://)
        }
      }

      // Date helpers (pure local YYYY-MM-DD, no UTC drift)
      function pad2(n) {
        return String(n).padStart(2, '0');
      }

      function toIsoDate(year, monthIndex, day) {
        return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
      }

      function parseIsoDate(iso) {
        const [y, m, d] = iso.split('-').map(Number);
        return new Date(y, m - 1, d);
      }

      function formatRuDate(iso) {
        const [y, m, d] = iso.split('-').map(Number);
        return `${d} ${MONTHS_GENITIVE_RU[m - 1]} ${y}`;
      }

      function formatRuShort(iso) {
        const [, m, d] = iso.split('-').map(Number);
        return `${d} ${MONTHS_SHORT_RU[m - 1].toLowerCase()}`;
      }

      function addDaysIso(iso, delta) {
        const dt = parseIsoDate(iso);
        dt.setDate(dt.getDate() + delta);
        return toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
      }

      function getTodayIso() {
        const now = new Date();
        return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
      }

      function hexToRgba(hex, alpha) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }

      // Persistence
      function loadEvents() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return [];
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }

      let autoCloudBackupTimer = null;
      let suppressAutoCloudBackup = false;

      function saveEvents(events) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
        } catch {
          // Ignore storage quota errors gracefully
        }
        scheduleAutoCloudBackup();
      }

      function loadTags(eventsList) {
        let tags = null;
        try {
          const raw = localStorage.getItem(TAGS_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              tags = parsed.filter((t) => t && typeof t.name === 'string' && t.name.trim());
            }
          }
        } catch {
          tags = null;
        }
        if (!tags) {
          tags = PRESET_TAGS.map((t) => ({ ...t }));
          const known = new Set(tags.map((t) => t.name.toLowerCase()));
          for (const ev of eventsList) {
            const name = (ev.tag || '').trim();
            if (name && name !== 'Без метки' && name !== 'Untagged' && !known.has(name.toLowerCase())) {
              known.add(name.toLowerCase());
              tags.push({ name, color: ev.color || COLOR_PALETTE[0] });
            }
          }
          saveTags(tags, { skipBackup: true });
        }
        return tags;
      }

      function saveTags(tags, { skipBackup = false } = {}) {
        try {
          localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tags));
        } catch {
          // Ignore storage quota errors gracefully
        }
        if (!skipBackup) {
          scheduleAutoCloudBackup();
        }
      }

      function loadSettings() {
        const defaults = {
          googleClientId: '',
          yandexClientId: '',
          includeSecretsInBackup: true,
          autoCloudBackup: false,
          lastGoogleBackupAt: null,
          lastYandexBackupAt: null,
          statsScope: 'year',
          statsMonthMetric: 'tags',
          statsEventMetric: 'events'
        };
        try {
          const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
          if (!raw) return defaults;
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === 'object' ? { ...defaults, ...parsed } : defaults;
        } catch {
          return defaults;
        }
      }

      function saveSettings(settings) {
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
        } catch {
          // Ignore storage quota errors gracefully
        }
      }

      function loadAuth() {
        const empty = { google: null, yandex: null };
        try {
          const raw = localStorage.getItem(AUTH_STORAGE_KEY);
          if (!raw) return empty;
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object') return empty;
          const now = Date.now();
          return {
            google: parsed.google && parsed.google.accessToken && (!parsed.google.expiresAt || parsed.google.expiresAt > now) ? parsed.google : null,
            yandex: parsed.yandex && parsed.yandex.accessToken && (!parsed.yandex.expiresAt || parsed.yandex.expiresAt > now) ? parsed.yandex : null
          };
        } catch {
          return empty;
        }
      }

      function saveAuth(auth) {
        try {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
        } catch {
          // Ignore storage quota errors gracefully
        }
      }

      // Immediate OAuth popup callback handler (runs before app render if inside OAuth popup)
      function handleOAuthRedirectHash() {
        const hash = window.location.hash || '';
        if (!hash || hash.length < 2) return null;
        const params = new URLSearchParams(hash.slice(1));
        const oauthState = params.get('state') || '';
        if (!oauthState.startsWith('cal_oauth_')) return null;

        const provider = oauthState.startsWith('cal_oauth_google_')
          ? 'google'
          : oauthState.startsWith('cal_oauth_yandex_')
            ? 'yandex'
            : null;
        if (!provider) return null;

        const payload = {
          type: 'calendar_oauth_callback',
          provider,
          accessToken: params.get('access_token') || '',
          expiresIn: Number(params.get('expires_in') || 3600),
          state: oauthState,
          error: params.get('error_description') || params.get('error') || ''
        };

        if (window.opener && !window.opener.closed && window.location.origin !== 'null') {
          try {
            window.opener.postMessage(payload, window.location.origin);
          } catch {
            // Ignore postMessage errors
          }
          try {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          } catch {
            // Ignore history errors
          }
          window.close();
          return { handledInPopup: true };
        }

        // Same-tab fallback
        try {
          history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch {
          // Ignore
        }
        return { handledInPopup: false, payload };
      }

      const oauthRedirectResult = handleOAuthRedirectHash();
      if (oauthRedirectResult && oauthRedirectResult.handledInPopup) {
        return;
      }

      function generateId() {
        return `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      }

      // State
      const todayIso = getTodayIso();
      const currentYear = new Date().getFullYear();

      const initialEvents = loadEvents();
      const initialTags = loadTags(initialEvents);
      const initialSettings = loadSettings();
      const initialAuth = loadAuth();

      const initialUrlState = (() => {
        try {
          const params = new URLSearchParams(window.location.search || '');
          const rawView = (params.get('view') || '').toLowerCase();
          const rawYear = params.get('year');
          const rawMonth = params.get('month');
          const rawMenu = (params.get('menu') || '').toLowerCase();

          const view = rawView === 'stats' ? 'stats' : 'calendar';
          let year = currentYear;
          if (rawYear !== null && /^\d{4}$/.test(rawYear)) {
            const parsedYear = Number(rawYear);
            if (parsedYear >= 1900 && parsedYear <= 2100) year = parsedYear;
          }

          let month = null;
          if (view === 'calendar' && rawMonth !== null && /^\d{1,2}$/.test(rawMonth)) {
            const parsedMonth = Number(rawMonth);
            if (parsedMonth >= 1 && parsedMonth <= 12) month = parsedMonth - 1;
          }

          const menu = rawMenu === '1' || rawMenu === 'true' || rawMenu === 'open';
          return { view, year, month, menu };
        } catch {
          return { view: 'calendar', year: currentYear, month: null, menu: false };
        }
      })();

      let isApplyingUrlState = false;

      const state = {
        year: initialUrlState.year,
        activeTab: initialUrlState.view, // 'calendar' | 'stats'
        statsScope: initialSettings.statsScope || 'year', // 'year' | 'all'
        statsMonthMetric: initialSettings.statsMonthMetric || 'tags', // 'tags' | 'days'
        statsEventMetric: initialSettings.statsEventMetric || 'events', // 'events' | 'days'
        statsTagFilter: '',
        statsTitleFilter: '',
        selectedMonth: initialUrlState.month, // null = весь год, 0..11 = выбранный месяц
        selectedDate: todayIso,
        events: initialEvents,
        tags: initialTags,
        settings: initialSettings,
        auth: initialAuth,
        settingsOpen: false,
        editingId: null,
        formOpen: false,
        formMode: 'single', // 'single' | 'range'
        rangePickingEnd: false, // в режиме диапазона: ждём клика по конечной дате
        selectedTag: initialTags[0] ? initialTags[0].name : '',
        selectedColor: initialTags[0] ? initialTags[0].color : COLOR_PALETTE[0],
        hoveredEventId: null,
        selectedCalendarEventId: null,
        isolatedEventId: null,
        isolatedTag: null,
        searchQuery: ''
      };

      // DOM elements
      const els = {
        prevYearBtn: document.getElementById('prevYearBtn'),
        nextYearBtn: document.getElementById('nextYearBtn'),
        yearSelect: document.getElementById('yearSelect'),
        todayBtn: document.getElementById('todayBtn'),
        tabCalendarBtn: document.getElementById('tabCalendarBtn'),
        tabStatsBtn: document.getElementById('tabStatsBtn'),
        statsView: document.getElementById('statsView'),
        statsContainer: document.getElementById('statsContainer'),
        calendarSummary: document.getElementById('calendarSummary'),
        rangePickBanner: document.getElementById('rangePickBanner'),
        rangePickText: document.getElementById('rangePickText'),
        resetRangePickBtn: document.getElementById('resetRangePickBtn'),
        isolationBanner: document.getElementById('isolationBanner'),
        isolationText: document.getElementById('isolationText'),
        clearIsolationBtn: document.getElementById('clearIsolationBtn'),
        monthsGrid: document.getElementById('monthsGrid'),
        workspace: document.querySelector('.workspace'),
        panelResizer: document.getElementById('panelResizer'),
        sidebar: document.getElementById('sidebar'),
        openNewEventBtn: document.getElementById('openNewEventBtn'),
        formPanel: document.getElementById('formPanel'),
        closeFormBtn: document.getElementById('closeFormBtn'),
        formTitle: document.getElementById('formTitle'),
        pickOnCalBtn: document.getElementById('pickOnCalBtn'),
        eventForm: document.getElementById('eventForm'),
        modeSingleBtn: document.getElementById('modeSingleBtn'),
        modeRangeBtn: document.getElementById('modeRangeBtn'),
        eventTitle: document.getElementById('eventTitle'),
        eventStart: document.getElementById('eventStart'),
        eventEnd: document.getElementById('eventEnd'),
        startDateLabel: document.getElementById('startDateLabel'),
        endDateField: document.getElementById('endDateField'),
        eventText: document.getElementById('eventText'),
        tagChips: document.getElementById('tagChips'),
        customTagInput: document.getElementById('customTagInput'),
        colorSwatches: document.getElementById('colorSwatches'),
        formError: document.getElementById('formError'),
        submitEventBtn: document.getElementById('submitEventBtn'),
        cancelFormBtn: document.getElementById('cancelFormBtn'),
        selectedDateHeading: document.getElementById('selectedDateHeading'),
        selectedDateCount: document.getElementById('selectedDateCount'),
        selectedDateList: document.getElementById('selectedDateList'),
        allEventsHeading: document.getElementById('allEventsHeading'),
        allEventsCount: document.getElementById('allEventsCount'),
        searchInput: document.getElementById('searchInput'),
        tagFilterSelect: document.getElementById('tagFilterSelect'),
        allEventsList: document.getElementById('allEventsList'),
        dayTooltip: document.getElementById('dayTooltip'),
        autocompleteMenu: document.getElementById('autocompleteMenu'),
        authStatusBtn: document.getElementById('authStatusBtn'),
        authStatusText: document.getElementById('authStatusText'),
        openMenuBtn: document.getElementById('openMenuBtn'),
        themeToggleBtn: document.getElementById('themeToggleBtn'),
        settingsModalBackdrop: document.getElementById('settingsModalBackdrop'),
        closeSettingsBtn: document.getElementById('closeSettingsBtn'),
        settingsTabSyncBtn: document.getElementById('settingsTabSyncBtn'),
        settingsTabPrefsBtn: document.getElementById('settingsTabPrefsBtn'),
        settingsPaneSync: document.getElementById('settingsPaneSync'),
        settingsPanePrefs: document.getElementById('settingsPanePrefs'),
        settingsLangSelect: document.getElementById('settingsLangSelect'),
        settingsThemeSeg: document.getElementById('settingsThemeSeg'),
        fileOriginWarning: document.getElementById('fileOriginWarning'),
        googleStatusBadge: document.getElementById('googleStatusBadge'),
        googleUserBox: document.getElementById('googleUserBox'),
        googleClientIdInput: document.getElementById('googleClientIdInput'),
        googleLoginBtn: document.getElementById('googleLoginBtn'),
        googleLogoutBtn: document.getElementById('googleLogoutBtn'),
        yandexStatusBadge: document.getElementById('yandexStatusBadge'),
        yandexUserBox: document.getElementById('yandexUserBox'),
        yandexClientIdInput: document.getElementById('yandexClientIdInput'),
        yandexLoginBtn: document.getElementById('yandexLoginBtn'),
        yandexLogoutBtn: document.getElementById('yandexLogoutBtn'),
        oauthSetupDetails: document.getElementById('oauthSetupDetails'),
        oauthOriginHint: document.getElementById('oauthOriginHint'),
        oauthRedirectHint: document.getElementById('oauthRedirectHint'),
        copyRedirectUriBtn: document.getElementById('copyRedirectUriBtn'),
        backupSummaryBadge: document.getElementById('backupSummaryBadge'),
        restoreModeSelect: document.getElementById('restoreModeSelect'),
        autoCloudBackupCheckbox: document.getElementById('autoCloudBackupCheckbox'),
        includeSecretsCheckbox: document.getElementById('includeSecretsCheckbox'),
        exportFileBtn: document.getElementById('exportFileBtn'),
        importFileBtn: document.getElementById('importFileBtn'),
        importFileInput: document.getElementById('importFileInput'),
        googleBackupStatus: document.getElementById('googleBackupStatus'),
        backupGoogleBtn: document.getElementById('backupGoogleBtn'),
        restoreGoogleBtn: document.getElementById('restoreGoogleBtn'),
        yandexBackupStatus: document.getElementById('yandexBackupStatus'),
        backupYandexBtn: document.getElementById('backupYandexBtn'),
        restoreYandexBtn: document.getElementById('restoreYandexBtn'),
        backupStatusBox: document.getElementById('backupStatusBox'),
        resetSidebarWidthBtn: document.getElementById('resetSidebarWidthBtn'),
        clearAllDataBtn: document.getElementById('clearAllDataBtn'),
        recurrenceDetails: document.getElementById('recurrenceDetails'),
        recurrenceSummary: document.getElementById('recurrenceSummary'),
        recPresetSelect: document.getElementById('recPresetSelect'),
        recOptionsWrap: document.getElementById('recOptionsWrap'),
        recIntervalInput: document.getElementById('recIntervalInput'),
        recUnitSelect: document.getElementById('recUnitSelect'),
        recExactModeSelect: document.getElementById('recExactModeSelect'),
        recWeekdaysBox: document.getElementById('recWeekdaysBox'),
        recMonthdaysBox: document.getElementById('recMonthdaysBox'),
        recMonthdaysInput: document.getElementById('recMonthdaysInput'),
        recEndModeSelect: document.getElementById('recEndModeSelect'),
        recUntilBox: document.getElementById('recUntilBox'),
        recUntilInput: document.getElementById('recUntilInput'),
        recCountBox: document.getElementById('recCountBox'),
        recCountInput: document.getElementById('recCountInput'),
        reminderDetails: document.getElementById('reminderDetails'),
        reminderSummary: document.getElementById('reminderSummary'),
        reminderLeadSelect: document.getElementById('reminderLeadSelect'),
        reminderOptionsWrap: document.getElementById('reminderOptionsWrap'),
        reminderCustomBox: document.getElementById('reminderCustomBox'),
        reminderCustomVal: document.getElementById('reminderCustomVal'),
        reminderCustomUnit: document.getElementById('reminderCustomUnit'),
        reminderTimeInput: document.getElementById('reminderTimeInput'),
        formPushStatusText: document.getElementById('formPushStatusText'),
        formRequestPushBtn: document.getElementById('formRequestPushBtn'),
        formTestPushBtn: document.getElementById('formTestPushBtn'),
        settingsPushStatusText: document.getElementById('settingsPushStatusText'),
        settingsRequestPushBtn: document.getElementById('settingsRequestPushBtn'),
        settingsTestPushBtn: document.getElementById('settingsTestPushBtn'),
        toastContainer: document.getElementById('toastContainer')
      };

      function diffDaysIso(aIso, bIso) {
        return Math.round((parseIsoDate(bIso) - parseIsoDate(aIso)) / 86400000);
      }

      function addMonthsClampedIso(iso, monthsOffset) {
        const dt = parseIsoDate(iso);
        const origDay = dt.getDate();
        const target = new Date(dt.getFullYear(), dt.getMonth() + monthsOffset, 1);
        const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        return toIsoDate(target.getFullYear(), target.getMonth(), Math.min(origDay, maxDay));
      }

      function normalizeRecurrence(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const allowedPresets = ['daily', 'weekly', 'monthly', 'yearly', 'custom'];
        const preset = allowedPresets.includes(raw.preset) ? raw.preset : null;
        if (!preset) return null;

        const interval = Math.max(1, Math.min(365, Math.floor(Number(raw.interval) || 1)));
        const allowedUnits = ['days', 'weeks', 'months', 'years'];
        const unit = allowedUnits.includes(raw.unit) ? raw.unit : 'weeks';
        const allowedExact = ['start', 'weekdays', 'monthdays'];
        const exactMode = allowedExact.includes(raw.exactMode) ? raw.exactMode : 'start';

        let weekdays = [];
        if (exactMode === 'weekdays' && Array.isArray(raw.weekdays)) {
          weekdays = Array.from(new Set(
            raw.weekdays.map((n) => Math.floor(Number(n))).filter((n) => n >= 0 && n <= 6)
          )).sort((a, b) => a - b);
        }

        let monthdays = [];
        if (exactMode === 'monthdays' && Array.isArray(raw.monthdays)) {
          monthdays = Array.from(new Set(
            raw.monthdays.map((n) => Math.floor(Number(n))).filter((n) => n >= 1 && n <= 31)
          )).sort((a, b) => a - b);
        }

        const allowedEnd = ['never', 'until', 'count'];
        const endMode = allowedEnd.includes(raw.endMode) ? raw.endMode : 'never';
        const isoRe = /^\d{4}-\d{2}-\d{2}$/;
        const until = endMode === 'until' && typeof raw.until === 'string' && isoRe.test(raw.until.trim())
          ? raw.until.trim()
          : '';
        const count = endMode === 'count' ? Math.max(1, Math.min(500, Math.floor(Number(raw.count) || 10))) : 10;

        return {
          preset,
          interval,
          unit,
          exactMode,
          weekdays,
          monthdays,
          endMode: endMode === 'until' && !until ? 'never' : endMode,
          until,
          count
        };
      }

      function normalizeReminder(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const leadMinutes = Math.floor(Number(raw.leadMinutes));
        if (!Number.isFinite(leadMinutes) || leadMinutes < 0 || leadMinutes > 525600) return null;
        const timeStr = typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : '09:00';
        const preset = typeof raw.preset === 'string' && raw.preset && raw.preset !== 'none'
          ? raw.preset
          : String(leadMinutes);
        const customUnit = [1, 60, 1440].includes(Number(raw.customUnit)) ? Number(raw.customUnit) : 1;
        const customVal = Math.max(1, Math.min(999, Math.floor(Number(raw.customVal) || Math.max(1, Math.round(leadMinutes / customUnit)))));
        return {
          leadMinutes,
          preset,
          customVal,
          customUnit,
          time: timeStr
        };
      }

      function formatLeadMinutesRu(leadMinutes) {
        if (leadMinutes === 0) return t('rem.leadAtTime');
        if (leadMinutes % 10080 === 0) {
          const w = leadMinutes / 10080;
          return t('rem.leadWeeks', { count: w });
        }
        if (leadMinutes % 1440 === 0) {
          const d = leadMinutes / 1440;
          return t('rem.leadDays', { count: d });
        }
        if (leadMinutes % 60 === 0) {
          const h = leadMinutes / 60;
          return t('rem.leadHours', { count: h });
        }
        return t('rem.leadMinutes', { count: leadMinutes });
      }

      function formatRecurrenceLabel(rec) {
        if (!rec) return t('rec.none');
        const unitMap = {
          days: t('rec.unitDays'),
          weeks: t('rec.unitWeeks'),
          months: t('rec.unitMonths'),
          years: t('rec.unitYears')
        };
        let base = '';
        if (rec.interval === 1) {
          if (rec.unit === 'days') base = t('rec.presetDaily');
          else if (rec.unit === 'weeks') base = t('rec.presetWeekly');
          else if (rec.unit === 'months') base = t('rec.presetMonthly');
          else base = t('rec.presetYearly');
        } else {
          base = t('rec.everyCustom', { interval: rec.interval, unit: unitMap[rec.unit] || t('rec.unitDays') });
        }

        if (rec.exactMode === 'weekdays' && rec.weekdays && rec.weekdays.length > 0) {
          base += `: ${rec.weekdays.map((w) => WEEKDAYS_SHORT[w]).join(', ')}`;
        } else if (rec.exactMode === 'monthdays' && rec.monthdays && rec.monthdays.length > 0) {
          base += t('rec.monthdaysSuffix', { days: rec.monthdays.join(', ') });
        }

        if (rec.endMode === 'until' && rec.until) {
          base += t('rec.untilSuffix', { date: formatRuShort(rec.until) });
        } else if (rec.endMode === 'count') {
          base += ` (${rec.count}×)`;
        }
        return base;
      }

      function formatReminderLabel(rem) {
        if (!rem) return t('rem.none');
        return `${formatLeadMinutesRu(rem.leadMinutes)} (${rem.time || '09:00'})`;
      }

      function expandEventOccurrencesInPeriod(ev, periodStart, periodEnd) {
        const evEnd = ev.endDate || ev.startDate;
        const spanDays = Math.max(0, diffDaysIso(ev.startDate, evEnd));
        const rec = normalizeRecurrence(ev.recurrence);

        if (!rec) {
          if (ev.startDate <= periodEnd && evEnd >= periodStart) {
            return [{ ev, startDate: ev.startDate, endDate: evEnd, isOccurrence: false, occurrenceIndex: 0 }];
          }
          return [];
        }

        if (ev.startDate > periodEnd) return [];

        let hardStartLimit = periodEnd;
        if (rec.endMode === 'until' && rec.until) {
          if (rec.until < ev.startDate) return [];
          if (rec.until < hardStartLimit) hardStartLimit = rec.until;
        }

        const maxCount = rec.endMode === 'count' ? Math.max(1, rec.count) : Infinity;
        const results = [];
        let occCount = 0;

        function pushCandidate(startIso) {
          if (startIso > hardStartLimit || occCount >= maxCount) return false;
          const idx = occCount;
          occCount += 1;
          const endIso = spanDays > 0 ? addDaysIso(startIso, spanDays) : startIso;
          if (endIso >= periodStart && startIso <= periodEnd) {
            results.push({
              ev,
              startDate: startIso,
              endDate: endIso,
              isOccurrence: idx > 0,
              occurrenceIndex: idx
            });
          }
          return occCount < maxCount && startIso <= hardStartLimit;
        }

        if (rec.exactMode === 'weekdays' && rec.weekdays.length > 0) {
          const wdSet = new Set(rec.weekdays);
          const startDt = parseIsoDate(ev.startDate);
          const startWd = (startDt.getDay() + 6) % 7;

          if (!wdSet.has(startWd)) {
            if (!pushCandidate(ev.startDate)) return results;
          }

          if (rec.unit === 'weeks' || rec.unit === 'days') {
            const weekStep = rec.unit === 'weeks' ? rec.interval : 1;
            let weekStart = addDaysIso(ev.startDate, -startWd);
            if (maxCount === Infinity && weekStart < periodStart) {
              const daysBehind = diffDaysIso(weekStart, addDaysIso(periodStart, -spanDays));
              const stepDays = weekStep * 7;
              if (daysBehind > stepDays) {
                const skipSteps = Math.floor(daysBehind / stepDays);
                weekStart = addDaysIso(weekStart, skipSteps * stepDays);
              }
            }
            let safety = 0;
            while (weekStart <= hardStartLimit && occCount < maxCount && safety < 15000) {
              safety += 1;
              for (const wd of rec.weekdays) {
                const dIso = addDaysIso(weekStart, wd);
                if (dIso < ev.startDate) continue;
                if (dIso > hardStartLimit || occCount >= maxCount) return results;
                pushCandidate(dIso);
              }
              weekStart = addDaysIso(weekStart, weekStep * 7);
            }
            return results;
          }

          if (rec.unit === 'months') {
            let y = startDt.getFullYear();
            let m = startDt.getMonth();
            let safety = 0;
            while (safety < 3000 && occCount < maxCount) {
              safety += 1;
              const mStart = toIsoDate(y, m, 1);
              if (mStart > hardStartLimit) break;
              const daysInM = new Date(y, m + 1, 0).getDate();
              for (let d = 1; d <= daysInM; d++) {
                const dIso = toIsoDate(y, m, d);
                if (dIso < ev.startDate) continue;
                if (dIso > hardStartLimit || occCount >= maxCount) return results;
                const wd = (new Date(y, m, d).getDay() + 6) % 7;
                if (wdSet.has(wd)) pushCandidate(dIso);
              }
              const nextDt = new Date(y, m + rec.interval, 1);
              y = nextDt.getFullYear();
              m = nextDt.getMonth();
            }
            return results;
          }

          // unit === 'years'
          let y = startDt.getFullYear();
          let safety = 0;
          while (safety < 400 && occCount < maxCount) {
            safety += 1;
            const yStart = `${y}-01-01`;
            if (yStart > hardStartLimit) break;
            for (let m = 0; m < 12; m++) {
              const daysInM = new Date(y, m + 1, 0).getDate();
              for (let d = 1; d <= daysInM; d++) {
                const dIso = toIsoDate(y, m, d);
                if (dIso < ev.startDate) continue;
                if (dIso > hardStartLimit || occCount >= maxCount) return results;
                const wd = (new Date(y, m, d).getDay() + 6) % 7;
                if (wdSet.has(wd)) pushCandidate(dIso);
              }
            }
            y += rec.interval;
          }
          return results;
        }

        if (rec.exactMode === 'monthdays' && rec.monthdays.length > 0) {
          const startDt = parseIsoDate(ev.startDate);
          const mdSet = new Set(rec.monthdays);
          if (!mdSet.has(startDt.getDate())) {
            if (!pushCandidate(ev.startDate)) return results;
          }

          if (rec.unit === 'years') {
            let y = startDt.getFullYear();
            const m = startDt.getMonth();
            let safety = 0;
            while (safety < 400 && occCount < maxCount) {
              safety += 1;
              const mStart = toIsoDate(y, m, 1);
              if (mStart > hardStartLimit) break;
              const daysInM = new Date(y, m + 1, 0).getDate();
              for (const md of rec.monthdays) {
                if (md > daysInM) continue;
                const dIso = toIsoDate(y, m, md);
                if (dIso < ev.startDate) continue;
                if (dIso > hardStartLimit || occCount >= maxCount) return results;
                pushCandidate(dIso);
              }
              y += rec.interval;
            }
            return results;
          }

          const monthStep = rec.unit === 'months' ? rec.interval : 1;
          let y = startDt.getFullYear();
          let m = startDt.getMonth();
          let safety = 0;
          while (safety < 3000 && occCount < maxCount) {
            safety += 1;
            const mStart = toIsoDate(y, m, 1);
            if (mStart > hardStartLimit) break;
            const daysInM = new Date(y, m + 1, 0).getDate();
            for (const md of rec.monthdays) {
              if (md > daysInM) continue;
              const dIso = toIsoDate(y, m, md);
              if (dIso < ev.startDate) continue;
              if (dIso > hardStartLimit || occCount >= maxCount) return results;
              pushCandidate(dIso);
            }
            const nextDt = new Date(y, m + monthStep, 1);
            y = nextDt.getFullYear();
            m = nextDt.getMonth();
          }
          return results;
        }

        // exactMode === 'start' (step by interval + unit from ev.startDate)
        let k = 0;
        if (maxCount === Infinity && (rec.unit === 'days' || rec.unit === 'weeks')) {
          const stepDays = rec.unit === 'weeks' ? rec.interval * 7 : rec.interval;
          const targetMin = addDaysIso(periodStart, -spanDays);
          const diff = diffDaysIso(ev.startDate, targetMin);
          if (diff > stepDays) {
            k = Math.floor(diff / stepDays);
          }
        }
        let safety = 0;
        while (occCount < maxCount && safety < 20000) {
          safety += 1;
          let curStart = ev.startDate;
          if (rec.unit === 'days') curStart = addDaysIso(ev.startDate, k * rec.interval);
          else if (rec.unit === 'weeks') curStart = addDaysIso(ev.startDate, k * rec.interval * 7);
          else if (rec.unit === 'months') curStart = addMonthsClampedIso(ev.startDate, k * rec.interval);
          else curStart = addMonthsClampedIso(ev.startDate, k * rec.interval * 12);

          if (curStart > hardStartLimit) break;
          pushCandidate(curStart);
          k += 1;
        }
        return results;
      }

      // Push notification & reminder engine
      function loadFiredReminders() {
        try {
          const raw = localStorage.getItem(FIRED_REMINDERS_KEY);
          const parsed = raw ? JSON.parse(raw) : {};
          return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
          return {};
        }
      }

      function saveFiredReminders(map) {
        const cutoff = Date.now() - 14 * 86400000;
        const pruned = {};
        for (const [k, ts] of Object.entries(map)) {
          if (typeof ts === 'number' && ts >= cutoff) pruned[k] = ts;
        }
        try {
          localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(pruned));
        } catch {
          // Ignore storage quota errors
        }
      }

      function updatePushPermissionUI() {
        let label = t('rem.statusUnsupported');
        let canRequest = false;
        if (typeof Notification !== 'undefined') {
          if (Notification.permission === 'granted') {
            label = t('rem.statusGranted');
          } else if (Notification.permission === 'denied') {
            label = t('rem.statusDenied');
          } else {
            label = t('rem.statusDefault');
            canRequest = true;
          }
        }
        const shortText = t('rem.shortStatus', { label });
        const fullText = t('rem.fullStatus', { label });
        if (els.formPushStatusText) els.formPushStatusText.textContent = shortText;
        if (els.settingsPushStatusText) els.settingsPushStatusText.textContent = fullText;
        if (els.formRequestPushBtn) els.formRequestPushBtn.hidden = !canRequest;
        if (els.settingsRequestPushBtn) els.settingsRequestPushBtn.hidden = !canRequest;
      }

      async function requestNotificationPermission() {
        if (typeof Notification === 'undefined') {
          showReminderToast({
            title: t('rem.toastUnsupportedTitle'),
            meta: t('rem.toastUnsupportedMeta'),
            color: '#d97706'
          });
          return 'unsupported';
        }
        try {
          const perm = await Notification.requestPermission();
          updatePushPermissionUI();
          if (perm === 'granted') {
            showReminderToast({
              title: t('rem.toastGrantedTitle'),
              meta: t('rem.toastGrantedMeta'),
              color: '#16a34a'
            });
          } else if (perm === 'denied') {
            showReminderToast({
              title: t('rem.toastDeniedTitle'),
              meta: t('rem.toastDeniedMeta'),
              color: '#d97706'
            });
          }
          return perm;
        } catch {
          updatePushPermissionUI();
          return 'error';
        }
      }

      function showReminderToast({ title, meta, color, targetDate }) {
        if (!els.toastContainer) return;
        const card = document.createElement('div');
        card.className = 'toast-card';
        card.style.borderLeftColor = color || '#2563eb';

        const body = document.createElement('div');
        body.className = 'toast-body';

        const titleEl = document.createElement('div');
        titleEl.className = 'toast-title';
        titleEl.textContent = title;

        const metaEl = document.createElement('div');
        metaEl.className = 'toast-meta';
        metaEl.textContent = meta || '';

        body.append(titleEl, metaEl);
        if (targetDate) {
          body.style.cursor = 'pointer';
          body.addEventListener('click', () => {
            const yr = Number(targetDate.slice(0, 4));
            if (yr && yr !== state.year) {
              state.year = yr;
              populateYearSelect();
            }
            state.selectedDate = targetDate;
            switchTab('calendar');
            render();
            card.remove();
          });
        }

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'toast-close';
        closeBtn.setAttribute('aria-label', t('common.close'));
        closeBtn.textContent = '✕';
        closeBtn.addEventListener('click', () => card.remove());

        card.append(body, closeBtn);
        els.toastContainer.appendChild(card);

        window.setTimeout(() => {
          if (card.parentNode) card.remove();
        }, 12000);
      }

      function firePushNotification({ title, body, tag, color, targetDate }) {
        showReminderToast({ title, meta: body, color, targetDate });
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            const n = new Notification(title, { body, tag });
            n.onclick = () => {
              window.focus();
              if (targetDate) {
                const yr = Number(targetDate.slice(0, 4));
                if (yr && yr !== state.year) {
                  state.year = yr;
                  populateYearSelect();
                }
                state.selectedDate = targetDate;
                switchTab('calendar');
                render();
              }
              n.close();
            };
          } catch {
            // Fallback already shown via toast
          }
        }
      }

      function sendTestNotification() {
        firePushNotification({
          title: t('rem.testTitle'),
          body: t('rem.testBody'),
          tag: `test_push_${Date.now()}`,
          color: '#2563eb'
        });
      }

      function checkReminders() {
        const now = Date.now();
        const nowDt = new Date(now);
        const nowIso = toIsoDate(nowDt.getFullYear(), nowDt.getMonth(), nowDt.getDate());
        const firedMap = loadFiredReminders();
        let changed = false;

        for (const ev of state.events) {
          const rem = normalizeReminder(ev.reminder);
          if (!rem) continue;

          const leadDays = Math.ceil(rem.leadMinutes / 1440);
          const scanStart = addDaysIso(nowIso, -1);
          const scanEnd = addDaysIso(nowIso, Math.max(2, leadDays + 2));
          const occs = expandEventOccurrencesInPeriod(ev, scanStart, scanEnd);

          const [hhStr, mmStr] = rem.time.split(':');
          const hh = Number(hhStr) || 0;
          const mm = Number(mmStr) || 0;

          for (const occ of occs) {
            const [oy, om, od] = occ.startDate.split('-').map(Number);
            const eventMs = new Date(oy, om - 1, od, hh, mm, 0, 0).getTime();
            const notifyMs = eventMs - rem.leadMinutes * 60000;
            const key = `${ev.id}|${occ.startDate}|${rem.time}|${rem.leadMinutes}`;

            if (now >= notifyMs && now <= eventMs + 3600000 && !firedMap[key]) {
              firedMap[key] = now;
              changed = true;
              const dateText = occ.endDate > occ.startDate
                ? `${formatRuShort(occ.startDate)} – ${formatRuShort(occ.endDate)}`
                : formatRuDate(occ.startDate);
              firePushNotification({
                title: t('rem.fireTitle', { title: ev.title }),
                body: t('rem.fireBody', {
                  date: dateText,
                  time: rem.time,
                  lead: formatLeadMinutesRu(rem.leadMinutes),
                  tagSuffix: ev.tag ? ` · ${ev.tag}` : ''
                }),
                tag: key,
                color: ev.color,
                targetDate: occ.startDate
              });
            }
          }
        }

        if (changed) {
          saveFiredReminders(firedMap);
        }
      }

      // Event querying helpers
      function isRangeEvent(ev) {
        return ev.endDate && ev.endDate > ev.startDate;
      }

      function eventCoversDate(ev, iso) {
        return expandEventOccurrencesInPeriod(ev, iso, iso).length > 0;
      }

      function eventOverlapsPeriod(ev, periodStart, periodEnd) {
        return expandEventOccurrencesInPeriod(ev, periodStart, periodEnd).length > 0;
      }

      function sortEvents(list) {
        return [...list].sort((a, b) => {
          if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
          const aEnd = a.endDate || a.startDate;
          const bEnd = b.endDate || b.startDate;
          if (aEnd !== bEnd) return aEnd > bEnd ? -1 : 1;
          return a.title.localeCompare(b.title, 'ru');
        });
      }

      function isEventShownOnCalendar(ev) {
        if (state.isolatedEventId) return ev.id === state.isolatedEventId;
        if (state.isolatedTag) return ev.tag === state.isolatedTag;
        return true;
      }

      function buildDayIndexForRange(rangeStart, rangeEnd) {
        const map = new Map();
        const expandedOccurrences = [];

        for (const ev of state.events) {
          if (!isEventShownOnCalendar(ev)) continue;
          const occs = expandEventOccurrencesInPeriod(ev, rangeStart, rangeEnd);
          for (const occ of occs) {
            expandedOccurrences.push({
              ...ev,
              startDate: occ.startDate,
              endDate: occ.endDate,
              _baseEvent: ev,
              _isOccurrence: occ.isOccurrence
            });
          }
        }

        const relevant = sortEvents(expandedOccurrences);

        for (const occEv of relevant) {
          const clampStart = occEv.startDate < rangeStart ? rangeStart : occEv.startDate;
          const occEnd = occEv.endDate || occEv.startDate;
          const clampEnd = occEnd > rangeEnd ? rangeEnd : occEnd;

          let cur = clampStart;
          while (cur <= clampEnd) {
            if (!map.has(cur)) map.set(cur, []);
            map.get(cur).push(occEv);
            cur = addDaysIso(cur, 1);
          }
        }
        return map;
      }

      function buildDayIndexForYear(year) {
        return buildDayIndexForRange(`${year}-01-01`, `${year}-12-31`);
      }

      // Reusable autocomplete dropdown for title and tag inputs
      let activeAutocomplete = null;
      let positionActiveAutocomplete = null;

      function closeAutocomplete() {
        activeAutocomplete = null;
        positionActiveAutocomplete = null;
        els.autocompleteMenu.classList.remove('visible');
        els.autocompleteMenu.innerHTML = '';
      }

      window.addEventListener('scroll', (e) => {
        if (!activeAutocomplete || !positionActiveAutocomplete) return;
        if (e.target === els.autocompleteMenu || (els.autocompleteMenu && els.autocompleteMenu.contains(e.target))) {
          return;
        }
        positionActiveAutocomplete();
      }, { passive: true, capture: true });

      window.addEventListener('resize', () => {
        if (activeAutocomplete && positionActiveAutocomplete) {
          positionActiveAutocomplete();
        }
      }, { passive: true });

      function attachAutocomplete(inputEl, getItems, onSelect) {
        let highlightedIdx = -1;
        let currentItems = [];

        function renderMenu() {
          const query = inputEl.value.trim().toLowerCase();
          const all = getItems();
          currentItems = all.filter((item) => {
            if (!query) return true;
            return item.label.toLowerCase().includes(query) && item.label.toLowerCase() !== query;
          }).slice(0, 8);

          if (currentItems.length === 0) {
            closeAutocomplete();
            return;
          }

          highlightedIdx = -1;
          els.autocompleteMenu.innerHTML = '';
          activeAutocomplete = inputEl;
          positionActiveAutocomplete = positionMenu;

          currentItems.forEach((item, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'autocomplete-item';
            btn.setAttribute('role', 'option');

            if (item.color) {
              const dot = document.createElement('span');
              dot.className = 'autocomplete-dot';
              dot.style.background = item.color;
              btn.appendChild(dot);
            }

            const lbl = document.createElement('span');
            lbl.className = 'autocomplete-label';
            lbl.textContent = item.label;
            btn.appendChild(lbl);

            btn.addEventListener('mousedown', (e) => {
              e.preventDefault();
              pickItem(item);
            });
            btn.addEventListener('mouseenter', () => {
              highlightedIdx = idx;
              updateHighlight();
            });
            els.autocompleteMenu.appendChild(btn);
          });

          positionMenu();
          els.autocompleteMenu.classList.add('visible');
        }

        function positionMenu() {
          const rect = inputEl.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > window.innerHeight) {
            closeAutocomplete();
            return;
          }
          els.autocompleteMenu.style.width = `${rect.width}px`;
          els.autocompleteMenu.style.left = `${rect.left}px`;
          const spaceBelow = window.innerHeight - rect.bottom;
          if (spaceBelow < 160 && rect.top > 180) {
            els.autocompleteMenu.style.top = 'auto';
            els.autocompleteMenu.style.bottom = `${window.innerHeight - rect.top + 4}px`;
          } else {
            els.autocompleteMenu.style.bottom = 'auto';
            els.autocompleteMenu.style.top = `${rect.bottom + 4}px`;
          }
        }

        function updateHighlight() {
          const nodes = els.autocompleteMenu.querySelectorAll('.autocomplete-item');
          nodes.forEach((node, idx) => {
            node.classList.toggle('is-active', idx === highlightedIdx);
          });
        }

        function pickItem(item) {
          inputEl.value = item.label;
          if (onSelect) onSelect(item);
          closeAutocomplete();
        }

        inputEl.addEventListener('focus', renderMenu);
        inputEl.addEventListener('input', renderMenu);
        inputEl.addEventListener('blur', () => {
          setTimeout(() => {
            if (activeAutocomplete === inputEl) closeAutocomplete();
          }, 120);
        });
        inputEl.addEventListener('keydown', (e) => {
          if (activeAutocomplete !== inputEl || currentItems.length === 0) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            highlightedIdx = (highlightedIdx + 1) % currentItems.length;
            updateHighlight();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            highlightedIdx = (highlightedIdx - 1 + currentItems.length) % currentItems.length;
            updateHighlight();
          } else if (e.key === 'Enter' && highlightedIdx >= 0) {
            e.preventDefault();
            pickItem(currentItems[highlightedIdx]);
          } else if (e.key === 'Escape') {
            closeAutocomplete();
          }
        });
      }

      function getTitleSuggestions() {
        const seen = new Map();
        for (let i = state.events.length - 1; i >= 0; i--) {
          const ev = state.events[i];
          const t = (ev.title || '').trim();
          if (t && !seen.has(t.toLowerCase())) {
            seen.set(t.toLowerCase(), { label: t, color: ev.color });
          }
        }
        return Array.from(seen.values());
      }

      function getTagSuggestions() {
        const seen = new Map();
        for (const t of state.tags) {
          seen.set(t.name.toLowerCase(), { label: t.name, color: t.color });
        }
        for (let i = state.events.length - 1; i >= 0; i--) {
          const ev = state.events[i];
          const t = (ev.tag || '').trim();
          if (t && !seen.has(t.toLowerCase())) {
            seen.set(t.toLowerCase(), { label: t, color: ev.color });
          }
        }
        return Array.from(seen.values());
      }

      // Year selector population
      function populateYearSelect() {
        const minY = Math.min(currentYear - 15, state.year - 5);
        const maxY = Math.max(currentYear + 15, state.year + 5);
        els.yearSelect.innerHTML = '';
        for (let y = minY; y <= maxY; y++) {
          const opt = document.createElement('option');
          opt.value = String(y);
          opt.textContent = String(y);
          if (y === state.year) opt.selected = true;
          els.yearSelect.appendChild(opt);
        }
      }

      // Active range bounds for live calendar highlight
      function getActiveRangeHighlight() {
        if (!state.formOpen || state.formMode !== 'range') return null;
        const s = els.eventStart.value;
        const e = els.eventEnd.value || s;
        if (!s) return null;
        if (state.rangePickingEnd || (e && e !== s)) {
          return s <= e ? { start: s, end: e } : { start: e, end: s };
        }
        return { start: s, end: s };
      }

      function applyRangeSelectionClasses(start, end) {
        const cells = els.monthsGrid.querySelectorAll('.day-cell');
        cells.forEach((cell) => {
          const d = cell.dataset.date;
          const inRange = Boolean(start && end && d >= start && d <= end);
          cell.classList.toggle('is-range-sel', inRange);
          cell.classList.toggle('is-range-sel-start', Boolean(start && d === start));
          cell.classList.toggle('is-range-sel-end', Boolean(end && d === end));
          if (inRange) {
            cell.classList.remove('is-selected');
          } else {
            cell.classList.toggle('is-selected', d === state.selectedDate);
          }
        });
      }

      function updateRangeBanner() {
        const showBanner = state.formOpen && state.formMode === 'range';
        els.pickOnCalBtn.hidden = !showBanner;
        if (!showBanner) {
          els.rangePickBanner.classList.remove('visible');
          return;
        }
        els.rangePickBanner.classList.add('visible');
        els.resetRangePickBtn.textContent = t('calendar.reset');
        if (state.rangePickingEnd && els.eventStart.value) {
          els.rangePickText.textContent = t('calendar.rangePickWaitEnd', { start: formatRuShort(els.eventStart.value) });
        } else if (els.eventStart.value && els.eventEnd.value && els.eventEnd.value > els.eventStart.value) {
          els.rangePickText.textContent = t('calendar.rangePickRange', {
            start: formatRuShort(els.eventStart.value),
            end: formatRuShort(els.eventEnd.value)
          });
        } else {
          els.rangePickText.textContent = t('calendar.rangePickStartEnd');
        }
      }

      function updateIsolationBanner() {
        if (state.isolatedEventId) {
          const ev = state.events.find((item) => item.id === state.isolatedEventId);
          if (ev) {
            els.isolationText.textContent = t('calendar.isolationEvent', { title: ev.title });
            els.isolationBanner.classList.add('visible');
            return;
          }
          state.isolatedEventId = null;
        }
        if (state.isolatedTag) {
          els.isolationText.textContent = t('calendar.isolationTag', { tag: state.isolatedTag });
          els.isolationBanner.classList.add('visible');
          return;
        }
        els.isolationBanner.classList.remove('visible');
      }

      // Form rendering helpers
      function deleteTag(tagName) {
        const usedCount = state.events.filter((ev) => ev.tag === tagName).length;
        const message = usedCount > 0
          ? t('sidebar.confirmDeleteTagUsed', { name: tagName, count: usedCount })
          : t('sidebar.confirmDeleteTag', { name: tagName });

        if (!window.confirm(message)) return;

        state.tags = state.tags.filter((t) => t.name !== tagName);
        saveTags(state.tags);

        if (usedCount > 0) {
          state.events = state.events.map((ev) => (ev.tag === tagName ? { ...ev, tag: '' } : ev));
          saveEvents(state.events);
        }

        if (state.selectedTag === tagName) {
          state.selectedTag = state.tags[0] ? state.tags[0].name : '';
          if (state.tags[0]) {
            state.selectedColor = state.tags[0].color;
          }
          els.customTagInput.value = '';
        }

        if (state.isolatedTag === tagName) {
          state.isolatedTag = null;
        }

        renderTagChips();
        renderColorSwatches();
        render();
      }

      function renderTagChips() {
        els.tagChips.innerHTML = '';
        const isSavedTag = state.tags.some((t) => t.name === state.selectedTag);

        // Показываем TAG_CHIPS_LIMIT самых популярных меток — по числу событий
        // с этой меткой; при равном использовании — по алфавиту.
        // Выбранная метка показывается всегда, даже если не попала в топ.
        const tagUsage = new Map();
        for (const ev of state.events) {
          if (ev.tag) tagUsage.set(ev.tag, (tagUsage.get(ev.tag) || 0) + 1);
        }
        const visibleTags = [...state.tags]
          .sort((a, b) =>
            (tagUsage.get(b.name) || 0) - (tagUsage.get(a.name) || 0) ||
            a.name.localeCompare(b.name, 'ru')
          )
          .slice(0, TAG_CHIPS_LIMIT);
        if (isSavedTag && !visibleTags.some((t) => t.name === state.selectedTag)) {
          visibleTags.push(state.tags.find((t) => t.name === state.selectedTag));
        }

        for (const tag of visibleTags) {
          const wrap = document.createElement('span');
          wrap.className = `tag-chip-wrap${state.selectedTag === tag.name ? ' active' : ''}`;

          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'tag-chip';

          const dot = document.createElement('span');
          dot.className = 'tag-chip-dot';
          dot.style.background = tag.color;

          const text = document.createElement('span');
          text.textContent = tag.name;

          chip.append(dot, text);
          chip.addEventListener('click', () => {
            state.selectedTag = tag.name;
            state.selectedColor = tag.color;
            els.customTagInput.value = '';
            renderTagChips();
            renderColorSwatches();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'tag-chip-del';
          delBtn.title = t('sidebar.deleteTagTitle', { name: tag.name });
          delBtn.setAttribute('aria-label', t('sidebar.deleteTagAria', { name: tag.name }));
          delBtn.textContent = '✕';
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteTag(tag.name);
          });

          wrap.append(chip, delBtn);
          els.tagChips.appendChild(wrap);
        }

        if (state.selectedTag && !isSavedTag && els.customTagInput.value !== state.selectedTag) {
          els.customTagInput.value = state.selectedTag;
        }
      }

      function renderColorSwatches() {
        els.colorSwatches.innerHTML = '';
        const selectedLower = (state.selectedColor || '').toLowerCase();
        const inBase = COLOR_PALETTE.some((c) => c.toLowerCase() === selectedLower);

        for (const hex of COLOR_PALETTE) {
          const sw = document.createElement('button');
          sw.type = 'button';
          sw.className = `color-swatch${selectedLower === hex.toLowerCase() ? ' active' : ''}`;
          sw.style.background = hex;
          sw.title = hex;
          sw.setAttribute('aria-label', t('sidebar.colorAria', { hex }));
          sw.addEventListener('click', () => {
            state.selectedColor = hex;
            colorPickerOpen = false;
            renderColorSwatches();
          });
          els.colorSwatches.appendChild(sw);
        }

        // Show selected custom color from extended palette right next to base swatches
        if (state.selectedColor && !inBase) {
          const customSw = document.createElement('button');
          customSw.type = 'button';
          customSw.className = 'color-swatch active';
          customSw.style.background = state.selectedColor;
          customSw.title = state.selectedColor;
          customSw.setAttribute('aria-label', t('sidebar.colorAria', { hex: state.selectedColor }));
          customSw.addEventListener('click', () => {
            colorPickerOpen = !colorPickerOpen;
            renderColorSwatches();
          });
          els.colorSwatches.appendChild(customSw);
        }

        // "+" button to toggle curated extended color palette
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = `color-swatch color-swatch-more${colorPickerOpen ? ' is-open' : ''}`;
        moreBtn.textContent = '+';
        moreBtn.title = t('form.moreColors');
        moreBtn.setAttribute('aria-label', t('form.moreColors'));
        moreBtn.setAttribute('aria-expanded', String(colorPickerOpen));
        moreBtn.addEventListener('click', () => {
          colorPickerOpen = !colorPickerOpen;
          renderColorSwatches();
        });
        els.colorSwatches.appendChild(moreBtn);

        if (colorPickerOpen) {
          const grid = document.createElement('div');
          grid.className = 'color-picker-grid';
          grid.setAttribute('role', 'group');
          grid.setAttribute('aria-label', t('form.moreColors'));

          for (const hex of EXTENDED_COLOR_PALETTE) {
            const sw = document.createElement('button');
            sw.type = 'button';
            sw.className = `color-swatch${selectedLower === hex.toLowerCase() ? ' active' : ''}`;
            sw.style.background = hex;
            sw.title = hex;
            sw.setAttribute('aria-label', t('sidebar.colorAria', { hex }));
            sw.addEventListener('click', () => {
              state.selectedColor = hex;
              colorPickerOpen = false;
              renderColorSwatches();
            });
            grid.appendChild(sw);
          }
          els.colorSwatches.appendChild(grid);
        }
      }

      function setFormMode(mode, { resetPick = false } = {}) {
        state.formMode = mode;
        const isRange = mode === 'range';
        if (!isRange || resetPick) {
          state.rangePickingEnd = false;
        }
        els.modeSingleBtn.classList.toggle('active', !isRange);
        els.modeRangeBtn.classList.toggle('active', isRange);
        els.endDateField.hidden = !isRange;
        els.startDateLabel.textContent = isRange ? t('form.labelStartDate') : t('form.labelDate');

        if (isRange && (!els.eventEnd.value || els.eventEnd.value < els.eventStart.value)) {
          els.eventEnd.value = els.eventStart.value || state.selectedDate || todayIso;
        }
        const activeRange = getActiveRangeHighlight();
        applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
        updateRangeBanner();
      }

      function clearFormError() {
        els.formError.textContent = '';
        els.formError.classList.remove('visible');
      }

      function showFormError(msg) {
        els.formError.textContent = msg;
        els.formError.classList.add('visible');
      }

      function openFormPanel({ focusTitle = true } = {}) {
        state.formOpen = true;
        els.formPanel.hidden = false;
        els.openNewEventBtn.hidden = true;
        els.sidebar.classList.add('is-form-open');
        document.body.classList.add('is-mobile-form-open');
        const activeRange = getActiveRangeHighlight();
        applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
        updateRangeBanner();
        if (focusTitle) {
          setTimeout(() => els.eventTitle.focus(), 20);
        }
      }

      function closeFormPanel({ reset = true } = {}) {
        state.formOpen = false;
        state.rangePickingEnd = false;
        closeAutocomplete();
        els.formPanel.hidden = true;
        els.openNewEventBtn.hidden = false;
        els.sidebar.classList.remove('is-form-open');
        document.body.classList.remove('is-mobile-form-open');
        if (reset) {
          resetForm(true);
        } else {
          const activeRange = getActiveRangeHighlight();
          applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
          updateRangeBanner();
        }
      }

      function resetRangePick() {
        setFormMode('range', { resetPick: true });
        const base = state.selectedDate || todayIso;
        els.eventStart.value = base;
        els.eventEnd.value = base;
        state.rangePickingEnd = false;
        const activeRange = getActiveRangeHighlight();
        applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
        updateRangeBanner();
      }

      function getFormWeekdaySelection() {
        if (!els.recWeekdaysBox) return [];
        return Array.from(els.recWeekdaysBox.querySelectorAll('.wd-pill.active'))
          .map((btn) => Number(btn.dataset.wd))
          .filter((n) => n >= 0 && n <= 6)
          .sort((a, b) => a - b);
      }

      function setFormWeekdaySelection(days) {
        if (!els.recWeekdaysBox) return;
        const set = new Set(Array.isArray(days) ? days : []);
        els.recWeekdaysBox.querySelectorAll('.wd-pill').forEach((btn) => {
          btn.classList.toggle('active', set.has(Number(btn.dataset.wd)));
        });
      }

      function parseMonthdaysInput(str) {
        return Array.from(new Set(
          String(str || '')
            .split(/[\s,;]+/)
            .map((part) => Number(part.trim()))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 31)
        )).sort((a, b) => a - b);
      }

      function readRecurrenceFromForm({ validate = false } = {}) {
        const preset = els.recPresetSelect ? els.recPresetSelect.value : 'none';
        if (preset === 'none') return { rule: null };

        const interval = Math.max(1, Math.min(365, Math.floor(Number(els.recIntervalInput.value) || 1)));
        const unit = els.recUnitSelect.value || 'weeks';
        const exactMode = els.recExactModeSelect.value || 'start';

        let weekdays = [];
        if (exactMode === 'weekdays') {
          weekdays = getFormWeekdaySelection();
          if (validate && weekdays.length === 0) {
            return { error: t('rec.errorWeekdays') };
          }
        }

        let monthdays = [];
        if (exactMode === 'monthdays') {
          monthdays = parseMonthdaysInput(els.recMonthdaysInput.value);
          if (validate && monthdays.length === 0) {
            return { error: t('rec.errorMonthdays') };
          }
        }

        const endMode = els.recEndModeSelect.value || 'never';
        const until = endMode === 'until' ? (els.recUntilInput.value || '') : '';
        if (validate && endMode === 'until') {
          if (!until) return { error: t('rec.errorUntil') };
          if (els.eventStart.value && until < els.eventStart.value) {
            return { error: t('rec.errorUntilBeforeStart') };
          }
        }
        const count = endMode === 'count' ? Math.max(1, Math.min(500, Math.floor(Number(els.recCountInput.value) || 10))) : 10;

        return {
          rule: {
            preset,
            interval,
            unit,
            exactMode,
            weekdays,
            monthdays,
            endMode,
            until,
            count
          }
        };
      }

      function updateRecurrenceUI({ fromPresetChange = false } = {}) {
        if (!els.recPresetSelect) return;
        const preset = els.recPresetSelect.value;
        const active = preset !== 'none';
        els.recOptionsWrap.hidden = !active;

        if (fromPresetChange && active) {
          if (preset === 'daily') {
            els.recIntervalInput.value = '1';
            els.recUnitSelect.value = 'days';
          } else if (preset === 'weekly') {
            els.recIntervalInput.value = '1';
            els.recUnitSelect.value = 'weeks';
          } else if (preset === 'monthly') {
            els.recIntervalInput.value = '1';
            els.recUnitSelect.value = 'months';
          } else if (preset === 'yearly') {
            els.recIntervalInput.value = '1';
            els.recUnitSelect.value = 'years';
          }
        }

        const exactMode = els.recExactModeSelect.value;
        els.recWeekdaysBox.hidden = !active || exactMode !== 'weekdays';
        els.recMonthdaysBox.hidden = !active || exactMode !== 'monthdays';

        if (active && exactMode === 'weekdays' && getFormWeekdaySelection().length === 0) {
          const baseIso = els.eventStart.value || todayIso;
          const wd = (parseIsoDate(baseIso).getDay() + 6) % 7;
          setFormWeekdaySelection([wd]);
        }
        if (active && exactMode === 'monthdays' && !els.recMonthdaysInput.value.trim()) {
          const baseIso = els.eventStart.value || todayIso;
          els.recMonthdaysInput.value = String(parseIsoDate(baseIso).getDate());
        }

        const endMode = els.recEndModeSelect.value;
        els.recUntilBox.hidden = !active || endMode !== 'until';
        els.recCountBox.hidden = !active || endMode !== 'count';

        const { rule } = readRecurrenceFromForm({ validate: false });
        els.recurrenceSummary.textContent = t('rec.summary', { label: formatRecurrenceLabel(rule) });
      }

      function applyRecurrenceToForm(rawRec) {
        const rec = normalizeRecurrence(rawRec);
        if (!rec) {
          els.recPresetSelect.value = 'none';
          els.recIntervalInput.value = '1';
          els.recUnitSelect.value = 'weeks';
          els.recExactModeSelect.value = 'start';
          setFormWeekdaySelection([]);
          els.recMonthdaysInput.value = '';
          els.recEndModeSelect.value = 'never';
          els.recUntilInput.value = '';
          els.recCountInput.value = '10';
          els.recurrenceDetails.open = false;
        } else {
          els.recPresetSelect.value = rec.preset;
          els.recIntervalInput.value = String(rec.interval);
          els.recUnitSelect.value = rec.unit;
          els.recExactModeSelect.value = rec.exactMode;
          setFormWeekdaySelection(rec.weekdays);
          els.recMonthdaysInput.value = rec.monthdays.join(', ');
          els.recEndModeSelect.value = rec.endMode;
          els.recUntilInput.value = rec.until || '';
          els.recCountInput.value = String(rec.count || 10);
          els.recurrenceDetails.open = true;
        }
        updateRecurrenceUI({ fromPresetChange: false });
      }

      function readReminderFromForm() {
        if (!els.reminderLeadSelect) return null;
        const val = els.reminderLeadSelect.value;
        if (val === 'none') return null;

        let leadMinutes = 0;
        let customVal = Math.max(1, Math.min(999, Math.floor(Number(els.reminderCustomVal.value) || 45)));
        let customUnit = [1, 60, 1440].includes(Number(els.reminderCustomUnit.value)) ? Number(els.reminderCustomUnit.value) : 1;

        if (val === 'custom') {
          leadMinutes = customVal * customUnit;
        } else {
          leadMinutes = Math.max(0, Math.floor(Number(val) || 0));
        }

        const time = /^\d{2}:\d{2}$/.test(els.reminderTimeInput.value) ? els.reminderTimeInput.value : '09:00';
        return {
          leadMinutes,
          preset: val,
          customVal,
          customUnit,
          time
        };
      }

      function updateReminderUI() {
        if (!els.reminderLeadSelect) return;
        const val = els.reminderLeadSelect.value;
        const active = val !== 'none';
        els.reminderOptionsWrap.hidden = !active;
        els.reminderCustomBox.hidden = !active || val !== 'custom';
        const rem = readReminderFromForm();
        els.reminderSummary.textContent = t('rem.summary', { label: formatReminderLabel(rem) });
        updatePushPermissionUI();
      }

      function applyReminderToForm(rawRem) {
        const rem = normalizeReminder(rawRem);
        if (!rem) {
          els.reminderLeadSelect.value = 'none';
          els.reminderCustomVal.value = '45';
          els.reminderCustomUnit.value = '1';
          els.reminderTimeInput.value = '09:00';
          els.reminderDetails.open = false;
        } else {
          const presetOptions = Array.from(els.reminderLeadSelect.options).map((o) => o.value);
          if (presetOptions.includes(rem.preset) && rem.preset !== 'none') {
            els.reminderLeadSelect.value = rem.preset;
          } else if (presetOptions.includes(String(rem.leadMinutes))) {
            els.reminderLeadSelect.value = String(rem.leadMinutes);
          } else {
            els.reminderLeadSelect.value = 'custom';
          }
          els.reminderCustomVal.value = String(rem.customVal || Math.max(1, rem.leadMinutes));
          els.reminderCustomUnit.value = String(rem.customUnit || 1);
          els.reminderTimeInput.value = rem.time || '09:00';
          els.reminderDetails.open = true;
        }
        updateReminderUI();
      }

      function resetForm(keepDate = true) {
        state.editingId = null;
        els.formTitle.textContent = t('form.titleNew');
        els.submitEventBtn.textContent = t('common.add');
        els.eventTitle.value = '';
        els.eventText.value = '';
        els.customTagInput.value = '';
        if (keepDate) {
          els.eventStart.value = state.selectedDate || todayIso;
          els.eventEnd.value = state.selectedDate || todayIso;
        }
        setFormMode('single');
        state.selectedTag = state.tags[0] ? state.tags[0].name : '';
        state.selectedColor = state.tags[0] ? state.tags[0].color : COLOR_PALETTE[0];
        clearFormError();
        renderTagChips();
        renderColorSwatches();
        applyRecurrenceToForm(null);
        applyReminderToForm(null);
      }

      function startEditEvent(ev) {
        state.editingId = ev.id;
        els.formTitle.textContent = t('form.titleEdit');
        els.submitEventBtn.textContent = t('common.save');

        els.eventTitle.value = ev.title;
        els.eventText.value = ev.text || '';
        els.eventStart.value = ev.startDate;
        els.eventEnd.value = ev.endDate || ev.startDate;

        setFormMode(isRangeEvent(ev) ? 'range' : 'single');

        state.selectedTag = ev.tag || '';
        state.selectedColor = ev.color || COLOR_PALETTE[0];
        const isSavedTag = state.tags.some((t) => t.name === state.selectedTag);
        els.customTagInput.value = isSavedTag ? '' : state.selectedTag;

        clearFormError();
        renderTagChips();
        renderColorSwatches();
        applyRecurrenceToForm(ev.recurrence);
        applyReminderToForm(ev.reminder);
        openFormPanel({ focusTitle: true });
      }

      // Render 12-month or expanded single-month calendar
      function renderCalendarOnly() {
        const isExpanded = state.selectedMonth !== null;
        const yearStart = `${state.year}-01-01`;
        const yearEnd = `${state.year}-12-31`;

        let dayIndex;
        if (isExpanded) {
          const mExp = state.selectedMonth;
          const dimExp = new Date(state.year, mExp + 1, 0).getDate();
          const firstWdExp = (new Date(state.year, mExp, 1).getDay() + 6) % 7;
          const totalGridCells = Math.ceil((firstWdExp + dimExp) / 7) * 7;
          const trailingExp = totalGridCells - (firstWdExp + dimExp);
          const gridStart = addDaysIso(toIsoDate(state.year, mExp, 1), -firstWdExp);
          const gridEnd = addDaysIso(toIsoDate(state.year, mExp, dimExp), trailingExp);
          dayIndex = buildDayIndexForRange(gridStart, gridEnd);
        } else {
          dayIndex = buildDayIndexForYear(state.year);
        }

        const totalInYear = state.events.filter((ev) => isEventShownOnCalendar(ev) && eventOverlapsPeriod(ev, yearStart, yearEnd)).length;
        const activeRange = getActiveRangeHighlight();
        const isIsolated = Boolean(state.isolatedEventId || state.isolatedTag);

        updateIsolationBanner();
        updateRangeBanner();

        if (isExpanded) {
          els.calendarSummary.textContent = t('calendar.summaryExpanded', { month: MONTHS_RU[state.selectedMonth], year: state.year });
        } else {
          els.calendarSummary.textContent = t('calendar.summaryYear', { year: state.year, count: totalInYear });
        }

        els.monthsGrid.innerHTML = '';
        els.monthsGrid.classList.toggle('is-expanded-view', isExpanded);

        const monthIndices = isExpanded
          ? [state.selectedMonth]
          : Array.from({ length: 12 }, (_, idx) => idx);

        for (const m of monthIndices) {
          const card = document.createElement('article');
          card.dataset.month = String(m);
          card.className = `month-card${isExpanded ? ' is-expanded' : ''}`;

          const header = document.createElement('div');
          header.className = 'month-header';

          const headerLeft = document.createElement('div');
          headerLeft.className = 'month-header-left';

          const titleBtn = document.createElement('button');
          titleBtn.type = 'button';
          titleBtn.className = 'month-title-btn';
          titleBtn.textContent = isExpanded ? `${MONTHS_RU[m]} ${state.year}` : MONTHS_RU[m];
          titleBtn.title = isExpanded ? t('calendar.monthTitleBack') : t('calendar.monthTitleOpen', { month: MONTHS_RU[m] });
          titleBtn.addEventListener('click', () => {
            state.selectedMonth = isExpanded ? null : m;
            render();
          });

          const daysInMonth = new Date(state.year, m + 1, 0).getDate();
          const mStart = toIsoDate(state.year, m, 1);
          const mEnd = toIsoDate(state.year, m, daysInMonth);
          const monthEventCount = state.events.filter((ev) => isEventShownOnCalendar(ev) && eventOverlapsPeriod(ev, mStart, mEnd)).length;

          const countEl = document.createElement('span');
          countEl.className = 'month-count';
          countEl.textContent = monthEventCount > 0
            ? (isExpanded ? t('calendar.monthEventsCount', { count: monthEventCount }) : `${monthEventCount}`)
            : '';

          headerLeft.append(titleBtn, countEl);
          header.appendChild(headerLeft);

          if (isExpanded) {
            const actions = document.createElement('div');
            actions.className = 'month-header-actions';

            const prevMBtn = document.createElement('button');
            prevMBtn.type = 'button';
            prevMBtn.className = 'btn btn-sm btn-icon';
            prevMBtn.style.width = '28px';
            prevMBtn.style.height = '28px';
            prevMBtn.title = t('calendar.prevMonth');
            prevMBtn.textContent = '‹';
            prevMBtn.addEventListener('click', () => {
              if (state.selectedMonth === 0) {
                state.year -= 1;
                state.selectedMonth = 11;
                populateYearSelect();
              } else {
                state.selectedMonth -= 1;
              }
              render();
            });

            const nextMBtn = document.createElement('button');
            nextMBtn.type = 'button';
            nextMBtn.className = 'btn btn-sm btn-icon';
            nextMBtn.style.width = '28px';
            nextMBtn.style.height = '28px';
            nextMBtn.title = t('calendar.nextMonth');
            nextMBtn.textContent = '›';
            nextMBtn.addEventListener('click', () => {
              if (state.selectedMonth === 11) {
                state.year += 1;
                state.selectedMonth = 0;
                populateYearSelect();
              } else {
                state.selectedMonth += 1;
              }
              render();
            });

            const backBtn = document.createElement('button');
            backBtn.type = 'button';
            backBtn.className = 'btn btn-sm';
            backBtn.textContent = t('calendar.backToYear');
            backBtn.addEventListener('click', () => {
              state.selectedMonth = null;
              render();
            });

            actions.append(prevMBtn, nextMBtn, backBtn);
            header.appendChild(actions);
          }

          const weekdays = document.createElement('div');
          weekdays.className = 'weekdays';
          const wdLabels = isExpanded && window.innerWidth > 700 ? WEEKDAYS_FULL : WEEKDAYS_SHORT;
          wdLabels.forEach((wd, i) => {
            const sp = document.createElement('span');
            if (i >= 5) sp.className = 'weekend';
            sp.textContent = wd;
            weekdays.appendChild(sp);
          });

          const daysGrid = document.createElement('div');
          daysGrid.className = 'days-grid';

          // Monday = 0 ... Sunday = 6
          const firstWeekday = (new Date(state.year, m, 1).getDay() + 6) % 7;
          const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
          const trailingCount = totalCells - (firstWeekday + daysInMonth);

          const renderDayCell = (iso, dayNum, col, isOutsideMonth) => {
            const isWeekend = col >= 5;
            const isToday = iso === todayIso;
            const dayEvents = dayIndex.get(iso) || [];
            const rangeEvents = dayEvents.filter(isRangeEvent);

            const inActiveRange = Boolean(activeRange && iso >= activeRange.start && iso <= activeRange.end);
            const isSelected = !inActiveRange && iso === state.selectedDate;

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'day-cell';
            cell.dataset.date = iso;
            if (isOutsideMonth) cell.classList.add('is-other-month');
            if (isWeekend) cell.classList.add('is-weekend');
            if (isToday) cell.classList.add('is-today');
            if (isSelected) cell.classList.add('is-selected');

            if (inActiveRange) {
              cell.classList.add('is-range-sel');
              if (iso === activeRange.start) cell.classList.add('is-range-sel-start');
              if (iso === activeRange.end) cell.classList.add('is-range-sel-end');
            }

            if (
              (isIsolated && dayEvents.length > 0) ||
              (state.hoveredEventId && dayEvents.some((ev) => ev.id === state.hoveredEventId))
            ) {
              cell.classList.add('is-range-highlighted');
            }

            // Active range boundary highlight box
            const selBox = document.createElement('span');
            selBox.className = 'day-range-sel-box';
            cell.appendChild(selBox);

            // Subtle hover-only background + delicate bottom range hairlines
            if (rangeEvents.length > 0) {
              const primaryRange = rangeEvents[0];
              const pEnd = primaryRange.endDate || primaryRange.startDate;
              const isStartVisual = iso === primaryRange.startDate || col === 0 || (!isOutsideMonth && dayNum === 1);
              const isEndVisual = iso === pEnd || col === 6 || (!isOutsideMonth && dayNum === daysInMonth);

              const hoverBg = document.createElement('span');
              hoverBg.className = 'day-range-hover-bg';
              if (isStartVisual) hoverBg.classList.add('cap-start');
              if (isEndVisual) hoverBg.classList.add('cap-end');
              hoverBg.style.background = hexToRgba(primaryRange.color || '#2563eb', 0.09);
              cell.appendChild(hoverBg);

              if (!isExpanded) {
                const tracks = document.createElement('span');
                tracks.className = 'day-range-tracks';

                const visibleRanges = rangeEvents.slice(0, 2);
                for (const rev of visibleRanges) {
                  const rEnd = rev.endDate || rev.startDate;
                  const rStartCap = iso === rev.startDate || col === 0 || dayNum === 1;
                  const rEndCap = iso === rEnd || col === 6 || dayNum === daysInMonth;
                  const ribbon = document.createElement('span');
                  ribbon.className = 'range-ribbon';
                  if (rStartCap) ribbon.classList.add('cap-start');
                  if (rEndCap) ribbon.classList.add('cap-end');
                  ribbon.style.background = rev.color || '#2563eb';
                  tracks.appendChild(ribbon);
                }
                cell.appendChild(tracks);
              }
            }

            // Day number row
            const numRow = document.createElement('span');
            numRow.className = 'day-num-row';

            const num = document.createElement('span');
            num.className = 'day-num';
            num.textContent = String(dayNum);
            numRow.appendChild(num);

            if (isExpanded && dayEvents.length > 0) {
              const dayBadge = document.createElement('span');
              dayBadge.className = 'month-count';
              dayBadge.textContent = `${dayEvents.length}`;
              numRow.appendChild(dayBadge);
            }
            cell.appendChild(numRow);

            if (isExpanded) {
              // Expanded view: detailed event chips inside day cell
              if (dayEvents.length > 0) {
                const listWrap = document.createElement('span');
                listWrap.className = 'expanded-day-events';

                const maxItems = 4;
                for (const ev of dayEvents.slice(0, maxItems)) {
                  const chip = document.createElement('span');
                  const isRng = isRangeEvent(ev);
                  const isChipSelected = iso === state.selectedDate && state.selectedCalendarEventId === ev.id;
                  chip.className = `expanded-ev-chip${isRng ? ' is-range-ev' : ''}${isChipSelected ? ' is-selected-chip' : ''}`;
                  if (isRng && !isChipSelected) {
                    chip.style.borderLeftColor = ev.color || '#2563eb';
                    chip.style.background = hexToRgba(ev.color || '#2563eb', 0.06);
                  }

                  const dot = document.createElement('span');
                  dot.className = 'expanded-ev-dot';
                  dot.style.background = ev.color || '#2563eb';

                  const title = document.createElement('span');
                  title.className = 'expanded-ev-title';
                  title.textContent = ev.title;

                  chip.addEventListener('click', (e) => {
                    if (state.formOpen && state.formMode === 'range') {
                      return;
                    }
                    e.stopPropagation();
                    const wasSame = state.selectedDate === iso && state.selectedCalendarEventId === ev.id;
                    state.selectedDate = iso;
                    state.selectedCalendarEventId = wasSame ? null : ev.id;
                    if (!state.editingId) {
                      els.eventStart.value = iso;
                      if (state.formMode === 'single') {
                        els.eventEnd.value = iso;
                      }
                    }
                    render();
                  });

                  chip.append(dot, title);
                  listWrap.appendChild(chip);
                }

                if (dayEvents.length > maxItems) {
                  const more = document.createElement('span');
                  more.className = 'expanded-ev-more';
                  more.textContent = t('calendar.moreShort', { count: dayEvents.length - maxItems });
                  listWrap.appendChild(more);
                }

                cell.appendChild(listWrap);
              }
            } else if (dayEvents.length > 0) {
              // 12-month compact view: colored dots (up to 6, then ellipsis)
              const dotsWrap = document.createElement('span');
              dotsWrap.className = 'day-dots';

              const maxDots = 6;
              const shown = dayEvents.slice(0, maxDots);
              for (const ev of shown) {
                const dot = document.createElement('span');
                dot.className = 'event-dot';
                dot.style.background = ev.color || '#2563eb';
                dotsWrap.appendChild(dot);
              }

              if (dayEvents.length > maxDots) {
                const ellipsis = document.createElement('span');
                ellipsis.className = 'event-ellipsis';
                ellipsis.textContent = '…';
                dotsWrap.appendChild(ellipsis);
              }

              cell.appendChild(dotsWrap);
            }

            cell.addEventListener('click', (e) => handleDayClick(iso, e));
            cell.addEventListener('mouseenter', (e) => handleDayHover(iso, dayEvents, e));
            cell.addEventListener('mousemove', (e) => positionTooltip(e));
            cell.addEventListener('mouseleave', () => {
              hideTooltip();
              if (state.formMode === 'range' && state.rangePickingEnd && els.eventStart.value) {
                applyRangeSelectionClasses(els.eventStart.value, els.eventStart.value);
              }
            });

            daysGrid.appendChild(cell);
          };

          if (isExpanded) {
            for (let i = 0; i < firstWeekday; i++) {
              const iso = addDaysIso(mStart, -(firstWeekday - i));
              const dayNum = Number(iso.slice(8, 10));
              renderDayCell(iso, dayNum, i, true);
            }
          } else {
            for (let i = 0; i < firstWeekday; i++) {
              const empty = document.createElement('div');
              empty.className = 'day-empty';
              daysGrid.appendChild(empty);
            }
          }

          for (let d = 1; d <= daysInMonth; d++) {
            const iso = toIsoDate(state.year, m, d);
            const col = (firstWeekday + d - 1) % 7;
            renderDayCell(iso, d, col, false);
          }

          if (isExpanded) {
            for (let i = 1; i <= trailingCount; i++) {
              const iso = addDaysIso(mEnd, i);
              const dayNum = Number(iso.slice(8, 10));
              const col = (firstWeekday + daysInMonth + i - 1) % 7;
              renderDayCell(iso, dayNum, col, true);
            }
          }

          card.append(header, weekdays, daysGrid);
          els.monthsGrid.appendChild(card);
        }
      }

      // Day click & range picking
      function handleDayClick(iso, mouseEvent) {
        // Shift + click quick range from currently selected date
        if (mouseEvent.shiftKey && state.selectedDate) {
          const [start, end] = iso >= state.selectedDate ? [state.selectedDate, iso] : [iso, state.selectedDate];
          if (!state.editingId && !state.formOpen) {
            resetForm(false);
          }
          state.rangePickingEnd = false;
          setFormMode(start === end ? 'single' : 'range');
          els.eventStart.value = start;
          els.eventEnd.value = end;
          state.selectedDate = start;
          openFormPanel({ focusTitle: true });
          render();
          return;
        }

        // Direct 2-click range selection when form is open in "Диапазон дат" mode
        if (state.formOpen && state.formMode === 'range') {
          if (!state.rangePickingEnd) {
            els.eventStart.value = iso;
            els.eventEnd.value = iso;
            state.rangePickingEnd = true;
            state.selectedDate = iso;
            render();
          } else {
            const anchor = els.eventStart.value || iso;
            const [start, end] = iso >= anchor ? [anchor, iso] : [iso, anchor];
            els.eventStart.value = start;
            els.eventEnd.value = end;
            state.rangePickingEnd = false;
            state.selectedDate = start;
            render();
            els.eventTitle.focus();
          }
          return;
        }

        state.selectedDate = iso;
        state.selectedCalendarEventId = null;
        if (!state.editingId) {
          els.eventStart.value = iso;
          els.eventEnd.value = iso;
        }
        render();
      }

      function handleDayHover(iso, dayEvents, mouseEvent) {
        if (state.formMode === 'range' && state.rangePickingEnd && els.eventStart.value) {
          const anchor = els.eventStart.value;
          const [a, b] = iso >= anchor ? [anchor, iso] : [iso, anchor];
          applyRangeSelectionClasses(a, b);
        }

        if (dayEvents.length === 0) {
          hideTooltip();
          return;
        }

        els.dayTooltip.innerHTML = '';
        const dateEl = document.createElement('div');
        dateEl.className = 'tooltip-date';
        dateEl.textContent = formatRuDate(iso);
        els.dayTooltip.appendChild(dateEl);

        const shown = dayEvents.slice(0, 7);
        for (const ev of shown) {
          const row = document.createElement('div');
          row.className = 'tooltip-item';

          const dot = document.createElement('span');
          dot.className = 'tooltip-dot';
          dot.style.background = ev.color || '#2563eb';

          const text = document.createElement('span');
          text.className = 'tooltip-text';
          const rangeSuffix = isRangeEvent(ev)
            ? ` (${formatRuShort(ev.startDate)} – ${formatRuShort(ev.endDate)})`
            : '';
          const recSuffix = ev.recurrence ? ' ↻' : '';
          text.textContent = `${ev.title}${rangeSuffix}${recSuffix}`;

          row.append(dot, text);
          els.dayTooltip.appendChild(row);
        }

        if (dayEvents.length > 7) {
          const more = document.createElement('div');
          more.className = 'tooltip-item';
          more.style.color = '#94a3b8';
          more.textContent = t('calendar.moreTooltip', { count: dayEvents.length - 7 });
          els.dayTooltip.appendChild(more);
        }

        els.dayTooltip.classList.add('visible');
        positionTooltip(mouseEvent);
      }

      function positionTooltip(e) {
        if (!els.dayTooltip.classList.contains('visible')) return;
        const pad = 14;
        const rect = els.dayTooltip.getBoundingClientRect();
        let x = e.clientX + pad;
        let y = e.clientY + pad;

        if (x + rect.width > window.innerWidth - 10) {
          x = e.clientX - rect.width - pad;
        }
        if (y + rect.height > window.innerHeight - 10) {
          y = e.clientY - rect.height - pad;
        }
        els.dayTooltip.style.left = `${Math.max(8, x)}px`;
        els.dayTooltip.style.top = `${Math.max(8, y)}px`;
      }

      function hideTooltip() {
        els.dayTooltip.classList.remove('visible');
      }

      function toggleIsolateEvent(ev) {
        const baseEv = ev._baseEvent || ev;
        state.selectedCalendarEventId = null;
        if (state.isolatedEventId === baseEv.id) {
          state.isolatedEventId = null;
        } else {
          state.isolatedEventId = baseEv.id;
          state.isolatedTag = null;
          const curYearOccs = expandEventOccurrencesInPeriod(baseEv, `${state.year}-01-01`, `${state.year}-12-31`);
          if (curYearOccs.length > 0) {
            const firstOcc = curYearOccs[0];
            const occMonth = Number(firstOcc.startDate.slice(5, 7)) - 1;
            if (state.selectedMonth !== null && state.selectedMonth !== occMonth) {
              state.selectedMonth = occMonth;
            }
            state.selectedDate = firstOcc.startDate;
          } else {
            const startYear = Number(baseEv.startDate.slice(0, 4));
            const startMonth = Number(baseEv.startDate.slice(5, 7)) - 1;
            if (startYear !== state.year) {
              state.year = startYear;
              populateYearSelect();
            }
            if (state.selectedMonth !== null && state.selectedMonth !== startMonth) {
              state.selectedMonth = startMonth;
            }
            state.selectedDate = baseEv.startDate;
          }
        }
        render();
      }

      function toggleIsolateTag(tag) {
        if (!tag) return;
        state.isolatedEventId = null;
        state.isolatedTag = state.isolatedTag === tag ? null : tag;
        render();
      }

      function clearIsolation() {
        state.isolatedEventId = null;
        state.isolatedTag = null;
        render();
      }

      // Render an event card element
      function createEventCard(ev, options = {}) {
        const baseEv = options.baseEvent || ev;
        const occStart = options.occStart || ev.startDate;
        const occEnd = options.occEnd || ev.endDate || ev.startDate;
        const occCountInPeriod = options.occCountInPeriod || 0;

        const item = document.createElement('div');
        const isEvHighlighted = state.isolatedEventId === baseEv.id || state.selectedCalendarEventId === baseEv.id;
        item.className = `event-item${isEvHighlighted ? ' is-isolated-active' : ''}`;

        const stripe = document.createElement('div');
        stripe.className = 'event-stripe';
        stripe.style.background = baseEv.color || '#2563eb';

        const body = document.createElement('div');
        body.className = 'event-body';

        const top = document.createElement('div');
        top.className = 'event-top';

        const title = document.createElement('div');
        title.className = 'event-title';
        title.textContent = baseEv.title;
        title.title = baseEv.title;

        top.appendChild(title);

        if (baseEv.tag) {
          const isTagIsolated = state.isolatedTag === baseEv.tag;
          const tagBadge = document.createElement('button');
          tagBadge.type = 'button';
          tagBadge.className = `event-tag-badge${isTagIsolated ? ' is-isolated-active' : ''}`;
          tagBadge.textContent = baseEv.tag;
          tagBadge.title = isTagIsolated ? t('sidebar.showAllEvents') : t('sidebar.filterByTag', { tag: baseEv.tag });
          tagBadge.style.background = hexToRgba(baseEv.color || '#2563eb', 0.12);
          tagBadge.style.color = baseEv.color || '#2563eb';
          tagBadge.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleIsolateTag(baseEv.tag);
          });
          top.appendChild(tagBadge);
        }

        const meta = document.createElement('div');
        meta.className = 'event-meta';
        if (occEnd > occStart) {
          const dateSpan = document.createElement('span');
          dateSpan.textContent = `${formatRuDate(occStart)} — ${formatRuDate(occEnd)}`;
          const badge = document.createElement('span');
          badge.className = 'event-range-pill';
          const daysCount = diffDaysIso(occStart, occEnd) + 1;
          badge.textContent = t('common.daysShort', { count: daysCount });
          meta.append(dateSpan, badge);
        } else {
          const dateSpan = document.createElement('span');
          dateSpan.textContent = formatRuDate(occStart);
          meta.appendChild(dateSpan);
        }

        const rec = normalizeRecurrence(baseEv.recurrence);
        if (rec) {
          const recBadge = document.createElement('span');
          recBadge.className = 'event-rec-pill';
          recBadge.textContent = occCountInPeriod > 1
            ? `↻ ${formatRecurrenceLabel(rec)} · ${occCountInPeriod}×`
            : `↻ ${formatRecurrenceLabel(rec)}`;
          recBadge.title = t('sidebar.seriesStart', { date: formatRuDate(baseEv.startDate) });
          meta.appendChild(recBadge);
        }

        const rem = normalizeReminder(baseEv.reminder);
        if (rem) {
          const remBadge = document.createElement('span');
          remBadge.className = 'event-rem-pill';
          remBadge.textContent = `🔔 ${formatLeadMinutesRu(rem.leadMinutes)} (${rem.time})`;
          remBadge.title = t('sidebar.pushReminder', { label: formatReminderLabel(rem) });
          meta.appendChild(remBadge);
        }

        body.append(top, meta);

        if (baseEv.text && baseEv.text.trim()) {
          const desc = document.createElement('div');
          desc.className = 'event-desc';
          desc.textContent = baseEv.text;
          body.appendChild(desc);
        }

        const actions = document.createElement('div');
        actions.className = 'event-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'icon-action';
        editBtn.title = t('common.edit');
        editBtn.textContent = '✎';
        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          startEditEvent(baseEv);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-action delete';
        delBtn.title = t('common.delete');
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteEvent(baseEv.id);
        });

        actions.append(editBtn, delBtn);
        item.append(stripe, body, actions);

        item.addEventListener('click', () => {
          toggleIsolateEvent(baseEv);
        });

        item.addEventListener('mouseenter', () => {
          if (state.hoveredEventId !== baseEv.id) {
            state.hoveredEventId = baseEv.id;
            highlightEventCells(baseEv.id, true);
          }
        });

        item.addEventListener('mouseleave', () => {
          if (state.hoveredEventId === baseEv.id) {
            state.hoveredEventId = null;
            highlightEventCells(baseEv.id, false);
          }
        });

        return item;
      }

      function highlightEventCells(eventId, active) {
        const ev = state.events.find((item) => item.id === eventId);
        if (!ev) return;
        const occs = expandEventOccurrencesInPeriod(ev, `${state.year}-01-01`, `${state.year}-12-31`);
        if (occs.length === 0) return;

        const covered = new Set();
        for (const occ of occs) {
          let cur = occ.startDate < `${state.year}-01-01` ? `${state.year}-01-01` : occ.startDate;
          const end = occ.endDate > `${state.year}-12-31` ? `${state.year}-12-31` : occ.endDate;
          while (cur <= end) {
            covered.add(cur);
            cur = addDaysIso(cur, 1);
          }
        }

        const isIsolated = Boolean(state.isolatedEventId || state.isolatedTag);
        const cells = els.monthsGrid.querySelectorAll('.day-cell');
        cells.forEach((cell) => {
          const d = cell.dataset.date;
          if (covered.has(d)) {
            if (!active && isIsolated && isEventShownOnCalendar(ev)) {
              return;
            }
            cell.classList.toggle('is-range-highlighted', active);
          }
        });
      }

      // Render Selected Date block
      function renderSelectedDateList() {
        els.selectedDateList.innerHTML = '';

        if (!state.selectedDate) {
          els.selectedDateHeading.textContent = t('sidebar.noDateSelected');
          els.selectedDateCount.textContent = '0';
          const empty = document.createElement('div');
          empty.className = 'empty-state';
          empty.textContent = t('sidebar.clickAnyDate');
          els.selectedDateList.appendChild(empty);
          return;
        }

        els.selectedDateHeading.textContent = formatRuDate(state.selectedDate);
        const occMatches = [];
        for (const ev of state.events) {
          const occs = expandEventOccurrencesInPeriod(ev, state.selectedDate, state.selectedDate);
          if (occs.length > 0) {
            occMatches.push({
              ev,
              occ: occs[0]
            });
          }
        }
        occMatches.sort((a, b) => {
          if (a.occ.startDate !== b.occ.startDate) return a.occ.startDate < b.occ.startDate ? -1 : 1;
          if (a.occ.endDate !== b.occ.endDate) return a.occ.endDate > b.occ.endDate ? -1 : 1;
          return a.ev.title.localeCompare(b.ev.title, 'ru');
        });

        els.selectedDateCount.textContent = String(occMatches.length);

        if (occMatches.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-state';
          empty.textContent = t('sidebar.noEventsForDate');
          els.selectedDateList.appendChild(empty);
          return;
        }

        for (const item of occMatches) {
          els.selectedDateList.appendChild(
            createEventCard(item.ev, {
              baseEvent: item.ev,
              occStart: item.occ.startDate,
              occEnd: item.occ.endDate
            })
          );
        }
      }

      // Render General Events List block
      function renderAllEventsList() {
        // Update tag filter options dynamically
        const uniqueTags = new Set(state.tags.map((t) => t.name));
        for (const ev of state.events) {
          if (ev.tag) uniqueTags.add(ev.tag);
        }
        const prevVal = state.isolatedTag || '';
        els.tagFilterSelect.innerHTML = `<option value="">${escapeHtml(t('common.allTags'))}</option>`;
        for (const tag of uniqueTags) {
          const opt = document.createElement('option');
          opt.value = tag;
          opt.textContent = tag;
          if (tag === prevVal) opt.selected = true;
          els.tagFilterSelect.appendChild(opt);
        }

        let periodStart = `${state.year}-01-01`;
        let periodEnd = `${state.year}-12-31`;
        if (state.selectedMonth !== null) {
          const daysInM = new Date(state.year, state.selectedMonth + 1, 0).getDate();
          periodStart = toIsoDate(state.year, state.selectedMonth, 1);
          periodEnd = toIsoDate(state.year, state.selectedMonth, daysInM);
          els.allEventsHeading.textContent = t('sidebar.eventsMonthHeading', { month: MONTHS_RU[state.selectedMonth], year: state.year });
        } else {
          els.allEventsHeading.textContent = t('sidebar.eventsYearHeading', { year: state.year });
        }

        const q = state.searchQuery.trim().toLowerCase();
        const filteredItems = [];
        for (const ev of state.events) {
          if (state.isolatedTag && ev.tag !== state.isolatedTag) continue;
          if (q) {
            const hay = `${ev.title} ${ev.text || ''} ${ev.tag || ''}`.toLowerCase();
            if (!hay.includes(q)) continue;
          }
          const occs = expandEventOccurrencesInPeriod(ev, periodStart, periodEnd);
          if (occs.length === 0) continue;
          filteredItems.push({
            ev,
            firstOcc: occs[0],
            occCount: occs.length
          });
        }

        filteredItems.sort((a, b) => {
          if (a.firstOcc.startDate !== b.firstOcc.startDate) return a.firstOcc.startDate < b.firstOcc.startDate ? -1 : 1;
          if (a.firstOcc.endDate !== b.firstOcc.endDate) return a.firstOcc.endDate > b.firstOcc.endDate ? -1 : 1;
          return a.ev.title.localeCompare(b.ev.title, 'ru');
        });

        els.allEventsCount.textContent = String(filteredItems.length);
        els.allEventsList.innerHTML = '';

        if (filteredItems.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-state';
          empty.textContent = state.events.length === 0
            ? t('sidebar.emptyList')
            : t('sidebar.emptyFiltered');
          els.allEventsList.appendChild(empty);
          return;
        }

        for (const item of filteredItems) {
          els.allEventsList.appendChild(
            createEventCard(item.ev, {
              baseEvent: item.ev,
              occStart: item.firstOcc.startDate,
              occEnd: item.firstOcc.endDate,
              occCountInPeriod: item.occCount
            })
          );
        }
      }

      // CRUD operations
      function deleteEvent(id) {
        const target = state.events.find((ev) => ev.id === id);
        if (!target) return;
        if (!window.confirm(t('sidebar.confirmDeleteEvent', { title: target.title }))) return;

        state.events = state.events.filter((ev) => ev.id !== id);
        saveEvents(state.events);
        if (state.editingId === id) {
          closeFormPanel({ reset: true });
        }
        if (state.isolatedEventId === id) {
          state.isolatedEventId = null;
        }
        if (state.selectedCalendarEventId === id) {
          state.selectedCalendarEventId = null;
        }
        render();
      }

      function handleFormSubmit(e) {
        e.preventDefault();
        clearFormError();

        const title = els.eventTitle.value.trim();
        const text = els.eventText.value.trim();
        const startDate = els.eventStart.value;
        let endDate = state.formMode === 'range' ? els.eventEnd.value : startDate;

        if (!title) {
          showFormError(t('form.errorTitle'));
          els.eventTitle.focus();
          return;
        }

        if (!startDate) {
          showFormError(t('form.errorDate'));
          els.eventStart.focus();
          return;
        }

        if (state.formMode === 'range') {
          if (!endDate) {
            showFormError(t('form.errorEndDate'));
            els.eventEnd.focus();
            return;
          }
          if (endDate < startDate) {
            showFormError(t('form.errorEndBeforeStart'));
            els.eventEnd.focus();
            return;
          }
        } else {
          endDate = startDate;
        }

        const customTag = els.customTagInput.value.trim();
        const tag = customTag || state.selectedTag || '';
        const color = state.selectedColor || COLOR_PALETTE[0];

        const recParsed = readRecurrenceFromForm({ validate: true });
        if (recParsed.error) {
          els.recurrenceDetails.open = true;
          showFormError(recParsed.error);
          return;
        }
        const recurrence = normalizeRecurrence(recParsed.rule);
        const reminder = normalizeReminder(readReminderFromForm());

        if (reminder && typeof Notification !== 'undefined' && Notification.permission === 'default') {
          try {
            Notification.requestPermission().then(() => updatePushPermissionUI()).catch(() => {});
          } catch {
            // Ignore permission prompt errors
          }
        }

        if (tag && !state.tags.some((t) => t.name.toLowerCase() === tag.toLowerCase())) {
          state.tags.push({ name: tag, color });
          saveTags(state.tags);
        }

        if (state.editingId) {
          state.events = state.events.map((ev) =>
            ev.id === state.editingId
              ? { ...ev, title, text, startDate, endDate, tag, color, recurrence, reminder }
              : ev
          );
        } else {
          state.events.push({
            id: generateId(),
            title,
            text,
            startDate,
            endDate,
            tag,
            color,
            recurrence,
            reminder
          });
        }

        saveEvents(state.events);

        if (state.isolatedEventId) state.isolatedEventId = null;
        if (state.isolatedTag && state.isolatedTag !== tag) state.isolatedTag = null;

        const targetYear = Number(startDate.slice(0, 4));
        if (targetYear !== state.year) {
          state.year = targetYear;
          populateYearSelect();
        }
        state.selectedDate = startDate;
        closeFormPanel({ reset: true });
        render();
        checkReminders();
      }

      // Draggable splitter for sidebar width
      function applySidebarWidth(widthPx) {
        const wsRect = els.workspace.getBoundingClientRect();
        const maxAllowed = Math.max(280, wsRect.width - 300);
        const clamped = Math.round(Math.min(maxAllowed, Math.max(260, widthPx)));
        els.sidebar.style.setProperty('--sidebar-width', `${clamped}px`);
        return clamped;
      }

      function initResizer() {
        try {
          const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
          if (saved >= 260) {
            applySidebarWidth(saved);
          }
        } catch {
          // Ignore storage read errors
        }

        let dragging = false;

        els.panelResizer.addEventListener('pointerdown', (e) => {
          if (window.innerWidth <= 1024) return;
          e.preventDefault();
          dragging = true;
          els.panelResizer.classList.add('is-dragging');
          document.body.classList.add('is-resizing');
          els.panelResizer.setPointerCapture(e.pointerId);
        });

        els.panelResizer.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          const wsRect = els.workspace.getBoundingClientRect();
          const newWidth = wsRect.right - e.clientX - 18;
          applySidebarWidth(newWidth);
        });

        function stopDrag(e) {
          if (!dragging) return;
          dragging = false;
          els.panelResizer.classList.remove('is-dragging');
          document.body.classList.remove('is-resizing');
          if (e && els.panelResizer.hasPointerCapture(e.pointerId)) {
            els.panelResizer.releasePointerCapture(e.pointerId);
          }
          const finalW = Math.round(els.sidebar.getBoundingClientRect().width);
          try {
            localStorage.setItem(SIDEBAR_WIDTH_KEY, String(finalW));
          } catch {
            // Ignore storage write errors
          }
        }

        els.panelResizer.addEventListener('pointerup', stopDrag);
        els.panelResizer.addEventListener('pointercancel', stopDrag);
        els.panelResizer.addEventListener('dblclick', () => {
          applySidebarWidth(DEFAULT_SIDEBAR_WIDTH);
          try {
            localStorage.removeItem(SIDEBAR_WIDTH_KEY);
          } catch {
            // Ignore
          }
        });
      }

      // URL routing helpers (GET query parameters: view, year, month, menu)
      function parseUrlState() {
        try {
          const params = new URLSearchParams(window.location.search || '');
          const rawView = (params.get('view') || '').toLowerCase();
          const rawYear = params.get('year');
          const rawMonth = params.get('month');
          const rawMenu = (params.get('menu') || '').toLowerCase();

          const view = rawView === 'stats' ? 'stats' : 'calendar';
          let year = currentYear;
          if (rawYear !== null && /^\d{4}$/.test(rawYear)) {
            const parsedYear = Number(rawYear);
            if (parsedYear >= 1900 && parsedYear <= 2100) year = parsedYear;
          }

          let month = null;
          if (view === 'calendar' && rawMonth !== null && /^\d{1,2}$/.test(rawMonth)) {
            const parsedMonth = Number(rawMonth);
            if (parsedMonth >= 1 && parsedMonth <= 12) month = parsedMonth - 1;
          }

          const menu = rawMenu === '1' || rawMenu === 'true' || rawMenu === 'open';
          return { view, year, month, menu };
        } catch {
          return { view: 'calendar', year: currentYear, month: null, menu: false };
        }
      }

      function buildUrlSearch() {
        const params = new URLSearchParams();
        if (state.activeTab === 'stats') {
          params.set('view', 'stats');
        }
        if (state.year !== currentYear) {
          params.set('year', String(state.year));
        }
        if (state.activeTab === 'calendar' && state.selectedMonth !== null) {
          params.set('month', String(state.selectedMonth + 1));
        }
        if (state.settingsOpen) {
          params.set('menu', '1');
        }
        const str = params.toString();
        return str ? `?${str}` : '';
      }

      function syncUrl({ replace = false } = {}) {
        if (isApplyingUrlState) return;
        try {
          const nextSearch = buildUrlSearch();
          const currentSearch = window.location.search || '';
          if (nextSearch === currentSearch) return;
          const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash || ''}`;
          if (replace) {
            history.replaceState(null, '', nextUrl);
          } else {
            history.pushState(null, '', nextUrl);
          }
        } catch {
          // Ignore history errors on restricted origins
        }
      }

      function applyUrlStateToApp() {
        const urlState = parseUrlState();
        isApplyingUrlState = true;
        try {
          state.year = urlState.year;
          state.selectedMonth = urlState.month;
          populateYearSelect();
          switchTab(urlState.view);
          if (urlState.menu && !state.settingsOpen) {
            openSettingsModal();
          } else if (!urlState.menu && state.settingsOpen) {
            closeSettingsModal();
          }
          render();
        } finally {
          isApplyingUrlState = false;
        }
      }

      // Tab switching & Statistics Dashboard
      function switchTab(tab) {
        state.activeTab = tab;
        const isStats = tab === 'stats';
        els.tabCalendarBtn.classList.toggle('active', !isStats);
        els.tabCalendarBtn.setAttribute('aria-selected', String(!isStats));
        els.tabStatsBtn.classList.toggle('active', isStats);
        els.tabStatsBtn.setAttribute('aria-selected', String(isStats));
        els.workspace.hidden = isStats;
        els.statsView.hidden = !isStats;
        hideTooltip();
        closeAutocomplete();
        if (isStats) {
          renderStats();
        }
        syncUrl();
      }

      function getDaysInYear(year) {
        return ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
      }

      function matchesStatsFilters(ev) {
        if (state.statsTagFilter && ev.tag !== state.statsTagFilter) return false;
        if (state.statsTitleFilter && (ev.title || '').trim() !== state.statsTitleFilter) return false;
        return true;
      }

      function computeAnalytics() {
        const isYearScope = state.statsScope === 'year';
        const periodStart = isYearScope ? `${state.year}-01-01` : null;
        const periodEnd = isYearScope ? `${state.year}-12-31` : null;

        let minYearAll = Math.min(state.year, currentYear);
        let maxYearAll = Math.max(state.year, currentYear);
        for (const ev of state.events) {
          const sy = Number(ev.startDate.slice(0, 4));
          const ey = Number((ev.endDate || ev.startDate).slice(0, 4));
          if (sy && sy < minYearAll) minYearAll = sy;
          if (ey && ey > maxYearAll) maxYearAll = ey;
          const rec = normalizeRecurrence(ev.recurrence);
          if (rec && rec.endMode === 'until' && rec.until) {
            const uy = Number(rec.until.slice(0, 4));
            if (uy && uy > maxYearAll) maxYearAll = Math.min(uy, currentYear + 5);
          }
        }

        const effStart = isYearScope ? periodStart : `${minYearAll}-01-01`;
        const effEnd = isYearScope ? periodEnd : `${maxYearAll}-12-31`;

        const occurrences = [];
        for (const ev of state.events) {
          if (!matchesStatsFilters(ev)) continue;
          const occs = expandEventOccurrencesInPeriod(ev, effStart, effEnd);
          for (const occ of occs) {
            occurrences.push(occ);
          }
        }

        let singleCount = 0;
        let rangeCount = 0;
        let totalEventDays = 0;
        const uniqueDays = new Set();
        const dayCountMap = new Map();
        const dayEventsMap = new Map();
        const weekdayDays = [0, 0, 0, 0, 0, 0, 0]; // Пн..Вс
        const tagStatsMap = new Map();
        const eventStatsMap = new Map();
        const monthData = Array.from({ length: 12 }, (_, idx) => ({
          month: idx,
          events: 0,
          days: new Set(),
          tags: new Map()
        }));

        let longestEvent = null;
        let longestEventDays = 0;
        const durationList = [];

        for (const occ of occurrences) {
          const ev = occ.ev;
          const occStart = occ.startDate;
          const occEnd = occ.endDate || occStart;
          const isRng = occEnd > occStart;
          if (isRng) rangeCount += 1;
          else singleCount += 1;

          const fullSpanDays = diffDaysIso(occStart, occEnd) + 1;
          const occViewEv = { ...ev, startDate: occStart, endDate: occEnd };
          durationList.push({ ev: occViewEv, days: fullSpanDays });
          if (fullSpanDays > longestEventDays) {
            longestEventDays = fullSpanDays;
            longestEvent = occViewEv;
          }

          const clampStart = isYearScope && occStart < periodStart ? periodStart : occStart;
          const clampEnd = isYearScope && occEnd > periodEnd ? periodEnd : occEnd;
          const tagName = (ev.tag || '').trim() || t('common.untagged');
          const tagColor = ev.color || '#64748b';

          if (!tagStatsMap.has(tagName)) {
            tagStatsMap.set(tagName, { name: tagName, color: tagColor, events: 0, days: 0 });
          }
          const tagEntry = tagStatsMap.get(tagName);
          tagEntry.events += 1;

          const evTitle = (ev.title || '').trim() || t('common.untitled');
          const evKey = evTitle.toLowerCase();
          if (!eventStatsMap.has(evKey)) {
            eventStatsMap.set(evKey, {
              name: evTitle,
              color: tagColor,
              events: 0,
              days: 0,
              sampleId: ev.id,
              sampleDate: clampStart
            });
          }
          const evEntry = eventStatsMap.get(evKey);
          evEntry.events += 1;
          evEntry.color = tagColor;
          evEntry.sampleId = ev.id;
          evEntry.sampleDate = clampStart;

          const seenMonthsForEvent = new Set();
          let cur = clampStart;
          while (cur <= clampEnd) {
            totalEventDays += 1;
            tagEntry.days += 1;
            evEntry.days += 1;
            uniqueDays.add(cur);
            dayCountMap.set(cur, (dayCountMap.get(cur) || 0) + 1);
            if (!dayEventsMap.has(cur)) dayEventsMap.set(cur, []);
            dayEventsMap.get(cur).push(occViewEv);

            const dt = parseIsoDate(cur);
            const wd = (dt.getDay() + 6) % 7;
            weekdayDays[wd] += 1;

            const m = dt.getMonth();
            monthData[m].days.add(cur);
            if (!seenMonthsForEvent.has(m)) {
              seenMonthsForEvent.add(m);
              monthData[m].events += 1;
              if (!monthData[m].tags.has(tagName)) {
                monthData[m].tags.set(tagName, { name: tagName, color: tagColor, count: 0 });
              }
              monthData[m].tags.get(tagName).count += 1;
            }

            cur = addDaysIso(cur, 1);
          }
        }

        // Busiest single date & busiest month
        let busiestDate = null;
        let busiestDateCount = 0;
        for (const [iso, cnt] of dayCountMap.entries()) {
          if (cnt > busiestDateCount) {
            busiestDateCount = cnt;
            busiestDate = iso;
          }
        }

        let busiestMonth = null;
        let busiestMonthCount = 0;
        for (const md of monthData) {
          if (md.events > busiestMonthCount) {
            busiestMonthCount = md.events;
            busiestMonth = md;
          }
        }

        // Streaks for selected year
        let maxBusyStreak = { days: 0, start: null, end: null };
        let maxFreeStreak = { days: 0, start: null, end: null };
        if (isYearScope) {
          let curBusy = 0;
          let curBusyStart = null;
          let curFree = 0;
          let curFreeStart = null;
          let dIso = `${state.year}-01-01`;
          const endIso = `${state.year}-12-31`;
          while (dIso <= endIso) {
            if (uniqueDays.has(dIso)) {
              if (curBusy === 0) curBusyStart = dIso;
              curBusy += 1;
              if (curBusy > maxBusyStreak.days) {
                maxBusyStreak = { days: curBusy, start: curBusyStart, end: dIso };
              }
              curFree = 0;
              curFreeStart = null;
            } else {
              if (curFree === 0) curFreeStart = dIso;
              curFree += 1;
              if (curFree > maxFreeStreak.days) {
                maxFreeStreak = { days: curFree, start: curFreeStart, end: dIso };
              }
              curBusy = 0;
              curBusyStart = null;
            }
            dIso = addDaysIso(dIso, 1);
          }
        }

        // Year-over-year comparison (always across all years matching tag & title filters)
        const yearSet = new Set([state.year, currentYear]);
        for (const ev of state.events) {
          if (!matchesStatsFilters(ev)) continue;
          const sy = Number(ev.startDate.slice(0, 4));
          const ey = Number((ev.endDate || ev.startDate).slice(0, 4));
          for (let y = sy; y <= ey; y++) yearSet.add(y);
        }
        const yearComparison = Array.from(yearSet).sort((a, b) => a - b).map((y) => {
          const yStart = `${y}-01-01`;
          const yEnd = `${y}-12-31`;
          let yOccCount = 0;
          const yDays = new Set();
          for (const ev of state.events) {
            if (!matchesStatsFilters(ev)) continue;
            const yOccs = expandEventOccurrencesInPeriod(ev, yStart, yEnd);
            yOccCount += yOccs.length;
            for (const occ of yOccs) {
              let c = occ.startDate < yStart ? yStart : occ.startDate;
              const e = occ.endDate > yEnd ? yEnd : occ.endDate;
              while (c <= e) {
                yDays.add(c);
                c = addDaysIso(c, 1);
              }
            }
          }
          return { year: y, events: yOccCount, days: yDays.size };
        });

        const tagStats = Array.from(tagStatsMap.values()).sort((a, b) => b.events - a.events || b.days - a.days);
        const eventStats = Array.from(eventStatsMap.values()).sort(
          (a, b) => b.events - a.events || b.days - a.days || a.name.localeCompare(b.name, 'ru')
        );
        const avgDuration = durationList.length > 0
          ? (durationList.reduce((acc, item) => acc + item.days, 0) / durationList.length)
          : 0;
        const topRanges = durationList
          .filter((item) => item.days > 1)
          .sort((a, b) => b.days - a.days)
          .slice(0, 4);

        return {
          isYearScope,
          totalEvents: occurrences.length,
          singleCount,
          rangeCount,
          uniqueDaysCount: uniqueDays.size,
          totalEventDays,
          avgDuration,
          longestEvent,
          longestEventDays,
          busiestDate,
          busiestDateCount,
          busiestMonth,
          busiestMonthCount,
          weekdayDays,
          tagStats,
          eventStats,
          monthData,
          dayCountMap,
          dayEventsMap,
          maxBusyStreak,
          maxFreeStreak,
          yearComparison,
          topRanges
        };
      }

      function buildDonutSvg(items, totalValue, getValue, onSliceClick) {
        const size = 156;
        const cx = size / 2;
        const cy = size / 2;
        const r = 58;
        const stroke = 22;
        const circ = 2 * Math.PI * r;

        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));

        const bgCircle = document.createElementNS(svgNS, 'circle');
        bgCircle.setAttribute('cx', String(cx));
        bgCircle.setAttribute('cy', String(cy));
        bgCircle.setAttribute('r', String(r));
        bgCircle.setAttribute('fill', 'none');
        bgCircle.style.stroke = 'var(--hm-empty)';
        bgCircle.setAttribute('stroke-width', String(stroke));
        svg.appendChild(bgCircle);

        if (totalValue <= 0) return svg;

        let slices = items;
        if (items.length > 10) {
          const top = items.slice(0, 9);
          const restVal = items.slice(9).reduce((acc, it) => acc + getValue(it), 0);
          slices = [...top, { name: t('common.other'), color: '#cbd5e1', _restVal: restVal, _isOther: true }];
        }

        let offset = 0;
        for (const item of slices) {
          const val = item._isOther ? item._restVal : getValue(item);
          const frac = val / totalValue;
          const dashLen = Math.max(0, frac * circ);
          const seg = document.createElementNS(svgNS, 'circle');
          seg.setAttribute('cx', String(cx));
          seg.setAttribute('cy', String(cy));
          seg.setAttribute('r', String(r));
          seg.setAttribute('fill', 'none');
          seg.setAttribute('stroke', item.color);
          seg.setAttribute('stroke-width', String(stroke));
          seg.setAttribute('stroke-dasharray', `${dashLen} ${circ - dashLen}`);
          seg.setAttribute('stroke-dashoffset', String(-offset));
          seg.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
          if (!item._isOther && onSliceClick) {
            seg.style.cursor = 'pointer';
            seg.addEventListener('click', () => onSliceClick(item));
          }
          svg.appendChild(seg);
          offset += dashLen;
        }
        return svg;
      }

      function buildBreakdownCard({ title, hint, headerExtra, items, metricKey = 'events', centerLabel = t('stats.centerEvents'), emptyText, formatMeta, onItemClick }) {
        const card = document.createElement('section');
        card.className = 'stats-card';

        const header = document.createElement('div');
        header.className = 'stats-card-header';
        const titleEl = document.createElement('h2');
        titleEl.className = 'stats-card-title';
        titleEl.textContent = title;
        header.appendChild(titleEl);

        if (headerExtra) {
          header.appendChild(headerExtra);
        } else if (hint) {
          const hintEl = document.createElement('span');
          hintEl.className = 'stats-card-hint';
          hintEl.textContent = hint;
          header.appendChild(hintEl);
        }

        if (items.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-state';
          empty.textContent = emptyText;
          card.append(header, empty);
          return card;
        }

        const getValue = (item) => item[metricKey] || 0;
        const sortedItems = [...items].sort(
          (a, b) => getValue(b) - getValue(a) || b.days - a.days || a.name.localeCompare(b.name, 'ru')
        );
        const totalValue = sortedItems.reduce((acc, it) => acc + getValue(it), 0);

        const donutLayout = document.createElement('div');
        donutLayout.className = 'donut-layout';

        const donutWrap = document.createElement('div');
        donutWrap.className = 'donut-wrap';
        donutWrap.appendChild(buildDonutSvg(sortedItems, totalValue, getValue, onItemClick));

        const donutCenter = document.createElement('div');
        donutCenter.className = 'donut-center';
        const dcVal = document.createElement('div');
        dcVal.className = 'donut-center-val';
        dcVal.textContent = String(totalValue);
        const dcLbl = document.createElement('div');
        dcLbl.className = 'donut-center-lbl';
        dcLbl.textContent = centerLabel;
        donutCenter.append(dcVal, dcLbl);
        donutWrap.appendChild(donutCenter);

        const listEl = document.createElement('div');
        listEl.className = 'tag-stats-list';
        for (const item of sortedItems) {
          const val = getValue(item);
          const pct = totalValue > 0 ? Math.round((val / totalValue) * 100) : 0;
          const row = document.createElement('div');
          row.className = 'tag-stat-row';

          const top = document.createElement('div');
          top.className = 'tag-stat-top';
          const nameEl = document.createElement('span');
          nameEl.className = 'tag-stat-name';
          nameEl.title = item.name;
          const dot = document.createElement('span');
          dot.className = 'tooltip-dot';
          dot.style.background = item.color;
          const nText = document.createElement('span');
          nText.textContent = item.name;
          nameEl.append(dot, nText);

          const nums = document.createElement('span');
          nums.className = 'tag-stat-nums';
          nums.textContent = formatMeta(item, pct);
          top.append(nameEl, nums);

          const track = document.createElement('div');
          track.className = 'progress-track';
          const fill = document.createElement('div');
          fill.className = 'progress-fill';
          fill.style.width = `${pct}%`;
          fill.style.background = item.color;
          track.appendChild(fill);

          row.append(top, track);
          if (onItemClick) {
            row.addEventListener('click', () => onItemClick(item));
          }
          listEl.appendChild(row);
        }

        donutLayout.append(donutWrap, listEl);
        card.append(header, donutLayout);
        return card;
      }

      function renderStats() {
        const container = els.statsContainer;
        container.innerHTML = '';

        const stats = computeAnalytics();

        // Header + controls
        const header = document.createElement('div');
        header.className = 'stats-header';

        const titleWrap = document.createElement('div');
        titleWrap.className = 'stats-title-wrap';
        const h1 = document.createElement('h1');
        h1.className = 'stats-title';
        h1.textContent = stats.isYearScope ? t('stats.titleYear', { year: state.year }) : t('stats.titleAll');
        const sub = document.createElement('p');
        sub.className = 'stats-subtitle';
        sub.textContent = stats.totalEvents > 0
          ? t('stats.subtitle', { events: stats.totalEvents, days: stats.uniqueDaysCount })
          : t('stats.subtitleEmpty');
        titleWrap.append(h1, sub);

        const controls = document.createElement('div');
        controls.className = 'stats-controls';

        const scopeSeg = document.createElement('div');
        scopeSeg.className = 'segmented';
        scopeSeg.style.width = 'auto';

        const yearScopeBtn = document.createElement('button');
        yearScopeBtn.type = 'button';
        yearScopeBtn.className = stats.isYearScope ? 'active' : '';
        yearScopeBtn.textContent = t('stats.scopeYear', { year: state.year });
        yearScopeBtn.addEventListener('click', () => {
          state.statsScope = 'year';
          syncStatsSettings();
          renderStats();
        });

        const allScopeBtn = document.createElement('button');
        allScopeBtn.type = 'button';
        allScopeBtn.className = !stats.isYearScope ? 'active' : '';
        allScopeBtn.textContent = t('stats.scopeAll');
        allScopeBtn.addEventListener('click', () => {
          state.statsScope = 'all';
          syncStatsSettings();
          renderStats();
        });
        scopeSeg.append(yearScopeBtn, allScopeBtn);

        const tagSelect = document.createElement('select');
        tagSelect.className = 'select';
        tagSelect.style.width = 'auto';
        tagSelect.innerHTML = `<option value="">${escapeHtml(t('common.allTags'))}</option>`;
        const allKnownTags = new Set(state.tags.map((t) => t.name));
        for (const ev of state.events) {
          if (ev.tag) allKnownTags.add(ev.tag);
        }
        for (const tName of allKnownTags) {
          const opt = document.createElement('option');
          opt.value = tName;
          opt.textContent = tName;
          if (state.statsTagFilter === tName) opt.selected = true;
          tagSelect.appendChild(opt);
        }
        tagSelect.addEventListener('change', (e) => {
          state.statsTagFilter = e.target.value;
          renderStats();
        });

        const titleSelect = document.createElement('select');
        titleSelect.className = 'select';
        titleSelect.style.width = 'auto';
        titleSelect.style.maxWidth = '210px';
        titleSelect.innerHTML = `<option value="">${escapeHtml(t('common.allEvents'))}</option>`;
        const allKnownTitles = new Set();
        for (const ev of state.events) {
          if (state.statsTagFilter && ev.tag !== state.statsTagFilter) continue;
          const t = (ev.title || '').trim();
          if (t) allKnownTitles.add(t);
        }
        if (state.statsTitleFilter) {
          allKnownTitles.add(state.statsTitleFilter);
        }
        for (const titleName of Array.from(allKnownTitles).sort((a, b) => a.localeCompare(b, 'ru'))) {
          const opt = document.createElement('option');
          opt.value = titleName;
          opt.textContent = titleName;
          if (state.statsTitleFilter === titleName) opt.selected = true;
          titleSelect.appendChild(opt);
        }
        titleSelect.addEventListener('change', (e) => {
          state.statsTitleFilter = e.target.value;
          renderStats();
        });

        controls.append(scopeSeg, tagSelect, titleSelect);
        if (state.statsTagFilter || state.statsTitleFilter) {
          const resetFiltersBtn = document.createElement('button');
          resetFiltersBtn.type = 'button';
          resetFiltersBtn.className = 'btn btn-sm';
          resetFiltersBtn.textContent = t('common.reset');
          resetFiltersBtn.addEventListener('click', () => {
            state.statsTagFilter = '';
            state.statsTitleFilter = '';
            renderStats();
          });
          controls.appendChild(resetFiltersBtn);
        }
        header.append(titleWrap, controls);
        container.appendChild(header);

        // KPI Cards
        const kpiGrid = document.createElement('div');
        kpiGrid.className = 'stats-kpi-grid';

        const daysInPeriod = stats.isYearScope ? getDaysInYear(state.year) : Math.max(1, stats.uniqueDaysCount);
        const yearOccupancyPct = stats.isYearScope ? Math.round((stats.uniqueDaysCount / daysInPeriod) * 100) : null;
        const topTag = stats.tagStats[0] || null;
        const peakWdIdx = stats.weekdayDays.reduce((best, val, idx, arr) => (val > arr[best] ? idx : best), 0);
        const peakWdVal = stats.weekdayDays[peakWdIdx];
        const peakWdPct = stats.totalEventDays > 0 ? Math.round((peakWdVal / stats.totalEventDays) * 100) : 0;

        const kpis = [
          {
            label: t('stats.kpiTotalEvents'),
            value: String(stats.totalEvents),
            sub: t('stats.kpiTotalEventsSub', { single: stats.singleCount, range: stats.rangeCount })
          },
          {
            label: t('stats.kpiBusyDays'),
            value: String(stats.uniqueDaysCount),
            sub: yearOccupancyPct !== null
              ? t('stats.kpiBusyDaysSubYear', { pct: yearOccupancyPct, free: daysInPeriod - stats.uniqueDaysCount })
              : t('stats.kpiBusyDaysSubAll', { total: stats.totalEventDays })
          },
          {
            label: t('stats.kpiAvgDuration'),
            value: stats.totalEvents > 0 ? t('common.daysShort', { count: stats.avgDuration.toFixed(1) }) : '—',
            sub: stats.longestEvent
              ? t('stats.kpiAvgDurationSub', { max: stats.longestEventDays, title: stats.longestEvent.title })
              : t('common.noEvents')
          },
          {
            label: t('stats.kpiPeakMonth'),
            value: stats.busiestMonth && stats.busiestMonthCount > 0 ? MONTHS_RU[stats.busiestMonth.month] : '—',
            sub: stats.busiestMonth && stats.busiestMonthCount > 0
              ? t('stats.kpiPeakMonthSub', { events: stats.busiestMonth.events, days: stats.busiestMonth.days.size })
              : t('common.noData')
          },
          {
            label: t('stats.kpiTopTag'),
            value: topTag ? topTag.name : '—',
            dotColor: topTag ? topTag.color : null,
            sub: topTag && stats.totalEvents > 0
              ? t('stats.kpiTopTagSub', { events: topTag.events, pct: Math.round((topTag.events / stats.totalEvents) * 100) })
              : t('common.noData')
          },
          {
            label: t('stats.kpiTopWeekday'),
            value: peakWdVal > 0 ? WEEKDAYS_FULL[peakWdIdx] : '—',
            sub: peakWdVal > 0 ? t('stats.kpiTopWeekdaySub', { days: peakWdVal, pct: peakWdPct }) : t('common.noData')
          }
        ];

        for (const k of kpis) {
          const card = document.createElement('div');
          card.className = 'kpi-card';
          const lbl = document.createElement('div');
          lbl.className = 'kpi-label';
          lbl.textContent = k.label;
          const val = document.createElement('div');
          val.className = 'kpi-value';
          if (k.dotColor) {
            const dot = document.createElement('span');
            dot.className = 'tooltip-dot';
            dot.style.width = '10px';
            dot.style.height = '10px';
            dot.style.background = k.dotColor;
            val.appendChild(dot);
          }
          const valSpan = document.createElement('span');
          valSpan.textContent = k.value;
          valSpan.style.overflow = 'hidden';
          valSpan.style.textOverflow = 'ellipsis';
          val.appendChild(valSpan);
          const subEl = document.createElement('div');
          subEl.className = 'kpi-sub';
          subEl.textContent = k.sub;
          subEl.title = k.sub;
          card.append(lbl, val, subEl);
          kpiGrid.appendChild(card);
        }
        container.appendChild(kpiGrid);

        // Monthly distribution (full width)
        const monthCard = document.createElement('section');
        monthCard.className = 'stats-card';
        const mHeader = document.createElement('div');
        mHeader.className = 'stats-card-header';
        const mTitle = document.createElement('h2');
        mTitle.className = 'stats-card-title';
        mTitle.textContent = stats.isYearScope ? t('stats.monthlyTitleYear', { year: state.year }) : t('stats.monthlyTitleAll');

        const mToggle = document.createElement('div');
        mToggle.className = 'segmented';
        mToggle.style.width = 'auto';
        const mByTagsBtn = document.createElement('button');
        mByTagsBtn.type = 'button';
        mByTagsBtn.className = state.statsMonthMetric === 'tags' ? 'active' : '';
        mByTagsBtn.textContent = t('stats.monthlyByTags');
        mByTagsBtn.addEventListener('click', () => {
          state.statsMonthMetric = 'tags';
          syncStatsSettings();
          renderStats();
        });
        const mByDaysBtn = document.createElement('button');
        mByDaysBtn.type = 'button';
        mByDaysBtn.className = state.statsMonthMetric === 'days' ? 'active' : '';
        mByDaysBtn.textContent = t('stats.monthlyByDays');
        mByDaysBtn.addEventListener('click', () => {
          state.statsMonthMetric = 'days';
          syncStatsSettings();
          renderStats();
        });
        mToggle.append(mByTagsBtn, mByDaysBtn);
        mHeader.append(mTitle, mToggle);

        const monthChart = document.createElement('div');
        monthChart.className = 'month-chart';
        const maxMonthVal = Math.max(
          1,
          ...stats.monthData.map((md) => (state.statsMonthMetric === 'days' ? md.days.size : md.events))
        );

        for (const md of stats.monthData) {
          const val = state.statsMonthMetric === 'days' ? md.days.size : md.events;
          const col = document.createElement('div');
          col.className = 'month-bar-col';
          col.title = t('stats.monthlyColTitle', { month: MONTHS_RU[md.month], events: md.events, days: md.days.size });

          const valEl = document.createElement('div');
          valEl.className = 'month-bar-val';
          valEl.textContent = val > 0 ? String(val) : '';

          const track = document.createElement('div');
          track.className = 'month-bar-track';

          const stack = document.createElement('div');
          stack.className = 'month-bar-stack';
          const pct = (val / maxMonthVal) * 100;
          stack.style.height = `${pct}%`;

          if (val > 0) {
            if (state.statsMonthMetric === 'days') {
              const seg = document.createElement('div');
              seg.className = 'month-bar-seg';
              seg.style.height = '100%';
              seg.style.background = '#2563eb';
              stack.appendChild(seg);
            } else {
              const tagEntries = Array.from(md.tags.values()).sort((a, b) => b.count - a.count);
              const totalMonthTagSum = tagEntries.reduce((s, t) => s + t.count, 0) || 1;
              for (const t of tagEntries) {
                const seg = document.createElement('div');
                seg.className = 'month-bar-seg';
                seg.style.height = `${(t.count / totalMonthTagSum) * 100}%`;
                seg.style.background = t.color;
                stack.appendChild(seg);
              }
            }
          }

          track.appendChild(stack);
          const lbl = document.createElement('div');
          lbl.className = 'month-bar-label';
          lbl.textContent = MONTHS_SHORT_RU[md.month];

          col.append(valEl, track, lbl);
          col.addEventListener('click', () => {
            state.selectedMonth = md.month;
            switchTab('calendar');
            render();
          });
          monthChart.appendChild(col);
        }

        const mHint = document.createElement('div');
        mHint.className = 'stats-card-hint';
        mHint.textContent = t('stats.monthlyHint');
        monthCard.append(mHeader, monthChart, mHint);
        container.appendChild(monthCard);

        // Row 2: Tag Donut & Event Donut side by side
        const row2 = document.createElement('div');
        row2.className = 'stats-row-2';

        const tagCard = buildBreakdownCard({
          title: t('stats.tagDistTitle'),
          hint: t('stats.tagDistHint'),
          items: stats.tagStats,
          metricKey: 'events',
          centerLabel: t('stats.centerEvents'),
          emptyText: t('stats.emptyPeriod'),
          formatMeta: (tg, pct) => `${tg.events} (${pct}%) · ${t('common.daysShort', { count: tg.days })}`,
          onItemClick: (tg) => {
            state.isolatedTag = (tg.name === 'Без метки' || tg.name === t('common.untagged')) ? null : tg.name;
            state.isolatedEventId = null;
            switchTab('calendar');
            render();
          }
        });

        const evMetricSeg = document.createElement('div');
        evMetricSeg.className = 'segmented';
        evMetricSeg.style.width = 'auto';

        const evByCountBtn = document.createElement('button');
        evByCountBtn.type = 'button';
        evByCountBtn.className = state.statsEventMetric === 'events' ? 'active' : '';
        evByCountBtn.textContent = t('stats.byCount');
        evByCountBtn.addEventListener('click', () => {
          state.statsEventMetric = 'events';
          syncStatsSettings();
          renderStats();
        });

        const evByDaysBtn = document.createElement('button');
        evByDaysBtn.type = 'button';
        evByDaysBtn.className = state.statsEventMetric === 'days' ? 'active' : '';
        evByDaysBtn.textContent = t('stats.byDays');
        evByDaysBtn.addEventListener('click', () => {
          state.statsEventMetric = 'days';
          syncStatsSettings();
          renderStats();
        });
        evMetricSeg.append(evByCountBtn, evByDaysBtn);

        const eventCard = buildBreakdownCard({
          title: t('stats.eventDistTitle'),
          headerExtra: evMetricSeg,
          items: stats.eventStats,
          metricKey: state.statsEventMetric,
          centerLabel: state.statsEventMetric === 'days' ? t('stats.centerDays') : t('stats.centerEvents'),
          emptyText: t('stats.emptyPeriod'),
          formatMeta: (evStat, pct) => (state.statsEventMetric === 'days'
            ? `${t('common.daysShort', { count: evStat.days })} (${pct}%) · ${t('common.eventsShort', { count: evStat.events })}`
            : `${evStat.events} (${pct}%) · ${t('common.daysShort', { count: evStat.days })}`),
          onItemClick: (evStat) => {
            const targetYear = Number(evStat.sampleDate.slice(0, 4));
            if (targetYear !== state.year) {
              state.year = targetYear;
              populateYearSelect();
            }
            state.selectedDate = evStat.sampleDate;
            if (evStat.events === 1) {
              state.isolatedEventId = evStat.sampleId;
              state.isolatedTag = null;
            } else {
              state.isolatedEventId = null;
              state.isolatedTag = null;
              state.searchQuery = evStat.name;
              els.searchInput.value = evStat.name;
            }
            switchTab('calendar');
            render();
          }
        });

        row2.append(tagCard, eventCard);
        container.appendChild(row2);

        // Year Heatmap Matrix (always shows state.year)
        const hmCard = document.createElement('section');
        hmCard.className = 'stats-card';
        const hmHeader = document.createElement('div');
        hmHeader.className = 'stats-card-header';
        const hmTitle = document.createElement('h2');
        hmTitle.className = 'stats-card-title';
        hmTitle.textContent = t('stats.heatmapTitle', { year: state.year });
        const hmLegend = document.createElement('div');
        hmLegend.className = 'heatmap-legend';
        hmLegend.innerHTML = `<span>${escapeHtml(t('stats.less'))}</span><span class="hm-swatch" style="background:var(--hm-empty)"></span><span class="hm-swatch hm-l1"></span><span class="hm-swatch hm-l2"></span><span class="hm-swatch hm-l3"></span><span class="hm-swatch hm-l4"></span><span>${escapeHtml(t('stats.more'))}</span>`;
        hmHeader.append(hmTitle, hmLegend);

        // Build year-specific day map for heatmap even if statsScope === 'all'
        const hmDayEvents = new Map();
        const hmStart = `${state.year}-01-01`;
        const hmEnd = `${state.year}-12-31`;
        for (const ev of state.events) {
          if (!matchesStatsFilters(ev)) continue;
          const occs = expandEventOccurrencesInPeriod(ev, hmStart, hmEnd);
          for (const occ of occs) {
            let c = occ.startDate < hmStart ? hmStart : occ.startDate;
            const e = occ.endDate > hmEnd ? hmEnd : occ.endDate;
            while (c <= e) {
              if (!hmDayEvents.has(c)) hmDayEvents.set(c, []);
              hmDayEvents.get(c).push(ev);
              c = addDaysIso(c, 1);
            }
          }
        }

        const hmScroll = document.createElement('div');
        hmScroll.className = 'heatmap-scroll';
        const hmWrap = document.createElement('div');
        hmWrap.className = 'heatmap-wrap';

        const firstJanWd = (new Date(state.year, 0, 1).getDay() + 6) % 7;
        const daysInYr = getDaysInYear(state.year);
        const totalCols = Math.ceil((firstJanWd + daysInYr) / 7);

        const hmMonths = document.createElement('div');
        hmMonths.className = 'heatmap-months';
        hmMonths.style.gridTemplateColumns = `26px repeat(${totalCols}, minmax(0, 1fr))`;
        const spacer = document.createElement('span');
        hmMonths.appendChild(spacer);

        const monthStartCols = new Map();
        let curD = hmStart;
        for (let i = 0; i < daysInYr; i++) {
          const dayNum = Number(curD.slice(8, 10));
          if (dayNum === 1) {
            const colIdx = Math.floor((firstJanWd + i) / 7);
            monthStartCols.set(colIdx, MONTHS_SHORT_RU[Number(curD.slice(5, 7)) - 1]);
          }
          curD = addDaysIso(curD, 1);
        }
        for (let c = 0; c < totalCols; c++) {
          const sp = document.createElement('span');
          sp.textContent = monthStartCols.get(c) || '';
          hmMonths.appendChild(sp);
        }

        const hmBody = document.createElement('div');
        hmBody.className = 'heatmap-body';
        const hmWds = document.createElement('div');
        hmWds.className = 'heatmap-weekdays';
        (tRaw('calendar.heatmapWeekdays') || ['Пн', '', 'Ср', '', 'Пт', '', 'Вс']).forEach((lbl) => {
          const s = document.createElement('span');
          s.textContent = lbl;
          hmWds.appendChild(s);
        });

        const hmGrid = document.createElement('div');
        hmGrid.className = 'heatmap-grid';
        hmGrid.style.gridTemplateColumns = `repeat(${totalCols}, minmax(0, 1fr))`;

        for (let i = 0; i < firstJanWd; i++) {
          const empty = document.createElement('span');
          empty.className = 'hm-cell is-empty';
          hmGrid.appendChild(empty);
        }

        curD = hmStart;
        for (let i = 0; i < daysInYr; i++) {
          const iso = curD;
          const evs = hmDayEvents.get(iso) || [];
          const cnt = evs.length;
          const cell = document.createElement('span');
          let lvl = '';
          if (cnt === 1) lvl = ' hm-l1';
          else if (cnt === 2) lvl = ' hm-l2';
          else if (cnt === 3) lvl = ' hm-l3';
          else if (cnt >= 4) lvl = ' hm-l4';
          cell.className = `hm-cell${lvl}`;

          cell.addEventListener('mouseenter', (e) => {
            if (cnt === 0) {
              els.dayTooltip.innerHTML = '';
              const dt = document.createElement('div');
              dt.className = 'tooltip-date';
              dt.style.marginBottom = '0';
              dt.textContent = t('stats.heatmapEmpty', { date: formatRuDate(iso) });
              els.dayTooltip.appendChild(dt);
              els.dayTooltip.classList.add('visible');
              positionTooltip(e);
            } else {
              handleDayHover(iso, evs, e);
            }
          });
          cell.addEventListener('mousemove', positionTooltip);
          cell.addEventListener('mouseleave', hideTooltip);
          cell.addEventListener('click', () => {
            state.selectedDate = iso;
            state.selectedMonth = Number(iso.slice(5, 7)) - 1;
            switchTab('calendar');
            render();
          });

          hmGrid.appendChild(cell);
          curD = addDaysIso(curD, 1);
        }

        const trailing = totalCols * 7 - (firstJanWd + daysInYr);
        for (let i = 0; i < trailing; i++) {
          const empty = document.createElement('span');
          empty.className = 'hm-cell is-empty';
          hmGrid.appendChild(empty);
        }

        hmBody.append(hmWds, hmGrid);
        hmWrap.append(hmMonths, hmBody);
        hmScroll.appendChild(hmWrap);
        hmCard.append(hmHeader, hmScroll);
        container.appendChild(hmCard);

        // Row 3: Weekdays + Year Comparison + Records
        const row3 = document.createElement('div');
        row3.className = 'stats-row-3';

        // Card 1: Weekday load
        const wdCard = document.createElement('section');
        wdCard.className = 'stats-card';
        const wdHeader = document.createElement('div');
        wdHeader.className = 'stats-card-header';
        const wdTitle = document.createElement('h2');
        wdTitle.className = 'stats-card-title';
        wdTitle.textContent = t('stats.weekdayTitle');
        wdHeader.appendChild(wdTitle);

        const wdBars = document.createElement('div');
        wdBars.className = 'weekday-bars';
        const maxWd = Math.max(1, ...stats.weekdayDays);
        WEEKDAYS_SHORT.forEach((wdName, idx) => {
          const val = stats.weekdayDays[idx];
          const pct = (val / maxWd) * 100;
          const row = document.createElement('div');
          row.className = 'h-bar-row';
          const lbl = document.createElement('span');
          lbl.className = `h-bar-lbl${idx >= 5 ? ' weekend' : ''}`;
          lbl.textContent = wdName;
          const track = document.createElement('div');
          track.className = 'progress-track';
          const fill = document.createElement('div');
          fill.className = 'progress-fill';
          fill.style.width = `${pct}%`;
          fill.style.background = idx >= 5 ? '#f87171' : '#2563eb';
          track.appendChild(fill);
          const vEl = document.createElement('span');
          vEl.className = 'h-bar-val';
          vEl.textContent = t('common.daysShort', { count: val });
          row.append(lbl, track, vEl);
          wdBars.appendChild(row);
        });

        const workdaysSum = stats.weekdayDays.slice(0, 5).reduce((a, b) => a + b, 0);
        const weekendSum = stats.weekdayDays[5] + stats.weekdayDays[6];
        const totalWdSum = workdaysSum + weekendSum;
        const workPct = totalWdSum > 0 ? Math.round((workdaysSum / totalWdSum) * 100) : 0;
        const weekPct = totalWdSum > 0 ? 100 - workPct : 0;

        const ratioBox = document.createElement('div');
        ratioBox.className = 'split-ratio';
        const ratioLbl = document.createElement('div');
        ratioLbl.style.display = 'flex';
        ratioLbl.style.justifyContent = 'space-between';
        ratioLbl.innerHTML = `<span>${escapeHtml(t('stats.workdays'))}: <strong>${workPct}%</strong></span><span>${escapeHtml(t('stats.weekends'))}: <strong>${weekPct}%</strong></span>`;
        const ratioBar = document.createElement('div');
        ratioBar.className = 'split-ratio-bar';
        ratioBar.innerHTML = `<span style="width:${workPct}%;background:#2563eb"></span><span style="width:${weekPct}%;background:#f87171"></span>`;
        ratioBox.append(ratioLbl, ratioBar);

        wdCard.append(wdHeader, wdBars, ratioBox);

        // Card 2: Year-over-Year Comparison
        const yrCard = document.createElement('section');
        yrCard.className = 'stats-card';
        const yrHeader = document.createElement('div');
        yrHeader.className = 'stats-card-header';
        const yrTitle = document.createElement('h2');
        yrTitle.className = 'stats-card-title';
        yrTitle.textContent = t('stats.yearsTitle');
        const yrHint = document.createElement('span');
        yrHint.className = 'stats-card-hint';
        yrHint.textContent = t('stats.yearsHint');
        yrHeader.append(yrTitle, yrHint);

        const yrBars = document.createElement('div');
        yrBars.className = 'weekday-bars';
        const maxYrEvents = Math.max(1, ...stats.yearComparison.map((y) => y.events));
        for (const yItem of stats.yearComparison) {
          const pct = (yItem.events / maxYrEvents) * 100;
          const row = document.createElement('div');
          row.className = `h-bar-row is-year-row${yItem.year === state.year ? ' is-active-year' : ''}`;
          const lbl = document.createElement('span');
          lbl.className = 'h-bar-lbl';
          lbl.textContent = String(yItem.year);
          const track = document.createElement('div');
          track.className = 'progress-track';
          const fill = document.createElement('div');
          fill.className = 'progress-fill';
          fill.style.width = `${pct}%`;
          fill.style.background = yItem.year === state.year ? '#2563eb' : '#94a3b8';
          track.appendChild(fill);
          const vEl = document.createElement('span');
          vEl.className = 'h-bar-val';
          vEl.textContent = `${t('common.eventsShort', { count: yItem.events })} · ${t('common.daysShort', { count: yItem.days })}`;
          row.append(lbl, track, vEl);
          row.addEventListener('click', () => {
            state.year = yItem.year;
            state.statsScope = 'year';
            populateYearSelect();
            renderStats();
          });
          yrBars.appendChild(row);
        }
        yrCard.append(yrHeader, yrBars);

        // Card 3: Records & Longest Ranges
        const recCard = document.createElement('section');
        recCard.className = 'stats-card';
        const recHeader = document.createElement('div');
        recHeader.className = 'stats-card-header';
        const recTitle = document.createElement('h2');
        recTitle.className = 'stats-card-title';
        recTitle.textContent = t('stats.recordsTitle');
        recHeader.appendChild(recTitle);

        const recList = document.createElement('div');
        recList.className = 'records-list';

        if (stats.busiestDate) {
          const r1 = document.createElement('div');
          r1.className = 'record-row';
          r1.innerHTML = `<span class="record-main">${escapeHtml(t('stats.recordBusiestDay'))}</span><span class="record-val">${escapeHtml(formatRuShort(stats.busiestDate))} · ${escapeHtml(t('common.eventsShort', { count: stats.busiestDateCount }))}</span>`;
          recList.appendChild(r1);
        }

        if (stats.isYearScope && stats.maxBusyStreak.days > 0) {
          const r2 = document.createElement('div');
          r2.className = 'record-row';
          r2.innerHTML = `<span class="record-main">${escapeHtml(t('stats.recordBusyStreak'))}</span><span class="record-val">${escapeHtml(t('common.daysShort', { count: stats.maxBusyStreak.days }))} (${escapeHtml(formatRuShort(stats.maxBusyStreak.start))} – ${escapeHtml(formatRuShort(stats.maxBusyStreak.end))})</span>`;
          recList.appendChild(r2);
        }

        if (stats.isYearScope && stats.maxFreeStreak.days > 0) {
          const r3 = document.createElement('div');
          r3.className = 'record-row';
          r3.innerHTML = `<span class="record-main">${escapeHtml(t('stats.recordFreeStreak'))}</span><span class="record-val">${escapeHtml(t('common.daysShort', { count: stats.maxFreeStreak.days }))} (${escapeHtml(formatRuShort(stats.maxFreeStreak.start))} – ${escapeHtml(formatRuShort(stats.maxFreeStreak.end))})</span>`;
          recList.appendChild(r3);
        }

        for (const item of stats.topRanges) {
          const row = document.createElement('div');
          row.className = 'record-row is-clickable';
          const main = document.createElement('span');
          main.className = 'record-main';
          const dot = document.createElement('span');
          dot.className = 'tooltip-dot';
          dot.style.background = item.ev.color || '#2563eb';
          const ttl = document.createElement('span');
          ttl.className = 'record-title';
          ttl.textContent = item.ev.title;
          main.append(dot, ttl);

          const val = document.createElement('span');
          val.className = 'record-val';
          val.textContent = `${t('common.daysShort', { count: item.days })} (${formatRuShort(item.ev.startDate)} – ${formatRuShort(item.ev.endDate)})`;
          row.append(main, val);
          row.addEventListener('click', () => {
            state.year = Number(item.ev.startDate.slice(0, 4));
            state.selectedMonth = Number(item.ev.startDate.slice(5, 7)) - 1;
            state.selectedDate = item.ev.startDate;
            populateYearSelect();
            switchTab('calendar');
            render();
          });
          recList.appendChild(row);
        }

        if (recList.children.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'empty-state';
          empty.textContent = t('stats.recordsEmpty');
          recList.appendChild(empty);
        }

        recCard.append(recHeader, recList);

        row3.append(wdCard, yrCard, recCard);
        container.appendChild(row3);
      }

      // Persist stats preferences in settings
      function syncStatsSettings() {
        state.settings.statsScope = state.statsScope;
        state.settings.statsMonthMetric = state.statsMonthMetric;
        state.settings.statsEventMetric = state.statsEventMetric;
        saveSettings(state.settings);
      }

      // OAuth & Cloud / File Backup
      function getOAuthRedirectUri() {
        if (window.location.protocol === 'file:') {
          return 'http://localhost:8080/index.html';
        }
        return `${window.location.origin}${window.location.pathname}`;
      }

      function showBackupStatus(message, type = 'info') {
        els.backupStatusBox.textContent = message;
        els.backupStatusBox.className = `notice-banner${type === 'success' ? ' success' : type === 'error' ? ' error' : type === 'warning' ? ' warning' : ''}`;
        els.backupStatusBox.hidden = false;
      }

      function showYandexDownloadFallback(href) {
        const box = els.backupStatusBox;
        box.textContent = '';
        box.className = 'notice-banner warning';

        const text = document.createElement('div');
        text.textContent = t('modal.yandexFallbackText');
        box.appendChild(text);

        const actions = document.createElement('div');
        actions.style.cssText = 'display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px;';

        if (/^https:\/\//i.test(href)) {
          const link = document.createElement('a');
          link.href = href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.download = BACKUP_FILENAME;
          link.className = 'btn btn-sm btn-primary';
          link.style.textDecoration = 'none';
          link.textContent = t('modal.downloadFile', { filename: BACKUP_FILENAME });
          actions.appendChild(link);
        }

        const importBtn = document.createElement('button');
        importBtn.type = 'button';
        importBtn.className = 'btn btn-sm';
        importBtn.textContent = t('modal.importFile');
        importBtn.addEventListener('click', () => {
          els.importFileInput.value = '';
          els.importFileInput.click();
        });
        actions.appendChild(importBtn);

        box.appendChild(actions);
        box.hidden = false;
      }

      function clearBackupStatus() {
        els.backupStatusBox.hidden = true;
        els.backupStatusBox.textContent = '';
      }

      function isSessionValid(session) {
        return Boolean(session && session.accessToken && (!session.expiresAt || Date.now() < session.expiresAt - 15000));
      }

      function renderProviderCard(provider, session, badgeEl, userBoxEl, loginBtn, logoutBtn, backupSubEl, backupBtn, restoreBtn, lastBackupAt, emptyDesc) {
        const active = isSessionValid(session);
        badgeEl.textContent = active ? t('modal.connected') : t('modal.disconnected');
        badgeEl.classList.toggle('online', active);
        loginBtn.hidden = active;
        logoutBtn.hidden = !active;
        backupBtn.disabled = !active;
        restoreBtn.disabled = !active;

        userBoxEl.innerHTML = '';
        if (active) {
          const user = session.user || {};
          const avatar = document.createElement('span');
          avatar.className = 'provider-avatar';
          if (user.avatar) {
            const img = document.createElement('img');
            img.src = user.avatar;
            img.alt = user.name || provider;
            avatar.appendChild(img);
          } else {
            avatar.textContent = (user.name || user.email || provider).slice(0, 1).toUpperCase();
          }
          const meta = document.createElement('div');
          meta.className = 'provider-user-meta';
          const nameEl = document.createElement('span');
          nameEl.className = 'provider-user-name';
          nameEl.textContent = user.name || t('modal.userFallback');
          const subEl = document.createElement('span');
          subEl.className = 'provider-user-sub';
          subEl.textContent = user.email || t('modal.tokenActive');
          meta.append(nameEl, subEl);
          userBoxEl.append(avatar, meta);

          backupSubEl.textContent = lastBackupAt
            ? t('modal.backupDate', { date: new Date(lastBackupAt).toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' }) })
            : t('modal.backupReady');
        } else {
          const sub = document.createElement('span');
          sub.className = 'provider-user-sub';
          sub.textContent = emptyDesc;
          userBoxEl.appendChild(sub);
          backupSubEl.textContent = provider === 'google' ? t('modal.googleBackupReq') : t('modal.yandexBackupReq');
        }
      }

      function getEffectiveClientId(provider) {
        if (provider === 'google') {
          return (PRECONFIGURED_OAUTH.googleClientId || (els.googleClientIdInput ? els.googleClientIdInput.value : '') || state.settings.googleClientId || '').trim();
        }
        return (PRECONFIGURED_OAUTH.yandexClientId || (els.yandexClientIdInput ? els.yandexClientIdInput.value : '') || state.settings.yandexClientId || '').trim();
      }

      function renderAuthAndSettingsUI() {
        const isFile = window.location.protocol === 'file:';
        els.fileOriginWarning.hidden = !isFile;
        if (els.oauthOriginHint) {
          els.oauthOriginHint.textContent = window.location.origin && window.location.origin !== 'null'
            ? window.location.origin
            : 'http://localhost:8080';
        }
        els.oauthRedirectHint.textContent = getOAuthRedirectUri();
        els.googleClientIdInput.value = PRECONFIGURED_OAUTH.googleClientId || state.settings.googleClientId || '';
        els.yandexClientIdInput.value = PRECONFIGURED_OAUTH.yandexClientId || state.settings.yandexClientId || '';
        els.googleClientIdInput.disabled = Boolean(PRECONFIGURED_OAUTH.googleClientId);
        els.yandexClientIdInput.disabled = Boolean(PRECONFIGURED_OAUTH.yandexClientId);
        if (els.oauthSetupDetails) {
          const allHardcoded = Boolean(PRECONFIGURED_OAUTH.googleClientId && PRECONFIGURED_OAUTH.yandexClientId);
          els.oauthSetupDetails.hidden = allHardcoded;
        }
        if (els.autoCloudBackupCheckbox) {
          els.autoCloudBackupCheckbox.checked = Boolean(state.settings.autoCloudBackup);
        }
        els.includeSecretsCheckbox.checked = state.settings.includeSecretsInBackup !== false;
        els.backupSummaryBadge.textContent = t('modal.backupSummary', { events: state.events.length, tags: state.tags.length });

        const gActive = isSessionValid(state.auth.google);
        const yActive = isSessionValid(state.auth.yandex);

        renderProviderCard(
          'google',
          state.auth.google,
          els.googleStatusBadge,
          els.googleUserBox,
          els.googleLoginBtn,
          els.googleLogoutBtn,
          els.googleBackupStatus,
          els.backupGoogleBtn,
          els.restoreGoogleBtn,
          state.settings.lastGoogleBackupAt,
          t('modal.googleDescShort')
        );

        renderProviderCard(
          'yandex',
          state.auth.yandex,
          els.yandexStatusBadge,
          els.yandexUserBox,
          els.yandexLoginBtn,
          els.yandexLogoutBtn,
          els.yandexBackupStatus,
          els.backupYandexBtn,
          els.restoreYandexBtn,
          state.settings.lastYandexBackupAt,
          t('modal.yandexDesc')
        );

        const connectedNames = [];
        if (gActive) connectedNames.push(state.auth.google.user?.name || 'Google');
        if (yActive) connectedNames.push(state.auth.yandex.user?.name || t('provider.yandex'));
        els.authStatusBtn.classList.toggle('is-connected', connectedNames.length > 0);
        els.authStatusText.textContent = connectedNames.length > 0 ? connectedNames.join(' · ') : t('nav.signIn');
      }

      function openSettingsModal() {
        state.settingsOpen = true;
        clearBackupStatus();
        renderAuthAndSettingsUI();
        els.settingsModalBackdrop.classList.add('open');
        syncUrl();
      }

      function closeSettingsModal() {
        state.settingsOpen = false;
        els.settingsModalBackdrop.classList.remove('open');
        syncUrl();
      }

      async function fetchUserProfile(provider, accessToken) {
        if (provider === 'google') {
          const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          if (!res.ok) throw new Error(t('modal.profileGoogleErr'));
          const data = await res.json();
          return {
            name: data.name || data.email || 'Google',
            email: data.email || '',
            avatar: data.picture || ''
          };
        }

        const res = await fetch('https://login.yandex.ru/info?format=json', {
          headers: { Authorization: `OAuth ${accessToken}` }
        });
        if (!res.ok) throw new Error(t('modal.profileYandexErr'));
        const data = await res.json();
        const avatar = data.default_avatar_id
          ? `https://avatars.yandex.net/get-yapic/${data.default_avatar_id}/islands-middle`
          : '';
        return {
          name: data.display_name || data.real_name || data.login || t('provider.yandex'),
          email: data.default_email || data.login || '',
          avatar
        };
      }

      async function completeOAuthLogin(provider, accessToken, expiresIn) {
        const expiresAt = Date.now() + Math.max(60, Number(expiresIn) || 3600) * 1000;
        let user = { name: provider === 'google' ? t('provider.google') : t('provider.yandex'), email: '', avatar: '' };
        try {
          user = await fetchUserProfile(provider, accessToken);
        } catch {
          // Keep fallback profile label if userinfo failed
        }
        state.auth[provider] = { accessToken, expiresAt, user };
        saveAuth(state.auth);
        renderAuthAndSettingsUI();
        showBackupStatus(t('modal.loginSuccess', { name: user.name, email: user.email ? ` (${user.email})` : '' }), 'success');

        if (provider === 'google') {
          try {
            const existing = await findGoogleDriveBackupFile(accessToken);
            if (existing) {
              const modHint = existing.modifiedTime
                ? t('modal.datePrefix', { date: new Date(existing.modifiedTime).toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' }) })
                : '';
              if (state.events.length === 0) {
                if (window.confirm(t('modal.googleBackupFound', { mod: modHint }))) {
                  await restoreFromGoogleDrive();
                }
              } else {
                showBackupStatus(t('modal.googleLoginWithBackup', { name: user.name, mod: modHint }), 'success');
              }
            }
          } catch {
            // Silent check; ignore Drive lookup failures right after sign-in
          }
        }
      }

      function startOAuthLogin(provider) {
        clearBackupStatus();
        if (window.location.protocol === 'file:') {
          showBackupStatus(t('modal.fileProtocolWarn'), 'warning');
          return;
        }

        const clientId = getEffectiveClientId(provider);

        if (!clientId) {
          if (els.oauthSetupDetails) els.oauthSetupDetails.open = true;
          showBackupStatus(
            t('modal.firstRunClientId', { label: provider === 'google' ? 'Google Client ID' : 'Yandex Client ID' }),
            'warning'
          );
          (provider === 'google' ? els.googleClientIdInput : els.yandexClientIdInput).focus();
          return;
        }

        if (provider === 'google' && !PRECONFIGURED_OAUTH.googleClientId) state.settings.googleClientId = clientId;
        if (provider === 'yandex' && !PRECONFIGURED_OAUTH.yandexClientId) state.settings.yandexClientId = clientId;
        saveSettings(state.settings);

        // Prefer official Google Identity Services (GIS) popup when loaded — no Redirect URI mismatch needed
        if (provider === 'google' && window.google && window.google.accounts && window.google.accounts.oauth2) {
          try {
            const tokenClient = window.google.accounts.oauth2.initTokenClient({
              client_id: clientId,
              scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
              callback: (resp) => {
                if (!resp || resp.error || !resp.access_token) {
                  if (resp && resp.error && resp.error !== 'popup_closed_by_user') {
                    showBackupStatus(t('modal.googleAuthErr', { error: resp.error_description || resp.error }), 'error');
                  }
                  return;
                }
                completeOAuthLogin('google', resp.access_token, resp.expires_in);
              },
              error_callback: (err) => {
                const msg = err && err.type === 'popup_closed'
                  ? t('modal.googlePopupClosed')
                  : t('modal.googlePopupOpenErr', { error: err?.type || 'error' });
                showBackupStatus(msg, 'warning');
              }
            });
            tokenClient.requestAccessToken({ prompt: 'select_account' });
            return;
          } catch {
            // Fall through to standard OAuth popup below
          }
        }

        const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
        const oauthState = `cal_oauth_${provider}_${nonce}`;
        try {
          sessionStorage.setItem(OAUTH_STATE_KEY, oauthState);
        } catch {
          // Ignore sessionStorage errors
        }

        const redirectUri = getOAuthRedirectUri();
        let authUrl = '';
        if (provider === 'google') {
          const qs = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'token',
            scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
            include_granted_scopes: 'true',
            prompt: 'select_account',
            state: oauthState
          });
          authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${qs.toString()}`;
        } else {
          const qs = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'token',
            force_confirm: 'yes',
            state: oauthState
          });
          authUrl = `https://oauth.yandex.ru/authorize?${qs.toString()}`;
        }

        const w = 520;
        const h = 640;
        const left = Math.round(window.screenX + (window.outerWidth - w) / 2);
        const top = Math.round(window.screenY + (window.outerHeight - h) / 2);
        const popup = window.open(authUrl, `oauth_${provider}`, `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);

        if (!popup) {
          // Fallback to same-tab redirect if popups are blocked
          window.location.href = authUrl;
        }
      }

      function logoutProvider(provider) {
        state.auth[provider] = null;
        saveAuth(state.auth);
        renderAuthAndSettingsUI();
        showBackupStatus(t('modal.loggedOut', { provider: provider === 'google' ? t('provider.google') : t('provider.yandex') }), 'info');
      }

      // Backup payload builder & restorer
      function buildBackupPayload() {
        const includeIds = state.settings.includeSecretsInBackup !== false;
        const sidebarWidth = Math.round(els.sidebar.getBoundingClientRect().width) || Number(localStorage.getItem(SIDEBAR_WIDTH_KEY)) || DEFAULT_SIDEBAR_WIDTH;
        return {
          app: 'calendar-events',
          version: 1,
          exportedAt: new Date().toISOString(),
          events: state.events.map((ev) => ({
            id: ev.id,
            title: ev.title,
            text: ev.text || '',
            startDate: ev.startDate,
            endDate: ev.endDate || ev.startDate,
            tag: ev.tag || '',
            color: ev.color || COLOR_PALETTE[0],
            recurrence: normalizeRecurrence(ev.recurrence),
            reminder: normalizeReminder(ev.reminder)
          })),
          tags: state.tags.map((t) => ({ name: t.name, color: t.color || COLOR_PALETTE[0] })),
          settings: {
            sidebarWidth,
            statsScope: state.statsScope,
            statsMonthMetric: state.statsMonthMetric,
            statsEventMetric: state.statsEventMetric,
            autoCloudBackup: Boolean(state.settings.autoCloudBackup),
            includeSecretsInBackup: includeIds,
            googleClientId: includeIds ? (state.settings.googleClientId || '') : '',
            yandexClientId: includeIds ? (state.settings.yandexClientId || '') : ''
          }
        };
      }

      function validateAndNormalizeBackup(rawData) {
        if (!rawData || typeof rawData !== 'object' || !Array.isArray(rawData.events)) {
          throw new Error(t('modal.invalidBackupFormat'));
        }

        const isoRe = /^\d{4}-\d{2}-\d{2}$/;
        const normalizedEvents = [];
        for (const item of rawData.events) {
          if (!item || typeof item !== 'object') continue;
          const title = String(item.title || '').trim();
          const startDate = String(item.startDate || '').trim();
          if (!title || !isoRe.test(startDate)) continue;
          let endDate = String(item.endDate || startDate).trim();
          if (!isoRe.test(endDate) || endDate < startDate) endDate = startDate;
          normalizedEvents.push({
            id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : generateId(),
            title,
            text: typeof item.text === 'string' ? item.text : '',
            startDate,
            endDate,
            tag: typeof item.tag === 'string' ? item.tag.trim() : '',
            color: typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : COLOR_PALETTE[0],
            recurrence: normalizeRecurrence(item.recurrence),
            reminder: normalizeReminder(item.reminder)
          });
        }

        const normalizedTags = Array.isArray(rawData.tags)
          ? rawData.tags
              .filter((t) => t && typeof t.name === 'string' && t.name.trim())
              .map((t) => ({
                name: t.name.trim(),
                color: typeof t.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(t.color) ? t.color : COLOR_PALETTE[0]
              }))
          : null;

        const settings = rawData.settings && typeof rawData.settings === 'object' ? rawData.settings : null;
        return {
          exportedAt: rawData.exportedAt || null,
          events: normalizedEvents,
          tags: normalizedTags,
          settings
        };
      }

      function applyBackupPayload(rawData, sourceLabel) {
        const parsed = validateAndNormalizeBackup(rawData);
        const mode = els.restoreModeSelect.value === 'merge' ? 'merge' : 'replace';
        const dateHint = parsed.exportedAt
          ? t('modal.datePrefix', { date: new Date(parsed.exportedAt).toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' }) })
          : '';
        const modeText = mode === 'replace'
          ? t('modal.restoreReplaceWarn')
          : t('modal.restoreMergeWarn');

        const tagsPart = parsed.tags ? t('modal.restoreTagsPart', { count: parsed.tags.length }) : '';
        if (!window.confirm(t('modal.restoreConfirm', { source: sourceLabel, date: dateHint, events: parsed.events.length, tags: tagsPart, modeText }))) {
          return false;
        }

        if (mode === 'replace') {
          state.events = parsed.events;
          if (parsed.tags) {
            state.tags = parsed.tags;
          }
        } else {
          const existingIds = new Set(state.events.map((ev) => ev.id));
          const existingKeys = new Set(
            state.events.map((ev) => `${ev.title.toLowerCase()}|${ev.startDate}|${ev.endDate || ev.startDate}`)
          );
          for (const ev of parsed.events) {
            const key = `${ev.title.toLowerCase()}|${ev.startDate}|${ev.endDate || ev.startDate}`;
            if (existingIds.has(ev.id) || existingKeys.has(key)) continue;
            existingIds.add(ev.id);
            existingKeys.add(key);
            state.events.push(ev);
          }

          if (parsed.tags) {
            const tagKeys = new Set(state.tags.map((t) => t.name.toLowerCase()));
            for (const t of parsed.tags) {
              if (!tagKeys.has(t.name.toLowerCase())) {
                tagKeys.add(t.name.toLowerCase());
                state.tags.push(t);
              }
            }
          }
        }

        if (parsed.settings) {
          const s = parsed.settings;
          if (mode === 'replace') {
            if (s.statsScope === 'year' || s.statsScope === 'all') state.statsScope = s.statsScope;
            if (s.statsMonthMetric === 'tags' || s.statsMonthMetric === 'days') state.statsMonthMetric = s.statsMonthMetric;
            if (s.statsEventMetric === 'events' || s.statsEventMetric === 'days') state.statsEventMetric = s.statsEventMetric;
            if (typeof s.sidebarWidth === 'number' && s.sidebarWidth >= 260) {
              const applied = applySidebarWidth(s.sidebarWidth);
              try {
                localStorage.setItem(SIDEBAR_WIDTH_KEY, String(applied));
              } catch {
                // Ignore
              }
            }
          }
          if (typeof s.googleClientId === 'string' && s.googleClientId.trim() && (mode === 'replace' || !state.settings.googleClientId)) {
            state.settings.googleClientId = s.googleClientId.trim();
          }
          if (typeof s.yandexClientId === 'string' && s.yandexClientId.trim() && (mode === 'replace' || !state.settings.yandexClientId)) {
            state.settings.yandexClientId = s.yandexClientId.trim();
          }
          if (mode === 'replace' && typeof s.autoCloudBackup === 'boolean') {
            state.settings.autoCloudBackup = s.autoCloudBackup;
          }
          syncStatsSettings();
        }

        suppressAutoCloudBackup = true;
        try {
          saveEvents(state.events);
          saveTags(state.tags);
        } finally {
          suppressAutoCloudBackup = false;
        }
        state.isolatedEventId = null;
        state.isolatedTag = null;
        state.selectedCalendarEventId = null;
        resetForm(true);
        renderAuthAndSettingsUI();
        render();
        showBackupStatus(t('modal.restoreSuccess', { source: sourceLabel, events: parsed.events.length }), 'success');
        return true;
      }

      // Local File Export / Import
      function exportBackupToFile() {
        const payload = buildBackupPayload();
        const json = JSON.stringify(payload, null, 2);
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `calendar-backup-${todayIso}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showBackupStatus(t('modal.exportSuccess', { events: payload.events.length, tags: payload.tags.length }), 'success');
      }

      async function importBackupFromFile(file) {
        if (!file) return;
        try {
          const text = await file.text();
          const data = JSON.parse(text);
          applyBackupPayload(data, file.name);
        } catch (err) {
          showBackupStatus(t('modal.importErr', { error: err.message || t('modal.invalidJson') }), 'error');
        } finally {
          els.importFileInput.value = '';
        }
      }

      // Google Drive Backup / Restore
      function requireValidSession(provider) {
        const session = state.auth[provider];
        if (!isSessionValid(session)) {
          state.auth[provider] = null;
          saveAuth(state.auth);
          renderAuthAndSettingsUI();
          throw new Error(t('modal.signInFirst', { provider: provider === 'google' ? t('provider.google') : t('provider.yandex') }));
        }
        return session.accessToken;
      }

      async function findGoogleDriveBackupFile(token) {
        const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
        const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 401) {
          logoutProvider('google');
          throw new Error(t('modal.googleSessionExpired'));
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error?.message || t('modal.googleDriveErr', { status: res.status }));
        }
        const data = await res.json();
        return Array.isArray(data.files) && data.files.length > 0 ? data.files[0] : null;
      }

      function scheduleAutoCloudBackup() {
        if (suppressAutoCloudBackup || !state.settings || !state.settings.autoCloudBackup) return;
        const gOk = isSessionValid(state.auth?.google);
        const yOk = isSessionValid(state.auth?.yandex);
        if (!gOk && !yOk) return;

        if (autoCloudBackupTimer) clearTimeout(autoCloudBackupTimer);
        autoCloudBackupTimer = window.setTimeout(async () => {
          autoCloudBackupTimer = null;
          if (isSessionValid(state.auth?.google)) {
            await backupToGoogleDrive({ silent: true });
          }
          if (isSessionValid(state.auth?.yandex)) {
            await backupToYandexDisk({ silent: true });
          }
        }, 2500);
      }

      async function backupToGoogleDrive({ silent = false } = {}) {
        try {
          const token = requireValidSession('google');
          if (!silent) showBackupStatus(t('modal.googleSaving'), 'info');
          const payload = buildBackupPayload();
          const bodyJson = JSON.stringify(payload, null, 2);
          const existing = await findGoogleDriveBackupFile(token);

          let res;
          if (existing) {
            res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=media`, {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json; charset=utf-8'
              },
              body: bodyJson
            });
          } else {
            const boundary = `cal_bnd_${Date.now().toString(36)}`;
            const metadata = JSON.stringify({ name: BACKUP_FILENAME, mimeType: 'application/json' });
            const multipartBody =
              `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
              `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${bodyJson}\r\n--${boundary}--`;
            res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': `multipart/related; boundary=${boundary}`
              },
              body: multipartBody
            });
          }

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error?.message || t('modal.uploadErr', { status: res.status }));
          }

          state.settings.lastGoogleBackupAt = new Date().toISOString();
          saveSettings(state.settings);
          renderAuthAndSettingsUI();
          if (!silent) {
            showBackupStatus(t('modal.googleSaved', { filename: BACKUP_FILENAME }), 'success');
          }
        } catch (err) {
          if (!silent) {
            showBackupStatus(err.message || t('modal.googleSaveErr'), 'error');
          }
        }
      }

      async function restoreFromGoogleDrive() {
        try {
          const token = requireValidSession('google');
          showBackupStatus(t('modal.googleSearching'), 'info');
          const existing = await findGoogleDriveBackupFile(token);
          if (!existing) {
            throw new Error(t('modal.googleNotFound', { filename: BACKUP_FILENAME }));
          }

          const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existing.id)}?alt=media`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) {
            throw new Error(t('modal.googleDownloadErr', { status: res.status }));
          }
          const data = await res.json();
          applyBackupPayload(data, t('modal.googleDrive'));
        } catch (err) {
          showBackupStatus(err.message || t('modal.googleLoadErr'), 'error');
        }
      }

      // Yandex Disk Backup / Restore (app:/ folder via cloud_api:disk.app_folder)
      async function backupToYandexDisk({ silent = false } = {}) {
        try {
          const token = requireValidSession('yandex');
          if (!silent) showBackupStatus(t('modal.yandexSaving'), 'info');
          const payload = buildBackupPayload();
          const bodyJson = JSON.stringify(payload, null, 2);
          const diskPath = encodeURIComponent(`app:/${BACKUP_FILENAME}`);

          const urlRes = await fetch(`https://cloud-api.yandex.net/v1/disk/resources/upload?path=${diskPath}&overwrite=true`, {
            headers: { Authorization: `OAuth ${token}` }
          });
          if (urlRes.status === 401) {
            logoutProvider('yandex');
            throw new Error(t('modal.yandexSessionExpired'));
          }
          if (!urlRes.ok) {
            const errData = await urlRes.json().catch(() => ({}));
            throw new Error(errData.message || t('modal.yandexErr', { status: urlRes.status }));
          }
          const { href } = await urlRes.json();
          if (!href) throw new Error(t('modal.yandexNoUploadLink'));

          const putRes = await fetch(href, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: bodyJson
          });
          if (!putRes.ok) {
            throw new Error(t('modal.yandexPutErr', { status: putRes.status }));
          }

          state.settings.lastYandexBackupAt = new Date().toISOString();
          saveSettings(state.settings);
          renderAuthAndSettingsUI();
          if (!silent) {
            showBackupStatus(t('modal.yandexSaved', { filename: BACKUP_FILENAME }), 'success');
          }
        } catch (err) {
          if (!silent) {
            showBackupStatus(err.message || t('modal.yandexSaveErr'), 'error');
          }
        }
      }

      async function restoreFromYandexDisk() {
        try {
          const token = requireValidSession('yandex');
          showBackupStatus(t('modal.yandexLoading'), 'info');
          const diskPath = encodeURIComponent(`app:/${BACKUP_FILENAME}`);

          const urlRes = await fetch(`https://cloud-api.yandex.net/v1/disk/resources/download?path=${diskPath}`, {
            headers: { Authorization: `OAuth ${token}` }
          });
          if (urlRes.status === 401) {
            logoutProvider('yandex');
            throw new Error(t('modal.yandexSessionExpired'));
          }
          if (urlRes.status === 404) {
            throw new Error(t('modal.yandexNotFound', { filename: BACKUP_FILENAME }));
          }
          if (!urlRes.ok) {
            const errData = await urlRes.json().catch(() => ({}));
            throw new Error(errData.message || t('modal.yandexErr', { status: urlRes.status }));
          }
          const { href } = await urlRes.json();
          if (!href) throw new Error(t('modal.yandexNoDownloadLink'));

          // Файловый сервер Яндекса отвечает 403 (без CORS-заголовков) на запросы
          // с чужим Referer, поэтому убираем Referer из запроса — тогда ссылка
          // отдаёт 302 -> 200 с Access-Control-Allow-Origin: * и fetch проходит.
          // Если ссылка истекла или Яндекс всё равно вернул 403 — предлагаем
          // скачать файл вручную (showYandexDownloadFallback).
          let fileRes;
          try {
            fileRes = await fetch(href, { referrerPolicy: 'no-referrer' });
          } catch (fetchErr) {
            showYandexDownloadFallback(href);
            return;
          }
          if (fileRes.status === 403) {
            showYandexDownloadFallback(href);
            return;
          }
          if (!fileRes.ok) {
            throw new Error(t('modal.yandexDownloadErr', { status: fileRes.status }));
          }
          const data = await fileRes.json();
          applyBackupPayload(data, t('modal.yandexDisk'));
        } catch (err) {
          showBackupStatus(err.message || t('modal.yandexLoadErr'), 'error');
        }
      }

      // Цветовая тема (авто / светлая / тёмная)
      const THEME_MODES = [
        { mode: 'auto', icon: '\u25D0', label: 'авто' },
        { mode: 'light', icon: '\u2600\uFE0E', label: 'светлая' },
        { mode: 'dark', icon: '\u263E', label: 'тёмная' }
      ];

      function getThemeMode() {
        try {
          const saved = localStorage.getItem(THEME_STORAGE_KEY);
          if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved;
        } catch {
          // Игнорируем
        }
        return 'auto';
      }

      function systemPrefersDark() {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
      }

      function applyThemeMode(mode, { persist = true } = {}) {
        const dark = mode === 'dark' || (mode === 'auto' && systemPrefersDark());
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

        if (persist) {
          try {
            localStorage.setItem(THEME_STORAGE_KEY, mode);
          } catch {
            // Игнорируем
          }
        }

        const conf = THEME_MODES.find((m) => m.mode === mode) || THEME_MODES[0];
        if (els.themeToggleBtn) {
          els.themeToggleBtn.textContent = conf.icon;
          const hint = t('theme.hint', { label: t(`theme.${conf.mode}`) });
          els.themeToggleBtn.title = hint;
          els.themeToggleBtn.setAttribute('aria-label', hint);
        }

        if (els.settingsThemeSeg) {
          els.settingsThemeSeg.querySelectorAll('button[data-theme-mode]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.themeMode === mode);
          });
        }

        let metaTheme = document.querySelector('meta[name="theme-color"]');
        if (!metaTheme) {
          metaTheme = document.createElement('meta');
          metaTheme.name = 'theme-color';
          document.head.appendChild(metaTheme);
        }
        metaTheme.content = dark ? '#0f172a' : '#f4f6f9';
      }

      function cycleThemeMode() {
        const idx = THEME_MODES.findIndex((m) => m.mode === getThemeMode());
        applyThemeMode(THEME_MODES[(idx + 1) % THEME_MODES.length].mode);
      }

      // Full render
      function render() {
        renderCalendarOnly();
        renderSelectedDateList();
        renderAllEventsList();
        if (state.activeTab === 'stats') {
          renderStats();
        }
        syncUrl();
      }

      // Wire events
      function bindEvents() {
        els.tabCalendarBtn.addEventListener('click', () => switchTab('calendar'));
        els.tabStatsBtn.addEventListener('click', () => switchTab('stats'));

        els.prevYearBtn.addEventListener('click', () => {
          state.year -= 1;
          populateYearSelect();
          render();
        });

        els.nextYearBtn.addEventListener('click', () => {
          state.year += 1;
          populateYearSelect();
          render();
        });

        els.yearSelect.addEventListener('change', (e) => {
          state.year = Number(e.target.value);
          render();
        });

        els.todayBtn.addEventListener('click', () => {
          const now = new Date();
          state.year = now.getFullYear();
          state.selectedMonth = null;
          state.selectedDate = getTodayIso();
          if (!state.editingId) {
            els.eventStart.value = state.selectedDate;
            els.eventEnd.value = state.selectedDate;
          }
          populateYearSelect();
          render();
        });

        els.modeSingleBtn.addEventListener('click', () => setFormMode('single'));
        els.modeRangeBtn.addEventListener('click', () => setFormMode('range', { resetPick: true }));

        els.eventStart.addEventListener('change', () => {
          state.rangePickingEnd = false;
          if (state.formMode === 'range' && els.eventEnd.value < els.eventStart.value) {
            els.eventEnd.value = els.eventStart.value;
          }
          if (state.formMode === 'range') {
            const activeRange = getActiveRangeHighlight();
            applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
            updateRangeBanner();
          }
        });

        els.eventEnd.addEventListener('change', () => {
          state.rangePickingEnd = false;
          if (state.formMode === 'range') {
            if (els.eventStart.value && els.eventEnd.value && els.eventEnd.value < els.eventStart.value) {
              els.eventStart.value = els.eventEnd.value;
            }
            const activeRange = getActiveRangeHighlight();
            applyRangeSelectionClasses(activeRange ? activeRange.start : null, activeRange ? activeRange.end : null);
            updateRangeBanner();
          }
        });

        els.customTagInput.addEventListener('input', () => {
          const val = els.customTagInput.value.trim();
          if (val) {
            state.selectedTag = val;
            renderTagChips();
          } else if (!state.tags.some((t) => t.name === state.selectedTag)) {
            state.selectedTag = state.tags[0] ? state.tags[0].name : '';
            renderTagChips();
          }
        });

        els.openNewEventBtn.addEventListener('click', () => {
          resetForm(true);
          openFormPanel({ focusTitle: true });
        });

        els.closeFormBtn.addEventListener('click', () => closeFormPanel({ reset: true }));
        els.cancelFormBtn.addEventListener('click', () => closeFormPanel({ reset: true }));

        els.pickOnCalBtn.addEventListener('click', resetRangePick);
        els.resetRangePickBtn.addEventListener('click', resetRangePick);
        els.clearIsolationBtn.addEventListener('click', clearIsolation);
        els.eventForm.addEventListener('submit', handleFormSubmit);

        // Recurrence & Reminder form listeners
        els.recPresetSelect.addEventListener('change', () => updateRecurrenceUI({ fromPresetChange: true }));
        els.recIntervalInput.addEventListener('input', () => updateRecurrenceUI());
        els.recUnitSelect.addEventListener('change', () => updateRecurrenceUI());
        els.recExactModeSelect.addEventListener('change', () => updateRecurrenceUI());
        els.recWeekdaysBox.addEventListener('click', (e) => {
          const btn = e.target.closest('.wd-pill');
          if (!btn) return;
          btn.classList.toggle('active');
          updateRecurrenceUI();
        });
        els.recMonthdaysInput.addEventListener('input', () => updateRecurrenceUI());
        els.recEndModeSelect.addEventListener('change', () => updateRecurrenceUI());
        els.recUntilInput.addEventListener('change', () => updateRecurrenceUI());
        els.recCountInput.addEventListener('input', () => updateRecurrenceUI());

        els.reminderLeadSelect.addEventListener('change', updateReminderUI);
        els.reminderCustomVal.addEventListener('input', updateReminderUI);
        els.reminderCustomUnit.addEventListener('change', updateReminderUI);
        els.reminderTimeInput.addEventListener('change', updateReminderUI);
        els.formRequestPushBtn.addEventListener('click', requestNotificationPermission);
        els.formTestPushBtn.addEventListener('click', sendTestNotification);
        els.settingsRequestPushBtn.addEventListener('click', requestNotificationPermission);
        els.settingsTestPushBtn.addEventListener('click', sendTestNotification);

        els.searchInput.addEventListener('input', (e) => {
          state.searchQuery = e.target.value;
          renderAllEventsList();
        });

        els.tagFilterSelect.addEventListener('change', (e) => {
          state.isolatedEventId = null;
          state.isolatedTag = e.target.value || null;
          render();
        });

        attachAutocomplete(els.eventTitle, getTitleSuggestions);
        attachAutocomplete(els.customTagInput, getTagSuggestions, (item) => {
          state.selectedTag = item.label;
          if (item.color) {
            state.selectedColor = item.color;
            renderColorSwatches();
          }
          renderTagChips();
        });

        if (els.themeToggleBtn) {
          els.themeToggleBtn.addEventListener('click', cycleThemeMode);
        }

        if (window.matchMedia) {
          const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
          const onSystemThemeChange = () => {
            if (getThemeMode() === 'auto') applyThemeMode('auto', { persist: false });
          };
          if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSystemThemeChange);
          else if (darkQuery.addListener) darkQuery.addListener(onSystemThemeChange);
        }

        els.authStatusBtn.addEventListener('click', openSettingsModal);
        if (els.openMenuBtn) { els.openMenuBtn.addEventListener('click', openSettingsModal); }
        els.closeSettingsBtn.addEventListener('click', closeSettingsModal);
        els.settingsModalBackdrop.addEventListener('click', (e) => {
          if (e.target === els.settingsModalBackdrop) closeSettingsModal();
        });

        const switchSettingsTab = (tab) => {
          const isPrefs = tab === 'settings';
          if (els.settingsTabSyncBtn) {
            els.settingsTabSyncBtn.classList.toggle('active', !isPrefs);
            els.settingsTabSyncBtn.setAttribute('aria-selected', String(!isPrefs));
          }
          if (els.settingsTabPrefsBtn) {
            els.settingsTabPrefsBtn.classList.toggle('active', isPrefs);
            els.settingsTabPrefsBtn.setAttribute('aria-selected', String(isPrefs));
          }
          if (els.settingsPaneSync) els.settingsPaneSync.hidden = isPrefs;
          if (els.settingsPanePrefs) els.settingsPanePrefs.hidden = !isPrefs;
        };

        if (els.settingsTabSyncBtn) {
          els.settingsTabSyncBtn.addEventListener('click', () => switchSettingsTab('sync'));
        }
        if (els.settingsTabPrefsBtn) {
          els.settingsTabPrefsBtn.addEventListener('click', () => switchSettingsTab('settings'));
        }

        if (els.settingsLangSelect) {
          try {
            const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
            els.settingsLangSelect.value = (savedLang === 'ru' || savedLang === 'en') ? savedLang : 'auto';
          } catch {
            els.settingsLangSelect.value = 'auto';
          }
          els.settingsLangSelect.addEventListener('change', (e) => {
            const val = e.target.value;
            try {
              if (val === 'ru' || val === 'en') {
                localStorage.setItem(LANG_STORAGE_KEY, val);
              } else {
                localStorage.removeItem(LANG_STORAGE_KEY);
              }
            } catch {
              // Ignore storage errors
            }
            currentLang = val === 'ru' || val === 'en' ? val : detectLanguage();
            // Clear ?lang= param if switching language manually so reload respects the new choice
            try {
              const url = new URL(window.location.href);
              if (url.searchParams.has('lang')) {
                url.searchParams.delete('lang');
                history.replaceState(null, '', url.pathname + url.search + url.hash);
              }
            } catch {
              // Ignore URL errors
            }
            applyLanguageArrays();
            applyDomTranslations();
            applyThemeMode(getThemeMode(), { persist: false });
            updatePushPermissionUI();
            renderAuthAndSettingsUI();
            render();
          });
        }

        if (els.settingsThemeSeg) {
          els.settingsThemeSeg.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-theme-mode]');
            if (!btn) return;
            applyThemeMode(btn.dataset.themeMode);
          });
        }

        els.googleClientIdInput.addEventListener('change', () => {
          state.settings.googleClientId = els.googleClientIdInput.value.trim();
          saveSettings(state.settings);
        });
        els.yandexClientIdInput.addEventListener('change', () => {
          state.settings.yandexClientId = els.yandexClientIdInput.value.trim();
          saveSettings(state.settings);
        });
        els.autoCloudBackupCheckbox.addEventListener('change', () => {
          state.settings.autoCloudBackup = els.autoCloudBackupCheckbox.checked;
          saveSettings(state.settings);
          if (state.settings.autoCloudBackup) {
            scheduleAutoCloudBackup();
          }
        });
        els.includeSecretsCheckbox.addEventListener('change', () => {
          state.settings.includeSecretsInBackup = els.includeSecretsCheckbox.checked;
          saveSettings(state.settings);
        });

        els.googleLoginBtn.addEventListener('click', () => startOAuthLogin('google'));
        els.googleLogoutBtn.addEventListener('click', () => logoutProvider('google'));
        els.yandexLoginBtn.addEventListener('click', () => startOAuthLogin('yandex'));
        els.yandexLogoutBtn.addEventListener('click', () => logoutProvider('yandex'));

        els.copyRedirectUriBtn.addEventListener('click', async () => {
          const uri = getOAuthRedirectUri();
          try {
            await navigator.clipboard.writeText(uri);
            showBackupStatus(t('modal.redirectCopied'), 'success');
          } catch {
            showBackupStatus(t('modal.redirectManual', { uri }), 'info');
          }
        });

        els.exportFileBtn.addEventListener('click', exportBackupToFile);
        els.importFileBtn.addEventListener('click', () => els.importFileInput.click());
        els.importFileInput.addEventListener('change', (e) => importBackupFromFile(e.target.files[0]));
        els.backupGoogleBtn.addEventListener('click', () => backupToGoogleDrive());
        els.restoreGoogleBtn.addEventListener('click', () => restoreFromGoogleDrive());
        els.backupYandexBtn.addEventListener('click', () => backupToYandexDisk());
        els.restoreYandexBtn.addEventListener('click', () => restoreFromYandexDisk());

        els.resetSidebarWidthBtn.addEventListener('click', () => {
          applySidebarWidth(DEFAULT_SIDEBAR_WIDTH);
          try {
            localStorage.removeItem(SIDEBAR_WIDTH_KEY);
          } catch {
            // Ignore
          }
          showBackupStatus(t('modal.sidebarReset'), 'info');
          showReminderToast({ title: t('modal.sidebarReset'), meta: '', color: '#2563eb' });
        });

        els.clearAllDataBtn.addEventListener('click', () => {
          if (!window.confirm(t('modal.confirmClearAll', { count: state.events.length }))) return;
          state.events = [];
          state.tags = PRESET_TAGS.map((tg) => ({ ...tg }));
          state.isolatedEventId = null;
          state.isolatedTag = null;
          state.selectedCalendarEventId = null;
          saveEvents(state.events);
          saveTags(state.tags);
          resetForm(true);
          renderAuthAndSettingsUI();
          render();
          showBackupStatus(t('modal.clearedAll'), 'info');
          showReminderToast({ title: t('modal.clearedAll'), meta: '', color: '#dc2626' });
        });

        window.addEventListener('message', (e) => {
          if (e.origin !== window.location.origin) return;
          const data = e.data;
          if (!data || data.type !== 'calendar_oauth_callback') return;
          let expectedState = '';
          try {
            expectedState = sessionStorage.getItem(OAUTH_STATE_KEY) || '';
          } catch {
            expectedState = '';
          }
          if (!expectedState || data.state !== expectedState) return;
          try {
            sessionStorage.removeItem(OAUTH_STATE_KEY);
          } catch {
            // Ignore
          }
          if (data.error || !data.accessToken) {
            showBackupStatus(t('modal.oauthErr', { provider: data.provider, error: data.error || t('modal.oauthNoToken') }), 'error');
            return;
          }
          completeOAuthLogin(data.provider, data.accessToken, data.expiresIn);
        });

        window.addEventListener('popstate', applyUrlStateToApp);

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            if (activeAutocomplete) closeAutocomplete();
            else if (state.settingsOpen) closeSettingsModal();
            else if (state.rangePickingEnd) resetRangePick();
            else if (state.formOpen) closeFormPanel({ reset: true });
            else if (state.isolatedEventId || state.isolatedTag) clearIsolation();
            else if (state.selectedMonth !== null) {
              state.selectedMonth = null;
              render();
            }
          }
        });
      }

      // Init
      async function bootstrap() {
        await loadI18n();
        applyDomTranslations();
        // If no tags were saved in localStorage yet, reload localized preset tags
        try {
          if (!localStorage.getItem(TAGS_STORAGE_KEY)) {
            state.tags = PRESET_TAGS.map((tg) => ({ ...tg }));
            state.selectedTag = state.tags[0] ? state.tags[0].name : '';
            state.selectedColor = state.tags[0] ? state.tags[0].color : COLOR_PALETTE[0];
          }
        } catch {
          // Ignore storage errors
        }
        applyThemeMode(getThemeMode(), { persist: false });
        populateYearSelect();
        resetForm(true);
        initResizer();
        bindEvents();
        renderAuthAndSettingsUI();
        updatePushPermissionUI();
        isApplyingUrlState = true;
        switchTab(initialUrlState.view);
        render();
        if (initialUrlState.menu) {
          openSettingsModal();
        }
        isApplyingUrlState = false;
        syncUrl({ replace: true });
        checkReminders();
        window.setInterval(checkReminders, 20000);

        if (oauthRedirectResult && oauthRedirectResult.payload) {
          const p = oauthRedirectResult.payload;
          let expected = '';
          try {
            expected = sessionStorage.getItem(OAUTH_STATE_KEY) || '';
            sessionStorage.removeItem(OAUTH_STATE_KEY);
          } catch {
            expected = '';
          }
          if (expected && p.state === expected) {
            if (p.error || !p.accessToken) {
              openSettingsModal();
              showBackupStatus(t('modal.oauthErr', { provider: p.provider, error: p.error || t('modal.oauthNoToken') }), 'error');
            } else {
              openSettingsModal();
              completeOAuthLogin(p.provider, p.accessToken, p.expiresIn);
            }
          }
        }
      }

      bootstrap();
    })();