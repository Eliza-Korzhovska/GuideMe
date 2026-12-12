import { api, enhanceCustomSelects, escapeHtml, showToast } from './api.js';

const STORAGE_KEY = 'guideme_docs_progress_v1';

const docsState = {
  categories: [],
  selectedCategoryId: null,
  selectedScenarioId: null,
  answers: {},
  routeResult: null,
  progress: loadStoredProgress(),
  loading: false,
  error: ''
};

function loadStoredProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveStoredProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docsState.progress));
  } catch {
    // Ignore storage quota errors
  }
}

function getRouteChecks(scenarioId) {
  if (!docsState.progress[scenarioId]) {
    docsState.progress[scenarioId] = { steps: [], docs: [] };
  }
  return docsState.progress[scenarioId];
}

// Normalize GET /api/docs/categories response (backend returns List<DocCategoryDto> with items & isActive)
function normalizeCategoriesPayload(raw) {
  const list = Array.isArray(raw) ? raw : (raw?.categories || []);
  const flatScenarios = Array.isArray(raw?.scenarios) ? raw.scenarios : [];

  return list.map((cat) => {
    const rawItems = cat.items || cat.scenarios || flatScenarios.filter((s) => s.group === cat.id || s.categoryId === cat.id);
    const scenarios = rawItems.filter((item) => item.isActive !== false);
    const upcomingItems = rawItems.filter((item) => item.isActive === false);
    const isSoon = cat.isActive === false || Boolean(cat.isComingSoon || cat.comingSoon || cat.status === 'soon' || cat.status === 'Скоро');
    return {
      id: cat.id,
      title: cat.title || cat.name || cat.groupTitle,
      description: cat.description || '',
      isSoon,
      scenarios,
      upcomingItems
    };
  });
}

export function initDocsModule(containerEl) {
  async function loadCategories() {
    docsState.loading = true;
    docsState.error = '';
    render();
    try {
      const data = await api.getDocsCategories();
      docsState.categories = normalizeCategoriesPayload(data);
    } catch (err) {
      docsState.error = err.message || 'Не вдалося завантажити категорії документів.';
    } finally {
      docsState.loading = false;
      render();
    }
  }

  function render() {
    if (docsState.loading && !docsState.categories.length && !docsState.routeResult) {
      containerEl.innerHTML = `<div class="surface loading-box">Завантажуємо категорії документів...</div>`;
      return;
    }

    if (docsState.error && !docsState.categories.length) {
      containerEl.innerHTML = `
        <div class="alert alert-err">
          <strong>Помилка:</strong> ${escapeHtml(docsState.error)}
          <div style="margin-top: 10px;">
            <button type="button" class="btn btn-secondary btn-sm" id="docs-retry-btn">Спробувати ще раз</button>
          </div>
        </div>
      `;
      containerEl.querySelector('#docs-retry-btn')?.addEventListener('click', loadCategories);
      return;
    }

    if (docsState.routeResult) {
      renderRouteView();
      return;
    }

    if (docsState.selectedCategoryId) {
      renderQuizView();
      return;
    }

    renderCategoriesView();
  }

  function formatScenarioCount(count) {
    const n = Number(count) || 1;
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} сценарій`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} сценарії`;
    return `${n} сценаріїв`;
  }

  function getCategoryCardMeta(cat, idx) {
    if (cat.isSoon) {
      return {
        variant: 'disabled',
        art: '',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>'
      };
    }
    const presets = [
      {
        variant: 'doc-cat-card--blush',
        art: '/images/seal-legal.svg',
        artAlt: 'Діловий тюлень GuideMe',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="12" r="2"/><path d="M14 10h4M14 14h3"/></svg>'
      },
      {
        variant: 'doc-cat-card--burgundy',
        art: '/images/seal-local.svg',
        artAlt: 'Тюленя-помічник GuideMe',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>'
      },
      {
        variant: 'doc-cat-card--cream',
        art: '/images/seal-student.svg',
        artAlt: 'Тюлень-студент GuideMe',
        icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>'
      }
    ];
    return presets[idx % presets.length];
  }

  function renderCategoriesView() {
    containerEl.innerHTML = `
      <div class="section-top">
        <div>
          <h2>Права та документи</h2>
          <p style="color: var(--text-secondary);">Оберіть життєву ситуацію — отримаєте покроковий маршрут, список документів і точні адреси у Житомирі.</p>
        </div>
      </div>

      <div class="docs-categories-grid">
        ${docsState.categories.map((cat, idx) => {
          const meta = getCategoryCardMeta(cat, idx);
          return `
            <button
              type="button"
              class="doc-cat-card ${meta.variant}"
              data-cat-id="${escapeHtml(cat.id)}"
              ${cat.isSoon ? 'disabled aria-disabled="true"' : ''}
            >
              <div class="doc-cat-main">
                <div class="doc-cat-top">
                  <span class="doc-cat-icon">${meta.icon}</span>
                  <span class="doc-cat-badge ${cat.isSoon ? 'is-soon' : ''}">
                    ${cat.isSoon ? 'Скоро' : formatScenarioCount(cat.scenarios.length || 1)}
                  </span>
                </div>
                <div class="doc-cat-copy">
                  <h3>${escapeHtml(cat.title)}</h3>
                  <p>${escapeHtml(cat.description)}</p>
                </div>
                <div class="doc-cat-foot">
                  ${!cat.isSoon
                    ? `<span class="doc-cat-cta">Обрати ситуацію →</span>`
                    : `<span class="doc-cat-soon-note">Готується до запуску</span>`
                  }
                </div>
              </div>
              ${meta.art ? `
                <div class="doc-cat-art" aria-hidden="true">
                  <img src="${meta.art}" alt="" />
                </div>
              ` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;

    containerEl.querySelectorAll('[data-cat-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const catId = btn.dataset.catId;
        const cat = docsState.categories.find((c) => c.id === catId);
        if (!cat || cat.isSoon) return;
        docsState.selectedCategoryId = catId;
        docsState.selectedScenarioId = cat.scenarios[0]?.id || null;
        docsState.answers = {};
        docsState.error = '';
        render();
      });
    });
  }

  function renderQuizView() {
    const cat = docsState.categories.find((c) => c.id === docsState.selectedCategoryId);
    if (!cat) {
      docsState.selectedCategoryId = null;
      return render();
    }
    const scenarios = cat.scenarios || [];
    const activeScenario = scenarios.find((s) => s.id === docsState.selectedScenarioId) || scenarios[0];

    containerEl.innerHTML = `
      <div class="section-top">
        <button type="button" class="btn btn-soft btn-sm" id="docs-back-cats">← До всіх категорій</button>
        <span class="badge">${escapeHtml(cat.title)}</span>
      </div>

      <div class="doc-quiz-card">
        <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 18px;">
          <img src="/images/seal-legal.svg" alt="Діловий тюлень" style="width: 64px; height: auto; flex-shrink: 0;" />
          <div>
            <h2 style="font-size: 1.35rem;">Уточніть деталі вашої ситуації</h2>
            <p style="font-size: 0.9rem; color: var(--text-secondary);">
              ${activeScenario ? escapeHtml(activeScenario.title) : 'Оберіть варіанти нижче та натисніть «Сформувати мій маршрут».'}
            </p>
          </div>
        </div>

        ${scenarios.length > 1 ? `
          <div class="field" style="margin-bottom: 16px;">
            <label class="field-label" for="quiz-scenario-select">Конкретна ситуація</label>
            <select id="quiz-scenario-select" class="select">
              ${scenarios.map((sc) => `
                <option value="${escapeHtml(sc.id)}" ${sc.id === activeScenario?.id ? 'selected' : ''}>
                  ${escapeHtml(sc.shortTitle || sc.title)}
                </option>
              `).join('')}
            </select>
          </div>
        ` : ''}

        ${activeScenario ? `
          <form id="docs-quiz-form" style="display: flex; flex-direction: column; gap: 16px;">
            ${(activeScenario.questions || []).map((q) => {
              const opts = q.options || [];
              if (!docsState.answers[q.id] && opts[0]) {
                docsState.answers[q.id] = opts[0].value;
              }
              if (q.type === 'select') {
                return `
                  <div class="field">
                    <label class="field-label" for="q_${escapeHtml(q.id)}">${escapeHtml(q.label)}</label>
                    <select id="q_${escapeHtml(q.id)}" class="select" data-q-id="${escapeHtml(q.id)}">
                      ${opts.map((opt) => `
                        <option value="${escapeHtml(opt.value)}" ${docsState.answers[q.id] === opt.value ? 'selected' : ''}>
                          ${escapeHtml(opt.label)}
                        </option>
                      `).join('')}
                    </select>
                  </div>
                `;
              }
              return `
                <fieldset style="border: none; padding: 0; margin: 0;">
                  <legend class="field-label" style="margin-bottom: 8px;">${escapeHtml(q.label)}</legend>
                  <div class="quiz-options">
                    ${opts.map((opt, idx) => {
                      const checked = docsState.answers[q.id] ? docsState.answers[q.id] === opt.value : idx === 0;
                      return `
                        <label class="quiz-option">
                          <input type="radio" name="q_${escapeHtml(q.id)}" value="${escapeHtml(opt.value)}" ${checked ? 'checked' : ''} data-q-id="${escapeHtml(q.id)}" />
                          <span>${escapeHtml(opt.label)}</span>
                        </label>
                      `;
                    }).join('')}
                  </div>
                </fieldset>
              `;
            }).join('')}

            ${docsState.error ? `<div class="alert alert-err">${escapeHtml(docsState.error)}</div>` : ''}

            <div>
              <button type="submit" class="btn btn-primary" ${docsState.loading ? 'disabled' : ''}>
                ${docsState.loading ? 'Формуємо маршрут...' : 'Сформувати мій маршрут →'}
              </button>
            </div>
          </form>
        ` : `<p>У цій категорії поки немає активних сценаріїв.</p>`}
      </div>
    `;

    containerEl.querySelector('#docs-back-cats')?.addEventListener('click', () => {
      docsState.selectedCategoryId = null;
      docsState.selectedScenarioId = null;
      docsState.answers = {};
      render();
    });

    containerEl.querySelector('#quiz-scenario-select')?.addEventListener('change', (e) => {
      docsState.selectedScenarioId = e.target.value;
      docsState.answers = {};
      render();
    });

    enhanceCustomSelects(containerEl);

    containerEl.querySelectorAll('[data-q-id]').forEach((radio) => {
      radio.addEventListener('change', () => {
        docsState.answers[radio.dataset.qId] = radio.value;
      });
    });

    containerEl.querySelector('#docs-quiz-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeScenario) return;
      docsState.loading = true;
      docsState.error = '';
      render();
      try {
        const route = await api.postDocsRoute(activeScenario.id, docsState.answers);
        docsState.routeResult = route;
      } catch (err) {
        docsState.error = err.message || 'Не вдалося сформувати маршрут.';
      } finally {
        docsState.loading = false;
        render();
      }
    });
  }

  function renderRouteView() {
    const rt = docsState.routeResult;
    const scenarioKey = rt.scenarioId || docsState.selectedScenarioId || 'route';
    const checks = getRouteChecks(scenarioKey);

    const statusText = rt.statusText || rt.summary || '';
    const steps = rt.steps || [];
    const docs = rt.documents || [];
    const locations = rt.locations || rt.institutions || [];
    const pitfalls = rt.mistakes || rt.pitfalls || rt.commonErrors || rt.warnings || [];
    const sources = rt.sources || rt.officialLinks || [];

    const stepsDone = checks.steps.filter((id) => steps.some((s, idx) => (s.id || `s-${idx}`) === id)).length;
    const docsDone = checks.docs.filter((id) => docs.some((d, idx) => (d.id || `d-${idx}`) === id)).length;
    const stepsPct = steps.length ? Math.round((stepsDone / steps.length) * 100) : 0;

    containerEl.innerHTML = `
      <div class="section-top">
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn btn-soft btn-sm" id="docs-back-quiz">← Змінити відповіді</button>
          <button type="button" class="btn btn-secondary btn-sm" id="docs-back-all">Усі категорії</button>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="copy-route-btn">Скопіювати мій маршрут</button>
      </div>

      <div class="docs-result-grid">
        <!-- Left column: Твій маршрут -->
        <article class="surface" style="display: flex; flex-direction: column; gap: 16px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <img src="/images/seal-legal.svg" alt="Діловий тюлень" style="width: 56px; height: auto; flex-shrink: 0;" />
            <div>
              <span class="badge">Твій маршрут</span>
              <h2 style="font-size: 1.35rem; margin-top: 4px;">${escapeHtml(rt.title)}</h2>
            </div>
          </div>

          ${rt.disclaimer ? `<div class="alert alert-warn">${escapeHtml(rt.disclaimer)}</div>` : ''}
          ${statusText ? `<p style="color: var(--text-secondary);">${escapeHtml(statusText)}</p>` : ''}

          <div>
            <div style="display: flex; justify-content: space-between; font-size: 0.88rem; font-weight: 700;">
              <span>Виконано кроків:</span>
              <span>${stepsDone}/${steps.length} (${stepsPct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width: ${stepsPct}%;"></div></div>
          </div>

          <div class="checklist-box">
            ${steps.map((st, idx) => {
              const sid = st.id || `s-${idx}`;
              const isChecked = checks.steps.includes(sid);
              return `
                <label class="check-row ${isChecked ? 'checked' : ''}">
                  <input type="checkbox" ${isChecked ? 'checked' : ''} data-check-step="${escapeHtml(sid)}" />
                  <div>
                    <div class="check-title" style="font-weight: 700;">${idx + 1}. ${escapeHtml(st.title || st)}</div>
                    ${st.description ? `<div style="font-size: 0.86rem; color: var(--text-secondary); margin-top: 3px;">${escapeHtml(st.description)}</div>` : ''}
                  </div>
                </label>
              `;
            }).join('')}
          </div>

          ${rt.bridgeToBusiness ? `
            <div class="surface-soft" style="display: flex; flex-direction: column; gap: 10px;">
              <strong>Готові приймати замовлення після відкриття ФОП?</strong>
              <p style="font-size: 0.88rem; color: var(--text-secondary);">${escapeHtml(rt.bridgeText || 'Опублікуйте свою послугу в кабінеті підприємця, щоб мешканці Житомира знаходили вас у GuideMe Local.')}</p>
              <button type="button" class="btn btn-primary" id="bridge-business-btn">Перейти в кабінет підприємця →</button>
            </div>
          ` : ''}
        </article>

        <!-- Right column: Список документів і Локації Житомира -->
        <div style="display: flex; flex-direction: column; gap: 18px;">
          <article class="surface" style="display: flex; flex-direction: column; gap: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <h3 style="font-size: 1.18rem;">Список документів</h3>
              <span class="badge badge-ok">${docsDone}/${docs.length}</span>
            </div>
            <div class="checklist-box">
              ${docs.map((doc, idx) => {
                const did = doc.id || `d-${idx}`;
                const isChecked = checks.docs.includes(did);
                const label = typeof doc === 'string' ? doc : doc.name;
                return `
                  <label class="check-row ${isChecked ? 'checked' : ''}">
                    <input type="checkbox" ${isChecked ? 'checked' : ''} data-check-doc="${escapeHtml(did)}" />
                    <div>
                      <div class="check-title" style="font-weight: 600;">${escapeHtml(label)}</div>
                      ${doc.required !== undefined ? `<span style="font-size: 0.76rem; color: var(--text-muted);">${doc.required ? 'Обов\'язково' : 'За наявності'}</span>` : ''}
                    </div>
                  </label>
                `;
              }).join('')}
            </div>
          </article>

          <article class="surface" style="display: flex; flex-direction: column; gap: 12px;">
            <h3 style="font-size: 1.18rem;">Локації Житомира</h3>
            ${locations.map((loc) => `
              <div class="surface-soft" style="display: flex; flex-direction: column; gap: 4px;">
                <strong>${escapeHtml(loc.name)}</strong>
                ${loc.role ? `<div style="font-size: 0.86rem; color: var(--text-secondary);">${escapeHtml(loc.role)}</div>` : ''}
                ${loc.address ? `<div style="font-size: 0.88rem; font-weight: 600;">📍 ${escapeHtml(loc.address)}</div>` : ''}
                ${(loc.hours || loc.schedule) ? `<div style="font-size: 0.82rem; color: var(--text-muted);">🕒 ${escapeHtml(loc.hours || loc.schedule)}</div>` : ''}
                ${loc.mapUrl ? `<a href="${escapeHtml(loc.mapUrl)}" target="_blank" rel="noopener noreferrer" style="font-size: 0.84rem; font-weight: 700; margin-top: 4px;">Відкрити на мапі →</a>` : ''}
              </div>
            `).join('')}
          </article>

          ${pitfalls.length ? `
            <article class="surface" style="display: flex; flex-direction: column; gap: 8px;">
              <h3 style="font-size: 1.12rem;">Типові помилки</h3>
              <ul style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; color: var(--warn-text);">
                ${pitfalls.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
              </ul>
            </article>
          ` : ''}

          ${sources.length ? `
            <article class="surface" style="display: flex; flex-direction: column; gap: 8px;">
              <h3 style="font-size: 1.12rem;">Офіційні посилання</h3>
              ${sources.map((src) => `
                <a href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer" style="font-size: 0.9rem; font-weight: 600;">
                  ↗ ${escapeHtml(src.title || src.url)}
                </a>
              `).join('')}
            </article>
          ` : ''}
        </div>
      </div>
    `;

    containerEl.querySelector('#docs-back-quiz')?.addEventListener('click', () => {
      docsState.routeResult = null;
      render();
    });

    containerEl.querySelector('#docs-back-all')?.addEventListener('click', () => {
      docsState.routeResult = null;
      docsState.selectedCategoryId = null;
      docsState.selectedScenarioId = null;
      render();
    });

    containerEl.querySelector('#bridge-business-btn')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('guideme:switch-to-business'));
    });

    containerEl.querySelectorAll('[data-check-step]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.checkStep;
        if (cb.checked) {
          if (!checks.steps.includes(id)) checks.steps.push(id);
        } else {
          checks.steps = checks.steps.filter((x) => x !== id);
        }
        if (rt?.title) checks.title = rt.title;
        checks.answers = { ...docsState.answers };
        saveStoredProgress();
        render();
      });
    });

    containerEl.querySelectorAll('[data-check-doc]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.checkDoc;
        if (cb.checked) {
          if (!checks.docs.includes(id)) checks.docs.push(id);
        } else {
          checks.docs = checks.docs.filter((x) => x !== id);
        }
        if (rt?.title) checks.title = rt.title;
        checks.answers = { ...docsState.answers };
        saveStoredProgress();
        render();
      });
    });

    containerEl.querySelector('#copy-route-btn')?.addEventListener('click', async () => {
      const lines = [
        `GuideMe — ${rt.title}`,
        '',
        'КРОКИ:',
        ...steps.map((s, i) => `${i + 1}. ${s.title || s}${s.description ? ` — ${s.description}` : ''}`),
        '',
        'ДОКУМЕНТИ:',
        ...docs.map((d) => `• ${typeof d === 'string' ? d : d.name}`),
        '',
        'ЛОКАЦІЇ ЖИТОМИРА:',
        ...locations.map((l) => `• ${l.name}${l.address ? ` (${l.address})` : ''}`)
      ].join('\n');

      try {
        await navigator.clipboard.writeText(lines);
        showToast('Маршрут скопійовано в буфер обміну!');
      } catch {
        showToast('Не вдалося автоматично скопіювати. Спробуйте виділити текст вручну.');
      }
    });
  }

  window.addEventListener('guideme:open-doc-route', async (e) => {
    const routeId = e.detail;
    if (!routeId) return;
    if (!docsState.categories.length) {
      await loadCategories();
    }
    const cat = docsState.categories.find((c) => (c.scenarios || []).some((s) => s.id === routeId));
    docsState.selectedCategoryId = cat?.id || docsState.selectedCategoryId;
    docsState.selectedScenarioId = routeId;
    const savedChecks = getRouteChecks(routeId);
    if (savedChecks.answers) {
      docsState.answers = { ...savedChecks.answers };
    }
    docsState.loading = true;
    docsState.error = '';
    render();
    try {
      docsState.routeResult = await api.postDocsRoute(routeId, docsState.answers || {});
    } catch (err) {
      docsState.error = err.message || 'Не вдалося завантажити збережений маршрут.';
    } finally {
      docsState.loading = false;
      render();
    }
  });

  loadCategories();
}
