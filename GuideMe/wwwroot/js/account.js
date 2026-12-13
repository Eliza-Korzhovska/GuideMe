import { api, closeModal, enhanceCustomSelects, escapeHtml, formatServicePrice, loadDictionaries, openModal, showToast } from './api.js';

const ACCOUNT_KEY = 'guideme_account_v1';
const FAVORITES_KEY = 'guideme_favorites_v1';
const DOCS_PROGRESS_KEY = 'guideme_docs_progress_v1';

let cachedDistricts = ['Центр', 'Богунія', 'Польова', 'Крошня', 'Мальованка', 'Корбутівка', 'Мар’янівка', 'Смолянка', 'Вокзал'];

function buildOwnerId(contact) {
  const raw = String(contact || '').trim().toLowerCase();
  if (!raw) return `biz-${Date.now().toString(36)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `biz-${Math.abs(hash).toString(36)}`;
}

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

export function upgradeToBusinessAccount() {
  const user = getAccount();
  if (!user) return null;
  if (user.role === 'business' && user.ownerId) return user;
  const updated = {
    ...user,
    role: 'business',
    ownerId: user.ownerId || buildOwnerId(user.contact || user.name),
    businessName: user.businessName || user.name || ''
  };
  saveAccount(updated);
  return updated;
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
    closeModal();
    window.dispatchEvent(new CustomEvent('guideme:open-profile', { detail: defaultTab }));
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
          <input id="acc-name" type="text" required class="input" />
        </div>
        <div class="field">
          <label class="field-label" for="acc-contact">Email або телефон *</label>
          <input id="acc-contact" type="text" required class="input" />
        </div>
      </div>

      ${selectedRole === 'business' ? `
        <div class="field">
          <label class="field-label" for="acc-biz-name">Назва бізнесу або ім'я майстра</label>
          <input id="acc-biz-name" type="text" class="input" />
        </div>
      ` : ''}

      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="acc-district">Район у Житомирі</label>
          <select id="acc-district" class="select">
            ${cachedDistricts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="acc-pass">Пароль</label>
          <input id="acc-pass" type="password" ${mode === 'register' ? 'minlength="4"' : ''} class="input" />
        </div>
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
    const contact = document.getElementById('acc-contact').value.trim();
    const user = {
      name: document.getElementById('acc-name').value.trim(),
      contact,
      role: selectedRole,
      ownerId: selectedRole === 'business' ? buildOwnerId(contact) : '',
      district: document.getElementById('acc-district').value,
      businessName: selectedRole === 'business' ? (document.getElementById('acc-biz-name')?.value.trim() || '') : ''
    };
    saveAccount(user);
    closeModal();
    showToast(`Вітаємо, ${user.name}!`);
  });
}

export function initAccountModule(containerEl) {
  const profileState = {
    activeTab: 'profile',
    favServices: [],
    loadingFavs: false
  };

  async function refreshFavorites() {
    const favIds = getFavoriteIds();
    if (!favIds.length) {
      profileState.favServices = [];
      return;
    }
    profileState.loadingFavs = true;
    renderPage();
    try {
      const res = await api.getServices({});
      const all = Array.isArray(res) ? res : (res?.services || []);
      profileState.favServices = all.filter((s) => favIds.includes(s.id));
    } catch {
      profileState.favServices = [];
    } finally {
      profileState.loadingFavs = false;
      renderPage();
    }
  }

  async function renderPage() {
    const user = getAccount();
    if (!user) {
      containerEl.innerHTML = '';
      return;
    }

    const dicts = await loadDictionaries();
    if (dicts.districts?.length) cachedDistricts = dicts.districts;

    const favIds = getFavoriteIds();
    const savedRoutes = getSavedDocRoutes();
    const activeTab = profileState.activeTab;

    containerEl.innerHTML = `
      <div class="section-top">
        <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-width: 0; flex: 1 1 240px;">
          <button type="button" class="btn btn-soft btn-sm" id="prof-back-btn">← Назад</button>
          <div style="min-width: 0; flex: 1 1 180px;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <h2 style="font-size: 1.45rem;">${escapeHtml(user.name)}</h2>
              <span class="badge">${user.role === 'business' ? 'Підприємець' : 'Мешканець'}</span>
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary);">Особистий кабінет, обрані послуги та збережені маршрути</p>
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="acc-logout-btn">Вийти з акаунта</button>
      </div>

      <article class="surface" style="max-width: 820px; margin: 0 auto;">
        <div class="acc-tabs">
          <button type="button" class="nav-tab ${activeTab === 'profile' ? 'active' : ''}" data-prof-tab="profile">Профіль</button>
          <button type="button" class="nav-tab ${activeTab === 'favorites' ? 'active' : ''}" data-prof-tab="favorites">Обране (${favIds.length})</button>
          <button type="button" class="nav-tab ${activeTab === 'routes' ? 'active' : ''}" data-prof-tab="routes">Маршрути (${savedRoutes.length})</button>
        </div>

        ${activeTab === 'profile' ? `
          <form id="acc-profile-form" style="display: flex; flex-direction: column; gap: 14px;">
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

            <div class="field" id="prof-biz-field" ${user.role === 'business' ? '' : 'hidden'}>
              <label class="field-label" for="prof-biz">Назва бізнесу</label>
              <input id="prof-biz" type="text" class="input" value="${escapeHtml(user.businessName || '')}" />
            </div>

            <div style="display: flex; justify-content: flex-start; margin-top: 4px;">
              <button type="submit" class="btn btn-primary">Зберегти профіль</button>
            </div>
          </form>
        ` : ''}

        ${activeTab === 'favorites' ? `
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${profileState.loadingFavs ? `<div class="loading-box">Завантажуємо обрані послуги...</div>` : (
              profileState.favServices.length ? profileState.favServices.map((svc) => `
                <div class="pub-row">
                  <div style="flex: 1;">
                    <strong>${escapeHtml(svc.title)}</strong>
                    <div style="font-size: 0.84rem; color: var(--text-secondary);">
                      ${escapeHtml(svc.businessName)} · ${escapeHtml(svc.district || 'Житомир')} · <strong>${escapeHtml(formatServicePrice(svc))}</strong>
                    </div>
                  </div>
                  <div style="display: flex; gap: 6px;">
                    <button type="button" class="btn btn-primary btn-sm" data-open-fav="${escapeHtml(svc.id)}">Переглянути</button>
                    <button type="button" class="btn btn-danger btn-sm" data-remove-fav="${escapeHtml(svc.id)}" aria-label="Видалити з обраного">✕</button>
                  </div>
                </div>
              `).join('') : `<p style="color: var(--text-secondary);">У списку обраного поки порожньо. Натисніть сердечко на будь-якій послузі, щоб зберегти її сюди.</p>`
            )}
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
      </article>
    `;

    enhanceCustomSelects(containerEl);

    containerEl.querySelector('#prof-back-btn')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('guideme:close-profile'));
    });

    containerEl.querySelectorAll('[data-prof-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        profileState.activeTab = btn.dataset.profTab;
        if (profileState.activeTab === 'favorites') {
          refreshFavorites();
        } else {
          renderPage();
        }
      });
    });

    containerEl.querySelector('#acc-logout-btn')?.addEventListener('click', () => {
      logoutAccount();
      showToast('Ви вийшли з акаунта.');
    });

    containerEl.querySelector('#prof-role')?.addEventListener('change', (e) => {
      const bizField = containerEl.querySelector('#prof-biz-field');
      if (bizField) bizField.hidden = e.target.value !== 'business';
    });

    containerEl.querySelector('#acc-profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nextRole = containerEl.querySelector('#prof-role').value;
      const contact = containerEl.querySelector('#prof-contact').value.trim();
      const updated = {
        name: containerEl.querySelector('#prof-name').value.trim(),
        contact,
        role: nextRole,
        ownerId: nextRole === 'business' ? (user.ownerId || buildOwnerId(contact)) : '',
        district: containerEl.querySelector('#prof-district').value,
        businessName: nextRole === 'business' ? (containerEl.querySelector('#prof-biz')?.value.trim() || '') : ''
      };
      saveAccount(updated);
      showToast('Профіль оновлено.');
    });

    containerEl.querySelectorAll('[data-remove-fav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleFavorite(btn.dataset.removeFav);
        refreshFavorites();
      });
    });

    containerEl.querySelectorAll('[data-open-fav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('guideme:open-service', { detail: btn.dataset.openFav }));
      });
    });

    containerEl.querySelectorAll('[data-open-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('guideme:open-doc-route', { detail: btn.dataset.openRoute }));
      });
    });
  }

  window.addEventListener('guideme:enter-profile', (e) => {
    if (e.detail) profileState.activeTab = e.detail;
    if (profileState.activeTab === 'favorites') {
      refreshFavorites();
    } else {
      renderPage();
    }
  });

  window.addEventListener('guideme:account-changed', renderPage);
  window.addEventListener('guideme:favorites-changed', () => {
    if (getAccount() && profileState.activeTab === 'favorites') {
      refreshFavorites();
    } else if (getAccount()) {
      renderPage();
    }
  });

  if (getAccount()) renderPage();
}
