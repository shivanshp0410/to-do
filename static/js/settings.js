/**
 * TaskMaster Settings Manager
 * Handles updating user credentials and display name.
 */

(function() {
    const settingsBtn = document.getElementById('theme-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeBtn = document.getElementById('close-settings-modal');
    const settingsForm = document.getElementById('settings-form');

    // 1. Open/Close Modal
    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            settingsForm.reset();
            settingsModal.classList.remove('hidden');
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            settingsModal.classList.add('hidden');
        });
    }

    // Close on outside click
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.classList.add('hidden');
        }
    });

    // 2. Form Submission
    if (settingsForm) {
        settingsForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const username = document.getElementById('settings-username').value;
            const displayName = document.getElementById('settings-display-name').value;
            const password = document.getElementById('settings-password').value;
            const confirmPassword = document.getElementById('settings-password-confirm').value;
            const currentPassword = document.getElementById('settings-current-password').value;

            // Validation
            if (password && password.length < 6) {
                window.showToast?.('Password must be at least 6 characters', 'error');
                return;
            }

            if (password && password !== confirmPassword) {
                window.showToast?.('Passwords do not match', 'error');
                return;
            }

            try {
                const res = await fetch('api.php/auth/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        current_password: currentPassword,
                        new_username: username,
                        new_password: password,
                        new_display_name: displayName
                    })
                });

                const data = await res.json();

                if (res.ok) {
                    window.showToast?.('Settings updated successfully!', 'success');
                    settingsModal.classList.add('hidden');
                    // Refresh display name in UI if it changed (optional, handled by page refresh usually)
                } else {
                    window.showToast?.(data.error || 'Failed to update settings', 'error');
                }
            } catch (err) {
                console.error('Settings update error:', err);
                window.showToast?.('Network error. Please try again.', 'error');
            }
        });
    }
})();
