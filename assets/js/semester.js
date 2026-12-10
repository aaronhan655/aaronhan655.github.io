(() => {
  const studies = [...document.querySelectorAll('[data-study]')];
  const wheels = [...document.querySelectorAll('[data-wheel]')];
  if (!studies.length || !wheels.length) return;

  const calendar = document.querySelector('#calendar');
  const image = document.querySelector('[data-image]');
  const originals = document.querySelectorAll('[data-original]');
  const count = document.querySelector('[data-count]');
  const title = document.querySelector('[data-entry-title]');
  const selection = document.querySelector('[data-selection]');
  const reflection = document.querySelector('[data-reflection]:not([data-study])');
  const captions = new Map(studies.map((study) => [
    study, study.querySelector('[data-caption]').textContent.trim()
  ]));
  const uniqueBy = (items, key) => items.filter((item, index) =>
    items.findIndex((candidate) => candidate.dataset[key] === item.dataset[key]) === index
  );
  const wrap = (index, length) => (index + length) % length;
  const number = (value) => String(value).padStart(2, '0');
  const stateFromUrl = () => studies.find((study) => location.hash === '#study-' + study.id);
  let current = stateFromUrl() || studies[0];

  function optionsFor(type) {
    if (type === 'project') return uniqueBy(studies, 'project');
    const inProject = studies.filter((item) => item.dataset.project === current.dataset.project);
    if (type === 'lens') return uniqueBy(inProject, 'lens');
    return inProject.filter((item) => item.dataset.lens === current.dataset.lens);
  }

  function labelFor(type, item) {
    if (type === 'entry') return number(item.dataset.entry) + ' · ' + captions.get(item);
    return item.dataset[type + 'Name'];
  }

  function renderWheel(wheel) {
    const type = wheel.dataset.wheel;
    const items = optionsFor(type);
    const active = items.findIndex((item) => item.dataset[type] === current.dataset[type]);
    const offsets = items.length === 2 ? [0, 1] : items.length >= 5 ? [-2, -1, 0, 1, 2] : [-1, 0, 1];
    const retainedFocus = wheel.contains(document.activeElement);
    wheel.replaceChildren(...offsets.map((offset) => {
      const item = items[wrap(active + offset, items.length)];
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = labelFor(type, item);
      button.dataset.target = item.id;
      button.style.setProperty('--offset', offset);
      button.style.setProperty('--distance', Math.abs(offset));
      button.setAttribute('aria-pressed', String(offset === 0));
      if (offset === 0) button.dataset.center = '';
      return button;
    }));
    if (retainedFocus) wheel.querySelector('[data-center]').focus({ preventScroll: true });
  }

  function select(study, historyMode) {
    if (study !== current) current.removeAttribute('aria-current');
    current = study;
    current.setAttribute('aria-current', 'true');
    image.src = study.href;
    image.alt = captions.get(study);
    originals.forEach((link) => { link.href = study.href; });
    count.textContent = number(studies.indexOf(study) + 1) + ' / ' + number(studies.length);
    selection.textContent = study.dataset.projectName + ' / ' + study.dataset.lensName;
    title.textContent = captions.get(study);
    reflection.href = '#' + study.dataset.reflection;
    wheels.forEach(renderWheel);
    const hash = '#study-' + study.id;
    if (historyMode && location.hash !== hash) history[historyMode + 'State'](null, '', hash);
  }

  function turn(wheel, direction) {
    const type = wheel.dataset.wheel;
    const items = optionsFor(type);
    const position = items.findIndex((item) => item.dataset[type] === current.dataset[type]);
    select(items[wrap(position + direction, items.length)], 'replace');
  }

  wheels.forEach((wheel) => {
    let accumulated = 0;
    let lastEvent = 0;
    let lastTurn = -Infinity;

    wheel.addEventListener('wheel', (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      const time = performance.now();
      if (time - lastEvent > 160) accumulated = 0;
      lastEvent = time;
      if (time - lastTurn < 220) return;
      accumulated += event.deltaMode === 0 ? event.deltaY : Math.sign(event.deltaY) * 40;
      if (Math.abs(accumulated) < 32) return;
      turn(wheel, Math.sign(accumulated));
      accumulated = 0;
      lastTurn = time;
    }, { passive: false });

    wheel.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-target]');
      if (!button || button.hasAttribute('data-center')) return;
      select(document.getElementById(button.dataset.target), 'push');
    });

    wheel.addEventListener('keydown', (event) => {
      const direction = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      turn(wheel, direction);
    });
  });

  studies.forEach((study) => study.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(study, 'push');
    calendar.scrollIntoView();
    document.querySelector('[data-wheel="entry"] [data-center]').focus({ preventScroll: true });
  }));

  document.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const position = studies.indexOf(current);
      select(studies[wrap(position + Number(button.dataset.step), studies.length)], 'push');
    });
  });

  window.addEventListener('hashchange', () => {
    const study = stateFromUrl();
    if (study) {
      select(study);
      calendar.scrollIntoView();
    } else if (!location.hash) {
      select(studies[0]);
    }
  });
  select(current);
  document.querySelectorAll('.wheel-bank, .calendar-reading, .viewer').forEach((panel) => {
    panel.hidden = false;
  });
  document.documentElement.classList.add('calendar-ready');
})();
