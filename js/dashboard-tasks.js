// The static list stays usable without JavaScript. User-created rows also
// appear on the project board. Preserve its extra fields on update.
(() => {
  const panel = document.querySelector('.dashboard-tasks');
  if (!panel) return;
  const list = panel.querySelector('.task-list');
  const template = list.firstElementChild.cloneNode(true);
  const form = panel.querySelector('form');
  const add = panel.querySelector('[aria-controls="task-composer"]');
  const key = 'cooladmin.dashboard-tasks.v1';
  const warning = panel.querySelector('[role="alert"]');
  const priorities = ['Low', 'Medium', 'High'];
  const count = document.getElementById('task-count');
  const seeds = Array.from(list.querySelectorAll('input'));
  let records = new Map();

  function appendTask(item) {
    const { title, priority, done, dueDate } = item;
    if (typeof title !== 'string' || !title.trim() || !priorities.includes(priority)) return;
    if (!Number.isSafeInteger(item.id) || records.has(item.id)) {
      item.id = Date.now();
      while (records.has(item.id)) item.id++;
    }
    records.set(item.id, item);
    const row = template.cloneNode(true);
    row.dataset.custom = item.id;
    const box = row.querySelector('input');
    const label = row.querySelector('label');
    const chip = row.querySelector('.priority-chip');
    box.id = 'custom-task-' + item.id;
    box.checked = done === true;
    label.htmlFor = box.id;
    label.id = box.id + '-label';
    box.setAttribute('aria-labelledby', label.id);
    label.translate = false;
    label.textContent = title;
    chip.className = 'priority-chip priority-chip--' + priority.toLowerCase();
    chip.textContent = priority;
    const link = document.createElement('a');
    const project = item.projectTask?.projectId || 'project-website';
    link.href = 'index.html?tool=projects&project=' + encodeURIComponent(project) + '&task=task-native-' + item.id;
    link.textContent = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate + ' ↗' : 'Board ↗';
    link.setAttribute('aria-label', 'Open ' + title + ' on the project board');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-task';
    remove.setAttribute('aria-label', 'Remove ' + title);
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      records.delete(item.id);
      row.remove();
      save();
      add.focus();
    });
    chip.nextElementSibling.replaceWith(link, remove);
    list.prepend(row);
  }

  function updateCount() {
    const done = list.querySelectorAll('input:checked').length;
    count.textContent = (list.childElementCount - done) + ' open · ' + done + ' completed';
  }

  function save() {
    updateCount();
    const defaults = {};
    const custom = [];
    for (const row of list.children) {
      const box = row.querySelector('input');
      if (row.hasAttribute('data-custom')) {
        custom.push({ ...records.get(Number(row.dataset.custom)), done: box.checked });
      } else {
        defaults[box.id] = box.checked;
      }
    }
    try {
      localStorage.setItem(key, JSON.stringify({ defaults, custom }));
      warning.hidden = true;
    } catch {
      warning.hidden = false;
    }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      records = new Map();
      list.querySelectorAll('[data-custom]').forEach(row => row.remove());
      for (const box of seeds) {
        const value = saved?.defaults?.[box.id];
        box.checked = typeof value === 'boolean' ? value : box.defaultChecked;
      }
      if (Array.isArray(saved?.custom)) {
        let migrate = false;
        for (const item of saved.custom.reverse()) {
          if (!item) continue;
          const oldId = item.id;
          appendTask(item);
          if (item.id !== oldId) migrate = true;
        }
        if (migrate) save();
      }
    } catch {
      warning.hidden = false;
    }
    updateCount();
  }
  load();
  window.addEventListener('storage', event => { if (!event.key || event.key === key) load(); });
  window.addEventListener('pageshow', event => { if (event.persisted) load(); });
  list.addEventListener('change', save);

  function toggleComposer() {
    form.hidden = !form.hidden;
    add.setAttribute('aria-expanded', String(!form.hidden));
    (form.hidden ? add : form.elements.title).focus();
  }
  add.addEventListener('click', toggleComposer);
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape') toggleComposer();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const title = form.elements.title.value.trim();
    if (!title) {
      form.elements.title.value = '';
      form.reportValidity();
      return;
    }
    appendTask({ title, priority: form.elements.priority.value, dueDate: form.elements.dueDate.value });
    save();
    form.reset();
    toggleComposer();
  });
})();
