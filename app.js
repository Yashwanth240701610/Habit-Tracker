/**
 * Daily Tracker - Main Application Module
 * 
 * A mobile-first personal daily tracker built with vanilla JavaScript.
 * Features: localStorage persistence, auto-save, emoji selection,
 * touch-friendly UI, and accessible modals.
 * 
 * Architecture:
 * - IIFE pattern to avoid global namespace pollution
 * - Event delegation for dynamic content
 * - Modular function organization
 * - ES6+ syntax throughout
 */

const DailyTracker = (() => {
    // ==========================================
    // CONFIGURATION
    // ==========================================
    const CONFIG = {
        STORAGE_KEY: 'dailyTrackerEntries',
        MAX_CHARS: 500,
        DATE_FORMAT: {
            TODAY: 'Today',
            YESTERDAY: 'Yesterday',
            OLDER: 'Older'
        },
        STORAGE_DEBOUNCE_MS: 300
    };

    // ==========================================
    // STATE MANAGEMENT
    // ==========================================
    /**
     * Application state container
     * Using closure to encapsulate state and prevent external mutation
     */
    const state = {
        entries: [],
        currentEditId: null,
        selectedEmoji: null,
        isModalOpen: false,
        isConfirmOpen: false,
        entryToDelete: null
    };

    // ==========================================
    // DOM ELEMENT REFERENCES
    // ==========================================
    // Cache DOM elements for performance
    const elements = {
        addEntryBtn: null,
        modalOverlay: null,
        modalBackdrop: null,
        bottomSheet: null,
        modalTitle: null,
        entryForm: null,
        entryId: null,
        entryText: null,
        charCounter: null,
        charCurrent: null,
        cancelBtn: null,
        emojiPicker: null,
        entriesContainer: null,
        emptyState: null,
        confirmModal: null,
        confirmCancel: null,
        confirmDelete: null
    };

    // ==========================================
    // UTILITY FUNCTIONS
    // ==========================================

    /**
     * Generate a unique ID for entries
     * Uses timestamp + random component for uniqueness
     * @returns {string} Unique identifier
     */
    const generateId = () => {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    };

    /**
     * Format date for display grouping
     * @param {Date} date - Date to format
     * @returns {string} Formatted date string
     */
    const formatDate = (date) => {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const compareDate = new Date(date);
        
        // Reset hours for accurate day comparison
        compareDate.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);
        yesterday.setHours(0, 0, 0, 0);

        if (compareDate.getTime() === today.getTime()) {
            return CONFIG.DATE_FORMAT.TODAY;
        } else if (compareDate.getTime() === yesterday.getTime()) {
            return CONFIG.DATE_FORMAT.YESTERDAY;
        } else {
            return CONFIG.DATE_FORMAT.OLDER;
        }
    };

    /**
     * Format time for entry display
     * @param {Date|string} date - Date to format
     * @returns {string} Formatted time string
     */
    const formatTime = (date) => {
        const d = new Date(date);
        return d.toLocaleTimeString([], { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        });
    };

    /**
     * Format full date for older entries
     * @param {Date|string} date - Date to format
     * @returns {string} Formatted date string
     */
    const formatFullDate = (date) => {
        const d = new Date(date);
        return d.toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
        });
    };

    /**
     * Debounce function for performance optimization
     * Prevents excessive function calls during rapid events
     * @param {Function} func - Function to debounce
     * @param {number} wait - Delay in milliseconds
     * @returns {Function} Debounced function
     */
    const debounce = (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    };

    // ==========================================
    // LOCAL STORAGE OPERATIONS
    // ==========================================

    /**
     * Save entries to localStorage
     * Includes debouncing to prevent excessive writes
     */
    const saveToStorage = debounce(() => {
        try {
            localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.entries));
            console.log('Entries saved to localStorage');
        } catch (error) {
            console.error('Error saving to localStorage:', error);
        }
    }, CONFIG.STORAGE_DEBOUNCE_MS);

    /**
     * Load entries from localStorage
     * @returns {Array} Parsed entries array
     */
    const loadFromStorage = () => {
        try {
            const stored = localStorage.getItem(CONFIG.STORAGE_KEY);
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading from localStorage:', error);
            return [];
        }
    };

    // ==========================================
    // ENTRY CRUD OPERATIONS
    // ==========================================

    /**
     * Create a new entry
     * @param {Object} entryData - Entry data object
     * @returns {Object} Created entry
     */
    const createEntry = (entryData) => {
        const entry = {
            id: generateId(),
            emoji: entryData.emoji || '📝',
            text: entryData.text.trim(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // Add to beginning of array (newest first)
        state.entries.unshift(entry);
        saveToStorage();
        
        return entry;
    };

    /**
     * Update an existing entry
     * @param {string} id - Entry ID to update
     * @param {Object} updates - Fields to update
     * @returns {Object|null} Updated entry or null if not found
     */
    const updateEntry = (id, updates) => {
        const index = state.entries.findIndex(entry => entry.id === id);
        
        if (index === -1) {
            console.error('Entry not found:', id);
            return null;
        }

        state.entries[index] = {
            ...state.entries[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };

        saveToStorage();
        return state.entries[index];
    };

    /**
     * Delete an entry by ID
     * @param {string} id - Entry ID to delete
     * @returns {boolean} Success status
     */
    const deleteEntry = (id) => {
        const initialLength = state.entries.length;
        state.entries = state.entries.filter(entry => entry.id !== id);
        
        if (state.entries.length !== initialLength) {
            saveToStorage();
            return true;
        }
        return false;
    };

    /**
     * Get entry by ID
     * @param {string} id - Entry ID
     * @returns {Object|null} Entry object or null
     */
    const getEntry = (id) => {
        return state.entries.find(entry => entry.id === id) || null;
    };

    // ==========================================
    // DOM MANIPULATION
    // ==========================================

    /**
     * Initialize DOM element references
     * Called once during app initialization
     */
    const cacheElements = () => {
        elements.addEntryBtn = document.getElementById('addEntryBtn');
        elements.modalOverlay = document.getElementById('modalOverlay');
        elements.modalBackdrop = document.getElementById('modalBackdrop');
        elements.bottomSheet = document.getElementById('bottomSheet');
        elements.modalTitle = document.getElementById('modalTitle');
        elements.entryForm = document.getElementById('entryForm');
        elements.entryId = document.getElementById('entryId');
        elements.entryText = document.getElementById('entryText');
        elements.charCounter = document.getElementById('charCounter');
        elements.charCurrent = elements.charCounter.querySelector('.current-count');
        elements.cancelBtn = document.getElementById('cancelBtn');
        elements.emojiPicker = document.querySelector('.emoji-picker');
        elements.entriesContainer = document.getElementById('entriesContainer');
        elements.emptyState = document.getElementById('emptyState');
        elements.confirmModal = document.getElementById('confirmModal');
        elements.confirmCancel = document.getElementById('confirmCancel');
        elements.confirmDelete = document.getElementById('confirmDelete');
    };

    /**
     * Create HTML for a single entry card
     * @param {Object} entry - Entry data object
     * @param {string} dateGroup - Date group label
     * @returns {string} HTML string
     */
    const createEntryHTML = (entry, dateGroup) => {
        const fullDate = formatFullDate(entry.createdAt);
        const displayDate = dateGroup === CONFIG.DATE_FORMAT.OLDER 
            ? fullDate 
            : formatTime(entry.createdAt);

        return `
            <article 
                class="entry-card" 
                data-id="${entry.id}"
                data-date="${dateGroup}"
                role="article"
                aria-label="Entry from ${fullDate}"
            >
                <div class="entry-card-header">
                    <span class="entry-emoji" aria-label="Mood emoji">${entry.emoji}</span>
                    <div class="entry-content">
                        <p class="entry-text">${escapeHtml(entry.text)}</p>
                    </div>
                </div>
                <div class="entry-meta">
                    <time class="entry-time" datetime="${entry.createdAt}">
                        ${displayDate}
                    </time>
                    <div class="entry-actions">
                        <button 
                            type="button" 
                            class="entry-action-btn edit" 
                            data-action="edit"
                            aria-label="Edit entry"
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                                <path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                            </svg>
                        </button>
                        <button 
                            type="button" 
                            class="entry-action-btn delete" 
                            data-action="delete"
                            aria-label="Delete entry"
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                                <path fill="currentColor" d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                            </svg>
                        </button>
                    </div>
                </div>
            </article>
        `;
    };

    /**
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    const escapeHtml = (text) => {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    };

    /**
     * Group entries by date
     * @param {Array} entries - Array of entry objects
     * @returns {Object} Grouped entries by date label
     */
    const groupEntriesByDate = (entries) => {
        const groups = {
            [CONFIG.DATE_FORMAT.TODAY]: [],
            [CONFIG.DATE_FORMAT.YESTERDAY]: [],
            [CONFIG.DATE_FORMAT.OLDER]: []
        };

        entries.forEach(entry => {
            const dateGroup = formatDate(entry.createdAt);
            if (groups[dateGroup]) {
                groups[dateGroup].push(entry);
            } else {
                groups[CONFIG.DATE_FORMAT.OLDER].push(entry);
            }
        });

        return groups;
    };

    /**
     * Render all entries to the DOM
     */
    const renderEntries = () => {
        const groupedEntries = groupEntriesByDate(state.entries);
        let html = '';

        // Render each date group in order
        [CONFIG.DATE_FORMAT.TODAY, CONFIG.DATE_FORMAT.YESTERDAY, CONFIG.DATE_FORMAT.OLDER].forEach(group => {
            if (groupedEntries[group].length > 0) {
                html += `
                    <section class="date-group" data-group="${group}">
                        <h2 class="date-group-header">
                            <span class="date-label">${group}</span>
                        </h2>
                        <div class="entries-list">
                            ${groupedEntries[group].map(entry => createEntryHTML(entry, group)).join('')}
                        </div>
                    </section>
                `;
            }
        });

        elements.entriesContainer.innerHTML = html;

        // Show/hide empty state
        if (state.entries.length === 0) {
            elements.emptyState.hidden = false;
        } else {
            elements.emptyState.hidden = true;
        }
    };

    /**
     * Update character counter display
     */
    const updateCharCounter = () => {
        const length = elements.entryText.value.length;
        elements.charCurrent.textContent = length;
        
        // Add visual feedback when approaching or over limit
        if (length >= CONFIG.MAX_CHARS) {
            elements.charCounter.classList.add('over-limit');
            elements.charCurrent.style.color = 'var(--color-danger)';
        } else if (length >= CONFIG.MAX_CHARS * 0.9) {
            elements.charCounter.classList.remove('over-limit');
            elements.charCurrent.style.color = 'var(--color-primary)';
        } else {
            elements.charCounter.classList.remove('over-limit');
            elements.charCurrent.style.color = '';
        }

        // Disable save button if text is empty
        const saveBtn = document.getElementById('saveBtn');
        saveBtn.disabled = length === 0;
    };

    // ==========================================
    // MODAL OPERATIONS
    // ==========================================

    /**
     * Open the entry modal
     * @param {Object|null} entry - Entry to edit (null for new entry)
     */
    const openModal = (entry = null) => {
        state.isModalOpen = true;
        state.currentEditId = entry ? entry.id : null;
        state.selectedEmoji = entry ? entry.emoji : null;

        // Update modal content based on mode
        if (entry) {
            elements.modalTitle.textContent = 'Edit Entry';
            elements.entryId.value = entry.id;
            elements.entryText.value = entry.text;
            elements.selectedEmoji = entry.emoji;
        } else {
            elements.modalTitle.textContent = 'New Entry';
            elements.entryForm.reset();
            state.selectedEmoji = null;
        }

        // Update emoji selection
        updateEmojiSelection();

        // Update character counter
        updateCharCounter();

        // Show modal with animation
        elements.modalOverlay.hidden = false;
        requestAnimationFrame(() => {
            elements.modalOverlay.classList.add('active');
        });

        // Focus textarea for editing
        elements.entryText.focus();
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    };

    /**
     * Close the entry modal
     */
    const closeModal = () => {
        state.isModalOpen = false;
        state.currentEditId = null;
        state.selectedEmoji = null;

        // Hide modal with animation
        elements.modalOverlay.classList.remove('active');
        
        setTimeout(() => {
            elements.modalOverlay.hidden = true;
            elements.entryForm.reset();
        }, 300);

        // Restore body scroll
        document.body.style.overflow = '';
    };

    /**
     * Update emoji button selection state
     */
    const updateEmojiSelection = () => {
        const emojiBtns = elements.emojiPicker.querySelectorAll('.emoji-btn');
        emojiBtns.forEach(btn => {
            const isSelected = btn.dataset.emoji === state.selectedEmoji;
            btn.classList.toggle('active', isSelected);
            btn.setAttribute('aria-pressed', isSelected.toString());
        });
    };

    /**
     * Open delete confirmation dialog
     * @param {Object} entry - Entry to delete
     */
    const openConfirmDialog = (entry) => {
        state.entryToDelete = entry;
        state.isConfirmOpen = true;

        elements.confirmModal.hidden = false;
        requestAnimationFrame(() => {
            elements.confirmModal.classList.add('active');
        });

        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    };

    /**
     * Close delete confirmation dialog
     */
    const closeConfirmDialog = () => {
        state.isConfirmOpen = false;
        state.entryToDelete = null;

        elements.confirmModal.classList.remove('active');
        
        setTimeout(() => {
            elements.confirmModal.hidden = true;
        }, 300);

        // Restore body scroll
        document.body.style.overflow = '';
    };

    // ==========================================
    // EVENT HANDLERS
    // ==========================================

    /**
     * Handle form submission
     * @param {Event} e - Submit event
     */
    const handleFormSubmit = (e) => {
        e.preventDefault();

        const text = elements.entryText.value.trim();
        if (!text) {
            elements.entryText.focus();
            return;
        }

        if (state.currentEditId) {
            // Update existing entry
            updateEntry(state.currentEditId, {
                text,
                emoji: state.selectedEmoji
            });
        } else {
            // Create new entry
            createEntry({
                text,
                emoji: state.selectedEmoji
            });
        }

        renderEntries();
        closeModal();
    };

    /**
     * Handle emoji button click
     * @param {Event} e - Click event
     */
    const handleEmojiClick = (e) => {
        const btn = e.target.closest('.emoji-btn');
        if (!btn) return;

        e.preventDefault();
        state.selectedEmoji = btn.dataset.emoji;
        updateEmojiSelection();
    };

    /**
     * Handle entry actions (edit/delete)
     * Uses event delegation for dynamic content
     * @param {Event} e - Click event
     */
    const handleEntryAction = (e) => {
        const btn = e.target.closest('.entry-action-btn');
        if (!btn) return;

        e.preventDefault();
        e.stopPropagation();

        const card = btn.closest('.entry-card');
        const entryId = card.dataset.id;
        const action = btn.dataset.action;
        const entry = getEntry(entryId);

        if (!entry) return;

        if (action === 'edit') {
            openModal(entry);
        } else if (action === 'delete') {
            openConfirmDialog(entry);
        }
    };

    /**
     * Handle delete confirmation
     */
    const handleConfirmDelete = () => {
        if (state.entryToDelete) {
            const deleted = deleteEntry(state.entryToDelete.id);
            if (deleted) {
                renderEntries();
            }
        }
        closeConfirmDialog();
    };

    /**
     * Handle escape key press
     * Closes modals/dialogs when ESC is pressed
     * @param {KeyboardEvent} e - Keyboard event
     */
    const handleKeydown = (e) => {
        if (e.key === 'Escape') {
            if (state.isConfirmOpen) {
                closeConfirmDialog();
            } else if (state.isModalOpen) {
                closeModal();
            }
        }
    };

    /**
     * Handle backdrop click
     * Closes modal when clicking outside
     * @param {Event} e - Click event
     */
    const handleBackdropClick = (e) => {
        if (e.target === elements.modalBackdrop || e.target === elements.confirmModal.querySelector('.confirm-backdrop')) {
            if (state.isModalOpen) {
                closeModal();
            } else if (state.isConfirmOpen) {
                closeConfirmDialog();
            }
        }
    };

    /**
     * Handle swipe down to close modal on mobile
     * @param {TouchEvent} e - Touch event
     */
    const handleTouchMove = (e) => {
        // Simple swipe detection could be added here
        // For now, relying on native modal behavior
    };

    // ==========================================
    // INITIALIZATION
    // ==========================================

    /**
     * Initialize event listeners
     * Sets up all DOM event handlers
     */
    const initEventListeners = () => {
        // Add entry button
        elements.addEntryBtn.addEventListener('click', () => openModal());

        // Form submission
        elements.entryForm.addEventListener('submit', handleFormSubmit);

        // Cancel button
        elements.cancelBtn.addEventListener('click', closeModal);

        // Character counter (input event)
        elements.entryText.addEventListener('input', updateCharCounter);

        // Emoji picker (event delegation)
        elements.emojiPicker.addEventListener('click', handleEmojiClick);

        // Entry actions (event delegation)
        elements.entriesContainer.addEventListener('click', handleEntryAction);

        // Delete confirmation
        elements.confirmCancel.addEventListener('click', closeConfirmDialog);
        elements.confirmDelete.addEventListener('click', handleConfirmDelete);

        // Keyboard events
        document.addEventListener('keydown', handleKeydown);

        // Backdrop clicks
        elements.modalBackdrop.addEventListener('click', handleBackdropClick);
        
        const confirmBackdrop = elements.confirmModal.querySelector('.confirm-backdrop');
        if (confirmBackdrop) {
            confirmBackdrop.addEventListener('click', handleBackdropClick);
        }

        // Prevent modal content from closing on internal clicks
        elements.bottomSheet.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        const confirmContent = elements.confirmModal.querySelector('.confirm-content');
        if (confirmContent) {
            confirmContent.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    };

    /**
     * Initialize the application
     * Main entry point for the app
     */
    const init = () => {
        // Cache DOM elements
        cacheElements();

        // Load entries from localStorage
        state.entries = loadFromStorage();

        // Set up event listeners
        initEventListeners();

        // Initial render
        renderEntries();

        console.log('Daily Tracker initialized');
        console.log(`Loaded ${state.entries.length} entries from storage`);
    };

    // ==========================================
    // PUBLIC API
    // ==========================================
    // Expose only necessary methods for testing/debugging
    return {
        init,
        getEntries: () => [...state.entries],
        getState: () => ({ ...state })
    };
})();

// ==========================================
// APP STARTUP
// ==========================================
// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', DailyTracker.init);
} else {
    DailyTracker.init();
}
