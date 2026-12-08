const STORAGE_KEYS = {
  users: 'portal_users_v1',
  session: 'portal_session_v1',
  customPosts: 'portal_custom_posts_v1',
  deletedBase: 'portal_deleted_base_v1'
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
const submitPostBtn = quickPostForm.querySelector('button[type="submit"]');

let uploadedMediaData = {
  newsImage: '',
  aboutImage: '',
  posterImage: '',
  structImage: '',
  contactImage: '',
  adImage: ''
};

let editingTarget = null;

function isAdminUser() {
  const session = getSession();
  return Boolean(session && session.role === 'admin');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isSafeUrl(url = '') {
  const trimmed = String(url).trim();
  if (!trimmed || trimmed === '#') return true;
  return /^(https?:\/\/|data:image\/(jpeg|png|webp|gif);base64,)/i.test(trimmed);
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
  initPortal();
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
  try {
    localStorage.setItem(STORAGE_KEYS.customPosts, JSON.stringify(next));
    return true;
  } catch (_) {
    alert('Не хватило места в памяти браузера. Попробуй картинку поменьше или вставь ссылку на фото/видео.');
    return false;
  }
}

function getDeletedBase() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.deletedBase) || '{}');
  } catch (_) {
    return {};
  }
}

function markBaseItemDeleted(collectionKey, itemId) {
  const current = getDeletedBase();
  const set = new Set(current[collectionKey] || []);
  set.add(String(itemId));
  current[collectionKey] = [...set];
  localStorage.setItem(STORAGE_KEYS.deletedBase, JSON.stringify(current));
}

function getMergedList(collectionKey, getId) {
  const custom = getCustomPosts();
  const deletedSet = new Set((getDeletedBase()[collectionKey] || []).map(String));
  const customItems = (custom[collectionKey] || []).map((item, idx) => ({
    ...item,
    _id: item._id || `custom_${collectionKey}_${idx}_${Date.now()}`,
    _source: 'custom'
  }));
  const baseItems = (SITE_DATA[collectionKey] || [])
    .map((item, idx) => ({
      ...item,
      _id: String(getId ? getId(item, idx) : `base_${collectionKey}_${idx}`),
      _source: 'base'
    }))
    .filter((item) => !deletedSet.has(item._id));

  return [...customItems, ...baseItems];
}

function deleteItem(collectionKey, itemId, source) {
  if (!isAdminUser()) return;
  if (source === 'custom') {
    saveCustomContent((d) => ({
      ...d,
      [collectionKey]: (d[collectionKey] || []).filter((it, idx) => String(it._id || idx) !== String(itemId))
    }));
  } else {
    markBaseItemDeleted(collectionKey, itemId);
  }
  initPortal();
}

function compressImageFile(file, maxWidth = 800, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function bindImageFileInput(inputId, stateKey) {
  const fileEl = document.getElementById(inputId);
  if (!fileEl) return;
  fileEl.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      uploadedMediaData[stateKey] = '';
      return;
    }
    try {
      uploadedMediaData[stateKey] = await compressImageFile(file);
    } catch (_) {
      uploadedMediaData[stateKey] = '';
      alert('Не удалось обработать изображение');
    }
  });
}

bindImageFileInput('newsImageFile', 'newsImage');
bindImageFileInput('aboutImageFile', 'aboutImage');
bindImageFileInput('posterImageFile', 'posterImage');
bindImageFileInput('structImageFile', 'structImage');
bindImageFileInput('contactImageFile', 'contactImage');
bindImageFileInput('adImageFile', 'adImage');

function renderVideoEmbed(rawUrl = '') {
  const url = String(rawUrl).trim();
  if (!url || !isSafeUrl(url)) return '';

  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return `
      <div class="media-video-wrap">
        <iframe src="https://www.youtube.com/embed/${escapeHtml(ytMatch[1])}" title="Видео" loading="lazy" allowfullscreen></iframe>
      </div>
    `;
  }

  const vkMatch = url.match(/(?:vk\.com|vkvideo\.ru)\/video(-?\d+)_(\d+)/);
  if (vkMatch) {
    return `
      <div class="media-video-wrap">
        <iframe src="https://vk.com/video_ext.php?oid=${escapeHtml(vkMatch[1])}&id=${escapeHtml(vkMatch[2])}&hd=2" title="VK Видео" loading="lazy" allowfullscreen></iframe>
      </div>
    `;
  }

  const rtMatch = url.match(/rutube\.ru\/video\/([a-zA-Z0-9]+)/);
  if (rtMatch) {
    return `
      <div class="media-video-wrap">
        <iframe src="https://rutube.ru/play/embed/${escapeHtml(rtMatch[1])}" title="Rutube видео" loading="lazy" allowfullscreen></iframe>
      </div>
    `;
  }

  if (/\.(mp4|webm)(\?.*)?$/i.test(url)) {
    return `
      <div class="media-video-wrap">
        <video controls preload="metadata" src="${escapeHtml(url)}"></video>
      </div>
    `;
  }

  return `<p class="card-text mt-6"><a href="${escapeHtml(url)}" target="_blank" rel="noopener">Смотреть видео по ссылке ↗</a></p>`;
}

// options: { allowImage: true, allowVideo: true }
function renderCardMedia(item, options = { allowImage: true, allowVideo: true }) {
  const allowImage = options.allowImage !== false;
  const allowVideo = options.allowVideo !== false;

  const imgSrc = allowImage && item.image && isSafeUrl(item.image) ? item.image.trim() : '';
  const imgHtml = imgSrc
    ? `<img class="card-media-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.title || '')}" loading="lazy" />`
    : '';
  const videoHtml = allowVideo && item.video ? renderVideoEmbed(item.video) : '';
  return imgHtml + videoHtml;
}

function renderAdminCardControls(collectionKey, item) {
  if (!isAdminUser()) return '';
  return `
    <div class="card-admin-actions">
      <button
        type="button"
        class="btn-edit-card"
        data-edit-col="${escapeHtml(collectionKey)}"
        data-edit-id="${escapeHtml(item._id)}"
        data-edit-src="${escapeHtml(item._source)}"
        title="Изменить"
      >Изменить</button>
      <button
        type="button"
        class="btn-delete-card"
        data-del-col="${escapeHtml(collectionKey)}"
        data-del-id="${escapeHtml(item._id)}"
        data-del-src="${escapeHtml(item._source)}"
        title="Удалить"
      >Удалить</button>
    </div>
  `;
}

function resetEditMode() {
  editingTarget = null;
  uploadedMediaData = {
    newsImage: '',
    aboutImage: '',
    posterImage: '',
    structImage: '',
    contactImage: '',
    adImage: ''
  };
  postSectionSelect.disabled = false;
  if (submitPostBtn) submitPostBtn.textContent = 'Добавить';
}

function startEditItem(collectionKey, itemId, source) {
  if (!isAdminUser()) return;
  const list = getMergedList(collectionKey, (_, idx) => `base_${collectionKey}_${idx}`);
  const item = list.find((it) => String(it._id) === String(itemId));
  if (!item) return;

  resetEditMode();
  quickPostForm.reset();

  editingTarget = {
    collectionKey,
    itemId: String(itemId),
    source,
    existingItem: item
  };

  postSectionSelect.value = collectionKey;
  postSectionSelect.disabled = true;
  syncSectionFields();
  if (submitPostBtn) submitPostBtn.textContent = 'Сохранить';

  if (collectionKey === 'news') {
    document.getElementById('newsTitle').value = item.title || '';
    document.getElementById('newsText').value = item.text || '';
    if (document.getElementById('newsImageUrl')) document.getElementById('newsImageUrl').value = item.image || '';
    if (document.getElementById('newsVideoUrl')) document.getElementById('newsVideoUrl').value = item.video || '';
  } else if (collectionKey === 'posters') {
    document.getElementById('posterTitle').value = item.title || '';
    const meta = [item.date, item.time, item.age].filter(Boolean).join(' · ');
    document.getElementById('posterMeta').value = meta;
    document.getElementById('posterDesc').value = item.description || '';
    if (document.getElementById('posterImageUrl')) document.getElementById('posterImageUrl').value = item.image || '';
    if (document.getElementById('posterVideoUrl')) document.getElementById('posterVideoUrl').value = item.video || '';
  } else if (collectionKey === 'documents') {
    document.getElementById('docTitle').value = item.title || '';
    const meta = [item.format, item.size, item.date].filter(Boolean).join(' · ');
    document.getElementById('docMeta').value = meta;
    document.getElementById('docUrl').value = item.url || '';
  } else if (collectionKey === 'archives') {
    document.getElementById('archYear').value = item.year || '';
    document.getElementById('archTitle').value = item.title || '';
    document.getElementById('archSummary').value = item.summary || '';
  } else if (collectionKey === 'structure') {
    document.getElementById('structDept').value = item.department || '';
    document.getElementById('structHead').value = item.head || '';
    document.getElementById('structRole').value = item.role || '';
    document.getElementById('structSchedule').value = item.schedule || '';
    if (document.getElementById('structImageUrl')) document.getElementById('structImageUrl').value = item.image || '';
    if (document.getElementById('structVideoUrl')) document.getElementById('structVideoUrl').value = item.video || '';
  }

  openAuthModal(true);
}

function startEditAdSlot(slotIndex) {
  if (!isAdminUser()) return;
  const custom = getCustomPosts();
  const ads = custom.ads || SITE_DATA.ads || [];
  const item = ads[slotIndex] || {};

  resetEditMode();
  quickPostForm.reset();

  editingTarget = {
    collectionKey: 'ads',
    itemId: String(slotIndex),
    source: 'custom',
    existingItem: item
  };

  postSectionSelect.value = 'ads';
  postSectionSelect.disabled = true;
  syncSectionFields();
  if (submitPostBtn) submitPostBtn.textContent = 'Сохранить';

  document.getElementById('adSlot').value = String(slotIndex);
  document.getElementById('adTitle').value = item.title || '';
  document.getElementById('adText').value = item.text || '';
  document.getElementById('adUrl').value = item.url || '';
  if (document.getElementById('adImageUrl')) document.getElementById('adImageUrl').value = item.image || '';
  if (document.getElementById('adVideoUrl')) document.getElementById('adVideoUrl').value = item.video || '';

  openAuthModal(true);
}

document.addEventListener('click', (e) => {
  const editBtn = e.target.closest('.btn-edit-card');
  if (editBtn) {
    const col = editBtn.dataset.editCol;
    const id = editBtn.dataset.editId;
    const src = editBtn.dataset.editSrc;
    if (col && id) startEditItem(col, id, src);
    return;
  }

  const delBtn = e.target.closest('.btn-delete-card');
  if (delBtn && delBtn.dataset.delCol) {
    const col = delBtn.dataset.delCol;
    const id = delBtn.dataset.delId;
    const src = delBtn.dataset.delSrc;
    if (col && id) deleteItem(col, id, src);
  }
});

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
    block.querySelectorAll('input, textarea, select').forEach((el) => {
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

function openAuthModal(keepEditState = false) {
  if (!keepEditState) {
    resetEditMode();
    quickPostForm.reset();
    syncSectionFields();
  }
  authError.textContent = '';
  regError.textContent = '';
  updateAuthUI();
  authModal.classList.add('open');
  authModal.setAttribute('aria-hidden', 'false');
}

function closeAuthModal() {
  resetEditMode();
  authModal.classList.remove('open');
  authModal.setAttribute('aria-hidden', 'true');
}

authOpenBtn.addEventListener('click', () => openAuthModal(false));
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

function upsertCollectionItem(collectionKey, newItemData, targetTab) {
  const isEditing = editingTarget && editingTarget.collectionKey === collectionKey;
  if (isEditing) {
    const { itemId, source, existingItem } = editingTarget;
    const updatedObj = {
      ...existingItem,
      ...newItemData,
      _id: source === 'custom' ? itemId : `edited_${collectionKey}_${Date.now()}`
    };
    delete updatedObj._source;

    if (source === 'base') {
      markBaseItemDeleted(collectionKey, itemId);
      const ok = saveCustomContent((d) => ({
        ...d,
        [collectionKey]: [updatedObj, ...(d[collectionKey] || [])]
      }));
      if (ok && targetTab) switchTab(targetTab);
      return ok;
    }

    const ok = saveCustomContent((d) => ({
      ...d,
      [collectionKey]: (d[collectionKey] || []).map((it, idx) =>
        String(it._id || idx) === String(itemId) ? updatedObj : it
      )
    }));
    if (ok && targetTab) switchTab(targetTab);
    return ok;
  }

  const ok = saveCustomContent((d) => ({
    ...d,
    [collectionKey]: [
      { _id: `${collectionKey[0]}_${Date.now()}`, ...newItemData },
      ...(d[collectionKey] || [])
    ]
  }));
  if (ok && targetTab) switchTab(targetTab);
  return ok;
}

quickPostForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!isAdminUser()) return;

  const section = postSectionSelect.value;
  const today = new Date().toLocaleDateString('ru-RU');
  let saved = true;

  if (section === 'news') {
    const title = document.getElementById('newsTitle').value.trim();
    const text = document.getElementById('newsText').value.trim();
    const imgUrl = document.getElementById('newsImageUrl')?.value.trim() || '';
    const image = uploadedMediaData.newsImage || imgUrl;
    const video = document.getElementById('newsVideoUrl')?.value.trim() || '';
    if (!title || !text) return;
    const dateVal = editingTarget?.existingItem?.date || today;
    saved = upsertCollectionItem('news', { title, date: dateVal, text, image, video }, 'home');
  } else if (section === 'about') {
    const prevAbout = getCustomPosts().about || SITE_DATA.about || {};
    const summary = document.getElementById('aboutSummary').value.trim();
    const highlights = document
      .getElementById('aboutHighlights')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const imgUrl = document.getElementById('aboutImageUrl')?.value.trim();
    const image = uploadedMediaData.aboutImage || (imgUrl !== undefined ? imgUrl : (prevAbout.image || ''));
    const videoInput = document.getElementById('aboutVideoUrl')?.value.trim();
    const video = videoInput !== undefined ? videoInput : (prevAbout.video || '');
    if (!summary) return;
    saved = saveCustomContent((d) => ({
      ...d,
      about: { summary, highlights, image, video }
    }));
    if (saved) switchTab('about');
  } else if (section === 'posters') {
    const title = document.getElementById('posterTitle').value.trim();
    const meta = document.getElementById('posterMeta').value.trim();
    const description = document.getElementById('posterDesc').value.trim();
    const imgUrl = document.getElementById('posterImageUrl')?.value.trim() || '';
    const image = uploadedMediaData.posterImage || imgUrl;
    const video = document.getElementById('posterVideoUrl')?.value.trim() || '';
    if (!title || !description) return;
    saved = upsertCollectionItem(
      'posters',
      { title, date: meta || today, time: '', age: '', description, image, video },
      'poster'
    );
  } else if (section === 'documents') {
    const title = document.getElementById('docTitle').value.trim();
    const meta = document.getElementById('docMeta').value.trim();
    const url = document.getElementById('docUrl').value.trim() || '#';
    if (!title) return;
    saved = upsertCollectionItem(
      'documents',
      { title, date: meta, format: '', size: '', url },
      'documents'
    );
  } else if (section === 'archives') {
    const year = document.getElementById('archYear').value.trim();
    const title = document.getElementById('archTitle').value.trim();
    const summary = document.getElementById('archSummary').value.trim();
    if (!title) return;
    saved = upsertCollectionItem('archives', { year, title, summary }, 'archives');
  } else if (section === 'structure') {
    const department = document.getElementById('structDept').value.trim();
    const head = document.getElementById('structHead').value.trim();
    const role = document.getElementById('structRole').value.trim();
    const schedule = document.getElementById('structSchedule').value.trim();
    const imgUrl = document.getElementById('structImageUrl')?.value.trim() || '';
    const image = uploadedMediaData.structImage || imgUrl;
    const video = document.getElementById('structVideoUrl')?.value.trim() || '';
    if (!head) return;
    saved = upsertCollectionItem('structure', { department, head, role, schedule, image, video }, 'structure');
  } else if (section === 'contacts') {
    const prev = getCustomPosts().contacts || {};
    const imgUrl = document.getElementById('contactImageUrl')?.value.trim();
    const image = uploadedMediaData.contactImage || (imgUrl !== undefined ? imgUrl : (prev.image || ''));
    const contacts = {
      address: document.getElementById('contactAddress').value.trim() || prev.address || '',
      phone: document.getElementById('contactPhone').value.trim() || prev.phone || '',
      email: document.getElementById('contactEmail').value.trim() || prev.email || '',
      schedule: document.getElementById('contactSchedule').value.trim() || prev.schedule || '',
      image
    };
    saved = saveCustomContent((d) => ({ ...d, contacts }));
    if (saved) switchTab('contacts');
  } else if (section === 'ads') {
    const idx = Number(document.getElementById('adSlot').value) === 1 ? 1 : 0;
    const title = document.getElementById('adTitle').value.trim();
    const text = document.getElementById('adText').value.trim();
    const url = document.getElementById('adUrl').value.trim();
    const imgUrl = document.getElementById('adImageUrl')?.value.trim() || '';
    const image = uploadedMediaData.adImage || imgUrl;
    const video = document.getElementById('adVideoUrl')?.value.trim() || '';
    if (!title && !text && !image && !video) return;
    saved = saveCustomContent((d) => {
      const ads = Array.isArray(d.ads) ? [...d.ads] : [{}, {}];
      ads[idx] = { title, text, url, image, video };
      return { ...d, ads };
    });
  }

  if (!saved) return;
  resetEditMode();
  quickPostForm.reset();
  syncSectionFields();
  initPortal();
  closeAuthModal();
});

function renderSideBanners(customAds = []) {
  if (!sideBannersContainer) return;
  const defaults = [
    { tag: 'Реклама 1' },
    { tag: 'Реклама 2' }
  ];

  sideBannersContainer.innerHTML = defaults.map((def, i) => {
    const item = customAds[i] || {};
    const title = item.title || def.title || '';
    const text = item.text || def.text || '';
    const hasUrl = Boolean(item.url && item.url.trim() && isSafeUrl(item.url.trim()));
    const hasContent = Boolean(item.title || item.text || item.url || item.image || item.video);
    const adminControls = isAdminUser()
      ? `
        <div class="card-admin-actions ad-admin-actions">
          <button type="button" class="btn-edit-card ad-del-btn" data-edit-ad="${i}">Изменить</button>
          ${hasContent
            ? `<button type="button" class="btn-delete-card ad-del-btn" data-del-ad="${i}">Удалить</button>`
            : ''}
        </div>
      `
      : '';
    const mediaHtml = renderCardMedia(item, { allowImage: true, allowVideo: true });
    const content = `
      ${adminControls}
      <span class="ad-slot-tag">${escapeHtml(def.tag)}</span>
      <div class="ad-slot-title">${escapeHtml(title)}</div>
      <p class="ad-slot-text">${escapeHtml(text)}</p>
      ${mediaHtml}
    `;
    if (hasUrl) {
      return `<a class="ad-slot ad-slot-link" href="${escapeHtml(item.url.trim())}" target="_blank" rel="noopener">${content}</a>`;
    }
    return `<div class="ad-slot">${content}</div>`;
  }).join('');

  sideBannersContainer.querySelectorAll('[data-edit-ad]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startEditAdSlot(Number(btn.dataset.editAd));
    });
  });

  sideBannersContainer.querySelectorAll('[data-del-ad]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isAdminUser()) return;
      const idx = Number(btn.dataset.delAd);
      saveCustomContent((d) => {
        const ads = Array.isArray(d.ads) ? [...d.ads] : [{}, {}];
        ads[idx] = {};
        return { ...d, ads };
      });
      initPortal();
    });
  });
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

  const newsList = getMergedList('news', (_, idx) => `base_news_${idx}`);
  const postersList = getMergedList('posters', (_, idx) => `base_posters_${idx}`);
  const docsList = getMergedList('documents', (_, idx) => `base_documents_${idx}`);
  const archivesList = getMergedList('archives', (_, idx) => `base_archives_${idx}`);
  const structureList = getMergedList('structure', (_, idx) => `base_structure_${idx}`);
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
            <div class="card-top-row">
              ${item.date ? `<span class="badge">${escapeHtml(item.date)}</span>` : '<span></span>'}
              ${renderAdminCardControls('news', item)}
            </div>
            <h4 class="card-title">${escapeHtml(item.title)}</h4>
            <p class="card-text">${escapeHtml(item.text)}</p>
            ${renderCardMedia(item, { allowImage: true, allowVideo: true })}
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
        ${renderCardMedia(aboutData, { allowImage: true, allowVideo: true })}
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
              <div class="card-top-row">
                ${meta ? `<span class="badge">${meta}</span>` : '<span></span>'}
                ${renderAdminCardControls('posters', ev)}
              </div>
              <h3 class="card-title">${escapeHtml(ev.title)}</h3>
              <p class="card-text">${escapeHtml(ev.description)}</p>
              ${renderCardMedia(ev, { allowImage: true, allowVideo: true })}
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
          const safeUrl = isSafeUrl(doc.url) ? (doc.url || '#') : '#';
          return `
            <div class="smart-card doc-row">
              <div>
                <h3 class="card-title">${escapeHtml(doc.title)}</h3>
                ${meta ? `<p class="card-text">${meta}</p>` : ''}
              </div>
              <div class="doc-actions">
                <a class="btn-ghost" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener">Открыть</a>
                ${renderAdminCardControls('documents', doc)}
              </div>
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
            <div class="card-top-row">
              ${arch.year ? `<span class="badge">${escapeHtml(arch.year)}</span>` : '<span></span>'}
              ${renderAdminCardControls('archives', arch)}
            </div>
            <div class="archive-item">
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
            <div class="card-top-row">
              ${unit.department ? `<span class="badge">${escapeHtml(unit.department)}</span>` : '<span></span>'}
              ${renderAdminCardControls('structure', unit)}
            </div>
            <h3 class="card-title">${escapeHtml(unit.head || '')}</h3>
            <p class="card-text">${escapeHtml(unit.role || '')}</p>
            ${unit.schedule ? `<p class="card-text mt-6">${escapeHtml(unit.schedule)}</p>` : ''}
            ${renderCardMedia(unit, { allowImage: true, allowVideo: true })}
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
        ${renderCardMedia(c, { allowImage: true, allowVideo: false })}
      </div>
      ${createEmptyBlock('Карта')}
    </div>
  `;
}

updateAuthUI();
initPortal();
