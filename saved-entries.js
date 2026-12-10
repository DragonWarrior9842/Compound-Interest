function createSavedEntries(getScope, useCopy) {
  const prefix = 'compoundcalc:saved:' + new URL('.', location.href).pathname + ':';
  const panel = document.createElement('details');
  panel.className = 'glass-card saved-entries';
  panel.innerHTML = '<summary>Saved entries for this calculator</summary><div class="saved-list"></div>';
  document.querySelector('.page-wrapper footer').before(panel);
  const list = panel.querySelector('.saved-list');
  const dialog = document.createElement('dialog');
  dialog.className = 'wheel-dialog';
  dialog.setAttribute('aria-labelledby', 'save-person-title');
  dialog.innerHTML = '<form><h2 id="save-person-title">Save entry for a person</h2>' +
    '<label for="save-person-name">Name or nickname</label>' +
    '<input id="save-person-name" list="saved-people" required autocomplete="off"><datalist id="saved-people"></datalist>' +
    '<p class="field-hint">Saved in this browser after refresh.</p><p role="alert"></p>' +
    '<div class="wheel-actions"><button type="button">Cancel</button><button type="submit">Save</button></div></form>';
  document.body.append(dialog);
  const name = dialog.querySelector('input');
  const people = dialog.querySelector('datalist');
  const error = dialog.querySelector('[role="alert"]');
  const status = document.createElement('p');
  status.className = 'field-hint';
  status.setAttribute('role', 'status');
  panel.before(status);
  let pending;

  function scopePrefix() { return prefix + getScope() + ':'; }

  function records() {
    const scope = scopePrefix();
    const rows = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(scope)) continue;
      let record;
      try { record = JSON.parse(localStorage.getItem(key)); } catch { continue; }
      const e = record?.entry;
      if (typeof record?.person !== 'string' || !Number.isFinite(record.saved) || !e ||
          !['principal', 'interest', 'amount', 'months'].every(k => Number.isFinite(e[k])) ||
          (e.days != null && !Number.isInteger(e.days)) ||
          (e.rate != null && !Number.isFinite(e.rate)) ||
          ![1, 3, 6, 12].includes(e.period) || !['manual', 'date'].includes(e.mode)) continue;
      rows.push({...record, key});
    }
    return rows.sort((a, b) => a.person.localeCompare(b.person, undefined, {sensitivity:'base'}) || b.saved - a.saved);
  }

  function render() {
    list.replaceChildren();
    let rows;
    try { rows = records(); } catch { list.textContent = 'Saved entries are unavailable in this browser.'; return; }
    if (!rows.length) { list.textContent = 'No entries saved for this calculator.'; return; }
    let lastPerson;
    for (const {person, entry, key} of rows) {
      const personKey = person.toLocaleLowerCase();
      if (lastPerson !== personKey) {
        const heading = document.createElement('h3');
        heading.textContent = person;
        list.append(heading);
        lastPerson = personKey;
      }
      const item = document.createElement('div');
      const detail = document.createElement('p');
      const money = n => '₹' + n.toLocaleString('en-IN');
      const duration = formatDuration(entry.months, entry.days);
      const terms = entry.rate == null ? periodLabels[entry.period] : entry.rate + '% per month, simple';
      detail.textContent = (entry.mode === 'date' ? entry.startDate + ' – ' + entry.endDate + ' · ' : '') +
        duration + ' · ' + terms + ' · Principal ' + money(entry.principal) + ' · Interest ' +
        money(entry.interest) + ' · Total ' + money(entry.amount);
      item.append(detail);
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = 'Use a copy';
      copy.onclick = () => { useCopy({...entry}); status.textContent = 'Added a working copy for ' + person + '.'; };
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Delete saved entry';
      remove.onclick = () => {
        if (!confirm('Delete this saved entry for ' + person + '?')) return;
        try { localStorage.removeItem(key); } catch { status.textContent = 'Could not delete this saved entry.'; return; }
        status.textContent = 'Deleted the saved entry for ' + person + '.';
        render();
      };
      item.append(copy, remove);
      list.append(item);
    }
  }

  dialog.querySelector('button').onclick = () => dialog.close();
  name.oninput = () => name.setCustomValidity('');
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const person = name.value.trim();
    if (!person) { name.setCustomValidity('Enter a name or nickname.'); name.reportValidity(); return; }
    try {
      const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      localStorage.setItem(scopePrefix() + id, JSON.stringify({person, saved: Date.now(), entry: pending}));
    } catch { error.textContent = 'Could not save this entry. Check browser storage and try again.'; return; }
    dialog.close();
    panel.open = true;
    render();
    status.textContent = 'Saved an entry for ' + person + '.';
  };
  panel.addEventListener('toggle', () => { if (panel.open) render(); });
  window.addEventListener('storage', event => {
    if (panel.open && (!event.key || event.key.startsWith(scopePrefix()))) render();
  });
  return {
    refresh() { status.textContent = ''; if (panel.open) render(); },
    save(entry) {
      pending = {...entry};
      name.value = '';
      name.setCustomValidity('');
      error.textContent = '';
      people.replaceChildren();
      try {
        for (const person of new Set(records().map(row => row.person))) people.append(new Option(person, person));
      } catch { error.textContent = 'Browser storage is unavailable.'; }
      dialog.showModal();
      name.focus();
    }
  };
}
