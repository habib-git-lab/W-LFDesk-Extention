/**
 * WØLFDesk | Engine v6.0
 * - chrome.storage.local (async)
 * - App Groups + Custom Icons
 * - Google/Popular App Library
 * - Responsive Layout + Smart Scroll
 */

/* =========================================
   APP LIBRARY CONSTANTS
   ========================================= */
const GOOGLE_APPS = [
    { name: 'Gmail',     url: 'mail.google.com' },
    { name: 'YouTube',   url: 'youtube.com' },
    { name: 'Drive',     url: 'drive.google.com' },
    { name: 'Docs',      url: 'docs.google.com' },
    { name: 'Sheets',    url: 'sheets.google.com' },
    { name: 'Slides',    url: 'slides.google.com' },
    { name: 'Calendar',  url: 'calendar.google.com' },
    { name: 'Photos',    url: 'photos.google.com' },
    { name: 'Maps',      url: 'maps.google.com' },
    { name: 'Translate', url: 'translate.google.com' },
    { name: 'Keep',      url: 'keep.google.com' },
    { name: 'Meet',      url: 'meet.google.com' },
    { name: 'News',      url: 'news.google.com' },
    { name: 'Forms',     url: 'docs.google.com/forms' },
    { name: 'Earth',     url: 'earth.google.com' },
    { name: 'Play',      url: 'play.google.com' },
];

const DEFAULT_LAUNCHER_APPS = [
    { name: 'Gmail',     url: 'mail.google.com',    iconType: 'default', iconValue: null },
    { name: 'YouTube',   url: 'youtube.com',        iconType: 'default', iconValue: null },
    { name: 'Drive',     url: 'drive.google.com',   iconType: 'default', iconValue: null },
    { name: 'Calendar',  url: 'calendar.google.com',iconType: 'default', iconValue: null },
    { name: 'Photos',    url: 'photos.google.com',  iconType: 'default', iconValue: null },
    { name: 'Meet',      url: 'meet.google.com',    iconType: 'default', iconValue: null }
];

const POPULAR_APPS = [
    { name: 'ChatGPT',   url: 'chat.openai.com' },
    { name: 'GitHub',    url: 'github.com' },
    { name: 'Figma',     url: 'figma.com' },
    { name: 'Notion',    url: 'notion.so' },
    { name: 'Slack',     url: 'slack.com' },
    { name: 'Twitter/X', url: 'x.com' },
    { name: 'LinkedIn',  url: 'linkedin.com' },
    { name: 'Reddit',    url: 'reddit.com' },
    { name: 'Netflix',   url: 'netflix.com' },
    { name: 'Spotify',   url: 'open.spotify.com' },
];

/* =========================================
   STATE
   ========================================= */
const state = {
    apps: [],
    launcherApps: [], // NEW: Dynamic launcher apps
    groups: [],   // [{ id, name, collapsed }]
    bookmarks: { personal: [], work: [] },
    todos: [],
    notes: '',
    activeCategory: 'personal',
    settings: {
        bg: 'radial-gradient(at 0% 0%, #1a1b3a 0%, transparent 50%), radial-gradient(at 100% 0%, #252a5e 0%, transparent 50%), radial-gradient(at 50% 100%, #0b0f1a 0%, transparent 50%)',
        wallpaper: null,
        accent: '#ff4d4d',
        cardOpacity: 0.06,
        cardBlur: 18,
        theme: 'light'
    },
    ui: {
        editIndex: null,
        draggingIndex: null,
        widgetOrder: [] // Persisted order of widget selectors/IDs
    }
};

document.addEventListener('DOMContentLoaded', () => {
    initApp().catch(err => console.error('WØLFDesk | Init Failed:', err));
});

async function initApp() {
    // 1. PHASE 1: CORE INITIALIZATION (Critical Path)
    await loadState();
    initCore();
    
    // 2. PHASE 2: WIDGETS & INTERACTIONS (Deferred Path)
    // Using requestIdleCallback to avoid blocking the main thread during initial render
    const defer = window.requestIdleCallback || ((cb) => setTimeout(cb, 50));
    defer(() => {
        initWidgets();
        console.log('WØLFDesk | Performance Optimization: Widgets Lazy-Loaded');
    });
}

/** Core logic required for the first meaningful paint (Clock, Theme, Layout). */
function initCore() {
    applySettings();
    startClock();
    setupResponsiveLayout();
    setupDelegation();
}

/** Heavier logic for widgets, modals, and drag-and-drop systems. */
function initWidgets() {
    renderAll();
    setupDND();
    setupAppDND();
    setupWidgetDND();
    setupSettingsListeners();
    setupBmIconModal();
    setupAppModal();
    setupLauncherModal();
    setupLauncherDND();
}

/* =========================================
   STATE MANAGEMENT (chrome.storage.local)
   ========================================= */

/** Async load from chrome.storage.local. Falls back to legacy localStorage. */
function loadState() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['WOLFDESK_STATE'], (result) => {
            if (chrome.runtime.lastError) {
                console.warn('WØLFDesk | Storage read error:', chrome.runtime.lastError);
                resolve();
                return;
            }
            if (result.WOLFDESK_STATE) {
                try { _mergeState(JSON.parse(result.WOLFDESK_STATE)); }
                catch(e) { console.warn('WØLFDesk | State corrupted, using defaults.'); }
            } else {
                _migrateFromLocalStorage();
            }
            resolve();
        });
    });
}

function _migrateFromLocalStorage() {
    try {
        const raw = localStorage.getItem('WOLFDESK_STATE');
        if (raw) {
            _mergeState(JSON.parse(raw));
            saveState();
            localStorage.removeItem('WOLFDESK_STATE');
            console.log('WØLFDesk | Migrated localStorage → chrome.storage.local');
        } else {
            // Fresh install defaults
            state.apps = [
                { name: 'YouTube', url: 'youtube.com',        iconType: 'default', iconValue: null, group: null },
                { name: 'Gmail',   url: 'mail.google.com',    iconType: 'default', iconValue: null, group: null },
                { name: 'ChatGPT', url: 'chat.openai.com',    iconType: 'default', iconValue: null, group: null },
            ];
            state.launcherApps = [...DEFAULT_LAUNCHER_APPS];
            saveState();
        }
    } catch(e) { console.warn('WØLFDesk | Migration failed.'); }
}

function _mergeState(p) {
    state.apps    = (p.apps || []).map(a => ({
        name: a.name, url: a.url,
        iconType:  a.iconType  || 'default',
        iconValue: a.iconValue || null,
        group:     a.group     || null,
    }));
    state.launcherApps = (p.launcherApps || [...DEFAULT_LAUNCHER_APPS]).map(a => ({
        name: a.name, url: a.url,
        iconType: a.iconType || 'default',
        iconValue: a.iconValue || null
    }));
    state.groups       = p.groups       || [];
    state.bookmarks    = p.bookmarks    || { personal: [], work: [] };
    state.todos        = p.todos        || [];
    state.notes        = p.notes        || '';
    state.activeCategory = p.activeCategory || 'personal';
    state.settings     = { ...state.settings, ...(p.settings || {}) };
    state.ui.widgetOrder = p.ui?.widgetOrder || [];
}

function saveState() {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
        chrome.storage.local.set({ WOLFDESK_STATE: JSON.stringify(state) }, () => {
            if (chrome.runtime.lastError) console.error('WØLFDesk | Save error:', chrome.runtime.lastError);
        });
    }, 250); 
}

function applySettings() {
    const root = document.documentElement;
    if (!root) return;
    
    root.style.setProperty('--accent', state.settings.accent);
    root.style.setProperty('--accent-soft', state.settings.accent + '26');
    root.style.setProperty('--card-opacity', state.settings.cardOpacity);
    root.style.setProperty('--card-blur', state.settings.cardBlur + 'px');
    
    // Theme Base Color
    const isDark = state.settings.theme === 'dark';
    root.style.setProperty('--card-bg-base', isDark ? '18, 18, 24' : '255, 255, 255');
    
    // Update Theme UI
    const lightBtn = document.getElementById("theme-light-btn");
    const darkBtn = document.getElementById("theme-dark-btn");
    if (lightBtn && darkBtn) {
        lightBtn.classList.toggle("active", !isDark);
        darkBtn.classList.toggle("active", isDark);
    }
    
    // Update Slider UI
    const opSlider = document.getElementById("widget-opacity-slider");
    const blSlider = document.getElementById("widget-blur-slider");
    const opVal = document.getElementById("val-opacity");
    const blVal = document.getElementById("val-blur");

    if (opSlider) {
        // Map 0.01-0.15 back to 0-100
        const raw = ((state.settings.cardOpacity - 0.01) / 0.14) * 100;
        opSlider.value = raw;
    }
    if (blSlider) blSlider.value = state.settings.cardBlur;
    if (opVal) opVal.textContent = Math.max(1, Math.round(state.settings.cardOpacity * 100)) + "%";
    if (blVal) blVal.textContent = state.settings.cardBlur + "px";

    const bg = document.querySelector(".os-background");
    if (bg) {
        if (state.settings.wallpaper) {
            bg.style.backgroundImage = `url(${state.settings.wallpaper})`;
            bg.style.backgroundSize = "cover";
            bg.style.backgroundPosition = "center";
            bg.style.backgroundRepeat = "no-repeat";
        } else {
            bg.style.background = state.settings.bg;
            bg.style.backgroundImage = "none";
        }
    }

    const picker = document.getElementById("accent-picker");
    if (picker) picker.value = state.settings.accent;
}

/* =========================================
   EVENT SYSTEM (DELEGATION)
   ========================================= */

function setupDelegation() {
    document.addEventListener("click", (e) => {
        const target = e.target.closest("[data-action]");
        if (!target) {
            // Check for direct interactions with specific elements not caught by data-action
            if (e.target.matches(".modal-overlay")) toggleModal(null, false);
            
            // Handle List Actions (Edit/Delete)
            const delApp = e.target.closest(".del-app");
            if (delApp) deleteApp(delApp.dataset.index);
            
            const editApp = e.target.closest(".edit-app");
            if (editApp) editAppFn(editApp.dataset.index);
            
            const delBm = e.target.closest(".del-bm");
            if (delBm) deleteBookmark(delBm.dataset.index);
            
            const delTodo = e.target.closest(".del-todo");
            if (delTodo) deleteTodo(delTodo.dataset.index);
            
            const checkTodo = e.target.closest(".todo-check");
            if (checkTodo) toggleTodo(checkTodo.dataset.index);

            // Bookmark Tabs
            const tab = e.target.closest(".bm-tab");
            if (tab && tab.dataset.category) {
                state.activeCategory = tab.dataset.category;
                saveState();
                renderTabs();
                renderBookmarks();
            }
            return;
        }

        const action = target.dataset.action;
        handleAction(action, target);
    });

    // Input Sync (Notes)
    const notesArea = document.getElementById("notes-area");
    if (notesArea) {
        notesArea.addEventListener("input", (e) => {
            state.notes = e.target.value;
            debounceSave();
        });
    }

    // Keyboard Shortcuts
    document.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            if (document.activeElement.id === "todo-input") addTodo();
            if (document.activeElement.id === "main-search") performSearch(document.activeElement.value);
        }
    });
}

function handleAction(action, el) {
    switch(action) {
        case 'open-app-modal':   resetAppModal(); toggleModal('app-modal', true); break;
        case 'open-bm-modal':    toggleModal('bm-modal', true); break;
        case 'open-settings':    toggleModal('settings-modal', true); break;
        case 'open-group-modal': renderGroupsList(); toggleModal('group-modal', true); break;
        case 'close-modals':     toggleModal(null, false); break;
        case 'save-app':         saveApp(); break;
        case 'save-bm':          saveBookmark(); break;
        case 'add-todo':         addTodo(); break;
        case 'add-group':        addGroup(); break;
        case 'switch-s-tab':     switchSettingsTab(el); break;
        case 'toggle-group':     toggleGroupCollapse(el.dataset.groupId); break;
        case 'set-bg':
            state.settings.wallpaper = null;
            state.settings.bg = el.dataset.bg;
            applySettings(); saveState(); break;
        case 'reset-all': resetSettings(); break;
        case 'set-theme':
            state.settings.theme = el.dataset.value;
            applySettings(); saveState(); break;
        case 'open-launcher-modal': resetLauncherModal(); toggleModal('launcher-modal', true); break;
        case 'save-launcher-app':   saveLauncherApp(); break;
    }
}

/* =========================================
   MODAL SYSTEM
   ========================================= */

function toggleModal(id, show) {
    const overlay = document.getElementById("modal-overlay");
    if (!overlay) return;

    if (!show) {
        overlay.classList.remove('active');
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
        state.ui.editIndex = null;
        const title = document.getElementById('app-modal-title');
        if (title) title.textContent = 'ADD APPLICATION';
        resetBmIconModal();
        return;
    }

    const modal = document.getElementById(id);
    if (!modal) return;

    overlay.classList.add("active");
    document.querySelectorAll(".modal").forEach(m => m.classList.remove("active"));
    modal.classList.add("active");
}

/* =========================================
   UI COMPONENTS
   ========================================= */

function renderAll() {
    renderApps();
    renderLauncherApps(); // NEW
    renderBookmarks();
    renderTodos();
    renderTabs();
    const notes = document.getElementById("notes-area");
    if (notes) notes.value = state.notes;
}

/* =========================================
   RENDER: APPS WITH GROUPS + ICONS
   ========================================= */

/** Build the icon HTML for an app card (48px container). */
function buildAppIcon(app) {
    const domain = (app.url || '').replace(/^https?:\/\//, '').split('/')[0];
    const favicon = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;
    const fallback = `https://www.google.com/s2/favicons?sz=64&domain=google.com`;

    if (app.iconType === 'emoji' && app.iconValue) {
        return `<div class="app-icon-wrap"><span class="app-icon-emoji">${app.iconValue}</span></div>`;
    }
    if (app.iconType === 'image' && app.iconValue) {
        return `<div class="app-icon-wrap"><img src="${app.iconValue}" class="app-icon-img" onerror="this.src='${favicon}';this.onerror=function(){this.src='${fallback}';}"></div>`;
    }
    // default / backward-compat favicon
    return `<div class="app-icon-wrap"><img src="${favicon}" class="app-icon-img" onerror="this.src='${fallback}'"></div>`;
}

/** Render a single app card. */
function _renderAppCard(app, i) {
    const href = app.url.startsWith('http') ? app.url : `https://${app.url}`;
    return `
        <div class="app-card" draggable="true" data-app-index="${i}" style="animation-delay:${i * 0.04}s">
            <a href="${href}" target="_blank" rel="noopener noreferrer" class="app-link">
                ${buildAppIcon(app)}
                <span class="app-name">${app.name}</span>
            </a>
            <div class="app-actions">
                <button class="edit-app" data-index="${i}">✎</button>
                <button class="del-app" data-index="${i}">✕</button>
            </div>
        </div>`;
}

function renderApps() {
    const container = document.getElementById('apps-container');
    if (!container) return;

    if (state.groups.length === 0) {
        // No groups — flat render
        container.innerHTML = `<div class="apps-grid">${
            state.apps.map((app, i) => _renderAppCard(app, i)).join('')
        }</div>`;
    } else {
        // Render by group
        const grouped = {};
        const ungrouped = [];
        state.groups.forEach(g => { grouped[g.id] = []; });
        state.apps.forEach((app, i) => {
            const obj = { app, i };
            if (app.group && grouped[app.group] !== undefined) {
                grouped[app.group].push(obj);
            } else {
                ungrouped.push(obj);
            }
        });

        let html = '';
        // Ungrouped apps first (no header)
        if (ungrouped.length > 0) {
            html += `<div class="apps-grid" data-group-id="">${
                ungrouped.map(({ app, i }) => _renderAppCard(app, i)).join('')
            }</div>`;
        }
        // Grouped apps with collapsible headers
        state.groups.forEach(g => {
            const appsInGroup = grouped[g.id] || [];
            const collapsedClass = g.collapsed ? 'collapsed' : '';
            html += `
                <div class="app-group ${collapsedClass}" data-group-id="${g.id}">
                    <div class="app-group-header">
                        <span class="app-group-name">${g.name}</span>
                        <button class="app-group-toggle action-trigger" data-action="toggle-group" data-group-id="${g.id}">&#9660;</button>
                    </div>
                    <div class="apps-grid" data-group-id="${g.id}">${
                        appsInGroup.map(({ app, i }) => _renderAppCard(app, i)).join('')
                    }</div>
                </div>`;
        });
        container.innerHTML = html;
    }

    // Re-attach DnD after render
    setupAppDND();
}

/* =========================================
   RENDER: LAUNCHER WIDGET APPS
   ========================================= */

function buildLauncherIcon(app) {
    const domain = (app.url || '').replace(/^https?:\/\//, '').split('/')[0];
    const favicon = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;

    if (app.iconType === 'emoji' && app.iconValue) {
        return `<div class="g-app-icon-wrap"><span class="emoji">${app.iconValue}</span></div>`;
    }
    if (app.iconType === 'image' && app.iconValue) {
        return `<div class="g-app-icon-wrap"><img src="${app.iconValue}" loading="lazy" onerror="this.src='${favicon}';this.onerror=null;"></div>`;
    }
    // Default fallback
    return `<div class="g-app-icon-wrap"><img src="${favicon}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=letter-fallback>${app.name.charAt(0)}</span>'"></div>`;
}

function renderLauncherApps() {
    const grid = document.getElementById('launcher-grid');
    if (!grid) return;

    grid.innerHTML = state.launcherApps.map((app, i) => {
        const href = app.url.startsWith('http') ? app.url : `https://${app.url}`;
        return `
            <div class="g-app-item" draggable="true" data-launcher-index="${i}">
                <a href="${href}" target="_blank" rel="noopener noreferrer" style="text-decoration:none; display:contents;">
                    ${buildLauncherIcon(app)}
                    <span>${app.name}</span>
                </a>
            </div>`;
    }).join('');

    // Re-attach listeners for context menu
    grid.querySelectorAll('.g-app-item').forEach(item => {
        // Right click
        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showLauncherContextMenu(e, item.dataset.launcherIndex);
        });

        // Long press (for touch/mobile feel)
        let pressTimer;
        item.addEventListener('mousedown', () => {
            pressTimer = window.setTimeout(() => showLauncherContextMenu({ clientX: item.getBoundingClientRect().left, clientY: item.getBoundingClientRect().top }, item.dataset.launcherIndex), 600);
        });
        item.addEventListener('mouseup', () => clearTimeout(pressTimer));
        item.addEventListener('mouseleave', () => clearTimeout(pressTimer));
    });

    setupLauncherDND();
}

function showLauncherContextMenu(e, index) {
    // Simple implementation: alert-based or custom overlay. 
    // Requirement says "Show options: Edit, Delete".
    // I'll use a simple native confirm/prompt for now or a custom one if preferred.
    // For premium feel, let's use a quick toast-like action menu or just open the modal.
    
    // Actually, let's just trigger edit for simplicity and premium UX
    const action = confirm(`Edit or Delete "${state.launcherApps[index].name}"?\n\nOK = Edit\nCancel = Delete (or ignore)`);
    if (action) {
        editLauncherApp(index);
    } else {
        if (confirm("Delete this app from launcher?")) {
            deleteLauncherApp(index);
        }
    }
}

/* =========================================
   LAUNCHER MODAL LOGIC
   ========================================= */

let editLauncherIndex = null;

function setupLauncherModal() {
    const typeEl = document.getElementById('launcher-icon-type');
    const valWrap = document.getElementById('launcher-icon-value-wrap');
    const labelEl = document.getElementById('launcher-icon-label');
    const valEl   = document.getElementById('launcher-icon-value');

    if (typeEl) {
        typeEl.addEventListener('change', () => {
            const t = typeEl.value;
            if (t === 'default') {
                if (valWrap) valWrap.style.display = 'none';
            } else {
                if (valWrap) valWrap.style.display = 'flex';
                if (labelEl) labelEl.textContent = t === 'emoji' ? 'Emoji' : 'Image URL';
                if (valEl) valEl.placeholder = t === 'emoji' ? 'e.g. \uD83D\uDE80' : 'https://...';
            }
        });
    }
}

function resetLauncherModal() {
    editLauncherIndex = null;
    document.getElementById('launcher-modal-title').textContent = 'ADD APP TO WIDGET';
    document.getElementById('launcher-name').value = '';
    document.getElementById('launcher-url').value = '';
    document.getElementById('launcher-icon-type').value = 'default';
    document.getElementById('launcher-icon-value').value = '';
    document.getElementById('launcher-icon-value-wrap').style.display = 'none';
}

function saveLauncherApp() {
    const name = document.getElementById('launcher-name').value.trim();
    const url  = document.getElementById('launcher-url').value.trim();
    if (!name || !url) return;

    const iconType  = document.getElementById('launcher-icon-type').value;
    const iconValue = document.getElementById('launcher-icon-value').value.trim();

    const appObj = { name, url, iconType, iconValue: iconValue || null };

    if (editLauncherIndex !== null) {
        state.launcherApps[editLauncherIndex] = appObj;
    } else {
        state.launcherApps.push(appObj);
    }

    saveState();
    renderLauncherApps();
    toggleModal(null, false);
}

function editLauncherApp(i) {
    editLauncherIndex = i;
    const app = state.launcherApps[i];
    
    document.getElementById('launcher-modal-title').textContent = 'EDIT APP';
    document.getElementById('launcher-name').value = app.name;
    document.getElementById('launcher-url').value = app.url;
    document.getElementById('launcher-icon-type').value = app.iconType;
    
    const valWrap = document.getElementById('launcher-icon-value-wrap');
    const valEl = document.getElementById('launcher-icon-value');
    valEl.value = app.iconValue || '';
    valWrap.style.display = app.iconType === 'default' ? 'none' : 'flex';
    
    toggleModal('launcher-modal', true);
}

function deleteLauncherApp(i) {
    state.launcherApps.splice(i, 1);
    saveState();
    renderLauncherApps();
}

function setupLauncherDND() {
    const grid = document.getElementById('launcher-grid');
    if (!grid) return;

    let dragSrcIndex = null;

    grid.addEventListener('dragstart', (e) => {
        const item = e.target.closest('.g-app-item');
        if (!item) return;
        dragSrcIndex = parseInt(item.dataset.launcherIndex);
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    });

    grid.addEventListener('dragover', (e) => {
        e.preventDefault();
        const item = e.target.closest('.g-app-item');
        if (item && parseInt(item.dataset.launcherIndex) !== dragSrcIndex) {
            item.classList.add('drag-over');
        }
    });

    grid.addEventListener('dragleave', (e) => {
        const item = e.target.closest('.g-app-item');
        if (item) item.classList.remove('drag-over');
    });

    grid.addEventListener('drop', (e) => {
        e.preventDefault();
        const item = e.target.closest('.g-app-item');
        if (!item || dragSrcIndex === null) return;
        const dropIndex = parseInt(item.dataset.launcherIndex);
        
        if (dragSrcIndex !== dropIndex) {
            const moved = state.launcherApps.splice(dragSrcIndex, 1)[0];
            state.launcherApps.splice(dropIndex, 0, moved);
            saveState();
            renderLauncherApps();
        }
    });

    grid.addEventListener('dragend', () => {
        grid.querySelectorAll('.g-app-item').forEach(i => i.classList.remove('dragging', 'drag-over'));
    });
}


/**
 * Builds the icon HTML for a bookmark item.
 * Handles emoji, image URL, none (letter fallback), and legacy (favicon) modes.
 * @param {object} bm - The bookmark object
 * @returns {string} - HTML string for the icon container
 */
function buildBmIcon(bm) {
    // --- BACKWARD COMPATIBILITY: old items have no iconType ---
    if (!bm.iconType) {
        // Legacy: show the Google favicon as before
        const domain = bm.url.replace(/^https?:\/\//, '').split('/')[0];
        return `<div class="bm-icon-wrap">
            <img src="https://www.google.com/s2/favicons?sz=32&domain=${domain}" class="bm-img" onerror="this.parentElement.innerHTML='<span class=bm-letter>${bm.name.charAt(0)}</span>'">
        </div>`;
    }

    if (bm.iconType === 'emoji' && bm.iconValue) {
        return `<div class="bm-icon-wrap"><span class="bm-emoji">${bm.iconValue}</span></div>`;
    }

    if (bm.iconType === 'image' && bm.iconValue) {
        return `<div class="bm-icon-wrap">
            <img src="${bm.iconValue}" class="bm-img" onerror="this.parentElement.innerHTML='<span class=bm-letter>${bm.name.charAt(0)}</span>'">
        </div>`;
    }

    // "none" or missing iconValue → first letter fallback
    return `<div class="bm-icon-wrap"><span class="bm-letter">${bm.name.charAt(0)}</span></div>`;
}

function renderBookmarks() {
    const container = document.getElementById("bookmark-list");
    if (!container) return;
    const current = state.bookmarks[state.activeCategory] || [];
    
    if (current.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-dim); font-size: 0.8rem; opacity: 0.5;">
                <p>No collections here yet.</p>
                <p style="font-size: 0.7rem; margin-top: 8px;">Click + to add a link.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = current.map((bm, i) => `
        <li class="bm-item-wrap" draggable="true" data-index="${i}">
            <div class="bm-item">
                <a href="${bm.url.startsWith('http') ? bm.url : 'https://' + bm.url}" target="_blank" rel="noopener noreferrer" class="bm-link">
                    ${buildBmIcon(bm)}
                    <span class="bm-name">${bm.name}</span>
                    <span class="bm-arrow">→</span>
                </a>
                <button class="del-bm" data-index="${i}">✕</button>
            </div>
        </li>
    `).join("");
}

function renderTodos() {
    const list = document.getElementById("todo-list");
    const count = document.getElementById("todo-count");
    if (count) count.textContent = state.todos.filter(t => !t.done).length;
    if (list) {
        list.innerHTML = state.todos.map((t, i) => `
            <li class="todo-item">
                <label class="todo-check-wrap">
                    <input type="checkbox" class="todo-check" data-index="${i}" ${t.done ? 'checked' : ''}>
                    <span class="checkmark"></span>
                </label>
                <span class="todo-text">${t.text}</span>
                <button class="del-todo" data-index="${i}">✕</button>
            </li>
        `).join("");
    }
}

function renderTabs() {
    const container = document.getElementById("bookmark-tabs");
    if (!container) return;
    const cats = Object.keys(state.bookmarks);
    container.innerHTML = cats.map(cat => `
        <div class="bm-tab pill-tab ${cat === state.activeCategory ? 'active' : ''}" data-category="${cat}">
            ${cat.toUpperCase()}
        </div>
    `).join("");
}

/* =========================================
   CORE FUNCTIONALITY
   ========================================= */

function saveApp() {
    const nameEl = document.getElementById('app-name');
    const urlEl  = document.getElementById('app-url');
    if (!nameEl || !urlEl) return;

    const name = nameEl.value.trim();
    const url  = urlEl.value.trim();
    if (!name || !url) return;

    const iconType  = document.getElementById('app-icon-type')?.value  || 'default';
    const iconValue = document.getElementById('app-icon-value')?.value.trim() || null;
    const group     = document.getElementById('app-group-select')?.value || null;

    const appObj = { name, url, iconType, iconValue: iconValue || null, group: group || null };

    if (state.ui.editIndex !== null) {
        state.apps[state.ui.editIndex] = appObj;
    } else {
        state.apps.push(appObj);
    }

    saveState();
    renderApps();
    toggleModal(null, false);
}

function editAppFn(i) {
    state.ui.editIndex = parseInt(i);
    const app = state.apps[i];
    if (!app) return;

    // Switch to Custom tab
    _switchAppTab('custom');

    const nameEl  = document.getElementById('app-name');
    const urlEl   = document.getElementById('app-url');
    const typeEl  = document.getElementById('app-icon-type');
    const valWrap = document.getElementById('app-icon-value-wrap');
    const valEl   = document.getElementById('app-icon-value');
    const grpEl   = document.getElementById('app-group-select');
    const title   = document.getElementById('app-modal-title');

    if (nameEl)  nameEl.value  = app.name;
    if (urlEl)   urlEl.value   = app.url;
    if (typeEl)  { typeEl.value = app.iconType || 'default'; typeEl.dispatchEvent(new Event('change')); }
    if (valEl)   valEl.value   = app.iconValue || '';
    if (grpEl)   grpEl.value   = app.group     || '';
    if (title)   title.textContent = 'EDIT APPLICATION';
    if (valWrap) valWrap.style.display = (app.iconType && app.iconType !== 'default') ? 'flex' : 'none';

    toggleModal('app-modal', true);
}

function deleteApp(i) {
    if (confirm("Remove this application?")) {
        state.apps.splice(i, 1);
        saveState();
        renderApps();
    }
}

function saveBookmark() {
    const nameEl = document.getElementById("bm-name");
    const urlEl = document.getElementById("bm-url");
    if (!nameEl || !urlEl) return;

    const name = nameEl.value.trim();
    const url = urlEl.value.trim();
    if (!name || !url) return;

    // Read icon fields
    const iconType = (document.getElementById("bm-icon-type")?.value || "none");
    const iconValue = (document.getElementById("bm-icon-value")?.value.trim() || null);

    if (!state.bookmarks[state.activeCategory]) state.bookmarks[state.activeCategory] = [];
    state.bookmarks[state.activeCategory].push({ name, url, iconType, iconValue });

    saveState();
    renderBookmarks();
    toggleModal(null, false);
    nameEl.value = "";
    urlEl.value = "";
}

function deleteBookmark(i) {
    state.bookmarks[state.activeCategory].splice(i, 1);
    saveState();
    renderBookmarks();
}

function addTodo() {
    const input = document.getElementById("todo-input");
    if (!input) return;
    const text = input.value.trim();
    if (text) {
        state.todos.unshift({ text, done: false });
        input.value = "";
        saveState();
        renderTodos();
    }
}

function toggleTodo(i) {
    state.todos[i].done = !state.todos[i].done;
    saveState();
    renderTodos();
}

function deleteTodo(i) {
    state.todos.splice(i, 1);
    saveState();
    renderTodos();
}

function switchSettingsTab(el) {
    document.querySelectorAll(".s-pane").forEach(p => p.style.display = "none");
    document.querySelectorAll(".settings-tabs button").forEach(b => b.classList.remove("active"));
    
    el.classList.add("active");
    const pane = document.getElementById(el.dataset.tab);
    if (pane) pane.style.display = "block";
}

function setupSettingsListeners() {
    const picker = document.getElementById("accent-picker");
    if (picker) {
        picker.addEventListener("input", (e) => {
            state.settings.accent = e.target.value;
            applySettings();
            debounceSave();
        });
    }

    const opSlider = document.getElementById("widget-opacity-slider");
    if (opSlider) {
        opSlider.addEventListener("input", (e) => {
            const raw = e.target.value;
            // Map 0-100 to 0.01-0.15
            const mapped = 0.01 + (raw / 100) * 0.14;
            state.settings.cardOpacity = mapped;
            applySettings();
            debounceSave();
        });
    }

    const blSlider = document.getElementById("widget-blur-slider");
    if (blSlider) {
        blSlider.addEventListener("input", (e) => {
            state.settings.cardBlur = e.target.value;
            applySettings();
            debounceSave();
        });
    }

    const wallUpload = document.getElementById("wallpaper-upload");
    if (wallUpload) {
        wallUpload.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                state.settings.wallpaper = event.target.result;
                applySettings();
                saveState();
            };
            reader.readAsDataURL(file);
        });
    }
}

function setupDND() {
    const list = document.getElementById("bookmark-list");
    if (!list) return;
    
    list.addEventListener("dragstart", (e) => {
        const item = e.target.closest(".bm-item-wrap");
        if (item) {
            state.ui.draggingIndex = parseInt(item.dataset.index);
            item.classList.add("dragging");
        }
    });

    list.addEventListener("dragover", (e) => {
        e.preventDefault();
        const dragging = list.querySelector(".dragging");
        const target = e.target.closest(".bm-item-wrap");
        if (target && target !== dragging) {
            const rect = target.getBoundingClientRect();
            const next = (e.clientY - rect.top) / (rect.bottom - rect.top) > 0.5;
            list.insertBefore(dragging, next ? target.nextSibling : target);
        }
    });

    list.addEventListener("drop", (e) => {
        e.preventDefault();
        const items = Array.from(list.querySelectorAll(".bm-item-wrap"));
        const currentCat = state.bookmarks[state.activeCategory];
        state.bookmarks[state.activeCategory] = items.map(item => currentCat[parseInt(item.dataset.index)]);
        saveState();
        renderBookmarks();
    });
}

function resetSettings() {
    if (confirm("Factory reset WØLFDesk? All data will be lost.")) {
        localStorage.clear();
        location.reload();
    }
}

function startClock() {
    const up = () => {
        const now = new Date();
        const time = document.getElementById("clock-time");
        const date = document.getElementById("clock-date");
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        if (time) time.textContent = `${hours}:${minutes}`;
        if (date) date.textContent = now.toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });
    };
    up(); setInterval(up, 1000);
}

function performSearch(q) {
    if (q.trim()) {
        const url = q.includes('.') && !q.includes(' ') ? (q.startsWith('http') ? q : 'https://' + q) : `https://google.com/search?q=${encodeURIComponent(q)}`;
        window.location.href = url;
    }
}

let saveTimeout;
function debounceSave() {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(saveState, 500);
}

/* =========================================
   FEATURE 1: RESPONSIVE LAYOUT ENGINE
   ========================================= */

/**
 * setupResponsiveLayout
 *
 * Dual-listener strategy (spec requirement: NOT only ResizeObserver):
 *   1. ResizeObserver — pixel-accurate, fires on element resize
 *   2. window 'resize' event — catches maximize/restore/window-snap scenarios
 *
 * Scroll logic:
 *   IF window.innerWidth < 1100 OR window.innerHeight < 700 → SCROLL MODE
 *   ELSE → CLEAN FULLSCREEN MODE
 */
function setupResponsiveLayout() {
    let resizeTimer;
    const applyMode = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            const w = window.innerWidth;
        const h = window.innerHeight;
        const body = document.body;
        const appEl = document.querySelector('.app');

        if (!appEl) return;

        if (w < 1100 || h < 700) {
            // SCROLL MODE: windowed / small screen
            body.style.overflowY = 'auto';
            appEl.style.minHeight = 'auto';
        } else {
            // CLEAN MODE: fullscreen / large window (no visible scroll)
            body.style.overflowY = 'hidden';
            appEl.style.minHeight = '100vh';
        }
    }, 150);
};

    // Run immediately on init
    applyMode();

    // Listener 1: ResizeObserver (accurate, fires on element resize)
    if (window.ResizeObserver) {
        const observer = new ResizeObserver(applyMode);
        observer.observe(document.documentElement);
    }

    // Listener 2: window resize event (catches snap/restore/maximize)
    // Using passive flag for performance (no preventDefault needed)
    window.addEventListener('resize', applyMode, { passive: true });
}

/* =========================================
   FEATURE 2: BOOKMARK ICON MODAL SYSTEM
   ========================================= */

/**
 * setupBmIconModal — Attaches event listeners to the icon type dropdown.
 * Shows/hides the icon value input and updates the live preview chip.
 */
function setupBmIconModal() {
    const iconTypeEl = document.getElementById('bm-icon-type');
    const iconValueWrap = document.getElementById('bm-icon-value-wrap');
    const iconValueEl = document.getElementById('bm-icon-value');
    const iconLabelEl = document.getElementById('bm-icon-label');
    const previewEl = document.getElementById('bm-icon-preview');
    const swatchEl = document.getElementById('bm-preview-swatch');
    const previewTextEl = document.getElementById('bm-preview-text');

    if (!iconTypeEl) return;

    const updatePreview = () => {
        const type = iconTypeEl.value;
        const val = iconValueEl ? iconValueEl.value.trim() : '';

        if (!previewEl || !swatchEl || !previewTextEl) return;

        if (type === 'none' || !val) {
            previewEl.style.display = 'none';
            return;
        }

        previewEl.style.display = 'flex';

        if (type === 'emoji') {
            swatchEl.innerHTML = val || '?';
            previewTextEl.textContent = 'Emoji preview';
        } else if (type === 'image') {
            swatchEl.innerHTML = `<img src="${val}" onerror="this.parentElement.innerHTML='❌'" style="width:100%;height:100%;object-fit:cover;border-radius:6px">`;
            previewTextEl.textContent = 'Image preview (will load if URL is valid)';
        }
    };

    iconTypeEl.addEventListener('change', () => {
        const type = iconTypeEl.value;

        // --- RESET input value whenever user switches type ---
        if (iconValueEl) iconValueEl.value = '';
        if (previewEl) previewEl.style.display = 'none';
        if (swatchEl) swatchEl.innerHTML = '?';

        if (type === 'none') {
            if (iconValueWrap) iconValueWrap.style.display = 'none';
        } else {
            if (iconValueWrap) {
                iconValueWrap.style.display = 'flex';
                iconValueWrap.style.flexDirection = 'column';
                iconValueWrap.style.gap = '8px';
            }
            if (iconLabelEl) {
                iconLabelEl.textContent = type === 'emoji' ? 'Paste your Emoji' : 'Image URL';
            }
            if (iconValueEl) {
                iconValueEl.placeholder = type === 'emoji'
                    ? 'e.g. \uD83D\uDE80 or \uD83D\uDCCC'
                    : 'e.g. https://example.com/icon.png';
                // Focus the field automatically for better UX
                setTimeout(() => iconValueEl.focus(), 50);
            }
        }
        // No preview yet since value was just cleared
    });

    if (iconValueEl) {
        iconValueEl.addEventListener('input', updatePreview);
    }
}

/**
 * resetBmIconModal — Resets the bookmark modal icon selector to its default state.
 * Called every time the modal is closed.
 */
function resetBmIconModal() {
    const iconTypeEl = document.getElementById('bm-icon-type');
    const iconValueWrap = document.getElementById('bm-icon-value-wrap');
    const iconValueEl = document.getElementById('bm-icon-value');
    const previewEl = document.getElementById('bm-icon-preview');
    const bmTitleEl = document.getElementById('bm-modal-title');

    if (iconTypeEl) iconTypeEl.value = 'none';
    if (iconValueEl) iconValueEl.value = '';
    if (iconValueWrap) iconValueWrap.style.display = 'none';
    if (previewEl) previewEl.style.display = 'none';
    if (bmTitleEl) bmTitleEl.textContent = 'NEW COLLECTION';
}

/* =========================================
   APP MODAL SYSTEM (Tabs + Quick Add + Icon)
   ========================================= */

function setupAppModal() {
    // --- Tab switching ---
    const tabBar = document.getElementById('app-modal-tab-bar');
    if (tabBar) {
        tabBar.addEventListener('click', (e) => {
            const btn = e.target.closest('.app-tab-btn');
            if (btn && btn.dataset.appTab) _switchAppTab(btn.dataset.appTab);
        });
    }

    // --- Icon type dropdown in Custom tab ---
    const iconTypeEl = document.getElementById('app-icon-type');
    const iconValWrap = document.getElementById('app-icon-value-wrap');
    const iconLabelEl = document.getElementById('app-icon-label');
    const iconValEl   = document.getElementById('app-icon-value');

    if (iconTypeEl) {
        iconTypeEl.addEventListener('change', () => {
            const t = iconTypeEl.value;
            if (iconValEl) iconValEl.value = '';
            if (t === 'default') {
                if (iconValWrap) iconValWrap.style.display = 'none';
            } else {
                if (iconValWrap) { iconValWrap.style.display = 'flex'; iconValWrap.style.flexDirection = 'column'; iconValWrap.style.gap = '8px'; }
                if (iconLabelEl) iconLabelEl.textContent = t === 'emoji' ? 'Paste Emoji' : 'Image URL';
                if (iconValEl) {
                    iconValEl.placeholder = t === 'emoji' ? 'e.g. \uD83D\uDE80 or \uD83D\uDCBB' : 'e.g. https://example.com/icon.png';
                    setTimeout(() => iconValEl.focus(), 50);
                }
            }
        });
    }

    // --- Populate quick-add grids ---
    _renderQuickGrid('quick-google-grid', GOOGLE_APPS);
    _renderQuickGrid('quick-popular-grid', POPULAR_APPS);
}

/** Render a quick-add picker grid (Google or Popular). */
function _renderQuickGrid(containerId, appList) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const addedUrls = new Set(state.apps.map(a => a.url.toLowerCase()));
    el.innerHTML = appList.map(app => {
        const domain = app.url.replace(/^https?:\/\//, '').split('/')[0];
        const isAdded = addedUrls.has(app.url.toLowerCase());
        return `<div class="quick-app-chip${isAdded ? ' already-added' : ''}" data-url="${app.url}" data-name="${app.name}" title="${isAdded ? 'Already added' : 'Click to add'}">
            <img src="https://www.google.com/s2/favicons?sz=64&domain=${domain}" onerror="this.src='https://www.google.com/s2/favicons?sz=64&domain=google.com'">
            <span>${app.name}</span>
        </div>`;
    }).join('');

    el.addEventListener('click', (e) => {
        const chip = e.target.closest('.quick-app-chip');
        if (!chip || chip.classList.contains('already-added')) return;
        quickAddApp(chip.dataset.name, chip.dataset.url);
        chip.classList.add('already-added');
    });
}

/** Instantly add a predefined app with default icon. */
function quickAddApp(name, url) {
    state.apps.push({ name, url, iconType: 'default', iconValue: null, group: null });
    saveState();
    renderApps();
}

/** Reset the app modal back to Quick Add tab with cleared inputs. */
function resetAppModal() {
    _switchAppTab('quick');
    const fields = ['app-name', 'app-url', 'app-icon-value'];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const typeEl = document.getElementById('app-icon-type');
    if (typeEl) typeEl.value = 'default';
    const valWrap = document.getElementById('app-icon-value-wrap');
    if (valWrap) valWrap.style.display = 'none';
    // Re-populate group selector
    _populateGroupSelect();
    // Refresh already-added states on chips
    _renderQuickGrid('quick-google-grid', GOOGLE_APPS);
    _renderQuickGrid('quick-popular-grid', POPULAR_APPS);
}

/** Switch active tab inside the app modal. */
function _switchAppTab(tab) {
    document.querySelectorAll('.app-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.appTab === tab));
    const quick  = document.getElementById('app-tab-quick');
    const custom = document.getElementById('app-tab-custom');
    if (quick)  quick.style.display  = tab === 'quick'  ? 'block' : 'none';
    if (custom) custom.style.display = tab === 'custom' ? 'block' : 'none';
}

/** Populate the group <select> inside the Custom app tab. */
function _populateGroupSelect() {
    const sel = document.getElementById('app-group-select');
    if (!sel) return;
    sel.innerHTML = '<option value="">No Group</option>' +
        state.groups.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
}

/* =========================================
   APP DRAG & DROP
   ========================================= */

function setupAppDND() {
    const container = document.getElementById('apps-container');
    if (!container) return;

    let dragSrcIndex = null;

    container.addEventListener('dragstart', (e) => {
        const card = e.target.closest('.app-card');
        if (!card) return;
        dragSrcIndex = parseInt(card.dataset.appIndex);
        card.classList.add('dragging-app');
        e.dataTransfer.effectAllowed = 'move';
    });

    container.addEventListener('dragover', (e) => {
        e.preventDefault();
        const card = e.target.closest('.app-card');
        container.querySelectorAll('.drag-over-app').forEach(c => c.classList.remove('drag-over-app'));
        if (card && parseInt(card.dataset.appIndex) !== dragSrcIndex) {
            card.classList.add('drag-over-app');
        }
    });

    container.addEventListener('dragleave', () => {
        container.querySelectorAll('.drag-over-app').forEach(c => c.classList.remove('drag-over-app'));
    });

    container.addEventListener('drop', (e) => {
        e.preventDefault();
        const card = e.target.closest('.app-card');
        if (!card || dragSrcIndex === null) return;
        const dropIndex = parseInt(card.dataset.appIndex);
        if (dragSrcIndex === dropIndex) return;

        // Reorder apps array
        const moved = state.apps.splice(dragSrcIndex, 1)[0];
        state.apps.splice(dropIndex, 0, moved);
        saveState();
        renderApps();
    });

    container.addEventListener('dragend', () => {
        container.querySelectorAll('.dragging-app, .drag-over-app').forEach(c => {
            c.classList.remove('dragging-app', 'drag-over-app');
        });
        dragSrcIndex = null;
    });
}

/* =========================================
   GROUP MANAGEMENT
   ========================================= */

function addGroup() {
    const input = document.getElementById('group-name-input');
    if (!input) return;
    const name = input.value.trim();
    if (!name) return;
    const id = 'g_' + Date.now();
    state.groups.push({ id, name, collapsed: false });
    input.value = '';
    saveState();
    renderGroupsList();
    _populateGroupSelect();
    renderApps();
}

function deleteGroup(id) {
    if (!confirm('Delete this group? Apps in it will become ungrouped.')) return;
    state.groups = state.groups.filter(g => g.id !== id);
    // Ungroup apps that were in this group
    state.apps.forEach(a => { if (a.group === id) a.group = null; });
    saveState();
    renderGroupsList();
    _populateGroupSelect();
    renderApps();
}

function toggleGroupCollapse(id) {
    const g = state.groups.find(g => g.id === id);
    if (g) { g.collapsed = !g.collapsed; saveState(); renderApps(); }
}

function renderGroupsList() {
    const list = document.getElementById('groups-list');
    if (!list) return;
    if (state.groups.length === 0) {
        list.innerHTML = '<p style="font-size:0.75rem;color:var(--text-dim);text-align:center;padding:12px;">No groups yet.</p>';
        return;
    }
    list.innerHTML = state.groups.map(g => {
        const count = state.apps.filter(a => a.group === g.id).length;
        return `<div class="group-list-item">
            <div><span class="group-list-item-name">${g.name}</span><span class="group-list-item-count">${count} app${count !== 1 ? 's' : ''}</span></div>
            <button class="del-group-btn" data-group-id="${g.id}">\u2715</button>
        </div>`;
    }).join('');

    // Attach delete listeners
    list.querySelectorAll('.del-group-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteGroup(btn.dataset.groupId));
    });
}

/* =========================================
   MACOS-STYLE WIDGET SYSTEM (Drag, Snap, Persist)
   ========================================= */

/* =========================================
   PREMIUM WIDGET DRAG & DROP (Pointer Events)
   ========================================= */

function setupWidgetDND() {
    const grid = document.querySelector('.widgets-grid.dashboard');
    if (!grid) return;

    // 1. Restore Order from State
    if (state.ui.widgetOrder && state.ui.widgetOrder.length > 0) {
        const widgets = Array.from(grid.querySelectorAll('.widget-card'));
        state.ui.widgetOrder.forEach(id => {
            const w = widgets.find(x => x.dataset.widgetId === id);
            if (w) grid.appendChild(w);
        });
    }

    let dragEl = null;
    let startX, startY;
    let initialX, initialY;

    grid.addEventListener('pointerdown', (e) => {
        const card = e.target.closest('.widget-card');
        // Prevent dragging if clicking buttons or inputs
        if (!card || e.target.closest('button, input, textarea, a')) return;

        dragEl = card;
        dragEl.classList.add('dragging');
        
        const rect = dragEl.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        initialX = 0; 
        initialY = 0;

        dragEl.setPointerCapture(e.pointerId);
        
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
    });

    function onPointerMove(e) {
        if (!dragEl) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        dragEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;

        // Check for collisions with other widgets
        const widgets = Array.from(grid.querySelectorAll('.widget-card:not(.dragging)'));
        const dragRect = dragEl.getBoundingClientRect();

        widgets.forEach(w => {
            const wRect = w.getBoundingClientRect();
            const distance = Math.sqrt(
                Math.pow((dragRect.left + dragRect.width/2) - (wRect.left + wRect.width/2), 2) +
                Math.pow((dragRect.top + dragRect.height/2) - (wRect.top + wRect.height/2), 2)
            );

            // If center points are close enough, swap
            if (distance < 150) {
                const dragIndex = Array.from(grid.children).indexOf(dragEl);
                const wIndex = Array.from(grid.children).indexOf(w);
                
                if (dragIndex < wIndex) {
                    w.after(dragEl);
                } else {
                    w.before(dragEl);
                }
                
                // Re-calculate start positions to prevent jumping
                const newRect = dragEl.getBoundingClientRect();
                startX += (newRect.left - dragRect.left);
                startY += (newRect.top - dragRect.top);
            }
        });
    }

    function onPointerUp(e) {
        if (!dragEl) return;

        dragEl.classList.remove('dragging');
        dragEl.style.transform = '';
        
        _saveWidgetOrder();
        
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        dragEl = null;
    }

    function _saveWidgetOrder() {
        const currentWidgets = Array.from(grid.querySelectorAll('.widget-card'));
        state.ui.widgetOrder = currentWidgets.map(w => w.dataset.widgetId);
        saveState();
    }
}

