// ==============================================================================
// CAPTALVO RTS KEYGUARD (Adapted from GeneralsX Web Architecture)
// Prevents browser shortcuts from hijacking RTS hotkeys during gameplay
// Keeps Ctrl+1..9 (control groups), Backspace, F-keys, and Tab for the engine
// ==============================================================================

'use strict';

class CaptalvoKeyGuard {
    constructor() {
        this.isEnabled = true;
        this.installed = false;
        this.listener = this.handleKeyDown.bind(this);
    }

    install() {
        if (this.installed) return;
        this.installed = true;
        window.addEventListener('keydown', this.listener, { capture: true });
        console.log('[CaptalvoKeyGuard] RTS KeyGuard instalado (fase de captura).');
    }

    uninstall() {
        if (!this.installed) return;
        this.installed = false;
        window.removeEventListener('keydown', this.listener, { capture: true });
        console.log('[CaptalvoKeyGuard] RTS KeyGuard desinstalado.');
    }

    handleKeyDown(e) {
        if (!this.isEnabled) return;

        // Never interfere when user is typing into input fields, textareas or active modals
        const target = e.target;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable || (target.closest && target.closest('.modal-overlay.active')))) {
            return;
        }

        const key = e.key;
        const mod = e.ctrlKey || e.metaKey;

        // 1. Ctrl/Cmd + digits (0-9) are critical C&C Zero Hour control groups
        // Browser default is switching tabs (Ctrl+1..Ctrl+9)
        if (mod && key >= '0' && key <= '9') {
            e.preventDefault();
            return;
        }

        // 2. Single-key browser navigation shortcuts that break RTS input
        // Tab (next control / selection)
        // Backspace (navigate back when canvas has focus)
        // F1 (Chrome Help), F3 (Find), F5 (Refresh), F6/F7 (Focus caret), F10/F11/F12
        if (!mod && (key === 'Tab' || key === '/' || key === "'" || key === 'F1' || key === 'F3' ||
                     key === 'F5' || key === 'F6' || key === 'F7' || key === 'F10' || key === 'F11' || key === 'F12')) {
            e.preventDefault();
            return;
        }

        // 3. Backspace navigation back
        if (!mod && key === 'Backspace') {
            e.preventDefault();
            return;
        }

        // 4. Ctrl/Cmd + letter shortcuts (save page Ctrl+S, print Ctrl+P, find Ctrl+F, etc.)
        // C&C Zero Hour has internal shortcuts for formations, stance, and camera
        if (mod && key.length === 1 && ((key >= 'a' && key <= 'z') || (key >= 'A' && key <= 'Z'))) {
            // Let Ctrl+C and Ctrl+V pass if needed, but block page save / find
            if (key.toLowerCase() !== 'c' && key.toLowerCase() !== 'v') {
                e.preventDefault();
            }
        }
    }
}

// Global Singleton
if (typeof window !== 'undefined') {
    window.CaptalvoKeyGuard = new CaptalvoKeyGuard();
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CaptalvoKeyGuard;
}
