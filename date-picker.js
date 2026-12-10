function daysInMonth(year, month) {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parseInputDate(value) {
  const normalized = value.replace(/^(\d{2})(\d{2})(\d{4})$/, '$1/$2/$3');
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(normalized);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  if (!year || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month - 1, day);
  return date;
}

function toInputValue(date) {
  return [date.getDate(), date.getMonth() + 1, date.getFullYear()]
    .map((value, index) => String(value).padStart(index === 2 ? 4 : 2, '0')).join('/');
}

document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.createElement('dialog');
  dialog.className = 'wheel-dialog';
  dialog.setAttribute('aria-labelledby', 'wheel-title');
  dialog.innerHTML = '<h2 id="wheel-title"></h2><div class="wheel-labels"><span>Day</span><span>Month</span><span>Year</span></div>' +
    '<div class="wheel-tracks"></div><div class="wheel-actions"><button type="button">Cancel</button><button type="button">Done</button></div>';
  document.body.append(dialog);
  const tracks = dialog.querySelector('.wheel-tracks');
  const [cancel, done] = dialog.querySelectorAll('button');
  const rowHeight = 40;
  const wheels = {};
  let activeInput, maximum;

  function updateLimits() {
    const year = wheels.Year.value;
    const cappedYear = maximum && year === maximum.getFullYear();
    wheels.Month.setLimit(cappedYear ? maximum.getMonth() + 1 : 12);
    const month = wheels.Month.value;
    const cappedMonth = cappedYear && month === maximum.getMonth() + 1;
    wheels.Day.setLimit(cappedMonth ? maximum.getDate() : daysInMonth(year, month));
  }

  for (const name of ['Day', 'Month', 'Year']) {
    const track = document.createElement('div');
    track.tabIndex = 0;
    track.className = 'wheel-track';
    track.setAttribute('role', 'spinbutton');
    track.setAttribute('aria-label', name);
    track.setAttribute('aria-valuemin', '1');
    const list = document.createElement('div');
    list.className = 'wheel-list';
    track.append(list);
    tracks.append(track);
    let limit = 0;
    let selected = 1;
    let timer;

    function draw() {
      // Render only nearby rows, so the four-digit year range stays lightweight.
      const items = document.createDocumentFragment();
      for (let n = Math.max(1, selected - 5); n <= Math.min(limit, selected + 5); n++) {
        const row = document.createElement('div');
        row.className = 'wheel-option' + (n === selected ? ' selected' : '');
        row.style.top = (n + 1) * rowHeight + 'px';
        row.dataset.value = n;
        row.textContent = String(n).padStart(name === 'Year' ? 4 : 2, '0');
        items.append(row);
      }
      list.replaceChildren(items);
      track.setAttribute('aria-valuenow', selected);
    }
    function go(value, smooth = false) {
      clearTimeout(timer);
      const target = Math.max(1, Math.min(limit, value));
      const animate = smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({top: (target - 1) * rowHeight, behavior: animate ? 'smooth' : 'instant'});
      if (!animate) {
        selected = target;
        draw();
      }
    }
    wheels[name] = {
      get value() { return selected; },
      go,
      setLimit(max) {
        if (limit === max) return;
        limit = max;
        list.style.height = (max + 4) * rowHeight + 'px';
        track.setAttribute('aria-valuemax', max);
        go(Math.min(selected, max));
      }
    };
    track.addEventListener('scroll', () => {
      if (!dialog.open) return;
      const next = Math.max(1, Math.min(limit, 1 + Math.round(track.scrollTop / rowHeight)));
      if (next !== selected) {
        selected = next;
        draw();
        if (name !== 'Day') updateLimits();
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (dialog.open && Math.abs(track.scrollTop - (selected - 1) * rowHeight) > 0.5) go(selected, true);
      }, 120);
    });
    track.addEventListener('click', event => {
      if (event.target.dataset.value) go(Number(event.target.dataset.value), true);
    });
    track.addEventListener('keydown', event => {
      const targets = {ArrowUp: selected - 1, ArrowDown: selected + 1, PageUp: selected - 10,
        PageDown: selected + 10, Home: 1, End: limit};
      if (!(event.key in targets)) return;
      event.preventDefault();
      go(targets[event.key]);
      updateLimits();
    });
  }

  for (const input of document.querySelectorAll('.wheel-date')) {
    const label = input.labels[0].textContent.trim();
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'wheel-trigger';
    trigger.textContent = 'Pick';
    trigger.setAttribute('aria-label', 'Pick ' + label);
    trigger.setAttribute('aria-haspopup', 'dialog');
    input.after(trigger);
    input.addEventListener('change', () => {
      const date = parseInputDate(input.value);
      if (date) input.value = toInputValue(date);
      if (input.value && !date) {
        input.setCustomValidity('Enter a valid date in DD/MM/YYYY format.');
        input.reportValidity();
        input.setCustomValidity('');
      }
    });
    trigger.addEventListener('click', () => {
      activeInput = input;
      maximum = input.id === 'inp-start-date' ? new Date() : null;
      let date = parseInputDate(input.value) || new Date();
      if (maximum && date > maximum) date = maximum;
      dialog.querySelector('h2').textContent = label;
      dialog.showModal();
      wheels.Year.setLimit(maximum ? maximum.getFullYear() : 9999);
      wheels.Year.go(date.getFullYear());
      updateLimits();
      wheels.Month.go(date.getMonth() + 1);
      updateLimits();
      wheels.Day.go(date.getDate());
      tracks.firstElementChild.focus({preventScroll: true});
    });
  }
  cancel.onclick = () => dialog.close();
  done.onclick = () => {
    const parts = [wheels.Day.value, wheels.Month.value, wheels.Year.value];
    activeInput.value = parts.map((n, i) => String(n).padStart(i === 2 ? 4 : 2, '0')).join('/');
    activeInput.dispatchEvent(new Event('change', {bubbles: true}));
    dialog.close();
  };
});
