'use strict';

// ===== State =====
let todos = [];
let filter = 'all';
let dragSrcIndex = null;
let dragOverIndex = null;

// ===== DOM =====
const todoInput    = document.getElementById('todoInput');
const todoList     = document.getElementById('todoList');
const emptyState   = document.getElementById('emptyState');
const footer       = document.getElementById('footer');
const itemCount    = document.getElementById('itemCount');
const clearBtn     = document.getElementById('clearBtn');
const checkAllBtn  = document.getElementById('checkAllBtn');
const themeToggle  = document.getElementById('themeToggle');
const dragIndicator = document.getElementById('dragIndicator');
const filterBtns   = document.querySelectorAll('.filter-btn');

// ===== Persistence =====
function save() {
  localStorage.setItem('todos-v1', JSON.stringify(todos));
}

function load() {
  try {
    todos = JSON.parse(localStorage.getItem('todos-v1')) || [];
  } catch {
    todos = [];
  }
}

// ===== Theme =====
function initTheme() {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(saved || (prefersDark ? 'dark' : 'light'));
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  setTheme(current === 'dark' ? 'light' : 'dark');
});

// ===== ID =====
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ===== Add Todo =====
function addTodo(text) {
  text = text.trim();
  if (!text) return;
  todos.unshift({ id: genId(), text, done: false, createdAt: Date.now() });
  save();
  render();
  // Scroll list to top
  todoList.scrollTop = 0;
}

todoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addTodo(todoInput.value);
    todoInput.value = '';
  }
  if (e.key === 'Escape') {
    todoInput.value = '';
    todoInput.blur();
  }
});

// ===== Toggle =====
function toggleTodo(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  todo.done = !todo.done;
  save();
  render();
}

// ===== Delete =====
function deleteTodo(id, el) {
  if (el) {
    el.classList.add('removing');
    el.addEventListener('animationend', () => {
      todos = todos.filter(t => t.id !== id);
      save();
      render();
    }, { once: true });
  } else {
    todos = todos.filter(t => t.id !== id);
    save();
    render();
  }
}

// ===== Edit =====
function startEdit(id, el) {
  el.contentEditable = 'true';
  el.focus();

  // Place cursor at end
  const range = document.createRange();
  const sel = window.getSelection();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);

  function finishEdit() {
    el.contentEditable = 'false';
    const newText = el.textContent.trim();
    if (newText) {
      const todo = todos.find(t => t.id === id);
      if (todo) {
        todo.text = newText;
        save();
        render();
      }
    } else {
      deleteTodo(id);
    }
    el.removeEventListener('blur', finishEdit);
  }

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
    if (e.key === 'Escape') {
      const todo = todos.find(t => t.id === id);
      if (todo) el.textContent = todo.text;
      el.blur();
    }
  });

  el.addEventListener('blur', finishEdit, { once: true });
}

// ===== Toggle All =====
checkAllBtn.addEventListener('click', () => {
  const allDone = todos.every(t => t.done);
  todos.forEach(t => t.done = !allDone);
  save();
  render();
});

// ===== Clear Completed =====
clearBtn.addEventListener('click', () => {
  todos = todos.filter(t => !t.done);
  save();
  render();
});

// ===== Filters =====
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    filterBtns.forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
});

// ===== Drag & Drop =====
function onDragStart(e, index) {
  dragSrcIndex = index;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', '');
  requestAnimationFrame(() => {
    e.currentTarget.classList.add('dragging');
  });
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  dragIndicator.classList.remove('visible');

  if (dragSrcIndex !== null && dragOverIndex !== null && dragSrcIndex !== dragOverIndex) {
    // Reorder in the *filtered* visible list, then map back to full todos
    const visible = getVisible();
    const srcTodo = visible[dragSrcIndex];
    const tgtTodo = visible[dragOverIndex];

    const srcI = todos.indexOf(srcTodo);
    const tgtI = todos.indexOf(tgtTodo);

    todos.splice(srcI, 1);
    todos.splice(tgtI, 0, srcTodo);
    save();
    render();
  }

  dragSrcIndex = null;
  dragOverIndex = null;
}

function onDragOver(e, index) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  dragOverIndex = index;

  // Show indicator line
  const item = e.currentTarget;
  const rect = item.getBoundingClientRect();
  const midY = rect.top + rect.height / 2;
  const y = e.clientY < midY ? rect.top : rect.bottom;
  dragIndicator.style.top = y + 'px';
  dragIndicator.classList.add('visible');
}

function onDrop(e) {
  e.preventDefault();
}

// ===== Get Visible Todos =====
function getVisible() {
  if (filter === 'active')    return todos.filter(t => !t.done);
  if (filter === 'completed') return todos.filter(t => t.done);
  return todos;
}

// ===== Render =====
function render() {
  const visible = getVisible();
  const activeCnt = todos.filter(t => !t.done).length;
  const hasCompleted = todos.some(t => t.done);
  const allDone = todos.length > 0 && todos.every(t => t.done);

  // Update footer
  footer.classList.toggle('hidden', todos.length === 0);

  // Update count
  itemCount.textContent = activeCnt === 0
    ? 'すべて完了'
    : `${activeCnt}件の未完了タスク`;

  // Update clear button visibility
  clearBtn.style.visibility = hasCompleted ? 'visible' : 'hidden';

  // Update check-all button state
  checkAllBtn.classList.toggle('all-done', allDone);

  // Empty state
  if (visible.length === 0) {
    emptyState.classList.add('visible');
    todoList.innerHTML = '';
    emptyState.querySelector('p').textContent =
      filter === 'active'    ? '未完了のタスクはありません' :
      filter === 'completed' ? '完了したタスクはありません' :
      'タスクがありません';
    emptyState.querySelector('span').textContent =
      filter === 'all' ? '上の入力欄からタスクを追加しましょう' :
      filter === 'active' ? 'すべてのタスクが完了しています！' :
      'タスクを完了すると、ここに表示されます';
    return;
  }

  emptyState.classList.remove('visible');

  // Diff-based render to preserve animations
  // Simple approach: rebuild list
  todoList.innerHTML = '';
  visible.forEach((todo, i) => {
    const li = document.createElement('li');
    li.className = 'todo-item';
    li.draggable = true;
    li.dataset.id = todo.id;

    // Checkbox
    const cb = document.createElement('button');
    cb.className = 'todo-checkbox' + (todo.done ? ' checked' : '');
    cb.setAttribute('aria-label', todo.done ? '未完了にする' : '完了にする');
    cb.setAttribute('aria-pressed', String(todo.done));
    cb.innerHTML = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="1.5 6 4.5 9 10.5 3"/>
    </svg>`;
    cb.addEventListener('click', () => toggleTodo(todo.id));

    // Text
    const span = document.createElement('span');
    span.className = 'todo-text' + (todo.done ? ' done' : '');
    span.textContent = todo.text;
    span.setAttribute('role', 'button');
    span.setAttribute('tabindex', '0');
    span.setAttribute('aria-label', `編集: ${todo.text}`);
    span.addEventListener('dblclick', () => startEdit(todo.id, span));
    span.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startEdit(todo.id, span);
    });

    // Delete
    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.setAttribute('aria-label', `削除: ${todo.text}`);
    del.innerHTML = `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <line x1="2" y1="2" x2="12" y2="12"/>
      <line x1="12" y1="2" x2="2" y2="12"/>
    </svg>`;
    del.addEventListener('click', () => deleteTodo(todo.id, li));

    // Drag events
    li.addEventListener('dragstart', (e) => onDragStart(e, i));
    li.addEventListener('dragend', onDragEnd);
    li.addEventListener('dragover', (e) => onDragOver(e, i));
    li.addEventListener('drop', onDrop);

    li.appendChild(cb);
    li.appendChild(span);
    li.appendChild(del);
    todoList.appendChild(li);
  });
}

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
  // Cmd/Ctrl + K → focus input
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    todoInput.focus();
    todoInput.select();
  }
});

// ===== Init =====
initTheme();
load();
render();

// Focus input on load
setTimeout(() => todoInput.focus(), 100);
