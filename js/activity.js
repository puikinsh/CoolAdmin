// The same activity identifiers drive the header and the full history.
(() => {
  const panel = document.querySelector('.notifi-dropdown');
  if (!panel) return;
  const key = 'cooladmin.activity.v1';
  const recent = [...panel.querySelectorAll('[data-activity]')];
  const rows = [...document.querySelectorAll('.notif-list > li')];
  const filters = [...document.querySelectorAll('.notif-filter')];
  const badge = panel.previousElementSibling;
  const clear = document.querySelectorAll('[data-read-all]');
  const restore = document.querySelector('[data-restore]');
  const empty = document.querySelector('[data-no-activity]');
  const initial = recent.map(item => item.dataset.activity);
  let group = 'all';
  let read = new Set();
  let dismissed = new Set();

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      read = new Set(Array.isArray(data?.read) ? data.read : []);
      dismissed = new Set(Array.isArray(data?.dismissed) ? data.dismissed : []);
    } catch { /* Persist when the browser permits storage. */ }
    render();
  }

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ read: [...read], dismissed: [...dismissed] }));
    } catch {
      window.toast?.warning('Changes will only last until reload.');
    }
    render();
  }

  function render() {
    const unread = initial.filter(id => !read.has(id) && !dismissed.has(id));
    badge.textContent = unread.length;
    badge.hidden = !unread.length;
    panel.querySelector('p').textContent = unread.length ? unread.length + ' unread' : 'All caught up';
    clear.forEach(button => { button.disabled = !unread.length; });
    recent.forEach(link => {
      link.hidden = dismissed.has(link.dataset.activity);
      link.classList.toggle('is-unread', unread.includes(link.dataset.activity));
    });
    if (!rows.length) return;
    let visible = 0;
    for (const row of rows) {
      const id = row.dataset.activity;
      row.hidden = dismissed.has(id) || (group !== 'all' && group !== row.dataset.category);
      row.classList.toggle('is-unread', unread.includes(id));
      if (!row.hidden) visible++;
    }
    for (const filter of filters) {
      const category = filter.dataset.category;
      filter.classList.toggle('is-active', group === category);
      filter.setAttribute('aria-pressed', String(group === category));
      filter.querySelector('span').textContent = rows.filter(row =>
        !dismissed.has(row.dataset.activity) && (category === 'all' || row.dataset.category === category)
      ).length;
    }
    document.querySelectorAll('.notif-day').forEach(day => {
      day.hidden = !day.querySelector('li:not([hidden])');
    });
    empty.hidden = visible > 0;
    restore.hidden = dismissed.size === 0;
  }
  clear.forEach(button => button.addEventListener('click', () => {
    read = new Set(initial);
    save();
  }));
  recent.forEach(link => link.addEventListener('click', () => {
    read.add(link.dataset.activity);
    save();
  }));
  restore?.addEventListener('click', () => {
    dismissed.clear();
    save();
    filters.find(button => button.dataset.category === group)?.focus();
  });
  filters.forEach(button => button.addEventListener('click', () => {
    group = button.dataset.category;
    render();
  }));
  rows.forEach(row => {
    const id = row.dataset.activity;
    const dismiss = row.querySelector('.notif-list__close');
    dismiss.setAttribute('aria-label', 'Dismiss ' + row.querySelector('.notif-list__text').textContent.slice(0, 40));
    dismiss.addEventListener('click', () => {
      dismissed.add(id);
      save();
      (rows.find(other => !other.hidden)?.querySelector('a') || restore).focus();
    });
    row.querySelector('a').addEventListener('click', () => {
      read.add(id);
      save();
    });
  });
  window.addEventListener('storage', event => { if (!event.key || event.key === key) load(); });
  window.addEventListener('pageshow', event => { if (event.persisted) load(); });
  load();
})();

// Preferences and profile details are browser-local demo data. Only explicitly
// allowlisted fields are persisted. Never store the security tab's inputs.
(() => {
  const key = 'cooladmin.profile.v1';
  const form = document.querySelector('[data-demo-profile]');
  const names = ['first-name', 'last-name', 'email', 'role', 'bio', 'timezone'];
  const preferences = [...document.querySelectorAll('.notif-row input')];
  const select = document.getElementById('lang');
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {};
  } catch { /* The form still works without storage. */ }
  function showProfile() {
    const fullName = [saved['first-name'], saved['last-name']].filter(Boolean).join(' ');
    if (fullName) document.querySelectorAll('.js-acc-btn, .account-dropdown .name a').forEach(el => { el.textContent = fullName; });
    const email = document.querySelector('.account-dropdown .email');
    if (email && saved.email) email.textContent = saved.email;
  }
  showProfile();
  if (!form) return;
  let language = document.documentElement.lang;
  select.value = language;
  window.addEventListener('legacychange', ({ detail }) => {
    if (language === detail.lang) return;
    language = detail.lang;
    select.value = language;
  });
  for (const id of names) {
    if (typeof saved[id] === 'string') document.getElementById(id).value = saved[id];
  }
  preferences.forEach((input, index) => {
    input.setAttribute('aria-label', input.closest('.notif-row').querySelector('.notif-row__title').textContent);
    if (typeof saved.preferences?.[index] === 'boolean') input.checked = saved.preferences[index];
  });
  const tabs = [...document.querySelectorAll('[data-bs-toggle="tab"]')];
  function activateHash() {
    const tab = tabs.find(item => item.dataset.bsTarget === location.hash);
    if (tab) bootstrap.Tab.getOrCreateInstance(tab).show();
  }
  activateHash();
  window.addEventListener('hashchange', activateHash);
  document.querySelector('[data-save-profile]').addEventListener('click', () => {
    if (!form.checkValidity()) bootstrap.Tab.getOrCreateInstance(tabs[0]).show();
    form.requestSubmit();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    saved = Object.fromEntries(names.map(id => [id, document.getElementById(id).value.trim()]));
    saved.preferences = preferences.map(input => input.checked);
    showProfile();
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      window.legacyPreferences.setLanguage(select.value);
      window.toast?.success('Demo profile and preferences saved on this browser.');
    } catch {
      window.toast?.warning('Changes will only last until reload.');
    }
  });
})();
