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
  loading: false,
  submitting: false,
  error: '',
  isLimitError: false,
  draft: null
};

function getOwnerId() {
  return getAccount()?.ownerId || 'demo-user';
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
          ${bizState.isLimitError ? `<button type="button" class="btn btn-primary btn-sm" id="biz-limit-tariffs-btn">Активувати Business Pro</button>` : ''}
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
                <input id="biz-name" type="text" required class="input" placeholder="Напр. Студія Аліни" value="${escapeHtml(d.businessName ?? (acc?.businessName || acc?.name || ''))}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-title">Назва послуги *</label>
                <input id="biz-title" type="text" required class="input" placeholder="Напр. Комбінований манікюр" value="${escapeHtml(d.title || '')}" />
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
                <input id="biz-address" type="text" class="input" placeholder="вул. Київська, 15" value="${escapeHtml(d.address || '')}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-phone">Телефон *</label>
                <input id="biz-phone" type="text" required class="input" placeholder="+380 67 000 00 00" value="${escapeHtml(d.phone ?? (acc?.contact || ''))}" />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-price-from">Ціна від (грн) *</label>
                <input id="biz-price-from" type="number" min="0" required class="input" value="${escapeHtml(d.priceFrom ?? 400)}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-price-to">Ціна до (грн, опційно)</label>
                <input id="biz-price-to" type="number" min="0" class="input" placeholder="Напр. 600" value="${escapeHtml(d.priceTo ?? '')}" />
              </div>
            </div>

            <label class="check-row" style="padding: 10px 12px;">
              <input type="checkbox" id="biz-home-visit" ${d.homeVisit ? 'checked' : ''} />
              <span style="font-weight: 600;">Можливий виїзд на дім до клієнта</span>
            </label>

            <div class="field">
              <label class="field-label" for="biz-description">Опис послуги *</label>
              <textarea id="biz-description" required class="textarea" placeholder="Розкажіть, що входить у послугу та які умови запису...">${escapeHtml(d.description || '')}</textarea>
            </div>

            <div class="field">
              <label class="field-label" for="biz-tariff">Тариф розміщення</label>
              <select id="biz-tariff" class="select">
                <option value="free" ${bizState.tariffPlan === 'free' ? 'selected' : ''}>Free (0 грн — 1 послуга)</option>
                <option value="pro-monthly" ${bizState.tariffPlan === 'pro-monthly' ? 'selected' : ''}>Business Pro — 199 грн/міс</option>
                <option value="pro-yearly" ${bizState.tariffPlan === 'pro-yearly' ? 'selected' : ''}>Business Pro — 1 800 грн/рік</option>
              </select>
            </div>

            <div class="pro-fields-box ${pro ? '' : 'is-locked'}">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
                <span class="badge ${pro ? 'badge-pro' : 'badge-locked'}">
                  ${pro ? 'Розширені поля Business Pro' : `${LOCK_ICON_SVG} Поля Business Pro`}
                </span>
                ${!pro ? `<button type="button" class="btn btn-soft btn-sm" id="unlock-pro-fields-btn">Розблокувати Pro</button>` : ''}
              </div>

              <div class="form-grid-2">
                <div class="field">
                  <label class="field-label" for="biz-schedule">Графік роботи</label>
                  <input id="biz-schedule" type="text" class="input" placeholder="Пн–Сб: 09:00–20:00" value="${escapeHtml(d.schedule || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-promo">Акція / спецпропозиція</label>
                  <input id="biz-promo" type="text" class="input" placeholder="-10% на перший візит" value="${escapeHtml(d.promoText || '')}" ${pro ? '' : 'disabled'} />
                </div>
              </div>

              <div class="form-grid-2" style="margin-top: 10px;">
                <div class="field">
                  <label class="field-label" for="biz-maps-url">Посилання на Google Maps</label>
                  <input id="biz-maps-url" type="url" class="input" placeholder="Автоматично з адреси, якщо порожньо" value="${escapeHtml(d.googleMapsUrl || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-certificates">Досвід / сертифікати (через кому)</label>
                  <input id="biz-certificates" type="text" class="input" placeholder="Диплом майстра, 3 роки досвіду" value="${escapeHtml(d.certificatesText || '')}" ${pro ? '' : 'disabled'} />
                </div>
              </div>

              <div class="form-grid-3" style="margin-top: 10px;">
                <div class="field">
                  <label class="field-label" for="biz-tg">Telegram</label>
                  <input id="biz-tg" type="text" class="input" placeholder="@username або посилання" value="${escapeHtml(d.telegram || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-ig">Instagram</label>
                  <input id="biz-ig" type="text" class="input" placeholder="@profile або посилання" value="${escapeHtml(d.instagram || '')}" ${pro ? '' : 'disabled'} />
                </div>
                <div class="field">
                  <label class="field-label" for="biz-vb">Viber</label>
                  <input id="biz-vb" type="text" class="input" placeholder="+380670000000" value="${escapeHtml(d.viber || '')}" ${pro ? '' : 'disabled'} />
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
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;">
              <strong>Ваш поточний тариф: ${pro ? 'Business Pro' : 'Free'}</strong>
              <button type="button" class="btn btn-secondary btn-sm" style="white-space: nowrap;" id="quick-toggle-pro">
                ${pro ? 'Перемкнути на Free' : 'Активувати Pro'}
              </button>
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary);">
              ${pro
                ? 'Без обмежень за кількістю послуг, пріоритет зверху у своєму районі, позначка PRO, галерея до 15 фото, Google Maps та базова статистика переглядів.'
                : 'Безкоштовний тариф (0 грн) дозволяє опублікувати лише 1 послугу та до 2 фото. Для повного прайс-листа та пріоритету оберіть Business Pro (199 грн/міс або 1 800 грн/рік).'}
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

  function openTariffsModal() {
    const pro = isProActive();
    openModal(`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h2 style="font-size: 1.35rem;">Тарифи GuideMe Business</h2>
          <p style="font-size: 0.88rem; color: var(--text-secondary); margin-top: 2px;">Оберіть формат розміщення для тестування кабінету</p>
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
            <li>Телефон текстом та до 2 фото</li>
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
            <span class="badge badge-pro">PRO</span>
          </div>
          <div class="tariff-plan-price">199 грн/міс <span>або 1 800 грн/рік</span></div>
          <ul class="tariff-plan-list">
            <li><strong>Безліміт</strong> послуг і повний прайс</li>
            <li><strong>Пріоритет зверху</strong> у своєму районі</li>
            <li>Google Maps та кнопка маршруту</li>
            <li>Клікабельні Telegram, Instagram, Viber + графік</li>
            <li>До 15 фото, сертифікати, відповіді на відгуки</li>
            <li>Плашка «Акція / Спецпропозиція» та перегляди</li>
          </ul>
          <div class="tariff-plan-foot">
            ${pro
              ? '<span class="tariff-status-note">Тариф Business Pro активний</span>'
              : '<button type="button" class="btn btn-primary btn-sm" id="modal-select-pro" style="width: 100%;">Увімкнути Business Pro</button>'
            }
          </div>
        </section>
      </div>
    `);

    document.getElementById('modal-select-pro')?.addEventListener('click', () => {
      bizState.tariffPlan = 'pro-monthly';
      closeModal();
      showToast('Активовано тариф Business Pro.');
      render();
    });

    document.getElementById('modal-select-free')?.addEventListener('click', () => {
      bizState.tariffPlan = 'free';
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
    containerEl.querySelector('#open-tariffs-modal')?.addEventListener('click', openTariffsModal);
    containerEl.querySelector('#unlock-pro-fields-btn')?.addEventListener('click', openTariffsModal);
    containerEl.querySelector('#biz-limit-tariffs-btn')?.addEventListener('click', openTariffsModal);

    containerEl.querySelector('#quick-toggle-pro')?.addEventListener('click', () => {
      bizState.draft = readDraftFromDom();
      bizState.tariffPlan = isProActive() ? 'free' : 'pro-monthly';
      bizState.error = '';
      bizState.isLimitError = false;
      showToast(isProActive() ? 'Активовано тариф Business Pro.' : 'Увімкнено тариф Free.');
      render();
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
        certificates: certs,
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

      bizState.submitting = true;
      bizState.error = '';
      bizState.isLimitError = false;
      render();
      try {
        await api.createService(payload);
        bizState.draft = null;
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
