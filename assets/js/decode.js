/**
 * NaDiPix Decode Page Logic (100% Client-Side Canvas LSB + CRC32)
 */
document.addEventListener('DOMContentLoaded', () => {
    const user = window.NaDiPixAuth.requireAuth();
    if (!user) return;

    const { formatNumber, formatBytes, escapeHtml, showInlineError, clearInline } = window.NaDiPixUI;

    const form = document.getElementById('decodeForm');
    const fileInput = document.getElementById('decodeImageInput');
    const dropzone = document.getElementById('decodeDropzone');
    const previewContainer = document.getElementById('decodePreviewContainer');
    const previewImage = document.getElementById('decodePreviewImage');
    const metaName = document.getElementById('decodeMetaName');
    const metaSize = document.getElementById('decodeMetaSize');
    const metaDimension = document.getElementById('decodeMetaDimension');
    const clearBtn = document.getElementById('decodeClearBtn');
    const submitBtn = document.getElementById('decodeSubmitBtn');
    const resultContainer = document.getElementById('decodeResultContainer');

    let selectedFile = null;
    let previewUrl = null;

    function resetFile() {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }
        selectedFile = null;
        fileInput.value = '';
        previewImage.src = '';
        previewContainer.classList.add('d-none');
    }

    function handleFile(file) {
        if (!file) {
            resetFile();
            return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);

        selectedFile = file;
        previewUrl = URL.createObjectURL(file);

        metaName.textContent = file.name;
        metaSize.textContent = formatBytes(file.size);
        metaDimension.textContent = 'Membaca dimensi...';

        previewImage.onload = () => {
            metaDimension.textContent = `${formatNumber(previewImage.naturalWidth)} × ${formatNumber(previewImage.naturalHeight)} px`;
        };
        previewImage.onerror = () => {
            metaDimension.textContent = 'Tidak dapat membaca gambar';
        };
        previewImage.src = previewUrl;
        previewContainer.classList.remove('d-none');
    }

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInput.click();
        }
    });

    ['dragenter', 'dragover'].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.add('is-dragover');
        });
    });

    ['dragleave', 'drop'].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('is-dragover');
        });
    });

    dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer?.files;
        if (!files || !files.length) return;
        try {
            fileInput.files = files;
        } catch (_) {}
        handleFile(files[0]);
    });

    fileInput.addEventListener('change', () => handleFile(fileInput.files?.[0] || null));
    clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        resetFile();
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearInline('decodeAlertContainer');
        resultContainer.classList.add('d-none');
        resultContainer.innerHTML = '';

        const file = selectedFile || fileInput.files?.[0] || null;
        const originalBtnHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Membaca pesan...';

        try {
            const dec = await window.NaDiPixLSB.decodeFile(file);

            window.NaDiPixHistory.addEntry(user.id, {
                action: 'decode',
                filename: dec.filename,
                imageWidth: dec.width,
                imageHeight: dec.height,
                messageBytes: dec.messageBytes,
                messageChars: dec.messageChars,
                integrityMode: dec.integrityMode,
            });

            const badgeHtml = dec.integrityVerified
                ? `<span class="badge rounded-pill bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-2 py-1"><i class="bi bi-patch-check-fill me-1"></i> Integritas CRC32 Terverifikasi</span>`
                : `<span class="badge rounded-pill bg-secondary bg-opacity-10 text-secondary border px-2 py-1">${escapeHtml(dec.integrityMode)}</span>`;

            resultContainer.innerHTML = `
                <div class="ndp-card border-primary border-opacity-25 p-4 p-lg-5 mb-5" style="background: linear-gradient(180deg, #eef2ff 0%, #ffffff 38%);">
                    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <span class="ndp-icon-box-dark rounded-circle flex-shrink-0">
                                <i class="bi bi-envelope-open-fill"></i>
                            </span>
                            <div>
                                <h2 class="h4 fw-bold mb-0" style="color: var(--ndp-navy-900);">Pesan Rahasia Ditemukan!</h2>
                                <p class="text-muted small mb-0 d-flex flex-wrap align-items-center gap-2 mt-1">
                                    <span>Berhasil dibaca dari <span class="font-mono-code">${escapeHtml(dec.filename)}</span></span>
                                    ${badgeHtml}
                                </p>
                            </div>
                        </div>
                        <button type="button" id="copyMessageBtn" class="btn btn-ndp-soft d-inline-flex align-items-center gap-1">
                            <i class="bi bi-clipboard"></i> Salin Pesan
                        </button>
                    </div>

                    <div class="ndp-message-output mb-4" id="decodedMessageText"></div>

                    <div class="row g-3">
                        <div class="col-6 col-md-4">
                            <div class="ndp-stat-tile">
                                <div class="ndp-stat-label">Ukuran Pesan</div>
                                <div class="ndp-stat-value">${formatNumber(dec.messageBytes)} byte</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="ndp-stat-tile">
                                <div class="ndp-stat-label">Jumlah Karakter</div>
                                <div class="ndp-stat-value">${formatNumber(dec.messageChars)}</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="ndp-stat-tile">
                                <div class="ndp-stat-label">Resolusi Gambar</div>
                                <div class="ndp-stat-value">${formatNumber(dec.width)} &times; ${formatNumber(dec.height)} px</div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            const decodedEl = document.getElementById('decodedMessageText');
            decodedEl.textContent = dec.message;

            const copyBtn = document.getElementById('copyMessageBtn');
            copyBtn.addEventListener('click', async () => {
                const orig = copyBtn.innerHTML;
                try {
                    if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(dec.message);
                    } else {
                        const tmp = document.createElement('textarea');
                        tmp.value = dec.message;
                        tmp.style.position = 'fixed';
                        tmp.style.opacity = '0';
                        document.body.appendChild(tmp);
                        tmp.select();
                        document.execCommand('copy');
                        document.body.removeChild(tmp);
                    }
                    copyBtn.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Tersalin!';
                    copyBtn.classList.remove('btn-ndp-soft');
                    copyBtn.classList.add('btn-success', 'text-white');
                    setTimeout(() => {
                        copyBtn.innerHTML = orig;
                        copyBtn.classList.add('btn-ndp-soft');
                        copyBtn.classList.remove('btn-success', 'text-white');
                    }, 2000);
                } catch (_) {
                    copyBtn.innerHTML = '<i class="bi bi-exclamation-circle me-1"></i> Gagal menyalin';
                    setTimeout(() => {
                        copyBtn.innerHTML = orig;
                    }, 2000);
                }
            });

            resultContainer.classList.remove('d-none');
            resultContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (err) {
            showInlineError('decodeAlertContainer', 'Proses Decode Gagal', err.message || 'Gagal membaca pesan dari gambar.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnHtml;
        }
    });
});
