/**
 * NaDiPix Local Browser Authentication (Versi Statis Netlify)
 * Menyimpan akun pengguna secara lokal di browser menggunakan localStorage
 * dengan password di-hash menggunakan SHA-256 + salt acak.
 * Catatan: Karena versi Netlify tidak memiliki server database, data akun
 * tersimpan pada perangkat/browser masing-masing pengguna.
 */
(function (global) {
    'use strict';

    const USERS_KEY = 'nadipix_static_users_v1';
    const SESSION_KEY = 'nadipix_static_session_v1';
    const FLASH_KEY = 'nadipix_static_flash_v1';
    const REMEMBER_DAYS = 7;

    function readJson(storage, key, fallback) {
        try {
            const raw = storage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJson(storage, key, value) {
        storage.setItem(key, JSON.stringify(value));
    }

    function generateSaltHex(byteLen = 16) {
        const bytes = new Uint8Array(byteLen);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }

    async function hashPassword(password, salt) {
        const data = new TextEncoder().encode(`${salt}:${password}`);
        if (global.crypto && global.crypto.subtle) {
            const digest = await global.crypto.subtle.digest('SHA-256', data);
            return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
        }
        // Fallback hanya jika dibuka lewat file:// non-HTTPS lama
        let h1 = 0x811c9dc5;
        let h2 = 0x01000193;
        for (let i = 0; i < data.length; i++) {
            h1 ^= data[i];
            h1 = Math.imul(h1, 0x01000193) >>> 0;
            h2 ^= data[i] + i;
            h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
        }
        return `fb_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
    }

    function getUsers() {
        return readJson(localStorage, USERS_KEY, []);
    }

    function saveUsers(users) {
        writeJson(localStorage, USERS_KEY, users);
    }

    function getSession() {
        const tempSession = readJson(sessionStorage, SESSION_KEY, null);
        if (tempSession && tempSession.email) {
            return tempSession;
        }
        const localSession = readJson(localStorage, SESSION_KEY, null);
        if (localSession && localSession.email) {
            if (!localSession.expiresAt || Date.now() < localSession.expiresAt) {
                return localSession;
            }
            localStorage.removeItem(SESSION_KEY);
        }
        return null;
    }

    function getCurrentUser() {
        const session = getSession();
        if (!session) return null;
        const user = getUsers().find((u) => u.email === session.email);
        if (!user) {
            clearSession();
            return null;
        }
        return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
    }

    function setSession(user, remember) {
        clearSession();
        const payload = {
            id: user.id,
            email: user.email,
            expiresAt: remember ? Date.now() + REMEMBER_DAYS * 24 * 60 * 60 * 1000 : null,
        };
        if (remember) {
            writeJson(localStorage, SESSION_KEY, payload);
        } else {
            writeJson(sessionStorage, SESSION_KEY, payload);
        }
    }

    function clearSession() {
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY);
    }

    function setFlash(message, type = 'success') {
        sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message, type }));
    }

    function consumeFlash() {
        const raw = sessionStorage.getItem(FLASH_KEY);
        if (!raw) return null;
        sessionStorage.removeItem(FLASH_KEY);
        try {
            return JSON.parse(raw);
        } catch (_) {
            return null;
        }
    }

    async function register(name, email, password, passwordConfirm) {
        const cleanName = (name || '').trim();
        const cleanEmail = (email || '').trim().toLowerCase();

        if (cleanName.length < 2) {
            throw new Error('Nama lengkap minimal terdiri dari 2 karakter.');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            throw new Error('Format alamat email tidak valid.');
        }
        if (!password || password.length < 8) {
            throw new Error('Password minimal terdiri dari 8 karakter.');
        }
        if (password !== passwordConfirm) {
            throw new Error('Konfirmasi password tidak cocok.');
        }

        const users = getUsers();
        if (users.some((u) => u.email === cleanEmail)) {
            throw new Error('Email ini sudah terdaftar di browser ini. Silakan langsung masuk.');
        }

        const salt = generateSaltHex();
        const passwordHash = await hashPassword(password, salt);
        const newUser = {
            id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: cleanName,
            email: cleanEmail,
            salt,
            passwordHash,
            createdAt: new Date().toISOString(),
        };

        users.push(newUser);
        saveUsers(users);
        setSession(newUser, true);
        setFlash(`Akun berhasil dibuat! Selamat datang di NaDiPix, ${newUser.name}.`, 'success');
        return { id: newUser.id, name: newUser.name, email: newUser.email };
    }

    async function login(email, password, remember) {
        const cleanEmail = (email || '').trim().toLowerCase();
        if (!cleanEmail || !password) {
            throw new Error('Alamat email dan password wajib diisi.');
        }

        const user = getUsers().find((u) => u.email === cleanEmail);
        if (!user) {
            throw new Error('Email atau password yang kamu masukkan tidak cocok.');
        }

        const candidateHash = await hashPassword(password, user.salt);
        if (candidateHash !== user.passwordHash) {
            throw new Error('Email atau password yang kamu masukkan tidak cocok.');
        }

        setSession(user, Boolean(remember));
        setFlash(`Berhasil masuk! Selamat datang kembali, ${user.name}.`, 'success');
        return { id: user.id, name: user.name, email: user.email };
    }

    async function resetLocalPassword(email, newPassword, confirmPassword) {
        const cleanEmail = (email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            throw new Error('Format alamat email tidak valid.');
        }
        if (!newPassword || newPassword.length < 8) {
            throw new Error('Password baru minimal terdiri dari 8 karakter.');
        }
        if (newPassword !== confirmPassword) {
            throw new Error('Konfirmasi password baru tidak cocok.');
        }

        const users = getUsers();
        const idx = users.findIndex((u) => u.email === cleanEmail);
        if (idx === -1) {
            throw new Error('Alamat email tersebut tidak ditemukan di browser ini.');
        }

        const newSalt = generateSaltHex();
        users[idx].salt = newSalt;
        users[idx].passwordHash = await hashPassword(newPassword, newSalt);
        saveUsers(users);
        setFlash('Password berhasil diperbarui! Silakan masuk dengan password barumu.', 'success');
    }

    function logout() {
        clearSession();
        setFlash('Kamu telah berhasil keluar dari akun.', 'success');
        global.location.href = 'index.html';
    }

    function requireAuth() {
        const user = getCurrentUser();
        if (!user) {
            const page = global.location.pathname.split('/').pop() || 'encode.html';
            setFlash('Silakan masuk atau daftar akun terlebih dahulu untuk mengakses fitur ini.', 'warning');
            global.location.replace(`login.html?next=${encodeURIComponent(page)}`);
            return null;
        }
        return user;
    }

    function redirectIfAuthenticated(target = 'encode.html') {
        if (getCurrentUser()) {
            global.location.replace(target);
            return true;
        }
        return false;
    }

    global.NaDiPixAuth = {
        getCurrentUser,
        register,
        login,
        resetLocalPassword,
        logout,
        requireAuth,
        redirectIfAuthenticated,
        setFlash,
        consumeFlash,
    };
})(window);
