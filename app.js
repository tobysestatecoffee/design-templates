/**
 * app.js — Template Library client-side application
 *
 * Loads template data + OG cache, merges them, and renders
 * an interactive gallery with category filters, search, sort,
 * tag filtering, and grid/list view toggle.
 */

(function () {
    'use strict';

    // ── State ──────────────────────────────────────────────────────────
    let allTemplates = [];

    let activeTags = new Set();
    let searchQuery = '';
    let sortMode = 'category';


    // ── DOM refs ───────────────────────────────────────────────────────
    const grid = document.getElementById('template-grid');
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const sortSelect = document.getElementById('sort-select');

    const activeFiltersBar = document.getElementById('active-filters');
    const activeFiltersInner = document.getElementById('active-filters-inner');
    const templateCount = document.getElementById('template-count');

    const hamburgerMenu = document.getElementById('hamburger-menu');
    const brandNav = document.getElementById('brand-nav');

    if (hamburgerMenu && brandNav) {
        hamburgerMenu.addEventListener('click', () => {
            const isActive = brandNav.classList.toggle('active');
            hamburgerMenu.classList.toggle('active');
            hamburgerMenu.setAttribute('aria-expanded', isActive);
        });
    }


    // ── Escaping ───────────────────────────────────────────────────────
    function escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }



    // ── Data loading ───────────────────────────────────────────────────
    async function loadData() {
        try {
            // Load YAML as text and parse client-side using js-yaml from CDN
            const [yamlRes, ogRes] = await Promise.all([
                fetch('templates.yml'),
                fetch('og-cache.json').catch(() => null),
            ]);

            const yamlText = await yamlRes.text();
            const data = jsyaml.load(yamlText);
            const templates = data.templates || [];

            let ogCache = {};
            if (ogRes && ogRes.ok) {
                try {
                    ogCache = await ogRes.json();
                } catch {
                    // ignore parse errors
                }
            }

            // Merge OG data
            allTemplates = templates.map((t, i) => {
                const og = ogCache[t.url] || {};
                return {
                    ...t,
                    ogTitle: og.ogTitle || '',
                    ogDescription: og.ogDescription || '',
                    ogImage: og.ogImage || '',
                    ogError: og.error || null,
                    // Computed
                    displayTitle: t.title || og.ogTitle || 'Untitled Template',
                    displayDescription: t.notes || '',
                    displayImage: og.ogImage || '',
                    index: i,
                };
            });

            return true;
        } catch (err) {
            console.error('Failed to load template data:', err);
            return false;
        }
    }

    // ── Filtering & sorting ────────────────────────────────────────────
    function getFilteredTemplates() {
        let filtered = [...allTemplates];



        // Tag filter
        if (activeTags.size > 0) {
            filtered = filtered.filter((t) =>
                [...activeTags].every((tag) =>
                    t.tags && t.tags.some((tt) => tt.toLowerCase() === tag.toLowerCase())
                )
            );
        }

        // Search
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            filtered = filtered.filter((t) => {
                const haystack = [
                    t.displayTitle,
                    t.category,
                    t.displayDescription,
                    ...(t.tags || []),
                    t.notes || '',
                ]
                    .join(' ')
                    .toLowerCase();
                return haystack.includes(q);
            });
        }

        // Sort
        switch (sortMode) {
            case 'az':
                filtered.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle));
                break;
            case 'za':
                filtered.sort((a, b) => b.displayTitle.localeCompare(a.displayTitle));
                break;
            case 'category':
                filtered.sort((a, b) => a.category.localeCompare(b.category));
                break;
            default:
                filtered.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle));
                break;
        }

        return filtered;
    }



    // ── Render active filters bar ──────────────────────────────────────
    function renderActiveFilters() {
        if (activeTags.size === 0) {
            activeFiltersBar.classList.remove('visible');
            return;
        }

        activeFiltersBar.classList.add('visible');

        const chips = [...activeTags]
            .map(
                (tag) =>
                    `<button class="active-tag-chip" data-tag="${escapeHTML(tag)}" aria-label="Remove filter: ${escapeHTML(tag)}">
            ${escapeHTML(tag)} <span class="remove">×</span>
          </button>`
            )
            .join('');

        activeFiltersInner.innerHTML = `
      <span class="filter-label">Filtering by:</span>
      ${chips}
      <button class="clear-filters-btn" id="clear-all-tags">Clear all</button>
    `;

        // Events
        activeFiltersInner.querySelectorAll('.active-tag-chip').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeTags.delete(btn.dataset.tag);
                render();
            });
        });

        const clearBtn = document.getElementById('clear-all-tags');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                activeTags.clear();
                render();
            });
        }
    }

    // ── Render cards ───────────────────────────────────────────────────
    // ── Create Card HTML ───────────────────────────────────────────────
    function createCardHTML(t) {
        const thumbnail = t.displayImage
            ? `<div class="card-thumbnail-wrap">
                <img class="card-thumbnail-bg" src="${escapeHTML(t.displayImage)}" alt="" aria-hidden="true" loading="lazy">
                <img class="card-thumbnail-fg" src="${escapeHTML(t.displayImage)}" alt="${escapeHTML(t.displayTitle)}" loading="lazy" onerror="this.closest('.card-thumbnail-wrap').outerHTML='<div class=\\'card-thumbnail-placeholder\\'>📄</div>'">
               </div>`
            : `<div class="card-thumbnail-placeholder">📄</div>`;

        const description = t.notes
            ? `<p class="card-description">${escapeHTML(t.notes)}</p>`
            : '';

        return `
      <article class="template-card" data-url="${escapeHTML(t.url)}">
        ${thumbnail}
        <div class="card-body">
          <h2 class="card-title">${escapeHTML(t.displayTitle)}</h2>
          ${description}
        </div>
        <div class="card-actions">
          <a class="btn-open" href="${escapeHTML(t.url)}" target="_blank" rel="noopener noreferrer">
            Open in Canva ↗
          </a>
        </div>
      </article>
    `;
    }

    // ── Render cards ───────────────────────────────────────────────────
    function renderCards(filtered) {
        if (filtered.length === 0) {
            grid.innerHTML = `
        <div class="empty-state">
          <div class="icon">🔍</div>
          <h3>No templates found</h3>
          <p>Try adjusting your search or filters.</p>
        </div>
      `;
            grid.classList.remove('categorized-view');
            return;
        }

        // Check if we should use categorized view
        // Explicitly sortMode === 'category' AND we are not in simple list view (optional decision, but scroll implies grid-like cards)
        if (sortMode === 'category') {
            grid.classList.add('categorized-view');

            // Group by category
            const groups = {};
            filtered.forEach(t => {
                const cat = t.category || 'Uncategorized';
                if (!groups[cat]) groups[cat] = [];
                groups[cat].push(t);
            });

            // Sort categories (A-Z)
            const sortedCategories = Object.keys(groups).sort((a, b) => a.localeCompare(b));

            grid.innerHTML = sortedCategories.map(cat => {
                const catTemplates = groups[cat];
                return `
                    <div class="category-section">
                        <div class="category-header">
                            <h2 class="category-title">${escapeHTML(cat)} 
                                <span class="count">${catTemplates.length}</span>
                            </h2>
                        </div>
                        <div class="category-scroll-container">
                            ${catTemplates.map(t => createCardHTML(t)).join('')}
                        </div>
                    </div>
                `;
            }).join('');

            // Initialize scroll arrows after rendering
            setTimeout(() => {
                if (window.initScrollArrows) {
                    window.initScrollArrows();
                }
            }, 0);

        } else {
            // Standard Grid/List view
            grid.classList.remove('categorized-view');
            grid.innerHTML = filtered.map(t => createCardHTML(t)).join('');
        }

        // Card event handlers
        bindCardEvents();
    }

    // ── Bind card events ───────────────────────────────────────────────
    function bindCardEvents() {
        // Tag clicks
        grid.querySelectorAll('.card-tag').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const tag = btn.dataset.tag;
                if (activeTags.has(tag)) {
                    activeTags.delete(tag);
                } else {
                    activeTags.add(tag);
                }
                render();
            });
        });


    }

    // ── Master render ──────────────────────────────────────────────────
    function render() {
        const filtered = getFilteredTemplates();

        renderActiveFilters();
        renderCards(filtered);

        // Update count
        const total = allTemplates.length;
        const showing = filtered.length;
        templateCount.textContent =
            showing === total
                ? `${total} template${total !== 1 ? 's' : ''}`
                : `${showing} of ${total} templates`;


    }

    // ── Event listeners ────────────────────────────────────────────────
    // Search
    searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        searchClear.classList.toggle('visible', searchQuery.length > 0);
        render();
    });

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClear.classList.remove('visible');
        searchInput.focus();
        render();
    });

    // Sort
    sortSelect.addEventListener('change', () => {
        sortMode = sortSelect.value;
        render();
    });




    // ── Init ───────────────────────────────────────────────────────────
    async function init() {
        grid.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <span class="loading-text">Loading templates…</span>
      </div>
    `;

        const ok = await loadData();
        if (ok) {
            render();
        } else {
            grid.innerHTML = `
        <div class="empty-state">
          <div class="icon">⚠️</div>
          <h3>Could not load templates</h3>
          <p>Please check that templates.yml is available.</p>
        </div>
      `;
        }
    }

    // Function to initialize horizontal scroll arrows
    window.initScrollArrows = function () {
        const containers = document.querySelectorAll('.category-scroll-container');

        containers.forEach(container => {
            // Prevent double initialization
            if (container.parentElement.classList.contains('category-scroll-wrapper')) return;

            const wrapper = document.createElement('div');
            wrapper.className = 'category-scroll-wrapper';
            container.parentNode.insertBefore(wrapper, container);
            wrapper.appendChild(container);

            const leftBtn = document.createElement('button');
            leftBtn.className = 'scroll-btn left';
            leftBtn.innerHTML = '←';
            leftBtn.setAttribute('aria-label', 'Scroll left');

            const rightBtn = document.createElement('button');
            rightBtn.className = 'scroll-btn right';
            rightBtn.innerHTML = '→';
            rightBtn.setAttribute('aria-label', 'Scroll right');

            wrapper.appendChild(leftBtn);
            wrapper.appendChild(rightBtn);

            const updateArrows = () => {
                const scrollLeft = container.scrollLeft;
                const maxScroll = container.scrollWidth - container.clientWidth;

                // Show left arrow if we have scrolled right
                if (scrollLeft > 20) {
                    leftBtn.classList.add('is-visible');
                } else {
                    leftBtn.classList.remove('is-visible');
                }

                // Show right arrow if there is more to scroll (with some buffer)
                if (scrollLeft < maxScroll - 20) {
                    rightBtn.classList.add('is-visible');
                } else {
                    rightBtn.classList.remove('is-visible');
                }
            };

            leftBtn.addEventListener('click', () => {
                container.scrollBy({ left: -container.clientWidth * 0.75, behavior: 'smooth' });
            });

            rightBtn.addEventListener('click', () => {
                container.scrollBy({ left: container.clientWidth * 0.75, behavior: 'smooth' });
            });

            container.addEventListener('scroll', updateArrows);
            // Using ResizeObserver for more robust updates
            const resizeObserver = new ResizeObserver(() => updateArrows());
            resizeObserver.observe(container);

            // Initial check
            setTimeout(updateArrows, 100);
        });
    }

    init();
})();
