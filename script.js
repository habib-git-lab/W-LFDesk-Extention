/**
 * WØLFDesk | Engine v5.4 (Final Production)
 * - CSP Compliant (No inline JS)
 * - Safe DOM Access
 * - Global Event Delegation
 * - Robust Modal System
 */

const state = {
    apps: [],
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
        draggingIndex: null
    }
};

document.addEventListener("DOMContentLoaded", () => {
    try {
        initApp();
    } catch (err) {
        console.error("WØLFDesk | Initialization Failed:", err);
    }
});

function initApp() {
    loadState();
    applySettings();
    renderAll();
    setupDelegation();
    setupDND();
    setupSettingsListeners();
    startClock();
    console.log("WØLFDesk | System Stable & Connected");
}

/* =========================================
   STATE MANAGEMENT
   ========================================= */

function loadState() {
    const data = localStorage.getItem("WOLFDESK_STATE");
    if (data) {
        try {
            const parsed = JSON.parse(data);
            state.apps = parsed.apps || [];
            state.bookmarks = parsed.bookmarks || { personal: [], work: [] };
            state.todos = parsed.todos || [];
            state.notes = parsed.notes || '';
            state.activeCategory = parsed.activeCategory || 'personal';
            state.settings = { ...state.settings, ...(parsed.settings || {}) };
        } catch (e) {
            console.warn("WØLFDesk | State corrupted, using defaults.");
        }
    } else {
        // DEFAULT DATA
        state.apps = [
            { name: 'YouTube', url: 'youtube.com' },
            { name: 'Gmail', url: 'mail.google.com' },
            { name: 'ChatGPT', url: 'chat.openai.com' }
        ];
        saveState();
    }
}

function saveState() {
    localStorage.setItem("WOLFDESK_STATE", JSON.stringify(state));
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
        case "open-app-modal": toggleModal("app-modal", true); break;
        case "open-bm-modal": toggleModal("bm-modal", true); break;
        case "open-settings": toggleModal("settings-modal", true); break;
        case "close-modals": toggleModal(null, false); break;
        case "save-app": saveApp(); break;
        case "save-bm": saveBookmark(); break;
        case "add-todo": addTodo(); break;
        case "switch-s-tab": switchSettingsTab(el); break;
        case "set-bg": 
            state.settings.wallpaper = null;
            state.settings.bg = el.dataset.bg;
            applySettings();
            saveState();
            break;
        case "reset-all": resetSettings(); break;
        case "set-theme": 
            state.settings.theme = el.dataset.value;
            applySettings();
            saveState();
            break;
    }
}

/* =========================================
   MODAL SYSTEM
   ========================================= */

function toggleModal(id, show) {
    const overlay = document.getElementById("modal-overlay");
    if (!overlay) return;

    if (!show) {
        overlay.classList.remove("active");
        document.querySelectorAll(".modal").forEach(m => m.classList.remove("active"));
        state.ui.editIndex = null;
        // Reset App Modal Header
        const title = document.getElementById("app-modal-title");
        if (title) title.textContent = "NEW APPLICATION";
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
    renderBookmarks();
    renderTodos();
    renderTabs();
    const notes = document.getElementById("notes-area");
    if (notes) notes.value = state.notes;
}

function renderApps() {
    const container = document.getElementById("apps-grid");
    if (!container) return;
    container.innerHTML = state.apps.map((app, i) => `
        <div class="app-card" style="animation-delay: ${i * 0.05}s">
            <a href="https://${app.url.replace(/^https?:\/\//, '')}" target="_blank" class="app-link">
                <img src="https://www.google.com/s2/favicons?sz=64&domain=${app.url}" class="app-icon" onerror="this.src='https://www.google.com/s2/favicons?sz=64&domain=google.com'">
                <span class="app-name">${app.name}</span>
            </a>
            <div class="app-actions">
                <button class="edit-app" data-index="${i}">✎</button>
                <button class="del-app" data-index="${i}">✕</button>
            </div>
        </div>
    `).join("");
}

function renderBookmarks() {
    const container = document.getElementById("bookmark-list");
    if (!container) return;
    const current = state.bookmarks[state.activeCategory] || [];
    
    if (current.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-dim); font-size: 0.8rem; opacity: 0.5;">
                <p>No bookmarks here yet.</p>
                <p style="font-size: 0.7rem; margin-top: 8px;">Click + to add a link.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = current.map((bm, i) => `
        <li class="bm-item-wrap" draggable="true" data-index="${i}">
            <div class="bm-item">
                <a href="${bm.url.startsWith('http') ? bm.url : 'https://' + bm.url}" target="_blank" class="bm-link">
                    <img src="https://www.google.com/s2/favicons?sz=32&domain=${bm.url}" class="bm-favicon" onerror="this.style.display='none'">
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
    const nameEl = document.getElementById("app-name");
    const urlEl = document.getElementById("app-url");
    if (!nameEl || !urlEl) return;

    const name = nameEl.value.trim();
    const url = urlEl.value.trim();
    if (!name || !url) return;

    if (state.ui.editIndex !== null) {
        state.apps[state.ui.editIndex] = { name, url };
    } else {
        state.apps.push({ name, url });
    }

    saveState();
    renderApps();
    toggleModal(null, false);
    nameEl.value = "";
    urlEl.value = "";
}

function editAppFn(i) {
    state.ui.editIndex = i;
    const app = state.apps[i];
    const nameEl = document.getElementById("app-name");
    const urlEl = document.getElementById("app-url");
    const title = document.getElementById("app-modal-title");

    if (nameEl && urlEl) {
        nameEl.value = app.name;
        urlEl.value = app.url;
        if (title) title.textContent = "EDIT APPLICATION";
        toggleModal("app-modal", true);
    }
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

    if (!state.bookmarks[state.activeCategory]) state.bookmarks[state.activeCategory] = [];
    state.bookmarks[state.activeCategory].push({ name, url });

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
