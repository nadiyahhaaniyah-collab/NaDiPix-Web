/**
 * NaDiPix Encode Page Logic (100% Client-Side Canvas LSB + CRC32)
 */
document.addEventListener('DOMContentLoaded', () => {
    const user = window.NaDiPixAuth.requireAuth();
    if (!user) return;

    const textEncoder = new TextEncoder();
    const { formatNumber, formatBytes, showInlineError, clearInline } = window.NaDiPixUI;

    const form = document.getElementById('encodeForm');
    const fileInput = document.getElementById('encodeImageInput');
    const dropzone = document.getElementById('encodeDropzone');
    const previewContainer = document.getElementById('encodePreviewContainer');
    const previewImage = document.getElementById('encodePreviewImage');
    const metaName = document.getElementById('encodeMetaName');
    const metaSize = document.getElementById('encodeMetaSize');
    const metaDimension = document.getElementById('encodeMetaDimension');
    const metaCapacity = document.getElementById('encodeMetaCapacity');
    const clearBtn = document.getElementById('encodeClearBtn');

    const messageInput = document.getElementById('secretMessage');
    const byteCounter = document.getElementById('messageByteCount');
    const charCounter = document.getElementById('messageCharCount');
    const capacityLimitLabel = document.getElementById('capacityLimitLabel');
    const capacityBar = document.getElementById('capacityProgressBar');
    const capacityWarning = document.getElementById('capacityWarning');
    const submitBtn = document.getElementById('encodeSubmitBtn');
    const resultContainer = document.getElementById('encodeResultContainer');

    let selectedFile = null;
    let currentCapacityBytes = null;
    let previewUrl = null;
    let resultBlobUrl = null;

    function updateCapacityUI() {
        const message = messageInput.value;
        const messageBytes = textEncoder.encode(message).length;
        const messageChars = Array.from(message).length;

        byteCounter.textContent = formatNumber(messageBytes);
        charCounter.textContent = formatNumber(messageChars);

        if (currentCapacityBytes === null) {
            capacityLimitLabel.textContent = 'Pilih gambar terlebih dahulu';
            capacityBar.style.width = '0%';
            capacityBar.className = 'progress-bar bg-primary';
            capacityWarning.classList.add('d-none');
            submitBtn.disabled = false;
            return;
        }

        capacityLimitLabel.textContent = `Maks. ${formatNumber(currentCapacityBytes)} byte`;

        const isOver = messageBytes > currentCapacityBytes || currentCapacityBytes <= 0;
        const rawPercent = currentCapacityBytes > 0 ? (messageBytes / currentCapacityBytes) * 100 : 100;
        const clamped = Math.min(100, Math.max(0, rawPercent));

        capacityBar.style.width = `${clamped.toFixed(1)}%`;
        if (isOver) {
            capacityBar.className = 'progress-bar bg-danger';
        } else if (rawPercent > 80) {
            capacityBar.className = 'progress-bar bg-warning';
        } else {
            capacityBar.className = 'progress-bar bg-success';
        }

        capacityWarning.classList.toggle('d-none', !isOver);
        submitBtn.disabled = isOver && messageBytes > 0;
    }

    function resetFile() {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }
        selectedFile = null;
        currentCapacityBytes = null;
        fileInput.value = '';
        previewImage.src = '';
        previewContainer.classList.add('d-none');
        updateCapacityUI();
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
        metaCapacity.textContent = 'Menghitung...';

        previewImage.onload = () => {
            const w = previewImage.naturalWidth;
            const h = previewImage.naturalHeight;
            currentCapacityBytes = window.NaDiPixLSB.calculateCapacityBytes(w, h);
            metaDimension.textContent = `${formatNumber(w)} × ${formatNumber(h)} px`;
            metaCapacity.textContent = `${formatNumber(currentCapacityBytes)} byte`;
            updateCapacityUI();
        };

        previewImage.onerror = () => {
            currentCapacityBytes = null;
            metaDimension.textContent = 'Tidak dapat membaca gambar';
            metaCapacity.textContent = '-';
            updateCapacityUI();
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
    messageInput.addEventListener('input', updateCapacityUI);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearInline('encodeAlertContainer');

        const file = selectedFile || fileInput.files?.[0] || null;
        const message = messageInput.value;

        const originalBtnHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Menyisipkan pesan...';

        try {
            const res = await window.NaDiPixLSB.encodeFile(file, message);

            window.NaDiPixHistory.addEntry(user.id, {
                action: 'encode',
                filename: res.filename,
                imageWidth: res.width,
                imageHeight: res.height,
                messageBytes: res.messageBytes,
                messageChars: res.messageChars,
                integrityMode: res.integrityMode,
            });

            if (resultBlobUrl) URL.revokeObjectURL(resultBlobUrl);
            resultBlobUrl = URL.createObjectURL(res.blob);

            resultContainer.innerHTML = `
                <div class="ndp-card border-success border-opacity-50 p-4 p-lg-5 mb-5" style="background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 42%);">
                    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
                        <div class="d-flex align-items-center gap-3">
                            <span class="rounded-circle bg-success text-white d-inline-flex align-items-center justify-content-center flex-shrink-0" style="width: 48px; height: 48px;">
                                <i class="bi bi-check-lg fs-4"></i>
                            </span>
                            <div>
                                <h2 class="h4 fw-bold text-success mb-0">Pesan Berhasil Disembunyikan!</h2>
                                <p class="text-muted small mb-0">Gambar hasil encode telah siap diunduh dalam format PNG lossless.</p>
                            </div>
                        </div>
                        <a href="${resultBlobUrl}" download="${window.NaDiPixUI.escapeHtml(res.filename)}" class="btn btn-ndp-primary d-inline-flex align-items-center gap-2">
                            <i class="bi bi-download"></i> Unduh Gambar PNG
                        </a>
                    </div>

                    <div class="row g-4 align-items-center">
                        <div class="col-lg-5 text-center">
                            <div class="ndp-preview-box">
                                <img src="${resultBlobUrl}" alt="Pratinjau gambar hasil encode NaDiPix" class="ndp-preview-img img-fluid">
                                <div class="small text-muted mt-2 font-mono-code text-truncate">${window.NaDiPixUI.escapeHtml(res.filename)}</div>
                            </div>
                        </div>

                        <div class="col-lg-7">
                            <div class="row g-3">
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Resolusi</div>
                                        <div class="ndp-stat-value">${formatNumber(res.width)} &times; ${formatNumber(res.height)}</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Ukuran Pesan</div>
                                        <div class="ndp-stat-value">${formatNumber(res.messageBytes)} byte</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Jumlah Karakter</div>
                                        <div class="ndp-stat-value">${formatNumber(res.messageChars)}</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Kapasitas Maks.</div>
                                        <div class="ndp-stat-value">${formatNumber(res.capacityBytes)} byte</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Total Bit Disisipkan</div>
                                        <div class="ndp-stat-value">${formatNumber(res.bitsEmbedded)} bit</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4">
                                    <div class="ndp-stat-tile">
                                        <div class="ndp-stat-label">Ukuran PNG</div>
                                        <div class="ndp-stat-value">${res.outputSizeKb.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KB</div>
                                    </div>
                                </div>
                            </div>

                            <div class="mt-3 small text-muted d-flex flex-wrap align-items-center gap-2">
                                <span>
                                    <i class="bi bi-info-circle-fill text-primary me-1"></i>
                                    Kapasitas terpakai: <strong>${res.usagePercent.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</strong>
                                </span>
                                <span class="text-secondary">&middot;</span>
                                <span class="ndp-format-badge">
                                    <span>${window.NaDiPixUI.escapeHtml(res.sourceFormat)}</span>
                                    <svg width="15" height="12" viewBox="0 0 18 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                        <path d="M1.5 6H15.5" stroke="#4F46E5" stroke-width="1.8" stroke-linecap="round"/>
                                        <path d="M11.5 2L16 6L11.5 10" stroke="#7C3AED" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                    <span class="text-primary">PNG</span>
                                </span>
                                <span class="badge rounded-pill bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2 py-1">
                                    <i class="bi bi-patch-check-fill me-1"></i> CRC32 Integrity Check
                                </span>
                            </div>

                            <div class="alert alert-warning border-0 bg-warning bg-opacity-10 small mt-3 mb-0">
                                <i class="bi bi-shield-exclamation me-1"></i>
                                <strong>Penting:</strong> Kirim file hasil unduhan sebagai <em>dokumen/file asli</em>, bukan foto terkompresi agar pesan tersembunyi tidak rusak.
                            </div>

                            <div class="mt-3">
                                <a href="decode.html" class="btn btn-ndp-soft btn-sm d-inline-flex align-items-center gap-1">
                                    <i class="bi bi-unlock"></i> Uji di Halaman Decode
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            resultContainer.classList.remove('d-none');
            resultContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (err) {
            showInlineError('encodeAlertContainer', 'Proses Encode Gagal', err.message || 'Terjadi kesalahan saat memproses gambar.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnHtml;
            updateCapacityUI();
        }
    });

    updateCapacityUI();
});
