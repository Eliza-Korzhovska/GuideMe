import { api, enhanceCustomSelects, escapeHtml, formatServicePrice, loadDictionaries, openModal, closeModal, showToast } from './api.js';
import { getAccount } from './account.js';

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

const LOCK_ICON_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

const bizState = {
  categories: DEFAULT_CATEGORIES,
  districts: DEFAULT_DISTRICTS,
  tariffPlan: 'free', // 'free' | 'pro-monthly' | 'pro-yearly'
  selectedCategory: 'beauty',
  services: [],
  workPhotos: [],
  certPhotos: [],
  loading: false,
  submitting: false,
  error: '',
  isLimitError: false,
  draft: null
};

function getOwnerId() {
  const acc = getAccount();
  if (acc?.ownerId) return acc.ownerId;
  return 'guest-biz';
}

function fileToCompressedDataUrl(file, maxSide = 1100) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export function initBusinessModule(containerEl) {
  async function loadMyServices() {
    bizState.loading = true;
    bizState.error = '';
    bizState.isLimitError = false;
    render();
    try {
      const dicts = await loadDictionaries();
      bizState.categories = dicts.categories;
      bizState.districts = dicts.districts;
      if (!bizState.categories.some((c) => c.id === bizState.selectedCategory)) {
        bizState.selectedCategory = bizState.categories[0]?.id || 'beauty';
      }

      const res = await api.getServices({ ownerId: getOwnerId() });
      bizState.services = Array.isArray(res) ? res : (res?.services || []);
    } catch (err) {
      bizState.error = err.message || 'Не вдалося завантажити публікації.';
    } finally {
      bizState.loading = false;
      render();
    }
  }

  function isProActive() {
    return bizState.tariffPlan !== 'free';
  }

  function render() {
    const pro = isProActive();
    const limitLabel = pro ? 'Безліміт (Business Pro)' : `${bizState.services.length} / 1 (Free)`;
    const acc = getAccount();
    const d = bizState.draft || {};
    const activeCat = bizState.categories.find((c) => c.id === bizState.selectedCategory) || bizState.categories[0];

    containerEl.innerHTML = `
      <div class="surface" style="margin-bottom: 18px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <h2 style="font-size: 1.45rem;">Кабінет підприємця</h2>
            <span class="badge ${pro ? 'badge-pro' : ''}">${pro ? 'Business Pro' : 'Тариф Free'}</span>
          </div>
          <p style="font-size: 0.9rem; color: var(--text-secondary); margin-top: 4px;">
            Опубліковано послуг: <strong>${escapeHtml(limitLabel)}</strong> · Усі нові картки одразу з'являються у GuideMe Local.
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="open-tariffs-modal">Порівняти тарифи (Free / Business Pro)</button>
      </div>

      ${bizState.error ? `
        <div class="alert alert-err" style="margin-bottom: 16px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px;">
          <span>${escapeHtml(bizState.error)}</span>
          ${bizState.isLimitError ? `<button type="button" class="btn btn-primary btn-sm" id="biz-limit-tariffs-btn">Перейти на Business Pro</button>` : ''}
        </div>
      ` : ''}

      <div class="business-layout">
        <!-- Left column: Form "Додати послугу" -->
        <article class="surface">
          <h3 style="font-size: 1.25rem; margin-bottom: 14px;">Додати послугу</h3>
          <form id="biz-create-form" style="display: flex; flex-direction: column; gap: 12px;">
            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-name">Назва бізнесу або ім'я майстра *</label>
                <input id="biz-name" type="text" required class="input" value="${escapeHtml(d.businessName ?? (acc?.businessName || acc?.name || ''))}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-title">Назва послуги *</label>
                <input id="biz-title" type="text" required class="input" value="${escapeHtml(d.title || '')}" />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-category">Категорія *</label>
                <select id="biz-category" class="select">
                  ${bizState.categories.map((c) => `<option value="${escapeHtml(c.id)}" ${bizState.selectedCategory === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="biz-subcategory">Підкатегорія *</label>
                <select id="biz-subcategory" class="select">
                  ${(activeCat?.subcategories || []).map((sub) => `<option value="${escapeHtml(sub)}" ${d.subCategory === sub ? 'selected' : ''}>${escapeHtml(sub)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="biz-district">Район Житомира *</label>
              <select id="biz-district" class="select">
                ${bizState.districts.map((dist) => `<option value="${escapeHtml(dist)}" ${dist === (d.district || acc?.district || '') ? 'selected' : ''}>${escapeHtml(dist)}</option>`).join('')}
              </select>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-address">Адреса або орієнтир</label>
                <input id="biz-address" type="text" class="input" value="${escapeHtml(d.address || '')}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-phone">Телефон *</label>
                <input id="biz-phone" type="text" required class="input" value="${escapeHtml(d.phone ?? (acc?.contact || ''))}" />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-price-from">Ціна від (грн) *</label>
                <input id="biz-price-from" type="number" min="0" required class="input" value="${escapeHtml(d.priceFrom ?? 400)}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-price-to">Ціна до (грн, опційно)</label>
                <input id="biz-price-to" type="number" min="0" class="input" value="${escapeHtml(d.priceTo ?? '')}" />
              </div>
            </div>

            <label class="check-row" style="padding: 10px 12px;">
              <input type="checkbox" id="biz-home-visit" ${d.homeVisit ? 'checked' : ''} />
              <span style="font-weight: 600;">Можливий виїзд на дім до клієнта</span>
            </label>

            <div class="field">
              <label class="field-label" for="biz-description">Опис послуги *</label>
              <textarea id="biz-description" required class="textarea">${escapeHtml(d.description || '')}</textarea>
            </div>

            <div class="field">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                <label class="field-label" for="biz-photos-input">Фото готових робіт</label>
                <span style="font-size: 0.8rem; font-weight: 700; color: var(--text-secondary);">
                  ${bizState.workPhotos.length} / ${pro ? 15 : 2} фото (${pro ? 'Pro' : 'Free'})
                </span>
              </div>
              <input id="biz-photos-input" type="file" accept="image/jpeg,image/png,image/webp" multiple class="input" style="padding: 8px 12px;" />
              ${bizState.workPhotos.length ? `
                <div class="upload-preview-grid">
                  ${bizState.workPhotos.map((item, idx) => `
                    <div class="upload-thumb">
                      <img src="${escapeHtml(item.previewUrl)}" alt="Фото роботи ${idx + 1}" />
                      <button type="button" class="upload-thumb-remove" data-remove-work-photo="${idx}" aria-label="Видалити фото">✕</button>
                    </div>
                  `).join('')}
                </div>
              ` : `<p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">На безкоштовному тарифі до 2 фото, на Business Pro — до 15 фото.</p>`}
            </div>

            <div class="field">
              <label class="field-label" for="biz-tariff">Тариф розміщення</label>
              <select id="biz-tariff" class="select">
                <option value="free" ${bizState.tariffPlan === 'free' ? 'selected' : ''}>Free (0 грн — 1 послуга, до 2 фото)</option>
                <option value="pro-monthly" ${bizState.tariffPlan === 'pro-monthly' ? 'selected' : ''}>Business Pro — 199 грн/міс на 3 міс (далі 299 грн/міс)</option>
                <option value="pro-yearly" ${bizState.tariffPlan === 'pro-yearly' ? 'selected' : ''}>Business Pro — 2 990 грн/рік</option>
              </select>
            </div>

            <div class="pro-fields-box ${pro ? '' : 'is-locked'}">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
                <span class="badge ${pro ? 'badge-pro' : 'badge-locked'}">
                  ${pro ? 'Розширені поля Business Pro' : `${LOCK_ICON_SVG} Поля Business Pro`}
                </span>
                ${!pro ? `<button type="button" class="btn btn-soft btn-sm" id="unlock-pro-fields-btn">Перейти на Business Pro</button>` : ''}
              </div>

              <div class="form-grid-2">
                <div class="field">
                  <label class="field-label" for="biz-schedule">Графік роботи</label>
                  <input id="biz-schedule" type="text" class="input" value="${escapeHtml(d.schedule || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-promo">Акція / спецпропозиція</label>
                  <input id="biz-promo" type="text" class="input" value="${escapeHtml(d.promoText || '')}" ${pro ? '' : 'disabled'} />
                </div>
              </div>

              <div class="form-grid-2" style="margin-top: 10px;">
                <div class="field">
                  <label class="field-label" for="biz-maps-url">Посилання на Google Maps</label>
                  <input id="biz-maps-url" type="url" class="input" value="${escapeHtml(d.googleMapsUrl || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-certificates">Досвід / сертифікати (через кому)</label>
                  <input id="biz-certificates" type="text" class="input" value="${escapeHtml(d.certificatesText || '')}" ${pro ? '' : 'disabled'} />
                </div>
              </div>

              <div class="field" style="margin-top: 10px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <label class="field-label" for="biz-cert-photos-input">Фото сертифікатів / дипломів</label>
                  <span style="font-size: 0.78rem; font-weight: 700; color: var(--text-secondary);">
                    ${bizState.certPhotos.length} / 15 фото
                  </span>
                </div>
                <input id="biz-cert-photos-input" type="file" accept="image/jpeg,image/png,image/webp" multiple class="input" style="padding: 8px 12px;" ${pro ? '' : 'disabled'} />
                ${pro && bizState.certPhotos.length ? `
                  <div class="upload-preview-grid">
                    ${bizState.certPhotos.map((item, idx) => `
                      <div class="upload-thumb">
                        <img src="${escapeHtml(item.previewUrl)}" alt="Сертифікат ${idx + 1}" />
                        <button type="button" class="upload-thumb-remove" data-remove-cert-photo="${idx}" aria-label="Видалити сертифікат">✕</button>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>

              <div class="form-grid-3" style="margin-top: 10px;">
                <div class="field">
                  <label class="field-label" for="biz-tg">Telegram</label>
                  <input id="biz-tg" type="text" class="input" value="${escapeHtml(d.telegram || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-ig">Instagram</label>
                  <input id="biz-ig" type="text" class="input" value="${escapeHtml(d.instagram || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-vb">Viber</label>
                  <input id="biz-vb" type="text" class="input" value="${escapeHtml(d.viber || '')}" ${pro ? '' : 'disabled'} />
                </div>
              </div>
            </div>

            <button type="submit" class="btn btn-primary" ${bizState.submitting ? 'disabled' : ''}>
              ${bizState.submitting ? 'Публікуємо...' : 'Опублікувати послугу'}
            </button>
          </form>
        </article>

        <!-- Right column: Current tariff & My publications -->
        <div style="display: flex; flex-direction: column; gap: 18px;">
          <article class="surface-soft">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
              <strong>Ваш поточний тариф: ${pro ? (bizState.tariffPlan === 'pro-yearly' ? 'Business Pro (Річна)' : 'Business Pro (Помісячна)') : 'Free'}</strong>
              <button type="button" class="btn btn-secondary btn-sm" style="white-space: nowrap;" id="quick-toggle-pro">
                ${pro ? 'Перемкнути на Free' : 'Перейти на Business Pro'}
              </button>
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary);">
              ${pro
                ? 'Без обмежень за кількістю послуг, пріоритет зверху у своєму районі, позначка PRO, до 15 фото робіт, фото сертифікатів, Google Maps та статистика переглядів.'
                : 'Безкоштовний тариф (0 грн) дозволяє опублікувати 1 послугу та до 2 фото. Акція для перших 100 підприємців: Business Pro за 199 грн/міс на 3 місяці (далі 299 грн/міс) або 2 990 грн/рік.'}
            </p>
          </article>

          <article class="surface">
            <h3 style="font-size: 1.2rem; margin-bottom: 12px;">Мої публікації (${bizState.services.length})</h3>
            ${bizState.loading ? `<div class="loading-box">Оновлюємо список...</div>` : renderPublications()}
          </article>
        </div>
      </div>
    `;

    bindEvents();
    enhanceCustomSelects(containerEl);
  }

  function renderPublications() {
    if (!bizState.services.length) {
      return `<p style="color: var(--text-secondary);">Поки що немає публікацій. Створіть першу послугу ліворуч.</p>`;
    }
    const pro = isProActive();
    return `
      <div style="display: flex; flex-direction: column; gap: 10px;">
        ${bizState.services.map((svc) => {
          const svcPro = Boolean(svc.isPro || svc.isPromoted);
          return `
            <div class="pub-row">
              <div style="flex: 1; min-width: 180px;">
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <strong>${escapeHtml(svc.title)}</strong>
                  ${svcPro ? `<span class="badge badge-pro">PRO</span>` : ''}
                  ${(svcPro || pro)
                    ? `<span class="badge">${svc.viewsCount ?? 0} переглядів</span>`
                    : `<span class="badge badge-locked">${LOCK_ICON_SVG} Перегляди (Pro)</span>`
                  }
                </div>
                <div style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 2px;">
                  ${escapeHtml(svc.businessName)} · ${escapeHtml(svc.district || 'Житомир')} · <strong>${escapeHtml(formatServicePrice(svc))}</strong>
                </div>
              </div>
              <button type="button" class="btn btn-danger btn-sm" data-del-service="${escapeHtml(svc.id)}">Видалити</button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function openProSubscriptionModal() {
    let selectedPlan = bizState.tariffPlan === 'pro-yearly' ? 'pro-yearly' : 'pro-monthly';

    const renderModal = () => {
      openModal(`
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px;">
          <div>
            <span class="badge badge-pro">Акція · перші 100 підприємців</span>
            <h2 style="font-size: 1.35rem; margin-top: 6px;">Оберіть підписку Business Pro</h2>
            <p style="font-size: 0.88rem; color: var(--text-secondary); margin-top: 2px;">Оберіть помісячну акційну або річну підписку для доступу до всіх PRO-можливостей</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-close-modal aria-label="Закрити">✕</button>
        </div>

        <div class="tariffs-grid" style="margin-bottom: 16px;">
          <button type="button" class="sub-plan-card ${selectedPlan === 'pro-monthly' ? 'is-selected' : ''}" data-sub-plan="pro-monthly">
            <div class="tariff-plan-head" style="width: 100%;">
              <span class="tariff-plan-name">Помісячна підписка</span>
              <span class="badge badge-ok">Акція · перші 100</span>
            </div>
            <div class="tariff-plan-price">199 грн/міс <span>на перші 3 місяці</span></div>
            <p style="font-size: 0.86rem; color: var(--text-secondary); line-height: 1.45;">
              Далі стандартна ціна — <strong>299 грн/міс</strong>. Ідеально, щоб спробувати PRO за акційною ціною.
            </p>
          </button>

          <button type="button" class="sub-plan-card ${selectedPlan === 'pro-yearly' ? 'is-selected' : ''}" data-sub-plan="pro-yearly">
            <div class="tariff-plan-head" style="width: 100%;">
              <span class="tariff-plan-name">Річна підписка</span>
              <span class="badge">На 12 місяців</span>
            </div>
            <div class="tariff-plan-price">2 990 грн/рік <span>звичайна ціна за рік</span></div>
            <p style="font-size: 0.86rem; color: var(--text-secondary); line-height: 1.45;">
              Оплата одразу за весь рік за фіксованою ціною <strong>2 990 грн/рік</strong>.
            </p>
          </button>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
          <button type="button" class="btn btn-soft btn-sm" id="sub-back-tariffs">← До порівняння тарифів</button>
          <button type="button" class="btn btn-primary" id="confirm-pro-sub-btn">
            Підключити (${selectedPlan === 'pro-monthly' ? '199 грн/міс на 3 міс' : '2 990 грн/рік'})
          </button>
        </div>
      `);

      document.querySelectorAll('[data-sub-plan]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedPlan = btn.dataset.subPlan;
          renderModal();
        });
      });

      document.getElementById('sub-back-tariffs')?.addEventListener('click', openTariffsModal);

      document.getElementById('confirm-pro-sub-btn')?.addEventListener('click', () => {
        bizState.tariffPlan = selectedPlan;
        bizState.error = '';
        bizState.isLimitError = false;
        closeModal();
        showToast(
          selectedPlan === 'pro-monthly'
            ? 'Активовано Business Pro (Помісячна: 199 грн/міс на 3 міс, далі 299 грн/міс).'
            : 'Активовано Business Pro (Річна: 2 990 грн/рік).'
        );
        render();
      });
    };

    renderModal();
  }

  function openTariffsModal() {
    const pro = isProActive();
    openModal(`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h2 style="font-size: 1.35rem;">Тарифи GuideMe Business</h2>
          <p style="font-size: 0.88rem; color: var(--text-secondary); margin-top: 2px;">Порівняння безкоштовного та акційного PRO-розміщення</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-close-modal aria-label="Закрити">✕</button>
      </div>

      <div class="tariffs-grid">
        <section class="tariff-plan-card ${!pro ? 'is-current' : ''}">
          <div class="tariff-plan-head">
            <span class="tariff-plan-name">Free</span>
            ${!pro ? '<span class="badge">Активний</span>' : ''}
          </div>
          <div class="tariff-plan-price">0 грн <span>назавжди</span></div>
          <ul class="tariff-plan-list">
            <li>1 опублікована послуга</li>
            <li>Стандартне місце у пошуку</li>
            <li>Район, адреса або «Виїзд на дім»</li>
            <li>Телефон текстом та до 2 фото робіт</li>
            <li>Відгуки клієнтів (перегляд)</li>
          </ul>
          <div class="tariff-plan-foot">
            ${!pro
              ? '<span class="tariff-status-note">Ваш поточний тариф</span>'
              : '<button type="button" class="btn btn-secondary btn-sm" id="modal-select-free" style="width: 100%;">Повернутися на Free</button>'
            }
          </div>
        </section>

        <section class="tariff-plan-card is-pro ${pro ? 'is-current' : ''}">
          <div class="tariff-plan-head">
            <span class="tariff-plan-name">Business Pro</span>
            <span class="badge badge-pro">Акція · перші 100</span>
          </div>
          <div class="tariff-plan-price">
            199 грн/міс <span>на 3 міс, далі 299 грн/міс · або 2 990 грн/рік</span>
          </div>
          <ul class="tariff-plan-list">
            <li><strong>Безліміт</strong> послуг і повний прайс</li>
            <li><strong>Пріоритет зверху</strong> у своєму районі</li>
            <li>Google Maps та кнопка маршруту</li>
            <li>Клікабельні Telegram, Instagram, Viber + графік</li>
            <li>До 15 фото робіт, сертифікати з фото, відповіді</li>
            <li>Плашка «Акція / Спецпропозиція» та перегляди</li>
          </ul>
          <div class="tariff-plan-foot">
            ${pro
              ? '<button type="button" class="btn btn-secondary btn-sm" id="modal-select-pro" style="width: 100%;">Змінити підписку</button>'
              : '<button type="button" class="btn btn-primary btn-sm" id="modal-select-pro" style="width: 100%;">Перейти на Business Pro</button>'
            }
          </div>
        </section>
      </div>
    `);

    document.getElementById('modal-select-pro')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      openProSubscriptionModal();
    });

    document.getElementById('modal-select-free')?.addEventListener('click', () => {
      bizState.tariffPlan = 'free';
      bizState.workPhotos = bizState.workPhotos.slice(0, 2);
      closeModal();
      showToast('Увімкнено тариф Free.');
      render();
    });
  }

  function readDraftFromDom() {
    return {
      businessName: containerEl.querySelector('#biz-name')?.value || '',
      title: containerEl.querySelector('#biz-title')?.value || '',
      subCategory: containerEl.querySelector('#biz-subcategory')?.value || '',
      district: containerEl.querySelector('#biz-district')?.value || '',
      address: containerEl.querySelector('#biz-address')?.value || '',
      phone: containerEl.querySelector('#biz-phone')?.value || '',
      priceFrom: containerEl.querySelector('#biz-price-from')?.value || '400',
      priceTo: containerEl.querySelector('#biz-price-to')?.value || '',
      homeVisit: Boolean(containerEl.querySelector('#biz-home-visit')?.checked),
      description: containerEl.querySelector('#biz-description')?.value || '',
      schedule: containerEl.querySelector('#biz-schedule')?.value || '',
      promoText: containerEl.querySelector('#biz-promo')?.value || '',
      googleMapsUrl: containerEl.querySelector('#biz-maps-url')?.value || '',
      certificatesText: containerEl.querySelector('#biz-certificates')?.value || '',
      telegram: containerEl.querySelector('#biz-tg')?.value || '',
      instagram: containerEl.querySelector('#biz-ig')?.value || '',
      viber: containerEl.querySelector('#biz-vb')?.value || ''
    };
  }

  function bindEvents() {
    containerEl.querySelector('#open-tariffs-modal')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      openTariffsModal();
    });
    containerEl.querySelector('#unlock-pro-fields-btn')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      openProSubscriptionModal();
    });
    containerEl.querySelector('#biz-limit-tariffs-btn')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      openProSubscriptionModal();
    });

    containerEl.querySelector('#quick-toggle-pro')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      if (isProActive()) {
        bizState.tariffPlan = 'free';
        bizState.workPhotos = bizState.workPhotos.slice(0, 2);
        bizState.error = '';
        bizState.isLimitError = false;
        showToast('Увімкнено тариф Free.');
        render();
      } else {
        openProSubscriptionModal();
      }
    });

    containerEl.querySelector('#biz-photos-input')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      bizState.draft = readDraftFromDom();
      const maxAllowed = isProActive() ? 15 : 2;
      const slotsLeft = Math.max(0, maxAllowed - bizState.workPhotos.length);
      if (slotsLeft === 0) {
        showToast(isProActive() ? 'Досягнуто ліміту в 15 фото.' : 'На тарифі Free можна додати лише до 2 фото. Перейдіть на Business Pro для до 15 фото.');
        e.target.value = '';
        return;
      }
      if (files.length > slotsLeft) {
        showToast(`Додано перші ${slotsLeft} фото (ліміт ${maxAllowed} фото для поточного тарифу).`);
      }
      const chosen = files.slice(0, slotsLeft);
      for (const f of chosen) {
        const previewUrl = await fileToCompressedDataUrl(f);
        bizState.workPhotos.push({ file: f, previewUrl });
      }
      render();
    });

    containerEl.querySelector('#biz-cert-photos-input')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length || !isProActive()) return;
      bizState.draft = readDraftFromDom();
      const slotsLeft = Math.max(0, 15 - bizState.certPhotos.length);
      for (const f of files.slice(0, slotsLeft)) {
        const previewUrl = await fileToCompressedDataUrl(f);
        bizState.certPhotos.push({ file: f, previewUrl });
      }
      render();
    });

    containerEl.querySelectorAll('[data-remove-work-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bizState.draft = readDraftFromDom();
        bizState.workPhotos.splice(Number(btn.dataset.removeWorkPhoto), 1);
        render();
      });
    });

    containerEl.querySelectorAll('[data-remove-cert-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bizState.draft = readDraftFromDom();
        bizState.certPhotos.splice(Number(btn.dataset.removeCertPhoto), 1);
        render();
      });
    });

    containerEl.querySelector('#biz-category')?.addEventListener('change', (e) => {
      bizState.draft = readDraftFromDom();
      bizState.selectedCategory = e.target.value;
      const subSel = containerEl.querySelector('#biz-subcategory');
      const catObj = bizState.categories.find((c) => c.id === bizState.selectedCategory) || bizState.categories[0];
      if (subSel && catObj) {
        subSel.innerHTML = catObj.subcategories.map((sub) => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('');
        enhanceCustomSelects(containerEl);
      }
    });

    containerEl.querySelector('#biz-tariff')?.addEventListener('change', (e) => {
      bizState.draft = readDraftFromDom();
      bizState.tariffPlan = e.target.value;
      if (!isProActive() && bizState.workPhotos.length > 2) {
        bizState.workPhotos = bizState.workPhotos.slice(0, 2);
      }
      bizState.error = '';
      bizState.isLimitError = false;
      render();
    });

    containerEl.querySelector('#biz-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const draft = readDraftFromDom();
      bizState.draft = draft;

      const priceFrom = Number(draft.priceFrom);
      const priceToRaw = draft.priceTo.trim();
      const priceTo = priceToRaw ? Number(priceToRaw) : null;

      if (priceTo !== null && priceTo < priceFrom) {
        showToast('Максимальна ціна не може бути меншою за мінімальну.');
        return;
      }

      const pro = isProActive();
      const tg = draft.telegram.trim();
      const ig = draft.instagram.trim();
      const vb = draft.viber.trim();
      const certs = pro && draft.certificatesText.trim()
        ? draft.certificatesText.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean)
        : [];

      bizState.submitting = true;
      bizState.error = '';
      bizState.isLimitError = false;
      render();

      try {
        const resolveUploads = async (items, maxCount) => {
          const subset = items.slice(0, maxCount);
          const filesToUpload = subset.map((it) => it.file).filter(Boolean);
          if (!filesToUpload.length) return [];
          try {
            return await api.uploadServiceImages(filesToUpload);
          } catch {
            return subset.map((it) => it.previewUrl).filter(Boolean);
          }
        };

        const uploadedImages = await resolveUploads(bizState.workPhotos, pro ? 15 : 2);
        const uploadedCertImages = pro ? await resolveUploads(bizState.certPhotos, 15) : [];

        const payload = {
          ownerId: getOwnerId(),
          businessName: draft.businessName.trim(),
          title: draft.title.trim(),
          category: containerEl.querySelector('#biz-category').value,
          subCategory: draft.subCategory || '',
          district: draft.district,
          address: draft.address.trim() || null,
          homeVisit: draft.homeVisit,
          priceFrom,
          priceTo,
          phone: draft.phone.trim(),
          description: draft.description.trim(),
          isPro: pro,
          images: uploadedImages,
          certificates: certs,
          certificateImages: uploadedCertImages,
          googleMapsUrl: pro ? (draft.googleMapsUrl.trim() || null) : null,
          schedule: pro ? (draft.schedule.trim() || null) : null,
          promoText: pro ? (draft.promoText.trim() || null) : null,
          socialLinks: pro && (tg || ig || vb)
            ? {
                telegram: tg || null,
                instagram: ig || null,
                viber: vb || null
              }
            : null
        };

        await api.createService(payload);
        bizState.draft = null;
        bizState.workPhotos = [];
        bizState.certPhotos = [];
        showToast('Послугу опубліковано!');
        window.dispatchEvent(new CustomEvent('guideme:services-updated'));
        await loadMyServices();
      } catch (err) {
        bizState.error = err.message || 'Помилка створення послуги.';
        bizState.isLimitError = err.status === 400 && /безкоштовн|лише 1|тариф/i.test(bizState.error);
        showToast(bizState.error);
      } finally {
        bizState.submitting = false;
        render();
      }
    });

    containerEl.querySelectorAll('[data-del-service]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delService;
        try {
          await api.deleteService(id);
          showToast('Послугу видалено.');
          window.dispatchEvent(new CustomEvent('guideme:services-updated'));
          await loadMyServices();
        } catch (err) {
          showToast(err.message || 'Не вдалося видалити послугу.');
        }
      });
    });
  }

  window.addEventListener('guideme:enter-business', loadMyServices);
  window.addEventListener('guideme:account-changed', loadMyServices);
  loadMyServices();
}
