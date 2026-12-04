'use strict';

const LS_LIST_KEY = 'readingList.items';
const LS_FILTER_KEY = 'readingList.filter';
const SS_DRAFT_KEY = 'readingList.draft';

const FILTERS = ['all', 'unread', 'read'];
const STATUSES = ['unread', 'read'];

let items = [];          // массив записей: { id, title, status }
let currentFilter = 'all';

const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty-message');
const warningEl = document.getElementById('storage-warning');
const inputErrorEl = document.getElementById('input-error');
const addFormEl = document.getElementById('add-form');
const titleInputEl = document.getElementById('title-input');
const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showWarning(message) {
  warningEl.textContent = message;
  warningEl.hidden = false;
}

function hideWarning() {
  warningEl.hidden = true;
  warningEl.textContent = '';
}

function showInputError(message) {
  inputErrorEl.textContent = message;
  inputErrorEl.hidden = false;
  titleInputEl.classList.add('is-invalid');
}

function hideInputError() {
  inputErrorEl.hidden = true;
  inputErrorEl.textContent = '';
  titleInputEl.classList.remove('is-invalid');
}

function isValidItem(item) {
  return (
    item !== null &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.title === 'string' &&
    item.title.trim().length > 0 &&
    STATUSES.includes(item.status)
  );
}

function isValidItemsArray(value) {
  if (!Array.isArray(value) || !value.every(isValidItem)) {
    return false;
  }

  const ids = new Set(value.map((item) => item.id));
  return ids.size === value.length;
}

function removeCorruptedItems() {
  try {
    localStorage.removeItem(LS_LIST_KEY);
  } catch (error) {
    console.error('Ошибка удаления поврежденных данных из localStorage:', error);
  }
}

function loadItems() {
  let raw;
  try {
    raw = localStorage.getItem(LS_LIST_KEY);
  } catch (error) {
    // Чтение запрещено (например, приватный режим или блокировка)
    console.error('Ошибка чтения localStorage:', error);
    showWarning(
      'Не удалось прочитать сохранённый список. Работа продолжается в памяти, ' +
        'изменения могут не сохраниться.'
    );
    return [];
  }

  if (raw === null) {
    return []; // сохранённых данных нет — пустой список
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.error('Повреждённый JSON в localStorage:', error);
    removeCorruptedItems();
    showWarning(
      'Сохранённый список повреждён (некорректный JSON). ' +
        'Открыт пустой список, предыдущие данные не восстановлены.'
    );
    return [];
  }

  if (!isValidItemsArray(parsed)) {
    console.warn('Некорректная структура списка в localStorage:', parsed);
    removeCorruptedItems();
    showWarning(
      'Сохранённый список повреждён (неверная структура данных). ' +
        'Открыт пустой список, предыдущие данные не восстановлены.'
    );
    return [];
  }

  return parsed;
}

function saveItems() {
  try {
    localStorage.setItem(LS_LIST_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('Ошибка записи списка в localStorage:', error);
    showWarning(
      'Не удалось сохранить список (хранилище недоступно или переполнено). ' +
        'Приложение продолжает работать с данными в памяти.'
    );
  }
}

function loadFilter() {
  let raw;
  try {
    raw = localStorage.getItem(LS_FILTER_KEY);
  } catch (error) {
    console.error('Ошибка чтения фильтра из localStorage:', error);
    return 'all';
  }

  if (raw === null) {
    return 'all';
  }

  if (!FILTERS.includes(raw)) {
    console.warn('Некорректное значение фильтра в localStorage:', raw);
    return 'all';
  }

  return raw;
}

function saveFilter() {
  try {
    localStorage.setItem(LS_FILTER_KEY, currentFilter);
  } catch (error) {
    console.error('Ошибка записи фильтра в localStorage:', error);
    showWarning(
      'Не удалось сохранить выбранный фильтр. Приложение продолжает работать.'
    );
  }
}

function saveDraft(value) {
  try {
    if (value === '') {
      sessionStorage.removeItem(SS_DRAFT_KEY);
    } else {
      sessionStorage.setItem(SS_DRAFT_KEY, value);
    }
  } catch (error) {
    console.error('Ошибка записи черновика в sessionStorage:', error);
  }
}

function restoreDraft() {
  let draft;
  try {
    draft = sessionStorage.getItem(SS_DRAFT_KEY);
  } catch (error) {
    console.error('Ошибка чтения черновика из sessionStorage:', error);
    return;
  }

  if (typeof draft === 'string' && draft.length > 0) {
    titleInputEl.value = draft;
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(SS_DRAFT_KEY);
  } catch (error) {
    console.error('Ошибка удаления черновика из sessionStorage:', error);
  }
}

function getVisibleItems() {
  if (currentFilter === 'unread') {
    return items.filter((item) => item.status === 'unread');
  }
  if (currentFilter === 'read') {
    return items.filter((item) => item.status === 'read');
  }
  return items;
}

function getEmptyMessage() {
  if (currentFilter === 'unread') {
    return 'В списке «К прочтению» пока нет записей.';
  }
  if (currentFilter === 'read') {
    return 'В списке «Прочитано» пока нет записей.';
  }
  return 'Список пуст. Добавьте первую запись.';
}

function renderFilterButtons() {
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function renderList() {
  const visible = getVisibleItems();

  listEl.replaceChildren();

  for (const item of visible) {
    const li = document.createElement('li');
    li.className = 'item' + (item.status === 'read' ? ' item--read' : '');
    li.dataset.id = item.id;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'item__title';
    titleSpan.textContent = item.title;
    li.append(titleSpan);

    const statusSpan = document.createElement('span');
    statusSpan.className =
      'item__status ' +
      (item.status === 'read'
        ? 'item__status--read'
        : 'item__status--unread');
    statusSpan.textContent = item.status === 'read' ? 'Прочитано' : 'К прочтению';
    li.append(statusSpan);

    const actions = document.createElement('div');
    actions.className = 'item__actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'icon-btn';
    toggleBtn.dataset.action = 'toggle';
    toggleBtn.textContent = item.status === 'read' ? 'Вернуть' : 'Прочитано';
    toggleBtn.setAttribute(
      'aria-label',
      item.status === 'read'
        ? `Отметить «${item.title}» как непрочитанное`
        : `Отметить «${item.title}» как прочитанное`
    );
    actions.append(toggleBtn);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'icon-btn icon-btn--danger';
    deleteBtn.dataset.action = 'delete';
    deleteBtn.textContent = 'Удалить';
    deleteBtn.setAttribute('aria-label', `Удалить «${item.title}»`);
    actions.append(deleteBtn);

    li.append(actions);
    listEl.append(li);
  }

  if (visible.length === 0) {
    emptyEl.textContent = getEmptyMessage();
    emptyEl.hidden = false;
  } else {
    emptyEl.hidden = true;
  }
}

function render() {
  renderFilterButtons();
  renderList();
}

function addItem(rawTitle) {
  const title = rawTitle.trim();

  if (title === '') {
    showInputError('Название не может быть пустым.');
    return false;
  }

  items.push({
    id: createId(),
    title,
    status: 'unread',
  });

  hideInputError();
  saveItems();
  render();

  titleInputEl.value = '';
  clearDraft();
  titleInputEl.focus();
  return true;
}

function toggleItem(id) {
  const item = items.find((it) => it.id === id);
  if (!item) return;

  item.status = item.status === 'read' ? 'unread' : 'read';
  saveItems();
  render();
}

function deleteItem(id) {
  items = items.filter((it) => it.id !== id);
  saveItems();
  render();
}

addFormEl.addEventListener('submit', (event) => {
  event.preventDefault();
  addItem(titleInputEl.value);
});

titleInputEl.addEventListener('input', () => {
  hideInputError();
  saveDraft(titleInputEl.value);
});


listEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const li = button.closest('.item');
  if (!li) return;

  const id = li.dataset.id;
  const action = button.dataset.action;

  if (action === 'toggle') {
    toggleItem(id);
  } else if (action === 'delete') {
    deleteItem(id);
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    if (!FILTERS.includes(filter) || filter === currentFilter) return;

    currentFilter = filter;
    saveFilter();
    render();
  });
});


function init() {
  items = loadItems();
  currentFilter = loadFilter();

  restoreDraft();
  render();
}

document.addEventListener('DOMContentLoaded', init);