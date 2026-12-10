/* ================================================================
   shared.js — Compound Interest Calculator (all rate pages)
   Each rate page sets window.RATE_CONFIG before this file loads.

   Formula (generalized from Ankur.java):
     a * Math.pow(1 + Rate/100, c) * (1 + d / 100)
     c = floor(b / 12)   — complete years
     d = b % 12          — remaining months
     b = calculated from exact calendar interval

   Display rules (Ankur.java):
     principal : Math.ceil()
     interest  : Math.ceil()
     amount    : Math.ceil()
     totals    : integer sums
================================================================ */

(function () {
  'use strict';

  /* ── Rate Registry (used for nav on every page) ──────────────── */
  var ALL_RATES = [
    { rate: 1,    label: '1%',    file: 'rate-1.html',   accent: '#38bdf8', rgb: '56,189,248'  },
    { rate: 1.75, label: '1.75%', file: 'rate-175.html', accent: '#10d9a0', rgb: '16,217,160'  },
    { rate: 2,    label: '2%',    file: 'rate-2.html',   accent: '#a78bfa', rgb: '167,139,250' },
    { rate: 2.5,  label: '2.5%',  file: 'rate-25.html',  accent: '#00e6c8', rgb: '0,230,200'   },
    { rate: 3,    label: '3%',    file: 'rate-3.html',   accent: '#f59e0b', rgb: '245,158,11'  },
    { rate: 5,    label: '5%',    file: 'rate-5.html',   accent: '#f43f5e', rgb: '244,63,94'   }
  ];

  var C = window.RATE_CONFIG;  /* page-specific config */
  var entries = calculationStore.entries("standalone:" + C.rate);

  /* ── Apply CSS theme variables ─────────────────────────────── */
  function applyTheme() {
    var r = document.documentElement;
    r.style.setProperty('--accent',        C.accent);
    r.style.setProperty('--accent-dim',    'rgba(' + C.rgb + ',0.15)');
    r.style.setProperty('--accent-glow',   'rgba(' + C.rgb + ',0.35)');
    r.style.setProperty('--border-focus',  'rgba(' + C.rgb + ',0.55)');
    r.style.setProperty('--bg-glow',       'rgba(' + C.rgb + ',0.06)');
    r.style.setProperty('--shadow-glow',   '0 0 24px rgba(' + C.rgb + ',0.18)');
    r.style.setProperty('--row-hover',     'rgba(' + C.rgb + ',0.06)');
  }

  /* ── Build navigation bar ──────────────────────────────────── */
  function buildNav() {
    var nav = document.getElementById('main-nav');
    if (!nav) return;

    var links = ALL_RATES.map(function (r) {
      var active = (r.rate === C.rate);
      return (
        '<a href="' + r.file + '" class="nav-link' + (active ? ' active' : '') + '">' +
          r.label +
        '</a>'
      );
    }).join('');

    nav.innerHTML =
      '<div class="nav-inner">' +
        '<a href="index.html" class="nav-brand">' +
          '<span class="brand-icon">&#128201;</span>' +
          '<span>Compound<span class="brand-accent">Calc</span></span>' +
        '</a>' +
        '<div class="nav-divider"></div>' +
        '<div class="nav-links">' + links + '</div>' +
      '</div>';
  }

  /* ── Populate dynamic text labels ──────────────────────────── */
  const daily = C.rate === 1;
  const frequency = document.getElementById("compound-period");
  function setPeriod(period) {
    frequency.value = String(period || 6);
    fillLabels();
  }
  function fillLabels() {
    if (daily) {
      const period = Number(frequency.value);
      setText("lbl-h1", "1% " + periodLabels[period] + " Compounding Calculator");
      setText("lbl-subtitle", "1% per month. Interest compounds every " + period + (period === 1 ? " month." : " months."));
      setText("lbl-formula", "Amount = principal × (1 + " + period + "/100)ᶜ × (1 + (remaining months + days/30)/100), where c is the number of completed cycles.");
      return;
    }
    document.title = C.label + ' Compound Interest Calculator';
    setText('lbl-badge',    C.label);
    setText('lbl-h1',       C.label + ' Annual Rate Calculator');
    setText('lbl-subtitle',
      'Compound interest at ' + C.label + ' per year · ' +
      'Formula: a \u00d7 (1\u202f+\u202f' + C.rate + '/100)\u1d9c \u00d7 (1\u202f+\u202fd/100)'
    );
    setText('lbl-formula',
      'Amount = a \u00d7 (1\u202f+\u202f' + C.rate + '/100)\u1d9c \u00d7 (1\u202f+\u202fd/100)'
    );
  }

  /* ── Helpers ────────────────────────────────────────────────── */
  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function todayLocal() {
    var t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }

  function fmtDate(d) {
    var M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear();
  }

  function fmtNum(n) {
    return n.toLocaleString('en-IN');
  }

  /* ── Formula (generalized Ankur.java) ──────────────────────── */
  function calculate(a, b, period, days) {
    if (daily) return roundedCompoundAmount(a, b, period, period * 100, 100, days);
    return roundedCompoundAmount(a, b, 12, Math.round(C.rate * 100), 100);
  }






  /* ── DOM refs (set during init) ─────────────────────────────── */
  var inpPrincipal, inpStartDate, inpCurrentDate, datePreview;
  var alertError, alertMsg, alertInfo;

  /* ── Live date preview ──────────────────────────────────────── */
  function updatePreview() {
    if (!inpStartDate || !inpCurrentDate || !datePreview) return;
    var sv = inpStartDate.value;
    var ev = inpCurrentDate.value;
    if (!sv || !ev) { datePreview.classList.remove('show'); return; }

    var sd = parseInputDate(sv);
    var ed = parseInputDate(ev);
    if (!sd || !ed || sd > todayLocal() || sd >= ed) { datePreview.classList.remove('show'); return; }

    var info = calcMonths(sd, ed);

    setText('dp-start',  fmtDate(sd));
    setText('dp-end',    fmtDate(ed));
    setText('dp-months', daily ? formatDuration(info.wholeMonths, info.rawDays) : formatDuration(info.b, 0));

    /* raw diff string */
    var parts = [];
    if (info.rawYears  > 0) parts.push(info.rawYears  + (info.rawYears  === 1 ? ' yr'   : ' yrs'));
    if (info.rawMonths > 0) parts.push(info.rawMonths + (info.rawMonths === 1 ? ' month': ' months'));
    if (info.rawDays   > 0) parts.push(info.rawDays   + (info.rawDays   === 1 ? ' day'  : ' days'));

    setText('dp-raw', parts.join(', '));
    datePreview.classList.add('show');
  }

  /* ── Alert helpers ──────────────────────────────────────────── */
  function clearAlerts() {
    if (alertError) alertError.classList.remove('show');
    if (alertInfo)  alertInfo.classList.remove('show');
  }
  function showError(msg, focusEl) {
    if (alertMsg)   alertMsg.textContent = msg;
    if (alertError) alertError.classList.add('show');
    if (alertInfo)  alertInfo.classList.remove('show');
    if (focusEl)    focusEl.focus();
  }

  /* ── Add entry ──────────────────────────────────────────────── */
  var editor;

  /* ── Render table rows ──────────────────────────────────────── */
  function renderTable() {
    var tableSection = document.getElementById('table-section');
    var summaryRow   = document.getElementById('summary-row');
    var tableBody    = document.getElementById('table-body');
    var badge        = document.getElementById('entry-badge');

    if (tableSection) tableSection.classList.toggle('show', entries.length > 0);
    if (summaryRow)   summaryRow.classList.toggle('show', entries.length > 0);
    if (!tableBody)   return;

    tableBody.innerHTML = '';
    entries.forEach(function (e, i) {
      var tr = document.createElement('tr');
      tr.className = 'anim';
      tr.innerHTML =
        '<td>' + (i + 1) + '</td>' +
        '<td class="td-p">' + fmtNum(e.principal) + '</td>' +
        '<td class="td-m">' + (daily ? formatDuration(e.months, e.days) : fmtNum(e.months)) + '</td>' +
        (daily ? '<td>' + periodLabels[e.period || 6] + '</td>' : '') +
        '<td class="td-i">' + fmtNum(e.interest)  + '</td>' +
        '<td class="td-a">' + fmtNum(e.amount)    + '</td>';
      editor.addActions(tr, e, i);
      tableBody.appendChild(tr);
    });

    if (badge) badge.textContent = entries.length === 1 ? '1 entry' : entries.length + ' entries';
  }

  /* ── Update summary chips and footer totals ─────────────────── */
  function updateSummary() {
    var totP = entries.reduce(function (s, e) { return s + e.principal; }, 0);
    var totM = entries.reduce(function (s, e) { return s + e.months;        }, 0);
    const duration = daily ? formatDuration(totM, entries.reduce((sum, e) => sum + (e.days || 0), 0)) : fmtNum(totM);
    var totI = entries.reduce(function (s, e) { return s + e.interest;  }, 0);
    var totA = entries.reduce(function (s, e) { return s + e.amount;    }, 0);

    setText('chip-p', fmtNum(totP));
    setText('chip-m', duration);
    setText('chip-i', fmtNum(totI));
    setText('chip-a', fmtNum(totA));
    setText('tf-p', fmtNum(totP));
    setText('tf-m', duration);
    setText('tf-i', fmtNum(totI));
    setText('tf-a', fmtNum(totA));
  }

  /* ── Reset all entries ──────────────────────────────────────── */
  function resetAll() {
    editor.finish(false);
    entries.length = 0;
    if (daily) setPeriod(6);
    var tableSection = document.getElementById('table-section');
    var summaryRow   = document.getElementById('summary-row');
    var tableBody    = document.getElementById('table-body');
    if (tableSection) tableSection.classList.remove('show');
    if (summaryRow)   summaryRow.classList.remove('show');
    if (tableBody)    tableBody.innerHTML = '';
    if (datePreview)  datePreview.classList.remove('show');
    clearAlerts();
    updateSummary();
    if (inpPrincipal) { inpPrincipal.value = ''; inpPrincipal.focus(); }
    if (inpStartDate) inpStartDate.value = '';
  }

  /* ── Initialise on DOM ready ────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', function () {
    applyTheme();
    buildNav();
    fillLabels();

    inpPrincipal   = document.getElementById('inp-principal');
    inpStartDate   = document.getElementById('inp-start-date');
    inpCurrentDate = document.getElementById('inp-current-date');
    datePreview    = document.getElementById('date-preview');
    alertError     = document.getElementById('alert-error');
    alertMsg       = document.getElementById('alert-msg');
    alertInfo      = document.getElementById('alert-info');

    /* Auto-fill current date */
    if (inpCurrentDate) inpCurrentDate.value = toInputValue(todayLocal());

    /* Cap start date to today */
    if (inpStartDate) {
      inpStartDate.addEventListener('input', updatePreview);
      inpStartDate.addEventListener('change', updatePreview);
    }
    if (inpCurrentDate) {
      inpCurrentDate.addEventListener('input', updatePreview);
      inpCurrentDate.addEventListener('change', updatePreview);
    }

    editor = createEntryEditor({
      getScope: () => daily ? 'main:r1' : 'standalone:' + C.rate,
      getEntries: () => entries, calculate, daily: () => daily,
      getPeriod: () => daily ? Number(frequency.value) : 12, setPeriod: daily ? setPeriod : null,
      refresh: () => { renderTable(); updateSummary(); },
      getMode: () => "date", preview: updatePreview, clearAlerts, showError
    });
    if (daily) frequency.onchange = () => { fillLabels(); editor.update(); };
    document.getElementById("btn-reset").onclick = resetAll;
    inpPrincipal.focus();
    renderTable();
    updateSummary();
    window.addEventListener("calculations-restored", () => {
      editor.finish(false);
      renderTable();
      updateSummary();
    });
  });

})();
