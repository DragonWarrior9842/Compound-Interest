// Express percentage rates as integer basis points so exact rupee results stay exact.
function roundedCompoundAmount(principal, months, period, periodRate, remainderRate) {
  const cycles = Math.floor(months / period);
  const remainder = months % period;
  const cycleFactor = 10000 + periodRate;
  const tailFactor = 10000 + remainder * remainderRate;
  const estimate = principal * Math.pow(cycleFactor / 10000, cycles) * (tailFactor / 10000);
  // Above this range a JavaScript number already has no fractional digits.
  if (estimate > Number.MAX_SAFE_INTEGER) return Math.ceil(estimate);
  const numerator = BigInt(principal) * BigInt(cycleFactor) ** BigInt(cycles) * BigInt(tailFactor);
  const denominator = 10000n ** BigInt(cycles + 1);
  return Number((numerator + denominator - 1n) / denominator);
}

function createEntryEditor({getEntries, calculate, refresh, getMode, setMode, getPeriod = () => 12, setPeriod, preview, clearAlerts, showError}) {
  const byId = id => document.getElementById(id);
  const principal = byId('inp-principal');
  const start = byId('inp-start-date');
  const end = byId('inp-current-date');
  const months = byId('inp-months');
  const add = byId('btn-add');
  const cancel = byId('btn-cancel-edit');
  let editing = null;
  let original, draft;

  function readForm(submit) {
    clearAlerts();
    function invalid(message, field) {
      showError(message, submit ? field : null);
      return null;
    }
    const a = Math.ceil(principal.valueAsNumber);
    if (!Number.isFinite(a) || a <= 0) return invalid('Enter a principal greater than zero.', principal);
    const mode = getMode();
    let b, startDate = '', endDate = '';
    if (mode === 'date') {
      const first = parseInputDate(start.value);
      const last = end.value ? parseInputDate(end.value) : new Date();
      if (!first) return invalid('Enter a valid start date in DD/MM/YYYY format.', start);
      if (!last) return invalid('Enter a valid current date in DD/MM/YYYY format.', end);
      last.setHours(0, 0, 0, 0);
      if (first > new Date()) return invalid('Start Date cannot be in the future.', start);
      if (first >= last) return invalid('Start Date must be before Current Date.', start);
      b = calcMonths(first, last).b;
      startDate = toInputValue(first);
      endDate = toInputValue(last);
    } else {
      b = Math.ceil(months.valueAsNumber);
      if (!Number.isSafeInteger(b) || b < 1) return invalid('Enter a positive number of months.', months);
    }
    const period = getPeriod();
    const amount = calculate(a, b, period);
    if (!Number.isFinite(amount)) return invalid('The amount exceeds the calculator’s numeric range.', principal);
    return {principal: a, months: b, interest: amount - a, amount, mode, period, startDate, endDate};
  }

  function loadForm(values) {
    if (setPeriod) setPeriod(values.period);
    if (setMode) setMode(values.mode);
    principal.value = values.principal;
    start.value = values.startDate;
    end.value = values.endDate;
    if (months) months.value = values.months;
    preview();
  }

  function finish(restore) {
    if (!editing) return;
    if (restore) Object.assign(editing, original);
    editing = null;
    loadForm(draft);
    add.textContent = '+ Add Entry';
    cancel.hidden = true;
    byId('entry-heading').textContent = 'New Entry';
    clearAlerts();
    refresh();
  }

  function update(submit = false) {
    if (!editing) return true;
    const values = readForm(submit);
    if (!values) return false;
    if (Object.keys(values).every(key => editing[key] === values[key])) return true;
    Object.assign(editing, values);
    refresh();
    return true;
  }

  function edit(entry) {
    if (editing && !update(true)) return;
    if (!editing) {
      draft = {mode: getMode(), period: getPeriod(), principal: principal.value, startDate: start.value,
        endDate: end.value, months: months ? months.value : ''};
    }
    editing = null;
    loadForm({...entry, months: entry.mode === 'manual' ? entry.months : ''});
    editing = entry;
    original = {...entry};
    byId('entry-heading').textContent = 'Edit entry ' + (getEntries().indexOf(entry) + 1);
    add.textContent = 'Done';
    cancel.hidden = false;
    clearAlerts();
    principal.focus();
    principal.select();
  }

  function submit() {
    if (editing) {
      if (update(true)) finish(false);
      return;
    }
    clearAlerts();
    if (principal.valueAsNumber === 0) {
      byId('alert-info').classList.add('show');
    } else {
      const entry = readForm(true);
      if (!entry) return;
      getEntries().push(entry);
      refresh();
    }
    principal.value = start.value = '';
    if (months) months.value = '';
    preview();
    principal.focus();
  }

  function addActions(row, entry, index) {
    const cell = row.insertCell();
    cell.className = 'entry-actions';
    for (const label of ['Edit', 'Remove']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', label + ' entry ' + (index + 1));
      button.onclick = () => {
        if (label === 'Edit') {
          if (editing === entry) principal.focus();
          else edit(entry);
          return;
        }
        if (entry === editing) finish(false);
        const entries = getEntries();
        entries.splice(entries.indexOf(entry), 1);
        if (editing) byId('entry-heading').textContent = 'Edit entry ' + (entries.indexOf(editing) + 1);
        refresh();
        const next = byId('table-body').rows[Math.min(index, entries.length - 1)];
        (next ? next.querySelector('button') : principal).focus();
      };
      cell.append(button);
    }
  }

  for (const field of [principal, start, end, months].filter(Boolean)) {
    field.addEventListener('input', () => update());
    field.addEventListener('change', () => update());
  }
  for (const field of [principal, months].filter(Boolean)) {
    field.addEventListener('keydown', event => { if (event.key === 'Enter') submit(); });
  }
  add.onclick = submit;
  cancel.onclick = () => { finish(true); principal.focus(); };
  return {addActions, update, finish};
}
