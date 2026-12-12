import { api, closeModal, escapeHtml, formatServicePrice, loadDictionaries, openModal, showToast } from './api.js';

const ACCOUNT_KEY = 'guideme_account_v1';
const FAVORITES_KEY = 'guideme_favorites_v1';
const DOCS_PROGRESS_KEY = 'guideme_docs_progress_v1';

let cachedDistricts = ['Центр', 'Богунія', 'Польова', 'Крошня', 'Мальованка', 'Корбутівка', 'Мар’янівка', 'Смолянка', 'Вокзал'];

export function getAccount() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
  } catch {
    return null;
  }
}

export function saveAccount(user) {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('guideme:account-changed', { detail: user }));
}

export function logoutAccount() {
  try {
    localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent('guideme:account-changed', { detail: null }));
}

export function getFavoriteIds() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
  } catch {
    return [];
  }
}

export function isFavorite(serviceId) {
  return getFavoriteIds().includes(serviceId);
}

export function toggleFavorite(serviceId) {
  const list = getFavoriteIds();
  const exists = list.includes(serviceId);
  const next = exists ? list.filter((id) => id !== serviceId) : [...list, serviceId];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent('guideme:favorites-changed', { detail: next }));
  return !exists;
}

function getSavedDocRoutes() {
  try {
    const raw = JSON.parse(localStorage.getItem(DOCS_PROGRESS_KEY) || '{}');
    return Object.entries(raw)
      .filter(([, val]) => (val?.steps?.length || 0) > 0 || (val?.docs?.length || 0) > 0)
      .map(([id, val]) => ({
        id,
        title: val.title || id,
        stepsDone: val.steps?.length || 0,
        docsDone: val.docs?.length || 0
      }));
  } catch {
    return [];
  }
}

export async function openAccountModal(defaultTab = 'profile', defaultRole = 'resident') {
  const dicts = await loadDictionaries();
  if (dicts.districts?.length) cachedDistricts = dicts.districts;

  const user = getAccount();
  if (!user) {
    renderAuthModal(defaultRole === 'business' ? 'register' : 'login', defaultRole);
  } else {
    renderProfileModal(user, defaultTab);
  }
}

function renderAuthModal(mode = 'login', selectedRole = 'resident') {
  openModal(`
    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 18px;">
      <div>
        <h2 style="font-size: 1.4rem;">Вхід у GuideMe</h2>
        <p style="font-size: 0.88rem; color: var(--text-secondary); margin-top: 4px;">Зберігайте обрані послуги, маршрути документів та дані профілю.</p>
      </div>
      <button type="button" class="btn btn-soft btn-sm" data-close-modal>✕</button>
    </div>

    <div class="acc-role-grid">
      <button type="button" class="acc-role-card ${selectedRole === 'resident' ? 'selected' : ''}" data-acc-role="resident">
        <strong>Я мешканець</strong>
        <span>Шукаю послуги та маршрути документів</span>
      </button>
      <button type="button" class="acc-role-card ${selectedRole === 'business' ? 'selected' : ''}" data-acc-role="business">
        <strong>Я підприємець</strong>
        <span>Додаю та керую своїми послугами</span>
      </button>
    </div>

    <div class="acc-tabs">
      <button type="button" class="nav-tab ${mode === 'login' ? 'active' : ''}" data-acc-mode="login">Вхід</button>
      <button type="button" class="nav-tab ${mode === 'register' ? 'active' : ''}" data-acc-mode="register">Створити профіль</button>
    </div>

    <form id="acc-auth-form" style="display: flex; flex-direction: column; gap: 12px;">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="acc-name">Ім'я *</label>
          <input id="acc-name" type="text" required class="input" placeholder="Наприклад, Олександр" />
        </div>
        <div class="field">
          <label class="field-label" for="acc-contact">Email або телефон *</label>
          <input id="acc-contact" type="text" required class="input" placeholder="you@example.com або +380..." />
        </div>
      </div>

      ${selectedRole === 'business' ? `
        <div class="field">
          <label class="field-label" for="acc-biz-name">Назва бізнесу або ім'я майстра</label>
          <input id="acc-biz-name" type="text" class="input" placeholder="Напр. Студія Аліни" />
        </div>
      ` : ''}

      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="acc-district">Район у Житомирі</label>
          <select id="acc-district" class="select">
            ${cachedDistricts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
          </select>
        </div>
        ${mode === 'register' ? `
          <div class="field">
            <label class="field-label" for="acc-pass">Пароль</label>
            <input id="acc-pass" type="password" minlength="4" class="input" placeholder="Мінімум 4 символи" />
          </div>
        ` : `
          <div class="field">
            <label class="field-label" for="acc-pass">Пароль (необов'язково для швидкого входу)</label>
            <input id="acc-pass" type="password" class="input" placeholder="••••••••" />
          </div>
        `}
      </div>

      <button type="submit" class="btn btn-primary">${mode === 'login' ? 'Увійти' : 'Створити профіль'}</button>
    </form>
  `);

  document.querySelectorAll('[data-acc-role]').forEach((btn) => {
    btn.addEventListener('click', () => renderAuthModal(mode, btn.dataset.accRole));
  });

  document.querySelectorAll('[data-acc-mode]').forEach((btn) => {
    btn.addEventListener('click', () => renderAuthModal(btn.dataset.accMode, selectedRole));
  });

  document.getElementById('acc-auth-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = {
      name: document.getElementById('acc-name').value.trim(),
      contact: document.getElementById('acc-contact').value.trim(),
      role: selectedRole,
      ownerId: selectedRole === 'business' ? 'demo-user' : '',
      district: document.getElementById('acc-district').value,
      businessName: document.getElementById('acc-biz-name')?.value.trim() || ''
    };
    saveAccount(user);
    closeModal();
    showToast(`Вітаємо, ${user.name}!`);
  });
}

async function renderProfileModal(user, activeTab = 'profile') {
  const favIds = getFavoriteIds();
  const savedRoutes = getSavedDocRoutes();
  let favServices = [];
  if (activeTab === 'favorites' && favIds.length) {
    try {
      const res = await api.getServices({});
      const all = Array.isArray(res) ? res : (res?.services || []);
      favServices = all.filter((s) => favIds.includes(s.id));
    } catch {
      favServices = [];
    }
  }

  openModal(`
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
      <div>
        <span class="badge">${user.role === 'business' ? 'Підприємець' : 'Мешканець'}</span>
        <h2 style="font-size: 1.4rem; margin-top: 4px;">${escapeHtml(user.name)}</h2>
      </div>
      <button type="button" class="btn btn-soft btn-sm" data-close-modal>✕</button>
    </div>

    <div class="acc-tabs">
      <button type="button" class="nav-tab ${activeTab === 'profile' ? 'active' : ''}" data-prof-tab="profile">Профіль</button>
      <button type="button" class="nav-tab ${activeTab === 'favorites' ? 'active' : ''}" data-prof-tab="favorites">Обране (${favIds.length})</button>
      <button type="button" class="nav-tab ${activeTab === 'routes' ? 'active' : ''}" data-prof-tab="routes">Маршрути (${savedRoutes.length})</button>
    </div>

    ${activeTab === 'profile' ? `
      <form id="acc-profile-form" style="display: flex; flex-direction: column; gap: 12px;">
        <div class="form-grid-2">
          <div class="field">
            <label class="field-label" for="prof-name">Ім'я *</label>
            <input id="prof-name" type="text" required class="input" value="${escapeHtml(user.name)}" />
          </div>
          <div class="field">
            <label class="field-label" for="prof-contact">Email або телефон *</label>
            <input id="prof-contact" type="text" required class="input" value="${escapeHtml(user.contact || '')}" />
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label class="field-label" for="prof-role">Роль на платформі</label>
            <select id="prof-role" class="select">
              <option value="resident" ${user.role === 'resident' ? 'selected' : ''}>Мешканець</option>
              <option value="business" ${user.role === 'business' ? 'selected' : ''}>Підприємець</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="prof-district">Район Житомира</label>
            <select id="prof-district" class="select">
              ${cachedDistricts.map((d) => `<option value="${escapeHtml(d)}" ${user.district === d ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="prof-biz">Назва бізнесу (для ролі підприємця)</label>
          <input id="prof-biz" type="text" class="input" value="${escapeHtml(user.businessName || '')}" placeholder="Необов'язково для мешканця" />
        </div>

        <div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; margin-top: 6px;">
          <button type="submit" class="btn btn-primary">Зберегти профіль</button>
          <button type="button" class="btn btn-danger" id="acc-logout-btn">Вийти з акаунта</button>
        </div>
      </form>
    ` : ''}

    ${activeTab === 'favorites' ? `
      <div style="display: flex; flex-direction: column; gap: 10px;">
        ${favServices.length ? favServices.map((svc) => `
          <div class="pub-row">
            <div style="flex: 1;">
              <strong>${escapeHtml(svc.title)}</strong>
              <div style="font-size: 0.84rem; color: var(--text-secondary);">
                ${escapeHtml(svc.businessName)} · ${escapeHtml(svc.district || 'Житомир')} · <strong>${escapeHtml(formatServicePrice(svc))}</strong>
              </div>
            </div>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="btn btn-primary btn-sm" data-open-fav="${escapeHtml(svc.id)}">Переглянути</button>
              <button type="button" class="btn btn-danger btn-sm" data-remove-fav="${escapeHtml(svc.id)}">✕</button>
            </div>
          </div>
        `).join('') : `<p style="color: var(--text-secondary);">У списку обраного поки порожньо. Натисніть сердечко на будь-якій послузі, щоб зберегти її сюди.</p>`}
      </div>
    ` : ''}

    ${activeTab === 'routes' ? `
      <div style="display: flex; flex-direction: column; gap: 10px;">
        ${savedRoutes.length ? savedRoutes.map((r) => `
          <div class="pub-row">
            <div>
              <strong>${escapeHtml(r.title)}</strong>
              <div style="font-size: 0.84rem; color: var(--text-secondary);">
                Виконано кроків: ${r.stepsDone} · Підготовлено документів: ${r.docsDone}
              </div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" data-open-route="${escapeHtml(r.id)}">Відкрити</button>
          </div>
        `).join('') : `<p style="color: var(--text-secondary);">Позначте кроки або документи в розділі «Документи», і ваш прогрес з'явиться тут.</p>`}
      </div>
    ` : ''}
  `);

  document.querySelectorAll('[data-prof-tab]').forEach((btn) => {
    btn.addEventListener('click', () => renderProfileModal(user, btn.dataset.profTab));
  });

  document.getElementById('acc-logout-btn')?.addEventListener('click', () => {
    logoutAccount();
    closeModal();
    showToast('Ви вийшли з акаунта.');
  });

  document.getElementById('acc-profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const updated = {
      name: document.getElementById('prof-name').value.trim(),
      contact: document.getElementById('prof-contact').value.trim(),
      role: document.getElementById('prof-role').value,
      district: document.getElementById('prof-district').value,
      businessName: document.getElementById('prof-biz').value.trim()
    };
    saveAccount(updated);
    closeModal();
    showToast('Профіль оновлено.');
  });

  document.querySelectorAll('[data-remove-fav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleFavorite(btn.dataset.removeFav);
      renderProfileModal(user, 'favorites');
    });
  });

  document.querySelectorAll('[data-open-fav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal();
      window.dispatchEvent(new CustomEvent('guideme:open-service', { detail: btn.dataset.openFav }));
    });
  });

  document.querySelectorAll('[data-open-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeModal();
      window.dispatchEvent(new CustomEvent('guideme:open-doc-route', { detail: btn.dataset.openRoute }));
    });
  });
}
