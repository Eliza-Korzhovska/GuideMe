import { api, enhanceCustomSelects, escapeHtml, formatServicePrice, openModal, closeModal, showToast } from './api.js';
import { getAccount } from './account.js';

const BIZ_CATEGORIES = [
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

const BIZ_DISTRICTS = ['Центр', 'Польова', 'Крошня', 'Богунія', 'Корбутівка', 'Сінний ринок', 'Мальованка', 'Смолянка'];

const bizState = {
  tariffPlan: 'free', // 'free' | 'pro-monthly' | 'pro-yearly' | 'pro-lifetime'
  selectedCategory: 'beauty',
  services: [],
  loading: false,
  submitting: false,
  error: ''
};

export function initBusinessModule(containerEl) {
  async function loadMyServices() {
    bizState.loading = true;
    bizState.error = '';
    render();
    try {
      const res = await api.getServices({});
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

      ${bizState.error ? `<div class="alert alert-err" style="margin-bottom: 16px;">${escapeHtml(bizState.error)}</div>` : ''}

      <div class="business-layout">
        <!-- Left column: Form "Додати послугу" -->
        <article class="surface">
          <h3 style="font-size: 1.25rem; margin-bottom: 14px;">Додати послугу</h3>
          <form id="biz-create-form" style="display: flex; flex-direction: column; gap: 12px;">
            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-name">Назва бізнесу або ім'я майстра *</label>
                <input id="biz-name" type="text" required class="input" placeholder="Напр. Студія Аліни" value="${escapeHtml(getAccount()?.businessName || getAccount()?.name || '')}" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-title">Назва послуги *</label>
                <input id="biz-title" type="text" required class="input" placeholder="Напр. Комбінований манікюр" />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-category">Категорія *</label>
                <select id="biz-category" class="select">
                  ${BIZ_CATEGORIES.map((c) => `<option value="${escapeHtml(c.id)}" ${bizState.selectedCategory === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="biz-subcategory">Підкатегорія *</label>
                <select id="biz-subcategory" class="select">
                  ${(BIZ_CATEGORIES.find((c) => c.id === bizState.selectedCategory) || BIZ_CATEGORIES[0]).subcategories.map((sub) => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="field">
              <label class="field-label" for="biz-district">Район Житомира *</label>
              <select id="biz-district" class="select">
                ${BIZ_DISTRICTS.map((d) => `<option value="${escapeHtml(d)}" ${d === (getAccount()?.district || '') ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
              </select>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-address">Адреса або орієнтир</label>
                <input id="biz-address" type="text" class="input" placeholder="вул. Київська, 15" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-contacts">Контакти (телефон / Telegram) *</label>
                <input id="biz-contacts" type="text" required class="input" placeholder="+380 67 000 00 00" value="${escapeHtml(getAccount()?.contact || '')}" />
              </div>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-price-from">Ціна від (грн) *</label>
                <input id="biz-price-from" type="number" min="0" required class="input" value="400" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-price-to">Ціна до (грн, опційно)</label>
                <input id="biz-price-to" type="number" min="0" class="input" placeholder="Напр. 600" />
              </div>
            </div>

            <label class="check-row" style="padding: 10px 12px;">
              <input type="checkbox" id="biz-home-visit" />
              <span style="font-weight: 600;">Можливий виїзд на дім до клієнта</span>
            </label>

            <div class="field">
              <label class="field-label" for="biz-description">Опис послуги *</label>
              <textarea id="biz-description" required class="textarea" placeholder="Розкажіть, що входить у послугу та які умови запису..."></textarea>
            </div>

            <div class="form-grid-2">
              <div class="field">
                <label class="field-label" for="biz-certificates">Досвід / сертифікати</label>
                <input id="biz-certificates" type="text" class="input" placeholder="Напр. Диплом майстра, 3 роки досвіду" />
              </div>
              <div class="field">
                <label class="field-label" for="biz-tariff">Тариф розміщення</label>
                <select id="biz-tariff" class="select">
                  <option value="free" ${bizState.tariffPlan === 'free' ? 'selected' : ''}>Free (0 грн — 1 послуга)</option>
                  <option value="pro-monthly" ${bizState.tariffPlan === 'pro-monthly' ? 'selected' : ''}>Business Pro — 199 грн/міс</option>
                  <option value="pro-yearly" ${bizState.tariffPlan === 'pro-yearly' ? 'selected' : ''}>Business Pro — 1 800 грн/рік</option>
                </select>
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
    return `
      <div style="display: flex; flex-direction: column; gap: 10px;">
        ${bizState.services.map((svc) => `
          <div class="pub-row">
            <div style="flex: 1; min-width: 180px;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <strong>${escapeHtml(svc.title)}</strong>
                ${(svc.isPro || svc.isPromoted) ? `<span class="badge badge-pro">PRO</span>` : ''}
              </div>
              <div style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 2px;">
                ${escapeHtml(svc.businessName)} · ${escapeHtml(svc.district || 'Житомир')} · <strong>${escapeHtml(formatServicePrice(svc))}</strong>
              </div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" data-del-service="${escapeHtml(svc.id)}">Видалити</button>
          </div>
        `).join('')}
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

  function bindEvents() {
    containerEl.querySelector('#open-tariffs-modal')?.addEventListener('click', openTariffsModal);

    containerEl.querySelector('#quick-toggle-pro')?.addEventListener('click', () => {
      bizState.tariffPlan = isProActive() ? 'free' : 'pro-monthly';
      showToast(isProActive() ? 'Активовано тариф Business Pro.' : 'Увімкнено тариф Free.');
      render();
    });

    containerEl.querySelector('#biz-category')?.addEventListener('change', (e) => {
      bizState.selectedCategory = e.target.value;
      const subSel = containerEl.querySelector('#biz-subcategory');
      const catObj = BIZ_CATEGORIES.find((c) => c.id === bizState.selectedCategory) || BIZ_CATEGORIES[0];
      if (subSel) {
        subSel.innerHTML = catObj.subcategories.map((sub) => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('');
        enhanceCustomSelects(containerEl);
      }
    });

    containerEl.querySelector('#biz-tariff')?.addEventListener('change', (e) => {
      bizState.tariffPlan = e.target.value;
    });

    containerEl.querySelector('#biz-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const priceFrom = Number(containerEl.querySelector('#biz-price-from').value);
      const priceToRaw = containerEl.querySelector('#biz-price-to').value.trim();
      const priceTo = priceToRaw ? Number(priceToRaw) : null;

      if (priceTo !== null && priceTo < priceFrom) {
        showToast('Максимальна ціна не може бути меншою за мінімальну.');
        return;
      }

      const payload = {
        businessName: containerEl.querySelector('#biz-name').value.trim(),
        title: containerEl.querySelector('#biz-title').value.trim(),
        category: containerEl.querySelector('#biz-category').value,
        subcategory: containerEl.querySelector('#biz-subcategory')?.value || '',
        district: containerEl.querySelector('#biz-district').value,
        address: containerEl.querySelector('#biz-address').value.trim(),
        homeVisit: Boolean(containerEl.querySelector('#biz-home-visit').checked),
        priceFrom,
        priceTo,
        contacts: containerEl.querySelector('#biz-contacts').value.trim(),
        description: containerEl.querySelector('#biz-description').value.trim(),
        certificates: containerEl.querySelector('#biz-certificates').value.trim(),
        tariffPlan: containerEl.querySelector('#biz-tariff').value
      };

      bizState.submitting = true;
      render();
      try {
        await api.createService(payload);
        showToast('Послугу опубліковано!');
        window.dispatchEvent(new CustomEvent('guideme:services-updated'));
        await loadMyServices();
      } catch (err) {
        showToast(err.message || 'Помилка створення послуги.');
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
  window.addEventListener('guideme:account-changed', render);
  loadMyServices();
}
