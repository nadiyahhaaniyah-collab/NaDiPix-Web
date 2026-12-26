/**
 * NaDiPix Local Metadata History (Versi Statis Netlify)
 * Hanya menyimpan metadata teknis (aksi, nama file, resolusi, ukuran pesan, waktu)
 * per akun di localStorage browser. Tidak menyimpan isi pesan atau file gambar.
 */
(function (global) {
    'use strict';

    const HISTORY_PREFIX = 'nadipix_static_history_v1_';
    const MAX_ENTRIES = 100;

    function getKey(userId) {
        return `${HISTORY_PREFIX}${userId}`;
    }

    function getAll(userId) {
        if (!userId) return [];
        try {
            const raw = localStorage.getItem(getKey(userId));
            return raw ? JSON.parse(raw) : [];
        } catch (_) {
            return [];
        }
    }

    function saveAll(userId, list) {
        localStorage.setItem(getKey(userId), JSON.stringify(list));
    }

    function addEntry(userId, entry) {
        if (!userId) return;
        const list = getAll(userId);
        list.unshift({
            id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            action: entry.action,
            filename: entry.filename,
            imageWidth: entry.imageWidth,
            imageHeight: entry.imageHeight,
            messageBytes: entry.messageBytes,
            messageChars: entry.messageChars,
            integrityMode: entry.integrityMode || 'CRC32 Integrity Check',
            createdAt: new Date().toISOString(),
        });
        saveAll(userId, list.slice(0, MAX_ENTRIES));
    }

    function removeEntry(userId, id) {
        if (!userId) return;
        const filtered = getAll(userId).filter((item) => item.id !== id);
        saveAll(userId, filtered);
    }

    function clearAll(userId) {
        if (!userId) return;
        localStorage.removeItem(getKey(userId));
    }

    function getStats(userId) {
        const list = getAll(userId);
        return {
            totalEncode: list.filter((i) => i.action === 'encode').length,
            totalDecode: list.filter((i) => i.action === 'decode').length,
            totalAll: list.length,
        };
    }

    global.NaDiPixHistory = {
        getAll,
        addEntry,
        removeEntry,
        clearAll,
        getStats,
    };
})(window);
