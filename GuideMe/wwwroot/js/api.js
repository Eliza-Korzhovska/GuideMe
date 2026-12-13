// Shared API layer for ASP.NET Core Web API (all 7 endpoints) + UI utilities

async function apiFetch(url, options = {}) {
  const opts = {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  };

  let response;
  try {
    response = await fetch(url, opts);
  } catch {
    throw new Error('Не вдалося з\'єднатися із сервером. Перевірте інтернет або чи запущено ASP.NET API.');
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMsg = data?.message || data?.error || data?.title;
    const err = new Error(serverMsg || `Помилка сервера (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

const FALLBACK_DISTRICTS = [
  'Центр',
  'Богунія',
  'Польова',
  'Крошня',
  'Мальованка',
  'Корбутівка',
  'Мар’янівка',
  'Смолянка',
  'Вокзал'
];

const ALLOWED_CATEGORY_IDS = new Set(['beauty', 'markets', 'household']);

const FALLBACK_CATEGORIES = [
  {
    id: 'beauty',
    label: 'Краса та догляд',
    subcategories: [
      'Манікюр і педикюр',
      'Перукар / колорист / барбер',
      'Брови та вії',
      'Косметологія та шугаринг / депіляція',
      'Візаж та зачіски',
      'Масаж (класичний, лікувальний, обличчя)'
    ]
  },
  {
    id: 'markets',
    label: 'Місцеві ринки та фермери',
    subcategories: [
      'Домашня молочка та сири',
      'Мед і продукти бджільництва',
      'Домашнє м’ясо, сало, ковбаси',
      'Сезонні овочі, фрукти, зелень',
      'Домашня випічка та торти на замовлення',
      'Розсада, саджанці, квіти'
    ]
  },
  {
    id: 'household',
    label: 'Побут та ремонт речей',
    subcategories: [
      'Ремонт взуття та сумок',
      'Ательє, пошив і підшив одягу',
      'Виготовлення ключів',
      'Хімчистка меблів і килимів',
      'Прибирання квартир (приватний клінінг)'
    ]
  }
];

let dictionariesPromise = null;

export async function loadDictionaries() {
  if (!dictionariesPromise) {
    dictionariesPromise = apiFetch('/api/dictionaries')
      .then((raw) => {
        const districts = Array.isArray(raw?.districts) && raw.districts.length
          ? raw.districts
          : FALLBACK_DISTRICTS;
        const catsRaw = Array.isArray(raw?.categories) ? raw.categories : [];
        const activeCats = catsRaw
          .filter((c) => c.isActive !== false && ALLOWED_CATEGORY_IDS.has(c.id))
          .map((c) => ({
            id: c.id,
            label: c.name || c.title || c.label,
            subcategories: c.subCategories || c.subcategories || []
          }));
        return {
          districts,
          categories: activeCats.length ? activeCats : FALLBACK_CATEGORIES
        };
      })
      .catch(() => ({
        districts: FALLBACK_DISTRICTS,
        categories: FALLBACK_CATEGORIES
      }));
  }
  return dictionariesPromise;
}

export const api = {
  // GET /api/dictionaries
  getDictionaries() {
    return apiFetch('/api/dictionaries');
  },

  // 1. GET /api/docs/categories
  getDocsCategories() {
    return apiFetch('/api/docs/categories');
  },

  // 2. POST /api/docs/route
  postDocsRoute(scenarioId, answers = {}) {
    return apiFetch('/api/docs/route', {
      method: 'POST',
      body: JSON.stringify({ scenarioId, answers })
    });
  },

  // 3. GET /api/services?search=&category=&subCategory=&district=&maxPrice=&homeVisit=true&ownerId=
  getServices(filters = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.category && filters.category !== 'all') params.set('category', filters.category);
    if (filters.subCategory && filters.subCategory !== 'all') params.set('subCategory', filters.subCategory);
    if (filters.district && filters.district !== 'all') params.set('district', filters.district);
    if (filters.ownerId) params.set('ownerId', filters.ownerId);
    if (filters.maxPrice !== '' && filters.maxPrice !== null && filters.maxPrice !== undefined) {
      params.set('maxPrice', String(filters.maxPrice));
    }
    if (filters.homeVisit) params.set('homeVisit', 'true');
    const qs = params.toString();
    return apiFetch(`/api/services${qs ? `?${qs}` : ''}`);
  },

  // 4. GET /api/services/{id}
  getServiceById(id) {
    return apiFetch(`/api/services/${encodeURIComponent(id)}`);
  },

  // 5. POST /api/services
  createService(payload) {
    return apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // POST /api/services/upload
  async uploadServiceImages(files) {
    const formData = new FormData();
    Array.from(files || []).forEach((f) => formData.append('files', f));
    const response = await fetch('/api/services/upload', {
      method: 'POST',
      body: formData
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const err = new Error(data?.message || data?.error || `Помилка завантаження (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return data?.urls || [];
  },

  // 6. DELETE /api/services/{id}
  deleteService(id) {
    return apiFetch(`/api/services/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  // 7. POST /api/services/{id}/reviews
  postServiceReview(id, reviewPayload) {
    return apiFetch(`/api/services/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(reviewPayload)
    });
  }
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

export function openModal(html) {
  const backdrop = document.getElementById('modal-backdrop');
  const card = document.getElementById('modal-card');
  if (!backdrop || !card) return;
  card.innerHTML = html;
  backdrop.hidden = false;
  backdrop.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  enhanceCustomSelects(card);

  card.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });
  backdrop.onclick = (e) => {
    if (e.target === backdrop) closeModal();
  };
}

let docClickBound = false;
function closeAllCustomSelects(exceptWrap = null) {
  document.querySelectorAll('.gm-select.open').forEach((w) => {
    if (w !== exceptWrap) {
      w.classList.remove('open', 'open-up');
      w.querySelector('.gm-select-trigger')?.setAttribute('aria-expanded', 'false');
    }
  });
}

export function enhanceCustomSelects(rootEl) {
  if (!rootEl) return;
  if (!docClickBound) {
    docClickBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.gm-select')) closeAllCustomSelects();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllCustomSelects();
    });
  }

  rootEl.querySelectorAll('select.select').forEach((sel) => {
    const next = sel.nextElementSibling;
    if (next && next.classList.contains('gm-select')) {
      next.remove();
    }

    sel.classList.add('sr-only');
    sel.tabIndex = -1;

    const wrap = document.createElement('div');
    wrap.className = 'gm-select';

    const selectedOpt = sel.options[sel.selectedIndex] || sel.options[0];
    const currentLabel = selectedOpt ? selectedOpt.textContent.trim() : 'Оберіть...';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'gm-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `
      <span class="gm-select-value">${escapeHtml(currentLabel)}</span>
      <svg class="gm-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    `;

    const menu = document.createElement('div');
    menu.className = 'gm-select-menu';
    menu.setAttribute('role', 'listbox');

    const appendOption = (opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gm-select-option ${opt.value === sel.value ? 'selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', opt.value === sel.value ? 'true' : 'false');
      btn.dataset.val = opt.value;
      btn.innerHTML = `
        <span>${escapeHtml(opt.textContent.trim())}</span>
        ${opt.value === sel.value ? '<svg class="gm-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>' : ''}
      `;
      btn.addEventListener('click', () => {
        const changed = sel.value !== opt.value;
        sel.value = opt.value;
        wrap.querySelector('.gm-select-value').textContent = opt.textContent.trim();
        menu.querySelectorAll('.gm-select-option').forEach((el) => {
          const isSel = el === btn;
          el.classList.toggle('selected', isSel);
          el.setAttribute('aria-selected', isSel ? 'true' : 'false');
          const oldCheck = el.querySelector('.gm-select-check');
          if (oldCheck) oldCheck.remove();
          if (isSel) {
            el.insertAdjacentHTML('beforeend', '<svg class="gm-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>');
          }
        });
        closeAllCustomSelects();
        trigger.focus();
        if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
      });
      menu.appendChild(btn);
    };

    for (const child of Array.from(sel.children)) {
      if (child.tagName === 'OPTGROUP') {
        const grp = document.createElement('div');
        grp.className = 'gm-select-group-label';
        grp.textContent = child.label;
        menu.appendChild(grp);
        for (const opt of Array.from(child.children)) appendOption(opt);
      } else if (child.tagName === 'OPTION') {
        appendOption(child);
      }
    }

    trigger.addEventListener('click', () => {
      const wasOpen = wrap.classList.contains('open');
      closeAllCustomSelects(wrap);
      if (!wasOpen) {
        const rect = trigger.getBoundingClientRect();
        wrap.classList.toggle('open-up', rect.bottom + 260 > window.innerHeight && rect.top > 240);
        wrap.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      } else {
        wrap.classList.remove('open', 'open-up');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });

    wrap.appendChild(trigger);
    wrap.appendChild(menu);
    sel.insertAdjacentElement('afterend', wrap);
  });
}

export function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop) backdrop.hidden = true;
  document.body.style.overflow = '';
}

export function formatServicePrice(svc) {
  const from = svc.priceFrom ?? svc.priceMin;
  const to = svc.priceTo ?? svc.priceMax;
  if (from === 0 && (!to || to === 0)) return 'Безкоштовно';
  if (from !== null && from !== undefined && to && to > from) return `${from}–${to} грн`;
  if (from !== null && from !== undefined) return `від ${from} грн`;
  return 'Ціна договірна';
}
