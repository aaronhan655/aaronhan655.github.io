(() => {
  const moments = [...document.querySelectorAll('.moment')];
  const tracker = document.querySelector('.term-tracker');
  const project = document.querySelector('.tracker-project');
  const lens = document.querySelector('.tracker-lens');
  const count = document.querySelector('.tracker-dial b');
  const ring = document.querySelector('.tracker-dial span');
  const calendar = document.querySelector('.calendar');
  if (!moments.length || !tracker) return;

  const activate = (item) => {
    moments.forEach((moment) => moment.classList.toggle('is-active', moment === item));
    const step = Number(item.dataset.step);
    project.textContent = item.dataset.project;
    lens.textContent = item.dataset.lens;
    count.textContent = String(step).padStart(2, '0');
    ring.style.setProperty('--rotation', `${step * 40}deg`);
    if (calendar) calendar.style.transform = `rotate(${step * 3}deg)`;
    tracker.classList.add('is-visible');
  };

  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (visible) activate(visible.target);
  }, { threshold: [0.35, 0.55, 0.75] });

  moments.forEach((moment) => observer.observe(moment));
  const intro = document.querySelector('.term-intro');
  const outro = document.querySelector('.term-outro');
  const edgeObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting && entry.intersectionRatio > .5) tracker.classList.remove('is-visible');
  }), { threshold: [.5] });
  if (intro) edgeObserver.observe(intro);
  if (outro) edgeObserver.observe(outro);
})();
