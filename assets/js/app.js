/**
 * NaDiPix Shared UI Controller
 * Menangani navbar autentikasi, menu aktif, flash status, dan tombol tampil/sembunyikan password.
 */
(function (global) {
    'use strict';

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function renderNavbarAuth() {
        const authContainer = document.getElementById('navAuthContainer');
        const historyNavItem = document.getElementById('navHistoryItem');
        const footerHistoryLink = document.getElementById('footerHistoryLink');
        if (!authContainer || !global.NaDiPixAuth) return;

        const user = global.NaDiPixAuth.getCurrentUser();

        if (user) {
            if (historyNavItem) historyNavItem.classList.remove('d-none');
            if (footerHistoryLink) footerHistoryLink.classList.remove('d-none');

            authContainer.innerHTML = `
                <div class="dropdown">
                    <button
                        class="btn ndp-user-pill dropdown-toggle w-100 w-lg-auto d-inline-flex align-items-center justify-content-center gap-2"
                        type="button"
                        id="userMenuDropdown"
                        data-bs-toggle="dropdown"
                        aria-expanded="false"
                    >
                        <i class="bi bi-person-circle"></i>
                        <span class="text-truncate" style="max-width: 140px;">${escapeHtml(user.name)}</span>
                    </button>
                    <ul class="dropdown-menu dropdown-menu-end shadow border-0 rounded-3 mt-2" aria-labelledby="userMenuDropdown">
                        <li>
                            <div class="dropdown-header small">
                                <div class="fw-bold text-dark">${escapeHtml(user.name)}</div>
                                <div class="text-muted text-truncate" style="max-width: 210px;">${escapeHtml(user.email)}</div>
                            </div>
                        </li>
                        <li><hr class="dropdown-divider"></li>
                        <li>
                            <button type="button" id="logoutBtn" class="dropdown-item text-danger d-flex align-items-center gap-2">
                                <i class="bi bi-box-arrow-right"></i> Keluar
                            </button>
                        </li>
                    </ul>
                </div>
            `;

            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => global.NaDiPixAuth.logout());
            }
        } else {
            if (historyNavItem) historyNavItem.classList.add('d-none');
            if (footerHistoryLink) footerHistoryLink.classList.add('d-none');

            authContainer.innerHTML = `
                <a href="login.html" class="btn btn-ndp-nav-login">
                    <i class="bi bi-box-arrow-in-right me-1"></i> Masuk
                </a>
                <a href="register.html" class="btn btn-ndp-primary btn-ndp-nav-cta">
                    <i class="bi bi-person-plus me-1"></i> Daftar
                </a>
            `;
        }
    }

    function renderFlashBanner() {
        const container = document.getElementById('flashStatusContainer');
        if (!container || !global.NaDiPixAuth) return;

        const flash = global.NaDiPixAuth.consumeFlash();
        if (!flash || !flash.message) return;

        const isWarning = flash.type === 'warning';
        const iconClass = isWarning ? 'bi-exclamation-triangle-fill text-warning' : 'bi-check-circle-fill text-success';

        container.innerHTML = `
            <div class="ndp-status-wrap">
                <div class="container">
                    <div class="alert fade show ndp-status-alert ${isWarning ? 'is-warning' : ''} d-flex align-items-center gap-3 mb-0" role="alert">
                        <i class="bi ${iconClass} fs-5 flex-shrink-0"></i>
                        <div class="flex-grow-1 fw-medium">${escapeHtml(flash.message)}</div>
                        <button type="button" class="btn-close flex-shrink-0" data-bs-dismiss="alert" aria-label="Tutup"></button>
                    </div>
                </div>
            </div>
        `;
    }

    function highlightActiveNav() {
        const current = (global.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        document.querySelectorAll('[data-nav-page]').forEach((link) => {
            const target = (link.dataset.navPage || '').toLowerCase();
            if (target === current || (current === '' && target === 'index.html')) {
                link.classList.add('active');
            }
        });
    }

    function bindPasswordToggles() {
        document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const input = document.getElementById(btn.dataset.togglePassword);
                const icon = btn.querySelector('i');
                if (!input) return;

                const isHidden = input.type === 'password';
                input.type = isHidden ? 'text' : 'password';
                if (icon) {
                    icon.classList.toggle('bi-eye', !isHidden);
                    icon.classList.toggle('bi-eye-slash', isHidden);
                }
            });
        });
    }

    function formatNumber(value) {
        return new Intl.NumberFormat('id-ID').format(value);
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return `${formatNumber(bytes)} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function setFooterYear() {
        const el = document.getElementById('footerYear');
        if (el) el.textContent = String(new Date().getFullYear());
    }

    document.addEventListener('DOMContentLoaded', () => {
        renderNavbarAuth();
        renderFlashBanner();
        highlightActiveNav();
        bindPasswordToggles();
        setFooterYear();
    });

    global.NaDiPixUI = {
        escapeHtml,
        formatNumber,
        formatBytes,
        showInlineError(containerId, title, message) {
            const el = document.getElementById(containerId);
            if (!el) return;
            el.innerHTML = `
                <div class="alert alert-danger border-0 shadow-sm rounded-4 d-flex align-items-start gap-2 mb-4" role="alert">
                    <i class="bi bi-exclamation-triangle-fill fs-5 mt-1 flex-shrink-0"></i>
                    <div>
                        <div class="fw-bold">${escapeHtml(title)}</div>
                        <div>${escapeHtml(message)}</div>
                    </div>
                </div>
            `;
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },
        clearInline(containerId) {
            const el = document.getElementById(containerId);
            if (el) el.innerHTML = '';
        },
    };
})(window);
