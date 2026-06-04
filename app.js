/* ============================================
   CalorieFlow — Application Logic
   ============================================ */

(function () {
    'use strict';

    // --- Constants ---
    const STORAGE_KEYS = {
        ENTRIES: 'calorieflow_entries',
        GOAL: 'calorieflow_goal',
    };

    const DEFAULT_GOAL = 2000;

    const MEAL_EMOJIS = {
        breakfast: '🌅',
        lunch: '☀️',
        dinner: '🌙',
        snack: '🍎',
    };

    // --- State ---
    let state = {
        entries: [],
        goal: DEFAULT_GOAL,
        selectedMeal: 'breakfast',
        formExpanded: true,
    };

    // --- DOM References ---
    const dom = {
        headerDate: document.getElementById('header-date'),
        appHeader: document.getElementById('app-header'),
        progressRingFill: document.getElementById('progress-ring-fill'),
        progressCalories: document.getElementById('progress-calories'),
        progressRemaining: document.getElementById('progress-remaining'),
        macroConsumedValue: document.getElementById('macro-consumed-value'),
        macroRemainingValue: document.getElementById('macro-remaining-value'),
        macroRemainingCard: document.getElementById('macro-remaining-card'),
        macroGoalValue: document.getElementById('macro-goal-value'),
        addForm: document.getElementById('add-form'),
        btnToggleForm: document.getElementById('btn-toggle-form'),
        foodName: document.getElementById('food-name'),
        foodCalories: document.getElementById('food-calories'),
        mealSelector: document.getElementById('meal-selector'),
        entriesList: document.getElementById('entries-list'),
        emptyState: document.getElementById('empty-state'),
        entryCount: document.getElementById('entry-count'),
        btnSettings: document.getElementById('btn-settings'),
        btnHistory: document.getElementById('btn-history'),
        settingsModal: document.getElementById('settings-modal'),
        btnCloseSettings: document.getElementById('btn-close-settings'),
        calorieGoalInput: document.getElementById('calorie-goal-input'),
        btnClearToday: document.getElementById('btn-clear-today'),
        btnClearAll: document.getElementById('btn-clear-all'),
        btnSaveSettings: document.getElementById('btn-save-settings'),
        historyModal: document.getElementById('history-modal'),
        btnCloseHistory: document.getElementById('btn-close-history'),
        historyList: document.getElementById('history-list'),
        toastContainer: document.getElementById('toast-container'),
    };

    // --- Utility Functions ---

    function getTodayKey() {
        return new Date().toISOString().split('T')[0];
    }

    function formatDate(dateStr) {
        const date = new Date(dateStr + 'T00:00:00');
        const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }

    function formatShortDate(dateStr) {
        const date = new Date(dateStr + 'T00:00:00');
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        if (dateStr === getTodayKey()) return 'Today';
        if (dateStr === yesterday.toISOString().split('T')[0]) return 'Yesterday';

        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }

    function formatTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    // --- Storage ---

    function loadData() {
        try {
            const entriesRaw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
            const goalRaw = localStorage.getItem(STORAGE_KEYS.GOAL);

            state.entries = entriesRaw ? JSON.parse(entriesRaw) : [];
            state.goal = goalRaw ? parseInt(goalRaw, 10) : DEFAULT_GOAL;
        } catch (e) {
            console.error('Failed to load data:', e);
            state.entries = [];
            state.goal = DEFAULT_GOAL;
        }
    }

    function saveEntries() {
        try {
            localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(state.entries));
        } catch (e) {
            console.error('Failed to save entries:', e);
            showToast('Failed to save data', 'error');
        }
    }

    function saveGoal() {
        try {
            localStorage.setItem(STORAGE_KEYS.GOAL, state.goal.toString());
        } catch (e) {
            console.error('Failed to save goal:', e);
        }
    }

    // --- Get Today's Entries ---

    function getTodayEntries() {
        const today = getTodayKey();
        return state.entries.filter((entry) => entry.date === today);
    }

    function getTotalCaloriesToday() {
        return getTodayEntries().reduce((sum, entry) => sum + entry.calories, 0);
    }

    // --- UI Updates ---

    function updateHeader() {
        dom.headerDate.textContent = formatDate(getTodayKey());
    }

    function updateProgressRing() {
        const total = getTotalCaloriesToday();
        const goal = state.goal;
        const percentage = Math.min(total / goal, 1);
        const circumference = 2 * Math.PI * 95; // r = 95
        const offset = circumference - percentage * circumference;

        dom.progressRingFill.style.strokeDasharray = circumference;
        dom.progressRingFill.style.strokeDashoffset = offset;

        // Animate the calorie number
        animateNumber(dom.progressCalories, total);

        const remaining = Math.max(goal - total, 0);
        const isOver = total > goal;

        if (isOver) {
            dom.progressRemaining.textContent = `${total - goal} over goal`;
            dom.progressCalories.classList.add('over-budget');
        } else {
            dom.progressRemaining.textContent = `${remaining} remaining`;
            dom.progressCalories.classList.remove('over-budget');
        }

        // Macro cards
        dom.macroConsumedValue.textContent = total.toLocaleString();
        dom.macroRemainingValue.textContent = remaining.toLocaleString();
        dom.macroGoalValue.textContent = goal.toLocaleString();

        if (isOver) {
            dom.macroRemainingCard.classList.add('over-budget');
            dom.macroRemainingValue.textContent = '0';
        } else {
            dom.macroRemainingCard.classList.remove('over-budget');
        }
    }

    function animateNumber(element, target) {
        const current = parseInt(element.textContent.replace(/,/g, ''), 10) || 0;
        if (current === target) return;

        const duration = 600;
        const start = performance.now();
        const diff = target - current;

        function step(timestamp) {
            const elapsed = timestamp - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const value = Math.round(current + diff * eased);
            element.textContent = value.toLocaleString();
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        }

        requestAnimationFrame(step);
    }

    function renderEntries() {
        const todayEntries = getTodayEntries();
        const count = todayEntries.length;

        dom.entryCount.textContent = `${count} ${count === 1 ? 'entry' : 'entries'}`;

        if (count === 0) {
            dom.emptyState.style.display = 'flex';
            // Remove all entry items
            const items = dom.entriesList.querySelectorAll('.entry-item');
            items.forEach((item) => item.remove());
            return;
        }

        dom.emptyState.style.display = 'none';

        // Sort entries by timestamp, newest first
        const sorted = [...todayEntries].sort((a, b) => b.timestamp - a.timestamp);

        // Clear existing entries
        const existingItems = dom.entriesList.querySelectorAll('.entry-item');
        existingItems.forEach((item) => item.remove());

        // Render entries
        sorted.forEach((entry, index) => {
            const el = createEntryElement(entry, index);
            dom.entriesList.appendChild(el);
        });
    }

    function createEntryElement(entry, index) {
        const div = document.createElement('div');
        div.className = 'entry-item';
        div.dataset.id = entry.id;
        div.style.animationDelay = `${index * 0.05}s`;

        const emoji = MEAL_EMOJIS[entry.meal] || '🍽️';

        div.innerHTML = `
            <div class="entry-meal-icon ${entry.meal}">${emoji}</div>
            <div class="entry-details">
                <div class="entry-name">${escapeHtml(entry.name)}</div>
                <div class="entry-meta">${entry.meal} · ${formatTime(entry.timestamp)}</div>
            </div>
            <div class="entry-calories">${entry.calories}<span>kcal</span></div>
            <button class="btn-delete-entry" title="Delete entry" aria-label="Delete ${escapeHtml(entry.name)}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
                </svg>
            </button>
        `;

        const btnDelete = div.querySelector('.btn-delete-entry');
        btnDelete.addEventListener('click', () => deleteEntry(entry.id, div));

        return div;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // --- Entry Management ---

    function addEntry(name, calories, meal) {
        const entry = {
            id: generateId(),
            name: name.trim(),
            calories: parseInt(calories, 10),
            meal: meal,
            date: getTodayKey(),
            timestamp: Date.now(),
        };

        state.entries.push(entry);
        saveEntries();
        renderEntries();
        updateProgressRing();
        showToast(`Added ${entry.name} — ${entry.calories} kcal`, 'success');
    }

    function deleteEntry(id, element) {
        element.classList.add('removing');

        setTimeout(() => {
            state.entries = state.entries.filter((e) => e.id !== id);
            saveEntries();
            renderEntries();
            updateProgressRing();
            showToast('Entry removed', 'info');
        }, 350);
    }

    function clearTodayEntries() {
        const today = getTodayKey();
        state.entries = state.entries.filter((e) => e.date !== today);
        saveEntries();
        renderEntries();
        updateProgressRing();
        showToast("Today's entries cleared", 'info');
    }

    function clearAllData() {
        state.entries = [];
        saveEntries();
        renderEntries();
        updateProgressRing();
        showToast('All data cleared', 'info');
    }

    // --- History ---

    function renderHistory() {
        // Group entries by date
        const grouped = {};
        state.entries.forEach((entry) => {
            if (!grouped[entry.date]) {
                grouped[entry.date] = [];
            }
            grouped[entry.date].push(entry);
        });

        const dates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

        if (dates.length === 0) {
            dom.historyList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                            <circle cx="12" cy="12" r="10"/>
                            <polyline points="12 6 12 12 16 14"/>
                        </svg>
                    </div>
                    <p>No history yet</p>
                    <span>Your past entries will appear here</span>
                </div>
            `;
            return;
        }

        dom.historyList.innerHTML = '';

        dates.forEach((date) => {
            const entries = grouped[date];
            const total = entries.reduce((sum, e) => sum + e.calories, 0);

            const dayEl = document.createElement('div');
            dayEl.className = 'history-day';

            let entriesHtml = entries
                .sort((a, b) => b.timestamp - a.timestamp)
                .map(
                    (e) => `
                    <div class="history-entry">
                        <span class="history-entry-name">${MEAL_EMOJIS[e.meal] || '🍽️'} ${escapeHtml(e.name)}</span>
                        <span class="history-entry-cal">${e.calories} kcal</span>
                    </div>
                `
                )
                .join('');

            dayEl.innerHTML = `
                <div class="history-day-header">
                    <span class="history-day-date">${formatShortDate(date)}</span>
                    <span class="history-day-total">${total.toLocaleString()}<span>kcal</span></span>
                </div>
                <div class="history-day-entries">${entriesHtml}</div>
            `;

            const header = dayEl.querySelector('.history-day-header');
            header.addEventListener('click', () => {
                dayEl.classList.toggle('expanded');
            });

            dom.historyList.appendChild(dayEl);
        });
    }

    // --- Toast ---

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        let iconSvg = '';
        switch (type) {
            case 'success':
                iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`;
                break;
            case 'error':
                iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
                break;
            default:
                iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
        }

        toast.innerHTML = `<span class="toast-icon">${iconSvg}</span>${escapeHtml(message)}`;
        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 300);
        }, 2800);
    }

    // --- Event Handlers ---

    function setupEventListeners() {
        // Header scroll effect
        window.addEventListener('scroll', () => {
            dom.appHeader.classList.toggle('scrolled', window.scrollY > 10);
        });

        // Toggle add form
        dom.btnToggleForm.addEventListener('click', () => {
            state.formExpanded = !state.formExpanded;
            dom.addForm.classList.toggle('collapsed', !state.formExpanded);
            dom.btnToggleForm.classList.toggle('active', !state.formExpanded);
        });

        // Meal selector
        dom.mealSelector.addEventListener('click', (e) => {
            const btn = e.target.closest('.meal-btn');
            if (!btn) return;

            dom.mealSelector.querySelectorAll('.meal-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            state.selectedMeal = btn.dataset.meal;
        });

        // Form submission
        dom.addForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const name = dom.foodName.value.trim();
            const calories = dom.foodCalories.value;

            if (!name) {
                showToast('Please enter a food name', 'error');
                dom.foodName.focus();
                return;
            }

            if (!calories || parseInt(calories, 10) <= 0) {
                showToast('Please enter valid calories', 'error');
                dom.foodCalories.focus();
                return;
            }

            addEntry(name, calories, state.selectedMeal);

            // Reset form
            dom.foodName.value = '';
            dom.foodCalories.value = '';
            dom.foodName.focus();
        });

        // Settings modal
        dom.btnSettings.addEventListener('click', () => {
            dom.calorieGoalInput.value = state.goal;
            openModal(dom.settingsModal);
        });

        dom.btnCloseSettings.addEventListener('click', () => {
            closeModal(dom.settingsModal);
        });

        dom.btnSaveSettings.addEventListener('click', () => {
            const newGoal = parseInt(dom.calorieGoalInput.value, 10);
            if (isNaN(newGoal) || newGoal < 500 || newGoal > 10000) {
                showToast('Goal must be between 500 and 10,000 kcal', 'error');
                return;
            }

            state.goal = newGoal;
            saveGoal();
            updateProgressRing();
            closeModal(dom.settingsModal);
            showToast(`Daily goal set to ${newGoal.toLocaleString()} kcal`, 'success');
        });

        dom.btnClearToday.addEventListener('click', () => {
            if (getTodayEntries().length === 0) {
                showToast('No entries to clear', 'info');
                return;
            }
            clearTodayEntries();
            closeModal(dom.settingsModal);
        });

        dom.btnClearAll.addEventListener('click', () => {
            if (state.entries.length === 0) {
                showToast('No data to clear', 'info');
                return;
            }
            clearAllData();
            closeModal(dom.settingsModal);
        });

        // History modal
        dom.btnHistory.addEventListener('click', () => {
            renderHistory();
            openModal(dom.historyModal);
        });

        dom.btnCloseHistory.addEventListener('click', () => {
            closeModal(dom.historyModal);
        });

        // Close modals on overlay click
        [dom.settingsModal, dom.historyModal].forEach((modal) => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModal(modal);
                }
            });
        });

        // Close modals on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                [dom.settingsModal, dom.historyModal].forEach((modal) => {
                    if (modal.classList.contains('active')) {
                        closeModal(modal);
                    }
                });
            }
        });
    }

    // --- Modal Helpers ---

    function openModal(modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal(modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    // --- Initialization ---

    function init() {
        loadData();
        updateHeader();
        updateProgressRing();
        renderEntries();
        setupEventListeners();
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
