/**
 * NaDiPix LSB Steganography Engine (Browser / Canvas API)
 *
 * Kompatibel 100% (byte-for-byte) dengan versi Laravel PHP GD (SteganographyService.php):
 * - Header "NDP2" (4 byte) + Panjang pesan UTF-8 uint32 BE (4 byte) + CRC32 uint32 BE (4 byte) + Pesan UTF-8
 * - Mendukung pembacaan mundur format lama "NDPX" (4 byte) + Panjang pesan (4 byte) + Pesan UTF-8
 * - Urutan piksel: kiri ke kanan, atas ke bawah (y = 0..height-1, x = 0..width-1)
 * - Kanal warna: R -> G -> B (1 bit LSB per kanal, 3 bit per piksel, MSB-first per byte)
 * - Output selalu PNG lossless agar bit pesan tidak rusak.
 */
(function (global) {
    'use strict';

    const SIGNATURE_V2 = [0x4e, 0x44, 0x50, 0x32]; // "NDP2"
    const SIGNATURE_LEGACY = [0x4e, 0x44, 0x50, 0x58]; // "NDPX"
    const HEADER_BYTES = 8;
    const CHECKSUM_BYTES = 4;
    const OVERHEAD_BYTES = 12; // 4B signature + 4B length + 4B CRC32
    const CHANNELS_PER_PIXEL = 3; // R, G, B
    const MAX_IMAGE_PIXELS = 16000000;
    const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

    const ALLOWED_ENCODE_TYPES = ['image/png', 'image/jpeg', 'image/bmp', 'image/x-ms-bmp', 'image/webp'];
    const ALLOWED_DECODE_TYPES = ['image/png'];

    const textEncoder = new TextEncoder();
    const textDecoder = new TextDecoder('utf-8', { fatal: true });

    // Tabel CRC32 standar IEEE 802.3 (identik dengan fungsi crc32() di PHP)
    const CRC32_TABLE = (function () {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c >>> 0;
        }
        return table;
    })();

    function crc32Bytes(bytes) {
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) {
            crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }

    function writeUint32BE(target, offset, value) {
        target[offset] = (value >>> 24) & 0xff;
        target[offset + 1] = (value >>> 16) & 0xff;
        target[offset + 2] = (value >>> 8) & 0xff;
        target[offset + 3] = value & 0xff;
    }

    function readUint32BE(source, offset) {
        return (
            ((source[offset] << 24) |
                (source[offset + 1] << 16) |
                (source[offset + 2] << 8) |
                source[offset + 3]) >>>
            0
        );
    }

    function bytesMatch(arr, offset, pattern) {
        for (let i = 0; i < pattern.length; i++) {
            if (arr[offset + i] !== pattern[i]) return false;
        }
        return true;
    }

    function calculateCapacityBytes(width, height) {
        if (!width || !height || width <= 0 || height <= 0) return 0;
        const totalBytes = Math.floor((width * height * CHANNELS_PER_PIXEL) / 8);
        return Math.max(0, totalBytes - OVERHEAD_BYTES);
    }

    function loadImageElementFromFile(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('File yang dipilih bukan gambar yang valid atau file rusak.'));
            };
            img.src = url;
        });
    }

    function slugifyFilename(name) {
        const base = name.replace(/\.[^/.]+$/, '');
        const slug = base
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return `nadipix-${slug || 'secret'}.png`;
    }

    function canvasToPngBlob(canvas) {
        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (!blob) {
                    reject(new Error('Gagal menyimpan gambar hasil encode ke format PNG.'));
                    return;
                }
                resolve(blob);
            }, 'image/png');
        });
    }

    /**
     * Menyisipkan pesan UTF-8 ke dalam gambar menggunakan metode LSB + checksum CRC32.
     */
    async function encodeFile(file, message) {
        if (!file) {
            throw new Error('Silakan pilih gambar terlebih dahulu.');
        }
        if (file.size > MAX_FILE_BYTES) {
            throw new Error('Ukuran file gambar maksimal 10 MB.');
        }
        const mime = (file.type || '').toLowerCase();
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        const extAllowed = ['png', 'jpg', 'jpeg', 'bmp', 'webp'].includes(ext);
        if (mime && !ALLOWED_ENCODE_TYPES.includes(mime) && !extAllowed) {
            throw new Error('Format gambar tidak didukung. Gunakan PNG, JPG/JPEG, BMP, atau WebP.');
        }
        if (!message || message.trim() === '') {
            throw new Error('Pesan rahasia tidak boleh kosong.');
        }

        const img = await loadImageElementFromFile(file);
        const width = img.naturalWidth;
        const height = img.naturalHeight;

        if (width <= 0 || height <= 0) {
            throw new Error('Dimensi gambar tidak valid.');
        }
        if (width * height > MAX_IMAGE_PIXELS) {
            throw new Error('Resolusi gambar terlalu besar (maksimum 16 megapiksel). Gunakan gambar berukuran lebih kecil.');
        }

        const messageBytes = textEncoder.encode(message);
        const capacityBytes = calculateCapacityBytes(width, height);

        if (capacityBytes <= 0) {
            throw new Error('Resolusi gambar terlalu kecil untuk menyimpan pesan rahasia.');
        }
        if (messageBytes.length > capacityBytes) {
            throw new Error(
                `Pesan terlalu panjang (${new Intl.NumberFormat('id-ID').format(messageBytes.length)} byte). Kapasitas maksimum gambar ini adalah ${new Intl.NumberFormat('id-ID').format(capacityBytes)} byte.`
            );
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            throw new Error('Browser tidak mendukung Canvas 2D untuk pemrosesan piksel gambar.');
        }

        // Isi latar putih tipis hanya pada piksel transparan agar premultiplied alpha tidak mengubah LSB RGB
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        // Pastikan alpha = 255 pada setiap piksel agar bit RGB tersimpan lossless tanpa pembulatan alpha browser
        for (let i = 3; i < data.length; i += 4) {
            data[i] = 255;
        }

        // Bangun payload biner: NDP2 (4B) + Panjang (4B) + CRC32 (4B) + Pesan UTF-8
        const checksum = crc32Bytes(messageBytes);
        const payload = new Uint8Array(OVERHEAD_BYTES + messageBytes.length);
        payload.set(SIGNATURE_V2, 0);
        writeUint32BE(payload, 4, messageBytes.length);
        writeUint32BE(payload, 8, checksum);
        payload.set(messageBytes, OVERHEAD_BYTES);

        const totalBits = payload.length * 8;
        let bitIndex = 0;

        for (let p = 0; p < data.length && bitIndex < totalBits; p += 4) {
            for (let c = 0; c < CHANNELS_PER_PIXEL && bitIndex < totalBits; c++) {
                const bytePos = bitIndex >>> 3;
                const bitShift = 7 - (bitIndex & 7); // MSB-first per byte
                const bitValue = (payload[bytePos] >>> bitShift) & 1;

                data[p + c] = (data[p + c] & 0xfe) | bitValue;
                bitIndex++;
            }
        }

        ctx.putImageData(imageData, 0, 0);
        const blob = await canvasToPngBlob(canvas);
        const filename = slugifyFilename(file.name);
        const sourceFormat = (mime.replace('image/', '').replace('x-ms-', '') || ext || 'IMG').toUpperCase();

        return {
            blob,
            filename,
            width,
            height,
            sourceFormat,
            messageBytes: messageBytes.length,
            messageChars: Array.from(message).length,
            capacityBytes,
            usagePercent: Math.min(100, Number(((messageBytes.length / capacityBytes) * 100).toFixed(2))),
            bitsEmbedded: totalBits,
            outputSizeKb: Number((blob.size / 1024).toFixed(2)),
            integrityMode: 'CRC32 Integrity Check',
        };
    }

    /**
     * Membaca dan memverifikasi pesan rahasia dari gambar PNG hasil encode NaDiPix.
     */
    async function decodeFile(file) {
        if (!file) {
            throw new Error('Silakan pilih gambar PNG hasil encode NaDiPix terlebih dahulu.');
        }
        if (file.size > MAX_FILE_BYTES) {
            throw new Error('Ukuran file gambar maksimal 10 MB.');
        }
        const mime = (file.type || '').toLowerCase();
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        if ((mime && !ALLOWED_DECODE_TYPES.includes(mime)) || (!mime && ext !== 'png')) {
            throw new Error(
                'Proses decode hanya mendukung gambar PNG asli hasil encode NaDiPix. Format terkompresi seperti JPEG atau WebP dapat merusak bit LSB.'
            );
        }

        const img = await loadImageElementFromFile(file);
        const width = img.naturalWidth;
        const height = img.naturalHeight;

        if (width <= 0 || height <= 0) {
            throw new Error('File yang dipilih bukan gambar PNG yang valid.');
        }
        if (width * height > MAX_IMAGE_PIXELS) {
            throw new Error('Resolusi gambar terlalu besar (maksimum 16 megapiksel).');
        }

        const totalAvailableBytes = Math.floor((width * height * CHANNELS_PER_PIXEL) / 8);
        if (totalAvailableBytes <= HEADER_BYTES) {
            throw new Error('Gambar terlalu kecil untuk menyimpan pesan NaDiPix.');
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            throw new Error('Browser tidak mendukung Canvas 2D untuk pemrosesan piksel gambar.');
        }

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, width, height).data;

        let currentByte = 0;
        let bitsCollected = 0;
        const header = new Uint8Array(HEADER_BYTES);
        let headerCount = 0;
        let isV2 = false;
        let isLegacy = false;
        let expectedBodyLength = null;
        let body = null;
        let bodyCount = 0;

        for (let p = 0; p < data.length; p += 4) {
            for (let c = 0; c < CHANNELS_PER_PIXEL; c++) {
                currentByte = (currentByte << 1) | (data[p + c] & 1);
                bitsCollected++;

                if (bitsCollected < 8) continue;

                const value = currentByte & 0xff;
                currentByte = 0;
                bitsCollected = 0;

                if (expectedBodyLength === null) {
                    header[headerCount++] = value;

                    if (headerCount === 4) {
                        isV2 = bytesMatch(header, 0, SIGNATURE_V2);
                        isLegacy = bytesMatch(header, 0, SIGNATURE_LEGACY);
                        if (!isV2 && !isLegacy) {
                            throw new Error(
                                'Tidak ditemukan pesan rahasia NaDiPix di dalam gambar ini. Pastikan gambar adalah PNG asli hasil encode yang belum dikompresi ulang atau di-resize.'
                            );
                        }
                    }

                    if (headerCount === HEADER_BYTES) {
                        const length = readUint32BE(header, 4);
                        const extra = isV2 ? CHECKSUM_BYTES : 0;
                        const totalNeeded = HEADER_BYTES + extra + length;

                        if (length <= 0 || totalNeeded > totalAvailableBytes) {
                            throw new Error(
                                'Header atau panjang pesan tidak valid. Gambar kemungkinan telah mengalami perubahan piksel, resize, atau kompresi ulang.'
                            );
                        }

                        expectedBodyLength = length + extra;
                        body = new Uint8Array(expectedBodyLength);
                    }
                } else {
                    body[bodyCount++] = value;

                    if (bodyCount === expectedBodyLength) {
                        if (isV2) {
                            const storedCrc = readUint32BE(body, 0);
                            const msgBytes = body.subarray(CHECKSUM_BYTES);
                            const actualCrc = crc32Bytes(msgBytes);

                            if (storedCrc !== actualCrc) {
                                throw new Error(
                                    'Integritas pesan gagal diverifikasi (checksum CRC32 tidak cocok). Gambar kemungkinan telah rusak, diedit, atau dikompresi ulang.'
                                );
                            }

                            let message;
                            try {
                                message = textDecoder.decode(msgBytes);
                            } catch (_) {
                                throw new Error('Data yang terbaca bukan teks UTF-8 yang valid. Gambar mungkin telah berubah atau rusak.');
                            }

                            return {
                                message,
                                messageBytes: msgBytes.length,
                                messageChars: Array.from(message).length,
                                width,
                                height,
                                filename: file.name,
                                integrityMode: 'CRC32 Integrity Check',
                                integrityVerified: true,
                            };
                        }

                        // Kompatibilitas format lama NDPX
                        let message;
                        try {
                            message = textDecoder.decode(body);
                        } catch (_) {
                            throw new Error('Data yang terbaca bukan teks UTF-8 yang valid. Gambar mungkin telah berubah atau rusak.');
                        }

                        return {
                            message,
                            messageBytes: body.length,
                            messageChars: Array.from(message).length,
                            width,
                            height,
                            filename: file.name,
                            integrityMode: 'Format Lama (NDPX)',
                            integrityVerified: false,
                        };
                    }
                }
            }
        }

        throw new Error('Data pesan tidak lengkap atau gambar tidak mengandung pesan rahasia NaDiPix yang utuh.');
    }

    global.NaDiPixLSB = {
        OVERHEAD_BYTES,
        CHANNELS_PER_PIXEL,
        calculateCapacityBytes,
        crc32Bytes,
        encodeFile,
        decodeFile,
    };
})(window);
