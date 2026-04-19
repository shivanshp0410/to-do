/**
 * TaskMaster Authentication Guard
 * Ensures only logged-in users can access the main application.
 */

(function() {
    // 1. Initial Check
    async function checkAuth() {
        const isLoginPage = window.location.pathname.endsWith('login.html');
        if (isLoginPage) return;

        // Session persistence check
        const hasSessionFlag = sessionStorage.getItem('isLoggedIn') === 'true';
        
        // Detection of Refresh or New Session in this tab
        const navEntries = performance.getEntriesByType('navigation');
        const isReload = navEntries.length > 0 && navEntries[0].type === 'reload';

        if (!hasSessionFlag || isReload) {
            console.log('Strict session enforcement: Redirecting to logout/login');
            // Clear local flag
            sessionStorage.removeItem('isLoggedIn');
            
            try {
                // Must explicitly logout from server to prevent auto-login on refresh
                await fetch('api.php/auth/logout', { method: 'POST' });
            } catch (e) {}
            
            window.location.href = 'login.html';
            return;
        }

        try {
            const res = await fetch('api.php/auth/status');
            const data = await res.json();
            
            if (!data.logged_in) {
                sessionStorage.removeItem('isLoggedIn');
                window.location.href = 'login.html';
            } else if (data.user && data.user.is_admin == 1) {
                const adminLink = document.getElementById('admin-nav-item');
                if (adminLink) adminLink.style.display = 'flex';
            }
        } catch (e) {
            console.error('Auth verification failed', e);
        }
    }

    // 2. Global Fetch Interceptor
    // Catch 401 Unauthorized responses from any API call
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
        const response = await originalFetch(...args);
        
        if (response.status === 401) {
            // Unauthenticated - redirect to login
            sessionStorage.removeItem('isLoggedIn');
            window.location.href = 'login.html';
        }
        
        return response;
    };

    // 3. Logout Helper
    window.logout = async function() {
        try {
            await fetch('api.php/auth/logout', { method: 'POST' });
            sessionStorage.removeItem('isLoggedIn');
            window.location.href = 'login.html';
        } catch (e) {
            console.error('Logout failed', e);
            sessionStorage.removeItem('isLoggedIn');
            window.location.href = 'login.html'; // Redirect anyway
        }
    };

    // Execute check
    checkAuth();
})();
