import { api, enhanceCustomSelects, escapeHtml, formatServicePrice, loadDictionaries, openModal, showToast } from './api.js';
import { getAccount, isFavorite, toggleFavorite } from './account.js';

const DEFAULT_CATEGORIES = [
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

const DEFAULT_DISTRICTS = [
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

const localState = {
  categories: DEFAULT_CATEGORIES,
  districts: ['all', ...DEFAULT_DISTRICTS],
  filters: {
    search: '',
    category: 'all',
    subcategory: 'all',
    district: 'all',
    maxPrice: 1500,
    useMaxPrice: false,
    homeVisit: false
  },
  filtersOpenMobile: false,
  services: [],
  loading: false,
  error: ''
};

function getFallbackCoverForCategory(category) {
  if (category === 'beauty') return '/images/card-beauty.svg';
  if (category === 'markets') return '/images/card-market.svg';
  return '/images/card-repair.svg';
}

function getCoverForService(svc) {
  if (Array.isArray(svc.images) && svc.images[0]) return svc.images[0];
  if (svc.imageUrl) return svc.imageUrl;
  if (Array.isArray(svc.photos) && svc.photos[0]) return svc.photos[0];
  return getFallbackCoverForCategory(svc.category);
}

function formatSocialHref(network, raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(https?:|viber:|tg:|tel:)/i.test(val)) return val;
  const clean = val.replace(/^@/, '');
  if (network === 'telegram') return `https://t.me/${encodeURIComponent(clean)}`;
  if (network === 'instagram') return `https://instagram.com/${encodeURIComponent(clean)}`;
  if (network === 'viber') return `viber://chat?number=${encodeURIComponent(val.replace(/[^\d+]/g, ''))}`;
  return val;
}

export function initLocalModule(containerEl) {
  async function loadServices() {
    localState.loading = true;
    localState.error = '';
    render();
    try {
      const dicts = await loadDictionaries();
      localState.categories = dicts.categories;
      localState.districts = ['all', ...dicts.districts];

      const f = localState.filters;
      const res = await api.getServices({
        search: f.search.trim(),
        category: f.category,
        subCategory: f.subcategory,
        district: f.district,
        maxPrice: f.useMaxPrice ? f.maxPrice : '',
        homeVisit: f.homeVisit
      });
      localState.services = Array.isArray(res) ? res : (res?.services || []);
    } catch (err) {
      localState.error = err.message || 'Не вдалося завантажити каталог послуг.';
    } finally {
      localState.loading = false;
      render();
    }
  }

  function render() {
    const f = localState.filters;
    containerEl.innerHTML = `
      <div class="section-top">
        <div>
          <h2>Локальні послуги Житомира</h2>
          <p style="color: var(--text-secondary);">Перевірені майстри, ринки та побутові сервіси у вашому районі.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm filters-toggle-btn" id="toggle-mobile-filters">
          ${localState.filtersOpenMobile ? 'Сховати фільтри' : 'Фільтри'}
        </button>
      </div>

      <div class="local-layout">
        <aside class="filters-panel" aria-label="Фільтри послуг">
          <div class="field">
            <label class="field-label" for="local-search-input">Пошук</label>
            <input id="local-search-input" type="search" class="input" value="${escapeHtml(f.search)}" />
          </div>

          <div class="filters-body ${localState.filtersOpenMobile ? 'open' : ''}">
            <div class="field">
              <label class="field-label" for="local-cat-select">Категорія</label>
              <select id="local-cat-select" class="select">
                <option value="all" ${f.category === 'all' ? 'selected' : ''}>Усі категорії</option>
                ${localState.categories.map((c) => `<option value="${escapeHtml(c.id)}" ${f.category === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="local-subcat-select">Підкатегорія</label>
              <select id="local-subcat-select" class="select">
                <option value="all" ${f.subcategory === 'all' ? 'selected' : ''}>Усі підкатегорії</option>
                ${(f.category === 'all' ? localState.categories : localState.categories.filter((c) => c.id === f.category)).map((c) => `
                  <optgroup label="${escapeHtml(c.label)}">
                    ${c.subcategories.map((sub) => `<option value="${escapeHtml(sub)}" ${f.subcategory === sub ? 'selected' : ''}>${escapeHtml(sub)}</option>`).join('')}
                  </optgroup>
                `).join('')}
              </select>
            </div>

            <div class="field">
              <label class="field-label" for="local-dist-select">Район Житомира</label>
              <select id="local-dist-select" class="select">
                ${localState.districts.map((d) => `<option value="${escapeHtml(d)}" ${f.district === d ? 'selected' : ''}>${d === 'all' ? 'Усі райони' : escapeHtml(d)}</option>`).join('')}
              </select>
            </div>

            <label class="check-row" style="padding: 10px 12px;">
              <input type="checkbox" id="local-home-visit" ${f.homeVisit ? 'checked' : ''} />
              <span style="font-weight: 600;">Виїзд на дім</span>
            </label>

            <div class="field">
              <label class="check-row" style="padding: 8px 12px; margin-bottom: 4px;">
                <input type="checkbox" id="local-use-budget" ${f.useMaxPrice ? 'checked' : ''} />
                <span style="font-weight: 600;">Бюджет до: <strong>${f.maxPrice} грн</strong></span>
              </label>
              <input id="local-budget-slider" type="range" min="100" max="2000" step="50" value="${f.maxPrice}" ${f.useMaxPrice ? '' : 'disabled'} style="width: 100%; accent-color: var(--burgundy);" />
            </div>

            <div style="display: flex; gap: 8px;">
              <button type="button" class="btn btn-primary btn-sm" style="flex: 1;" id="local-apply-btn">Застосувати</button>
              <button type="button" class="btn btn-soft btn-sm" id="local-reset-btn">Скинути</button>
            </div>
          </div>
        </aside>

        <section>
          ${localState.error ? `<div class="alert alert-err" style="margin-bottom: 14px;">${escapeHtml(localState.error)}</div>` : ''}
          ${localState.loading ? `<div class="surface loading-box">Шукаємо послуги...</div>` : renderCards()}
        </section>
      </div>
    `;

    bindEvents();
    enhanceCustomSelects(containerEl);
  }

  function renderCards() {
    if (!localState.services.length) {
      return `
        <div class="surface" style="text-align: center; padding: 32px 20px;">
          <img src="/images/seal-local.svg" alt="Маленьке тюленя" style="width: 120px; margin: 0 auto 12px;" />
          <h3>Послуг за цими параметрами не знайдено</h3>
          <p style="color: var(--text-secondary); margin: 8px 0 16px;">Спробуйте обрати «Усі райони» або збільшити бюджет.</p>
          <button type="button" class="btn btn-primary btn-sm" id="local-empty-reset">Показати всі послуги</button>
        </div>
      `;
    }

    return `
      <div class="services-grid">
        ${localState.services.map((svc) => {
          const isPro = Boolean(svc.isPro || svc.isPromoted);
          const hasRating = svc.rating !== null && svc.rating !== undefined && Number(svc.reviewsCount || 0) > 0;
          const fav = isFavorite(svc.id);
          return `
            <article class="service-card">
              <div>
                <div class="service-cover">
                  <img
                    src="${escapeHtml(getCoverForService(svc))}"
                    alt="${escapeHtml(svc.title)}"
                    loading="lazy"
                    onerror="this.onerror=null;this.src='${escapeHtml(getFallbackCoverForCategory(svc.category))}'"
                  />
                  <button type="button" class="fav-btn ${fav ? 'is-active' : ''}" data-fav-service="${escapeHtml(svc.id)}" aria-label="${fav ? 'Видалити з обраного' : 'Додати в обране'}" title="${fav ? 'Видалити з обраного' : 'Додати в обране'}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                    </svg>
                  </button>
                </div>
                <div class="service-body">
                  <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                    ${isPro ? `<span class="badge badge-pro">PRO</span>` : ''}
                    ${svc.homeVisit ? `<span class="badge badge-ok">Виїзд на дім</span>` : `<span class="badge">${escapeHtml(svc.district || 'Житомир')}</span>`}
                    ${hasRating ? `<span class="badge">★ ${Number(svc.rating).toFixed(1)} (${svc.reviewsCount})</span>` : `<span class="badge">Нова послуга</span>`}
                  </div>
                  <h3 style="font-size: 1.08rem;">${escapeHtml(svc.title)}</h3>
                  <div style="font-size: 0.86rem; font-weight: 700; color: var(--burgundy);">${escapeHtml(svc.businessName)}</div>
                  ${isPro && svc.promoText ? `<div class="promo-chip">${escapeHtml(svc.promoText)}</div>` : ''}
                  <p style="font-size: 0.88rem; color: var(--text-secondary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                    ${escapeHtml(svc.description)}
                  </p>
                </div>
              </div>
              <div class="service-footer">
                <div class="service-price">${escapeHtml(formatServicePrice(svc))}</div>
                <button type="button" class="btn btn-primary btn-sm" data-open-service="${escapeHtml(svc.id)}">Детальніше</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function bindEvents() {
    containerEl.querySelector('#toggle-mobile-filters')?.addEventListener('click', () => {
      localState.filtersOpenMobile = !localState.filtersOpenMobile;
      render();
    });

    const searchInput = containerEl.querySelector('#local-search-input');
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        localState.filters.search = searchInput.value;
        loadServices();
      }
    });

    containerEl.querySelector('#local-use-budget')?.addEventListener('change', (e) => {
      localState.filters.useMaxPrice = e.target.checked;
      const slider = containerEl.querySelector('#local-budget-slider');
      if (slider) slider.disabled = !e.target.checked;
    });

    containerEl.querySelector('#local-budget-slider')?.addEventListener('input', (e) => {
      localState.filters.maxPrice = Number(e.target.value);
      const label = containerEl.querySelector('#local-use-budget')?.parentElement?.querySelector('strong');
      if (label) label.textContent = `${localState.filters.maxPrice} грн`;
    });

    containerEl.querySelector('#local-cat-select')?.addEventListener('change', (e) => {
      localState.filters.category = e.target.value;
      localState.filters.subcategory = 'all';
      render();
    });

    containerEl.querySelector('#local-apply-btn')?.addEventListener('click', () => {
      localState.filters.search = containerEl.querySelector('#local-search-input')?.value || '';
      localState.filters.category = containerEl.querySelector('#local-cat-select')?.value || 'all';
      localState.filters.subcategory = containerEl.querySelector('#local-subcat-select')?.value || 'all';
      localState.filters.district = containerEl.querySelector('#local-dist-select')?.value || 'all';
      localState.filters.homeVisit = Boolean(containerEl.querySelector('#local-home-visit')?.checked);
      loadServices();
    });

    const resetAll = () => {
      localState.filters = { search: '', category: 'all', subcategory: 'all', district: 'all', maxPrice: 1500, useMaxPrice: false, homeVisit: false };
      loadServices();
    };
    containerEl.querySelector('#local-reset-btn')?.addEventListener('click', resetAll);
    containerEl.querySelector('#local-empty-reset')?.addEventListener('click', resetAll);

    containerEl.querySelectorAll('[data-open-service]').forEach((btn) => {
      btn.addEventListener('click', () => openServiceModal(btn.dataset.openService));
    });

    containerEl.querySelectorAll('[data-fav-service]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const added = toggleFavorite(btn.dataset.favService);
        showToast(added ? 'Послугу додано в обране' : 'Послугу видалено з обраного');
        render();
      });
    });
  }

  async function openServiceModal(serviceId) {
    openModal(`<div class="loading-box">Завантажуємо деталі послуги...</div>`);
    try {
      const svc = await api.getServiceById(serviceId);
      const reviews = svc.reviews || [];
      const hasRating = svc.rating !== null && svc.rating !== undefined && reviews.length > 0;
      const certList = Array.isArray(svc.certificates)
        ? svc.certificates.filter(Boolean)
        : (svc.certificates ? [svc.certificates] : (svc.portfolioNote ? [svc.portfolioNote] : []));
      const certImages = Array.isArray(svc.certificateImages) ? svc.certificateImages.filter(Boolean) : [];
      const contactPhone = svc.phone || svc.contacts || '';
      const phoneClean = String(contactPhone).replace(/[^\d+]/g, '');
      const fallbackImg = getFallbackCoverForCategory(svc.category);
      const images = (Array.isArray(svc.images) && svc.images.length ? svc.images.filter(Boolean) : [getCoverForService(svc)]).slice(0, 15);
      const socialLinks = svc.socialLinks || {};
      const socialButtons = [
        socialLinks.telegram ? { label: 'Telegram', href: formatSocialHref('telegram', socialLinks.telegram) } : null,
        socialLinks.instagram ? { label: 'Instagram', href: formatSocialHref('instagram', socialLinks.instagram) } : null,
        socialLinks.viber ? { label: 'Viber', href: formatSocialHref('viber', socialLinks.viber) } : null
      ].filter(Boolean);

      openModal(`
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px;">
          <div>
            <div style="font-size: 0.86rem; font-weight: 700; color: var(--burgundy);">${escapeHtml(svc.businessName)}</div>
            <h2 style="font-size: 1.45rem;">${escapeHtml(svc.title)}</h2>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-close-modal>✕</button>
        </div>

        <img
          id="svc-gallery-main"
          src="${escapeHtml(images[0])}"
          alt="${escapeHtml(svc.title)}"
          onerror="this.onerror=null;this.src='${escapeHtml(fallbackImg)}'"
          style="width: 100%; height: 240px; object-fit: cover; border-radius: var(--radius-md); margin-bottom: ${images.length > 1 ? '10px' : '14px'}; border: 1px solid var(--border-subtle);"
        />

        ${images.length > 1 ? `
          <div class="gallery-thumbs" id="svc-gallery-thumbs" aria-label="Фото готових робіт (${images.length})">
            ${images.map((imgUrl, idx) => `
              <button
                type="button"
                class="gallery-thumb ${idx === 0 ? 'is-active' : ''}"
                data-gallery-src="${escapeHtml(imgUrl)}"
                aria-label="Переглянути фото роботи ${idx + 1}"
              >
                <img
                  src="${escapeHtml(imgUrl)}"
                  alt="${escapeHtml(svc.title)} — фото ${idx + 1}"
                  onerror="this.closest('.gallery-thumb').style.display='none'"
                />
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;">
          ${(svc.isPro || svc.isPromoted) ? `<span class="badge badge-pro">Business PRO</span>` : ''}
          <span class="badge">${escapeHtml(formatServicePrice(svc))}</span>
          ${svc.subCategory ? `<span class="badge">${escapeHtml(svc.subCategory)}</span>` : ''}
          <span class="badge">${escapeHtml(svc.district || 'Житомир')}</span>
          ${svc.homeVisit ? `<span class="badge badge-ok">Виїзд на дім</span>` : ''}
          ${hasRating ? `<span class="badge">★ ${Number(svc.rating).toFixed(1)} (${reviews.length})</span>` : ''}
        </div>

        ${svc.promoText ? `
          <div class="alert alert-ok" style="margin-bottom: 12px;">
            <strong>Спецпропозиція:</strong> ${escapeHtml(svc.promoText)}
          </div>
        ` : ''}

        <p style="margin-bottom: 14px;">${escapeHtml(svc.description)}</p>

        <div class="surface-soft" style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; font-size: 0.92rem;">
          ${svc.address ? `<div><strong>Адреса:</strong> ${escapeHtml(svc.address)}</div>` : ''}
          ${svc.schedule ? `<div><strong>Графік роботи:</strong> ${escapeHtml(svc.schedule)}</div>` : ''}
          ${contactPhone ? `
            <div>
              <strong>Телефон:</strong>
              ${phoneClean.length >= 9 ? `<a href="tel:${escapeHtml(phoneClean)}" style="font-weight: 700;">${escapeHtml(contactPhone)}</a>` : escapeHtml(contactPhone)}
            </div>
          ` : ''}
          ${svc.bookingMethod ? `<div><strong>Запис:</strong> ${escapeHtml(svc.bookingMethod)}</div>` : ''}
          ${(certList.length || certImages.length) ? `
            <div>
              <strong>Досвід та сертифікати:</strong>
              ${certList.length ? `
                <ul style="margin: 4px 0 0; padding-left: 18px;">
                  ${certList.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
                </ul>
              ` : ''}
              ${certImages.length ? `
                <div class="cert-photos-grid" aria-label="Фото сертифікатів">
                  ${certImages.map((imgUrl, idx) => `
                    <a
                      class="cert-photo-card"
                      href="${escapeHtml(imgUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Відкрити фото сертифіката ${idx + 1}"
                    >
                      <img
                        src="${escapeHtml(imgUrl)}"
                        alt="Сертифікат ${idx + 1}"
                        onerror="this.closest('.cert-photo-card').style.display='none'"
                      />
                    </a>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}
          ${(svc.googleMapsUrl || socialButtons.length) ? `
            <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px;">
              ${svc.googleMapsUrl ? `<a href="${escapeHtml(svc.googleMapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Прокласти маршрут ↗</a>` : ''}
              ${socialButtons.map((s) => `<a href="${escapeHtml(s.href)}" target="_blank" rel="noopener noreferrer" class="btn btn-soft btn-sm">${escapeHtml(s.label)} ↗</a>`).join('')}
            </div>
          ` : ''}
        </div>

        <div style="margin-bottom: 18px;">
          <h3 style="font-size: 1.1rem; margin-bottom: 10px;">Відгуки (${reviews.length})</h3>
          ${reviews.length ? `
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${reviews.map((rev) => `
                <div style="padding: 10px 12px; border-radius: 12px; background: var(--bg-cream); border: 1px solid var(--border-subtle);">
                  <div style="display: flex; justify-content: space-between; font-size: 0.86rem;">
                    <strong>${escapeHtml(rev.authorName)}</strong>
                    <span>★ ${escapeHtml(rev.rating)}/5</span>
                  </div>
                  <p style="font-size: 0.9rem; margin-top: 4px; color: var(--text-secondary);">${escapeHtml(rev.comment)}</p>
                </div>
              `).join('')}
            </div>
          ` : `<p style="font-size: 0.88rem; color: var(--text-muted);">Поки що немає відгуків — будьте першим!</p>`}
        </div>

        <form id="add-review-form" class="surface-soft" style="display: flex; flex-direction: column; gap: 10px;">
          <strong>Залишити відгук</strong>
          <div class="form-grid-2">
            <div class="field">
              <label class="field-label" for="rev-author">Ваше ім'я</label>
              <input id="rev-author" type="text" required class="input" value="${escapeHtml(getAccount()?.name || '')}" />
            </div>
            <div class="field">
              <span class="field-label" id="rev-rating-label">Оцінка (1–5)</span>
              <input type="hidden" id="rev-rating" value="5" />
              <div class="star-rating" id="rev-stars" role="radiogroup" aria-labelledby="rev-rating-label">
                ${[1, 2, 3, 4, 5].map((n) => `
                  <button
                    type="button"
                    class="star-btn is-active"
                    data-star="${n}"
                    role="radio"
                    aria-checked="${n === 5 ? 'true' : 'false'}"
                    aria-label="${n} з 5 зірок"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" />
                    </svg>
                  </button>
                `).join('')}
                <span class="star-rating-caption" id="rev-rating-text">5 — Відмінно</span>
              </div>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="rev-comment">Коментар</label>
            <textarea id="rev-comment" required class="textarea" style="min-height: 70px;"></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="align-self: flex-start;">Опублікувати відгук</button>
        </form>
      `);

      const mainGalleryImg = document.getElementById('svc-gallery-main');
      const thumbButtons = Array.from(document.querySelectorAll('#svc-gallery-thumbs .gallery-thumb'));
      if (mainGalleryImg && thumbButtons.length) {
        thumbButtons.forEach((btn) => {
          btn.addEventListener('click', () => {
            const nextSrc = btn.getAttribute('data-gallery-src');
            if (!nextSrc) return;
            mainGalleryImg.src = nextSrc;
            thumbButtons.forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
          });
        });
      }

      const ratingLabels = ['', '1 — Не рекомендую', '2 — Погано', '3 — Задовільно', '4 — Добре', '5 — Відмінно'];
      const ratingInput = document.getElementById('rev-rating');
      const ratingTextEl = document.getElementById('rev-rating-text');
      const starWrap = document.getElementById('rev-stars');
      const starBtns = Array.from(starWrap?.querySelectorAll('.star-btn') || []);
      let selectedStars = 5;

      function paintStars(count, isHover = false) {
        starBtns.forEach((btn) => {
          const val = Number(btn.dataset.star);
          btn.classList.toggle('is-active', val <= count);
          if (!isHover) {
            btn.setAttribute('aria-checked', String(val === count));
          }
        });
        if (ratingTextEl) {
          ratingTextEl.textContent = ratingLabels[count] || '';
        }
      }

      starBtns.forEach((btn) => {
        btn.addEventListener('mouseenter', () => paintStars(Number(btn.dataset.star), true));
        btn.addEventListener('click', () => {
          selectedStars = Number(btn.dataset.star);
          if (ratingInput) ratingInput.value = String(selectedStars);
          paintStars(selectedStars, false);
        });
      });

      starWrap?.addEventListener('mouseleave', () => paintStars(selectedStars, false));

      document.getElementById('add-review-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const authorName = document.getElementById('rev-author').value.trim();
        const rating = Number(document.getElementById('rev-rating').value);
        const comment = document.getElementById('rev-comment').value.trim();
        try {
          await api.postServiceReview(serviceId, { authorName, rating, comment });
          showToast('Дякуємо! Відгук додано, рейтинг оновлено.');
          await openServiceModal(serviceId);
          loadServices();
        } catch (err) {
          showToast(err.message || 'Помилка додавання відгуку.');
        }
      });
    } catch (err) {
      openModal(`<div class="alert alert-err">${escapeHtml(err.message)}</div>`);
    }
  }

  window.addEventListener('guideme:enter-local', loadServices);
  window.addEventListener('guideme:services-updated', loadServices);
  window.addEventListener('guideme:favorites-changed', render);
  window.addEventListener('guideme:open-service', (e) => {
    if (e.detail) openServiceModal(e.detail);
  });
  loadServices();
}
