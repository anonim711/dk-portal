const STORAGE_KEYS = {
  users: 'portal_users_v1',
  session: 'portal_session_v1',
  customPosts: 'portal_custom_posts_v1'
};

const tabs = document.querySelectorAll('.nav-tab');
const sections = document.querySelectorAll('.view-section');
const themeToggle = document.getElementById('themeToggle');
const searchToggle = document.getElementById('searchToggle');
const searchPanel = document.getElementById('searchPanel');
const quickSearchInput = document.getElementById('quickSearchInput');
const closeSearchBtn = document.getElementById('closeSearchBtn');

const authModal = document.getElementById('authModal');
const authOpenBtn = document.getElementById('authOpenBtn');
const authCloseBtn = document.getElementById('authCloseBtn');
const tabLoginBtn = document.getElementById('tabLoginBtn');
const tabRegisterBtn = document.getElementById('tabRegisterBtn');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authFormsView = document.getElementById('authFormsView');
const loggedInView = document.getElementById('loggedInView');
const currentUserLabel = document.getElementById('currentUserLabel');
const currentUserRole = document.getElementById('currentUserRole');
const logoutBtn = document.getElementById('logoutBtn');
const quickPostForm = document.getElementById('quickPostForm');
const postSectionSelect = document.getElementById('postSection');
const sectionFieldBlocks = document.querySelectorAll('.section-fields');
const sideBannersContainer = document.getElementById('sideBannersContainer');
const authError = document.getElementById('authError');
const regError = document.getElementById('regError');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getUsers() {
  const saved = localStorage.getItem(STORAGE_KEYS.users);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (_) {}
  }
  const initial = Array.isArray(SITE_DATA.demoUsers) ? SITE_DATA.demoUsers : [];
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(initial));
  return initial;
}

function setUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function getSession() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || 'null');
  } catch (_) {
    return null;
  }
}

function setSession(user) {
  if (user) {
    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEYS.session);
  }
  updateAuthUI();
}

function getCustomPosts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.customPosts) || '{}');
  } catch (_) {
    return {};
  }
}

function saveCustomContent(updater) {
  const current = getCustomPosts();
  const next = updater(current);
  localStorage.setItem(STORAGE_KEYS.customPosts, JSON.stringify(next));
}

function syncSectionFields() {
  const selected = postSectionSelect.value;
  const requiredIds = new Set([
    'newsTitle',
    'newsText',
    'aboutSummary',
    'posterTitle',
    'posterDesc',
    'docTitle',
    'archTitle',
    'structHead'
  ]);

  sectionFieldBlocks.forEach((block) => {
    const isMatch = block.dataset.section === selected;
    block.style.display = isMatch ? 'block' : 'none';
    block.querySelectorAll('input, textarea').forEach((el) => {
      el.required = isMatch && requiredIds.has(el.id);
    });
  });
}

postSectionSelect.addEventListener('change', syncSectionFields);
syncSectionFields();

function updateAuthUI() {
  const session = getSession();
  if (session) {
    const isAdmin = session.role === 'admin';
    authOpenBtn.textContent = session.name || session.login;
    loggedInView.style.display = 'block';
    authFormsView.style.display = 'none';
    currentUserLabel.textContent = session.name || session.login;
    currentUserRole.textContent = isAdmin ? 'администратор' : 'пользователь';
    quickPostForm.style.display = isAdmin ? 'flex' : 'none';
    if (isAdmin) syncSectionFields();
  } else {
    authOpenBtn.textContent = 'Войти';
    loggedInView.style.display = 'none';
    authFormsView.style.display = 'block';
  }
}

function openAuthModal() {
  authError.textContent = '';
  regError.textContent = '';
  updateAuthUI();
  authModal.classList.add('open');
  authModal.setAttribute('aria-hidden', 'false');
}

function closeAuthModal() {
  authModal.classList.remove('open');
  authModal.setAttribute('aria-hidden', 'true');
}

authOpenBtn.addEventListener('click', openAuthModal);
authCloseBtn.addEventListener('click', closeAuthModal);

authModal.addEventListener('click', (e) => {
  if (e.target === authModal) closeAuthModal();
});

tabLoginBtn.addEventListener('click', () => {
  tabLoginBtn.classList.add('active');
  tabRegisterBtn.classList.remove('active');
  loginForm.style.display = 'flex';
  registerForm.style.display = 'none';
  authError.textContent = '';
});

tabRegisterBtn.addEventListener('click', () => {
  tabRegisterBtn.classList.add('active');
  tabLoginBtn.classList.remove('active');
  registerForm.style.display = 'flex';
  loginForm.style.display = 'none';
  regError.textContent = '';
});

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const login = document.getElementById('loginInput').value.trim();
  const password = document.getElementById('loginPassword').value;
  const users = getUsers();
  const found = users.find((u) => u.login.toLowerCase() === login.toLowerCase() && u.password === password);

  if (!found) {
    authError.textContent = 'Неверный логин или пароль';
    return;
  }

  setSession({ name: found.name, login: found.login, role: found.role || 'user' });
  loginForm.reset();
  closeAuthModal();
});

registerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const login = document.getElementById('regLogin').value.trim();
  const password = document.getElementById('regPassword').value;
  const users = getUsers();

  if (users.some((u) => u.login.toLowerCase() === login.toLowerCase())) {
    regError.textContent = 'Логин уже занят';
    return;
  }

  const newUser = { name, login, password, role: 'user' };
  users.push(newUser);
  setUsers(users);
  setSession({ name: newUser.name, login: newUser.login, role: newUser.role });
  registerForm.reset();
  closeAuthModal();
});

logoutBtn.addEventListener('click', () => {
  setSession(null);
});

quickPostForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const session = getSession();
  if (!session || session.role !== 'admin') return;

  const section = postSectionSelect.value;
  const today = new Date().toLocaleDateString('ru-RU');

  if (section === 'news') {
    const title = document.getElementById('newsTitle').value.trim();
    const text = document.getElementById('newsText').value.trim();
    if (!title || !text) return;
    saveCustomContent((d) => ({
      ...d,
      news: [{ title, date: today, text }, ...(d.news || [])]
    }));
    switchTab('home');
  } else if (section === 'about') {
    const summary = document.getElementById('aboutSummary').value.trim();
    const highlights = document
      .getElementById('aboutHighlights')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!summary) return;
    saveCustomContent((d) => ({
      ...d,
      about: { summary, highlights }
    }));
    switchTab('about');
  } else if (section === 'posters') {
    const title = document.getElementById('posterTitle').value.trim();
    const meta = document.getElementById('posterMeta').value.trim();
    const description = document.getElementById('posterDesc').value.trim();
    if (!title || !description) return;
    saveCustomContent((d) => ({
      ...d,
      posters: [{ title, date: meta || today, description }, ...(d.posters || [])]
    }));
    switchTab('poster');
  } else if (section === 'documents') {
    const title = document.getElementById('docTitle').value.trim();
    const meta = document.getElementById('docMeta').value.trim();
    const url = document.getElementById('docUrl').value.trim() || '#';
    if (!title) return;
    saveCustomContent((d) => ({
      ...d,
      documents: [{ title, date: meta, url }, ...(d.documents || [])]
    }));
    switchTab('documents');
  } else if (section === 'archives') {
    const year = document.getElementById('archYear').value.trim();
    const title = document.getElementById('archTitle').value.trim();
    const summary = document.getElementById('archSummary').value.trim();
    if (!title) return;
    saveCustomContent((d) => ({
      ...d,
      archives: [{ year, title, summary }, ...(d.archives || [])]
    }));
    switchTab('archives');
  } else if (section === 'structure') {
    const department = document.getElementById('structDept').value.trim();
    const head = document.getElementById('structHead').value.trim();
    const role = document.getElementById('structRole').value.trim();
    const schedule = document.getElementById('structSchedule').value.trim();
    if (!head) return;
    saveCustomContent((d) => ({
      ...d,
      structure: [{ department, head, role, schedule }, ...(d.structure || [])]
    }));
    switchTab('structure');
  } else if (section === 'contacts') {
    const prev = getCustomPosts().contacts || {};
    const contacts = {
      address: document.getElementById('contactAddress').value.trim() || prev.address || '',
      phone: document.getElementById('contactPhone').value.trim() || prev.phone || '',
      email: document.getElementById('contactEmail').value.trim() || prev.email || '',
      schedule: document.getElementById('contactSchedule').value.trim() || prev.schedule || ''
    };
    saveCustomContent((d) => ({ ...d, contacts }));
    switchTab('contacts');
  } else if (section === 'ads') {
    const idx = Number(document.getElementById('adSlot').value) === 1 ? 1 : 0;
    const title = document.getElementById('adTitle').value.trim();
    const text = document.getElementById('adText').value.trim();
    const url = document.getElementById('adUrl').value.trim();
    if (!title && !text) return;
    saveCustomContent((d) => {
      const ads = Array.isArray(d.ads) ? [...d.ads] : [{}, {}];
      ads[idx] = { title, text, url };
      return { ...d, ads };
    });
  }

  quickPostForm.reset();
  syncSectionFields();
  initPortal();
  closeAuthModal();
});

function renderSideBanners(customAds = []) {
  if (!sideBannersContainer) return;
  const defaults = [
    { tag: 'Реклама 1'},
    { tag: 'Реклама 2'}
  ];

  sideBannersContainer.innerHTML = defaults.map((def, i) => {
    const item = customAds[i] || {};
    const title = item.title || def.title;
    const text = item.text || def.text;
    const hasUrl = Boolean(item.url && item.url.trim());
    const content = `
      <span class="ad-slot-tag">${escapeHtml(def.tag)}</span>
      <div class="ad-slot-title">${escapeHtml(title)}</div>
      <p class="ad-slot-text">${escapeHtml(text)}</p>
    `;
    if (hasUrl) {
      return `<a class="ad-slot ad-slot-link" href="${escapeHtml(item.url.trim())}" target="_blank" rel="noopener">${content}</a>`;
    }
    return `<div class="ad-slot">${content}</div>`;
  }).join('');
}

function switchTab(tabId) {
  tabs.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  sections.forEach((sec) => {
    sec.classList.toggle('active', sec.id === `tab-${tabId}`);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

tabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.go));
});

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
});

searchToggle.addEventListener('click', () => {
  searchPanel.classList.toggle('open');
  if (searchPanel.classList.contains('open')) {
    quickSearchInput.focus();
  }
});

closeSearchBtn.addEventListener('click', () => {
  searchPanel.classList.remove('open');
  quickSearchInput.value = '';
});

const tabKeywords = [
  { id: 'home', keys: ['главная', 'старт', 'начало'] },
  { id: 'about', keys: ['о нас', 'учреждение', 'история', 'коллективы'] },
  { id: 'poster', keys: ['афиша', 'события', 'мероприятия', 'концерт'] },
  { id: 'documents', keys: ['документы', 'устав', 'приказ', 'файл'] },
  { id: 'archives', keys: ['архив', 'архивы', 'фото', 'прошлые'] },
  { id: 'structure', keys: ['структура', 'отделы', 'руководство'] },
  { id: 'contacts', keys: ['контакты', 'адрес', 'телефон', 'почта'] }
];

quickSearchInput.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) return;
  const found = tabKeywords.find((item) => item.keys.some((k) => k.includes(q) || q.includes(k)));
  if (found) {
    switchTab(found.id);
  }
});

function createEmptyBlock(title) {
  return `
    <div class="empty-slot">
      <div class="empty-slot-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
      </div>
      <h3>${escapeHtml(title)}</h3>
    </div>
  `;
}

function initPortal() {
  document.getElementById('orgTitle').textContent = SITE_DATA.organization.title;
  document.getElementById('orgSubtitle').textContent = SITE_DATA.organization.subtitle;

  const custom = getCustomPosts();
  renderSideBanners(custom.ads || SITE_DATA.ads || []);

  const newsList = [...(custom.news || []), ...(SITE_DATA.news || [])];
  const postersList = [...(custom.posters || []), ...(SITE_DATA.posters || [])];
  const docsList = [...(custom.documents || []), ...(SITE_DATA.documents || [])];
  const archivesList = [...(custom.archives || []), ...(SITE_DATA.archives || [])];
  const structureList = [...(custom.structure || []), ...(SITE_DATA.structure || [])];
  const aboutData = custom.about || SITE_DATA.about;
  const c = { ...(SITE_DATA.contacts || {}), ...(custom.contacts || {}) };

  const homeNews = document.getElementById('homeNewsContainer');
  if (!newsList.length) {
    homeNews.innerHTML = createEmptyBlock('Новостей пока нет');
  } else {
    homeNews.innerHTML = `
      <h3 class="card-title mb-16">Новости</h3>
      <div class="grid-2">
        ${newsList.map((item) => `
          <div class="smart-card">
            ${item.date ? `<span class="badge">${escapeHtml(item.date)}</span>` : ''}
            <h4 class="card-title">${escapeHtml(item.title)}</h4>
            <p class="card-text">${escapeHtml(item.text)}</p>
          </div>
        `).join('')}
      </div>
    `;
  }

  const aboutEl = document.getElementById('aboutContainer');
  if (!aboutData) {
    aboutEl.innerHTML = createEmptyBlock('Раздел в разработке');
  } else {
    const points = Array.isArray(aboutData.highlights) ? aboutData.highlights : [];
    aboutEl.innerHTML = `
      <div class="smart-card">
        <p class="card-text">${escapeHtml(aboutData.summary || '')}</p>
        ${points.length ? `
          <ul class="card-text highlight-list mt-14">
            ${points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
          </ul>
        ` : ''}
      </div>
    `;
  }

  const posterEl = document.getElementById('posterContainer');
  if (!postersList.length) {
    posterEl.innerHTML = createEmptyBlock('Событий пока нет');
  } else {
    posterEl.innerHTML = `
      <div class="grid-2">
        ${postersList.map((ev) => {
          const meta = [ev.date, ev.time, ev.age].filter(Boolean).map(escapeHtml).join(' · ');
          return `
            <div class="smart-card">
              ${meta ? `<span class="badge">${meta}</span>` : ''}
              <h3 class="card-title">${escapeHtml(ev.title)}</h3>
              <p class="card-text">${escapeHtml(ev.description)}</p>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const docsEl = document.getElementById('documentsContainer');
  if (!docsList.length) {
    docsEl.innerHTML = createEmptyBlock('Документов пока нет');
  } else {
    docsEl.innerHTML = `
      <div class="grid-2">
        ${docsList.map((doc) => {
          const meta = [doc.format, doc.size, doc.date].filter(Boolean).map(escapeHtml).join(' · ');
          return `
            <div class="smart-card doc-row">
              <div>
                <h3 class="card-title">${escapeHtml(doc.title)}</h3>
                ${meta ? `<p class="card-text">${meta}</p>` : ''}
              </div>
              <a class="btn-ghost" href="${escapeHtml(doc.url || '#')}" target="_blank" rel="noopener">Открыть</a>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const archivesEl = document.getElementById('archivesContainer');
  if (!archivesList.length) {
    archivesEl.innerHTML = createEmptyBlock('Архив пуст');
  } else {
    archivesEl.innerHTML = `
      <div class="grid-2">
        ${archivesList.map((arch) => `
          <div class="smart-card">
            <div class="archive-item">
              ${arch.year ? `<span class="badge">${escapeHtml(arch.year)}</span>` : ''}
              <h3 class="card-title">${escapeHtml(arch.title)}</h3>
              <p class="card-text">${escapeHtml(arch.summary)}</p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  const structureEl = document.getElementById('structureContainer');
  if (!structureList.length) {
    structureEl.innerHTML = createEmptyBlock('Раздел в разработке');
  } else {
    structureEl.innerHTML = `
      <div class="grid-2">
        ${structureList.map((unit) => `
          <div class="smart-card">
            ${unit.department ? `<span class="badge">${escapeHtml(unit.department)}</span>` : ''}
            <h3 class="card-title">${escapeHtml(unit.head || '')}</h3>
            <p class="card-text">${escapeHtml(unit.role || '')}</p>
            ${unit.schedule ? `<p class="card-text mt-6">${escapeHtml(unit.schedule)}</p>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  document.getElementById('contactsContainer').innerHTML = `
    <div class="grid-2">
      <div class="smart-card">
        <h3 class="card-title">Контакты</h3>
        <p class="card-text"><strong>Адрес:</strong> ${escapeHtml(c.address || '')}</p>
        <p class="card-text mt-6"><strong>Телефон:</strong> ${escapeHtml(c.phone || '')}</p>
        <p class="card-text mt-6"><strong>E-mail:</strong> ${escapeHtml(c.email || '')}</p>
        <p class="card-text mt-6"><strong>График работы:</strong> ${escapeHtml(c.schedule || '')}</p>
      </div>
      ${createEmptyBlock('Карта')}
    </div>
  `;
}

updateAuthUI();
initPortal();