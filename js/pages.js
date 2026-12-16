var SUPABASE_URL = "https://icsnxtsacsbdmhkwlqji.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I";

var _sharedSupabaseClient = null;

function getSupabaseClient() {
    if (typeof supabaseClient !== "undefined" && supabaseClient && typeof supabaseClient.from === "function") {
        return supabaseClient;
    }
    if (typeof db !== "undefined" && db && typeof db.from === "function") {
        return db;
    }
    if (typeof window !== "undefined") {
        var candidate = window.supabaseClient || window.db || window.sb || window.supabaseApp;
        if (candidate && typeof candidate.from === "function") {
            return candidate;
        }
        if (window.supabase && typeof window.supabase.from === "function") {
            return window.supabase;
        }
        if (!_sharedSupabaseClient && window.supabase && typeof window.supabase.createClient === "function") {
            _sharedSupabaseClient = window.supabase.createClient(
                SUPABASE_URL,
                SUPABASE_ANON_KEY
            );
        }
        if (_sharedSupabaseClient) {
            return _sharedSupabaseClient;
        }
    }
    return null;
}

async function getSupabaseClientAsync(timeoutMs = 3500) {
    var start = Date.now();
    while (true) {
        var client = getSupabaseClient();
        if (client) return client;
        if (Date.now() - start >= timeoutMs) break;
        await new Promise(function (resolve) {
            setTimeout(resolve, 60);
        });
    }
    return null;
}



// ==================== CEK LOGIN ====================
// Catatan: nonaktifkan atau sesuaikan baris ini jika kamu menguji langsung halaman tanpa lewat login
if (sessionStorage.getItem("isLoggedIn") !== "true") {
    window.location.href = "../index.html";
}

// ==================== SHARED HELPERS ====================
function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Gagal membaca file"));
        reader.readAsDataURL(file);
    });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text ?? "";
    return div.innerHTML;
}

// ==================== GALLERY MODULE ====================
(function () {
    const SUPABASE_URL = "https://icsnxtsacsbdmhkwlqji.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I";
    const STORAGE_BUCKET = "gallery";
    const GALLERY_TABLE = "gallery_items";

    const galleryGrid = document.getElementById("galleryGrid");
    const addPhotoForm = document.getElementById("addPhotoForm");
    const photoFileInput = document.getElementById("photoFile");
    const photoUrlInput = document.getElementById("photoUrl");
    const photoCaptionInput = document.getElementById("photoCaption");
    const photoDateInput = document.getElementById("photoDate");
    const galleryMessage = document.getElementById("galleryMessage");
    const resetGalleryBtn = document.getElementById("resetGalleryBtn");

    const photoModal = document.getElementById("photoModal");
    const modalImg = document.getElementById("modalImg");
    const modalCaption = document.getElementById("modalCaption");
    const modalDate = document.getElementById("modalDate");
    const closeModalBtn = document.getElementById("closeModalBtn");

    // Jika bukan halaman Gallery, hentikan inisialisasi modul Gallery
    if (!galleryGrid && !addPhotoForm && !photoModal) {
        return;
    }

    const supabaseClient = window.supabase
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
        : null;

    const defaultPhotos = [];
    let currentPhotos = [];

    if (photoDateInput) {
        photoDateInput.value = new Date().toISOString().split("T")[0];
    }

    function applySavedThemeAccent() {
        const SETTINGS_KEY = "ourLittleWorld_settings_v1";
        const accentMap = {
            rose: "#c46d91",
            blush: "#d982a6",
            mauve: "#a85b7c",
            peach: "#d68a7a"
        };

        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.accent && accentMap[parsed.accent]) {
                document.documentElement.style.setProperty("--accent-main", accentMap[parsed.accent]);
            }
        } catch {}
    }

    function escapeHtml(text = "") {
        return String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatDateIndo(dateStr) {
        if (!dateStr) return "";
        const parts = dateStr.split("-");
        if (parts.length !== 3) return dateStr;
        const months = [
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
            "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
        ];
        const year = parts[0];
        const month = months[parseInt(parts[1], 10) - 1] || parts[1];
        const day = parseInt(parts[2], 10);
        return `${day} ${month} ${year}`;
    }

    function showStatus(msg, color = "#c46d91") {
        if (!galleryMessage) return;
        galleryMessage.textContent = msg;
        galleryMessage.style.color = color;
    }

    async function fetchPhotos() {
        if (!supabaseClient) {
            currentPhotos = [...defaultPhotos];
            return currentPhotos;
        }

        const { data, error } = await supabaseClient
            .from(GALLERY_TABLE)
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Gagal memuat galeri:", error);
            showStatus("Gagal memuat foto dari Supabase. Cek nama tabel & RLS.", "#d65b7b");
            currentPhotos = [...defaultPhotos];
            return currentPhotos;
        }

        const dbPhotos = (data || []).map((row) => ({
            id: String(row.id),
            src: row.image_url,
            caption: row.caption || "",
            date: row.photo_date || "",
            isDefault: false
        }));

        currentPhotos = [...dbPhotos, ...defaultPhotos];
        return currentPhotos;
    }

    function renderGallery(photos = currentPhotos) {
        if (!galleryGrid) return;

        if (!photos || photos.length === 0) {
            galleryGrid.innerHTML = `
                <p style="grid-column: 1 / -1; text-align: center; padding: 30px; color: #9e6e82;">
                    Belum ada foto di galeri. Yuk tambahkan foto pertama di atas ♡
                </p>
            `;
            return;
        }

        galleryGrid.innerHTML = photos.map((item) => `
            <article class="polaroid-card" data-id="${escapeHtml(item.id)}">
                <div>
                    <div class="polaroid-photo-wrap" onclick="openPhotoModal('${escapeHtml(item.id)}')">
                        <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.caption)}" loading="lazy">
                    </div>
                    <h3 class="polaroid-caption" onclick="openPhotoModal('${escapeHtml(item.id)}')">${escapeHtml(item.caption)}</h3>
                </div>
                <div class="polaroid-meta">
                    <span class="polaroid-date">${formatDateIndo(item.date)}</span>
                    ${item.isDefault
                        ? `<span class="polaroid-tag">Bawaan</span>`
                        : `<button type="button" class="btn-delete" onclick="deletePhoto('${escapeHtml(item.id)}')">Hapus</button>`
                    }
                </div>
            </article>
        `).join("");
    }

    function openPhotoModal(id) {
        const found = currentPhotos.find((p) => String(p.id) === String(id));
        if (!found || !photoModal) return;

        modalImg.src = found.src;
        modalImg.alt = found.caption;
        modalCaption.textContent = found.caption;
        modalDate.textContent = formatDateIndo(found.date);
        photoModal.classList.remove("hidden");
    }

    async function deletePhoto(id) {
        if (!supabaseClient) return;

        const { error } = await supabaseClient
            .from(GALLERY_TABLE)
            .delete()
            .eq("id", id);

        if (error) {
            console.error("Gagal menghapus foto:", error);
            showStatus("Gagal menghapus foto dari Supabase.", "#d65b7b");
            return;
        }

        await fetchPhotos();
        renderGallery();
        showStatus("Foto berhasil dihapus dari galeri.", "#9e6e82");
    }

    async function uploadFileToStorage(file) {
        const fileExt = (file.name.split(".").pop() || "jpg").toLowerCase();
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
        const filePath = `uploads/${fileName}`;

        const { error: uploadError } = await supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .upload(filePath, file, {
                cacheControl: "3600",
                upsert: false
            });

        if (uploadError) {
            throw uploadError;
        }

        const { data: publicUrlData } = supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

        return publicUrlData.publicUrl;
    }

    window.openPhotoModal = openPhotoModal;
    window.deletePhoto = deletePhoto;

    if (addPhotoForm) {
        addPhotoForm.addEventListener("submit", async function (e) {
            e.preventDefault();

            const file = photoFileInput ? photoFileInput.files[0] : null;
            const url = photoUrlInput ? photoUrlInput.value.trim() : "";
            const caption = photoCaptionInput ? photoCaptionInput.value.trim() : "";
            const date = photoDateInput ? photoDateInput.value : "";

            if (!file && !url) {
                showStatus("Pilih file foto dari perangkat atau masukkan link foto dulu ya ♡", "#d65b7b");
                return;
            }

            if (!supabaseClient || SUPABASE_ANON_KEY.includes("TEMPEL_ANON_KEY")) {
                showStatus("Isi dulu SUPABASE_ANON_KEY di file js/pages.js ya.", "#d65b7b");
                return;
            }

            try {
                showStatus("Sedang mengupload foto ke Supabase...", "#9e6e82");

                let imageUrl = url;
                if (file) {
                    imageUrl = await uploadFileToStorage(file);
                }

                const { error: insertError } = await supabaseClient
                    .from(GALLERY_TABLE)
                    .insert([
                        {
                            image_url: imageUrl,
                            caption,
                            photo_date: date
                        }
                    ]);

                if (insertError) {
                    throw insertError;
                }

                await fetchPhotos();
                renderGallery();

                addPhotoForm.reset();
                if (photoDateInput) {
                    photoDateInput.value = new Date().toISOString().split("T")[0];
                }
                showStatus("Foto baru berhasil tersimpan & tersinkron ke gallery ♡", "#2b9348");
            } catch (err) {
                console.error("Error simpan foto:", err);
                showStatus("Gagal menyimpan foto. Cek nama bucket, kolom tabel, atau API key.", "#d65b7b");
            }
        });
    }

    if (resetGalleryBtn) {
        resetGalleryBtn.addEventListener("click", async function () {
            await fetchPhotos();
            renderGallery();
            showStatus("Tampilan galeri dimuat ulang dari Supabase.", "#9e6e82");
        });
    }

    if (closeModalBtn && photoModal) {
        closeModalBtn.addEventListener("click", () => photoModal.classList.add("hidden"));
        photoModal.addEventListener("click", (e) => {
            if (e.target === photoModal) {
                photoModal.classList.add("hidden");
            }
        });
    }

    (async function initGallery() {
        applySavedThemeAccent();
        await fetchPhotos();
        renderGallery();
    })();
})();


// ==================== PLAYLIST MODULE ====================
const MUSIC_TABLE = "music_items";
const MUSIC_BUCKET = "gallery";

const playlistGrid = document.getElementById("playlistGrid");
const addSongForm = document.getElementById("addSongForm");
const songTitleInput = document.getElementById("songTitle");
const songArtistInput = document.getElementById("songArtist");
const songUrlInput = document.getElementById("songUrl");
const songFileInput = document.getElementById("songFile");
const playlistMessage = document.getElementById("playlistMessage");
const resetPlaylistBtn = document.getElementById("resetPlaylistBtn");

var musicCache = [];

function showPlaylistStatus(msg, color = "#c46d91") {
    if (!playlistMessage) return;
    playlistMessage.textContent = msg;
    playlistMessage.style.color = color;
}

function normalizeMusicRow(row) {
    return {
        id: row.id,
        title: row.title || "",
        artist: row.artist || "",
        url: row.url || "",
        audioUrl: row.audio_url || row.audioSrc || "",
        favorite: Boolean(row.favorite)
    };
}

async function fetchMusicItems() {
    const client = await getSupabaseClientAsync();
    if (!client) {
        console.error("Klien Supabase belum siap untuk modul musik.");
        return musicCache;
    }

    const { data, error } = await client
        .from(MUSIC_TABLE)
        .select("*")
        .order("id", { ascending: false });

    if (error) {
        console.error("Gagal memuat daftar musik:", error);
        showPlaylistStatus("Gagal memuat lagu: " + (error.message || "cek tabel music_items"), "#d65b7b");
        return musicCache;
    }

    musicCache = (data || []).map(normalizeMusicRow);
    return musicCache;
}

async function uploadAudioFile(file) {
    const client = await getSupabaseClientAsync();
    if (!client) {
        throw new Error("Klien Supabase belum siap.");
    }

    const ext = (file.name.split(".").pop() || "mp3").toLowerCase().replace(/[^a-z0-9]/g, "");
    const filePath = `music/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "mp3"}`;

    const { error: uploadError } = await client.storage
        .from(MUSIC_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type || "audio/mpeg"
        });

    if (uploadError) throw uploadError;

    const { data } = client.storage
        .from(MUSIC_BUCKET)
        .getPublicUrl(filePath);

    return data?.publicUrl || "";
}

function getAudioPlayerHtml(song) {
    const src = (song.audioUrl || "").trim();
    if (src) {
        return `<audio class="song-audio" controls src="${escapeHtml(src)}"></audio>`;
    }

    const rawUrl = (song.url || "").trim();
    if (rawUrl && /\.(mp3|wav|ogg|m4a|aac)(\?.*)?$/i.test(rawUrl)) {
        return `<audio class="song-audio" controls src="${escapeHtml(rawUrl)}"></audio>`;
    }

    return `<div class="song-empty-player">Belum ada file audio lokal atau link audio langsung.</div>`;
}

async function renderPlaylist() {
    if (!playlistGrid) return;
    const songs = await fetchMusicItems();

    if (songs.length === 0) {
        playlistGrid.innerHTML = `
            <div class="song-card">
                <p style="text-align: center; color: #9e6e82;">Belum ada lagu di playlist. Yuk tambahkan lagu favoritmu ♡</p>
            </div>
        `;
        return;
    }

    playlistGrid.innerHTML = songs.map((song) => `
        <article class="song-card">
            <div class="song-main">
                <div class="song-info-left">
                    <div class="song-badge">${song.favorite ? "♡" : "♪"}</div>
                    <div>
                        <h3 class="song-title">${escapeHtml(song.title)}</h3>
                        <p class="song-artist">${escapeHtml(song.artist)}</p>
                    </div>
                </div>

                <div class="song-actions">
                    <button type="button" class="btn-fav ${song.favorite ? "active" : ""}" onclick="toggleFavoriteSong('${escapeHtml(String(song.id))}')">
                        ${song.favorite ? "♥ Favorit" : "♡ Favorit"}
                    </button>
                    <button type="button" class="btn-delete" onclick="deleteSong('${escapeHtml(String(song.id))}')">Hapus</button>
                </div>
            </div>

            ${getAudioPlayerHtml(song)}
        </article>
    `).join("");
}

async function toggleFavoriteSong(id) {
    const client = await getSupabaseClientAsync();
    if (!client) return;

    const current = musicCache.find((song) => String(song.id) === String(id));
    if (!current) return;

    const numericId = /^\d+$/.test(String(id)) ? Number(id) : id;
    const nextFav = !current.favorite;

    const { error } = await client
        .from(MUSIC_TABLE)
        .update({ favorite: nextFav })
        .eq("id", numericId);

    if (error) {
        console.error("Gagal memperbarui favorit lagu:", error);
        showPlaylistStatus("Gagal mengubah status favorit: " + (error.message || ""), "#d65b7b");
        return;
    }

    await renderPlaylist();
}

async function deleteSong(id) {
    const client = await getSupabaseClientAsync();
    if (!client) return;

    const numericId = /^\d+$/.test(String(id)) ? Number(id) : id;

    const { error } = await client
        .from(MUSIC_TABLE)
        .delete()
        .eq("id", numericId);

    if (error) {
        console.error("Gagal menghapus lagu:", error);
        showPlaylistStatus("Gagal menghapus lagu: " + (error.message || ""), "#d65b7b");
        return;
    }

    await renderPlaylist();
    showPlaylistStatus("Lagu dihapus dari playlist.", "#9e6e82");
}

if (addSongForm && !addSongForm.dataset.bound) {
    addSongForm.dataset.bound = "true";
    addSongForm.addEventListener("submit", async function (e) {
        e.preventDefault();

        const title = songTitleInput ? songTitleInput.value.trim() : "";
        const artist = songArtistInput ? songArtistInput.value.trim() : "";
        const url = songUrlInput ? songUrlInput.value.trim() : "";
        const audioFile = songFileInput && songFileInput.files ? songFileInput.files[0] : null;

        if (!title || !artist) {
            showPlaylistStatus("Isi judul lagu dan nama penyanyinya dulu ya ♡", "#d65b7b");
            return;
        }

        const client = await getSupabaseClientAsync();
        if (!client) {
            showPlaylistStatus("Koneksi Supabase belum siap.", "#d65b7b");
            return;
        }

        let uploadedAudioUrl = "";
        if (audioFile) {
            if (audioFile.size > 8 * 1024 * 1024) {
                showPlaylistStatus("Ukuran file audio maksimal 8 MB.", "#d65b7b");
                return;
            }
            try {
                showPlaylistStatus("Mengupload file audio...", "#9e6e82");
                uploadedAudioUrl = await uploadAudioFile(audioFile);
            } catch (err) {
                console.error("Gagal upload file audio:", err);
                showPlaylistStatus("Gagal upload audio: " + (err.message || "cek bucket gallery"), "#d65b7b");
                return;
            }
        }

        const payload = {
            title,
            artist,
            url,
            audio_url: uploadedAudioUrl,
            favorite: false
        };

        let { error: insertError } = await client
            .from(MUSIC_TABLE)
            .insert([payload]);

        if (insertError && /null value in column "id"/i.test(insertError.message || "")) {
            const retry = await client
                .from(MUSIC_TABLE)
                .insert([{ id: Date.now(), ...payload }]);
            insertError = retry.error;
        }

        if (insertError) {
            console.error("Gagal simpan lagu:", insertError);
            showPlaylistStatus("Gagal simpan: " + (insertError.message || "cek kolom & RLS music_items"), "#d65b7b");
            return;
        }

        await renderPlaylist();
        addSongForm.reset();
        showPlaylistStatus("Lagu berhasil ditambahkan ke playlist ♡", "#2b9348");
    });
}

if (resetPlaylistBtn && !resetPlaylistBtn.dataset.bound) {
    resetPlaylistBtn.dataset.bound = "true";
    resetPlaylistBtn.addEventListener("click", async function () {
        const client = await getSupabaseClientAsync();
        if (!client) return;

        const { error } = await client
            .from(MUSIC_TABLE)
            .delete()
            .not("id", "is", null);

        if (error) {
            console.error("Gagal mereset playlist:", error);
            showPlaylistStatus("Gagal mereset playlist: " + (error.message || ""), "#d65b7b");
            return;
        }

        await renderPlaylist();
        showPlaylistStatus("Playlist dikosongkan.", "#9e6e82");
    });
}

if (playlistGrid || addSongForm) {
    renderPlaylist();
}

// ==================== SETTINGS LOGIC ====================
(function () {
    const SETTINGS_KEY = "ourLittleWorld_settings_v1";
    const SETTINGS_TABLE = "app_settings";
    const SETTINGS_ROW_ID = "default";
    const WALLPAPER_BUCKET = "gallery";

    const SUPABASE_URL = "https://icsnxtsacsbdmhkwlqji.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I";

    const defaultSettings = {
        displayName: "Kiky",
        anniversaryDate: "2024-01-01",
        accent: "rose",
        wallpaperData: ""
    };

    const accentMap = {
        rose: "#c46d91",
        blush: "#d982a6",
        mauve: "#a85b7c",
        peach: "#d68a7a"
    };

    const profileSettingsForm = document.getElementById("profileSettingsForm");
    const displayNameInput = document.getElementById("displayName");
    const anniversaryDateInput = document.getElementById("anniversaryDate");
    const profileMsg = document.getElementById("profileMsg");

    const swatchCards = document.querySelectorAll("#accentSwatchGrid .swatch-card");
    const saveAccentBtn = document.getElementById("saveAccentBtn");
    const accentMsg = document.getElementById("accentMsg");

    const wallpaperFileInput = document.getElementById("wallpaperFile");
    const wallpaperPreviewBox = document.getElementById("wallpaperPreviewBox");
    const wallpaperPreviewImg = document.getElementById("wallpaperPreviewImg");
    const applyWallpaperBtn = document.getElementById("applyWallpaperBtn");
    const resetWallpaperBtn = document.getElementById("resetWallpaperBtn");
    const wallpaperMsg = document.getElementById("wallpaperMsg");

    const exportDataBtn = document.getElementById("exportDataBtn");
    const clearAllDataBtn = document.getElementById("clearAllDataBtn");
    const dataMsg = document.getElementById("dataMsg");

    if (
        !profileSettingsForm &&
        !saveAccentBtn &&
        !applyWallpaperBtn &&
        !exportDataBtn &&
        !clearAllDataBtn
    ) {
        return;
    }

    let selectedAccentKey = "rose";
    let pendingWallpaperFile = null;
    let pendingWallpaperPreview = "";

    function getClient() {
        if (typeof getSupabaseClient === "function") {
            const c = getSupabaseClient();
            if (c) return c;
        }
        if (window.supabase && typeof window.supabase.createClient === "function") {
            return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        }
        return null;
    }

    function getSettingsData() {
        const saved = localStorage.getItem(SETTINGS_KEY);
        if (!saved) {
            return { ...defaultSettings };
        }
        try {
            return { ...defaultSettings, ...JSON.parse(saved) };
        } catch {
            return { ...defaultSettings };
        }
    }

    function saveSettingsData(data) {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...defaultSettings, ...data }));
    }

    function setStatusMsg(el, text, color = "#c46d91") {
        if (!el) return;
        el.textContent = text;
        el.style.color = color;
    }

    function syncSwatchActiveState(accentKey) {
        selectedAccentKey = accentMap[accentKey] ? accentKey : "rose";
        swatchCards.forEach((card) => {
            card.classList.toggle("active", card.dataset.accent === selectedAccentKey);
        });
    }

    function applyAccentColor(accentKey) {
        const validKey = accentMap[accentKey] ? accentKey : "rose";
        const color = accentMap[validKey];

        document.documentElement.style.setProperty("--accent-main", color);
        document.querySelectorAll("h1, h2, .brand").forEach((el) => {
            el.style.color = color;
        });
        document.querySelectorAll(".btn-primary").forEach((btn) => {
            btn.style.backgroundColor = color;
            btn.style.borderColor = color;
        });
        swatchCards.forEach((card) => {
            const isActive = card.dataset.accent === validKey;
            card.classList.toggle("active", isActive);
            card.style.borderColor = isActive ? color : "";
        });
    }

    function applyWallpaperBackground(wallpaperSrc) {
        if (wallpaperSrc) {
            document.body.style.backgroundImage = `linear-gradient(rgba(255, 241, 245, 0.72), rgba(255, 241, 245, 0.72)), url("${wallpaperSrc}")`;
            document.body.style.backgroundSize = "cover";
            document.body.style.backgroundPosition = "center";
            document.body.style.backgroundAttachment = "fixed";
        } else {
            document.body.style.backgroundImage = "";
            document.body.style.backgroundSize = "";
            document.body.style.backgroundPosition = "";
            document.body.style.backgroundAttachment = "";
        }
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
            reader.readAsDataURL(file);
        });
    }

    async function fetchRemoteSettings() {
        const client = getClient();
        if (!client) return null;

        const { data, error } = await client
            .from(SETTINGS_TABLE)
            .select("*")
            .eq("id", SETTINGS_ROW_ID)
            .maybeSingle();

        if (error) {
            console.error("Gagal memuat pengaturan dari Supabase:", error);
            return null;
        }

        if (!data) return null;

        return {
            displayName: data.display_name || defaultSettings.displayName,
            anniversaryDate: data.anniversary_date || defaultSettings.anniversaryDate,
            accent: accentMap[data.accent] ? data.accent : defaultSettings.accent,
            wallpaperData: data.wallpaper_url || ""
        };
    }

    async function saveRemoteSettings(nextSettings) {
        const merged = { ...defaultSettings, ...nextSettings };
        saveSettingsData(merged);

        const client = getClient();
        if (!client) {
            return { ok: false, error: new Error("Klien Supabase belum siap.") };
        }

        const { error } = await client
            .from(SETTINGS_TABLE)
            .upsert([{
                id: SETTINGS_ROW_ID,
                display_name: merged.displayName,
                anniversary_date: merged.anniversaryDate,
                accent: merged.accent,
                wallpaper_url: merged.wallpaperData || ""
            }], { onConflict: "id" });

        if (error) {
            console.error("Gagal menyimpan pengaturan ke Supabase:", error);
            return { ok: false, error };
        }

        return { ok: true };
    }

    async function uploadWallpaperToSupabase(file) {
        const client = getClient();
        if (!client) {
            throw new Error("Klien Supabase belum siap.");
        }

        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const filePath = `wallpapers/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;

        const { error: uploadError } = await client.storage
            .from(WALLPAPER_BUCKET)
            .upload(filePath, file, {
                cacheControl: "3600",
                upsert: false
            });

        if (uploadError) throw uploadError;

        const { data } = client.storage
            .from(WALLPAPER_BUCKET)
            .getPublicUrl(filePath);

        return data?.publicUrl || "";
    }

    swatchCards.forEach((card) => {
        card.addEventListener("click", function () {
            const key = card.dataset.accent;
            syncSwatchActiveState(key);
            applyAccentColor(key);
        });
    });

    if (saveAccentBtn) {
        saveAccentBtn.addEventListener("click", async function () {
            const current = getSettingsData();
            const updated = { ...current, accent: selectedAccentKey };
            applyAccentColor(selectedAccentKey);

            const res = await saveRemoteSettings(updated);
            if (res.ok) {
                setStatusMsg(accentMsg, "Berhasil menyimpan nuansa aksen ke database ♡", "#2b9348");
            } else {
                setStatusMsg(accentMsg, `Gagal menyimpan ke database: ${res.error?.message || "cek tabel app_settings"}`, "#d65b7b");
            }
        });
    }

    if (profileSettingsForm) {
        profileSettingsForm.addEventListener("submit", async function (e) {
            e.preventDefault();
            const nameVal = displayNameInput ? displayNameInput.value.trim() : "";
            const dateVal = anniversaryDateInput ? anniversaryDateInput.value : "";

            if (!nameVal || !dateVal) {
                setStatusMsg(profileMsg, "Nama sapaan dan tanggal mulai wajib diisi.", "#d65b7b");
                return;
            }

            const current = getSettingsData();
            const updated = {
                ...current,
                displayName: nameVal,
                anniversaryDate: dateVal
            };

            const res = await saveRemoteSettings(updated);
            if (res.ok) {
                setStatusMsg(profileMsg, "Berhasil menyimpan profil & tanggal ke database ♡", "#2b9348");
            } else {
                setStatusMsg(profileMsg, `Gagal menyimpan ke database: ${res.error?.message || "cek tabel app_settings"}`, "#d65b7b");
            }
        });
    }

    if (wallpaperFileInput) {
        wallpaperFileInput.addEventListener("change", async function () {
            const file = wallpaperFileInput.files && wallpaperFileInput.files[0];
            if (!file) return;

            if (!file.type.startsWith("image/")) {
                setStatusMsg(wallpaperMsg, "Pilih file gambar (JPG, PNG, WEBP) ya.", "#d65b7b");
                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                setStatusMsg(wallpaperMsg, "Ukuran foto melebihi 5 MB. Pilih foto yang lebih kecil ya.", "#d65b7b");
                return;
            }

            try {
                pendingWallpaperFile = file;
                pendingWallpaperPreview = await readFileAsDataUrl(file);
                if (wallpaperPreviewImg && wallpaperPreviewBox) {
                    wallpaperPreviewImg.src = pendingWallpaperPreview;
                    wallpaperPreviewBox.style.display = "block";
                }
                setStatusMsg(wallpaperMsg, "Foto siap dipasang. Klik 'Pasang Wallpaper' untuk menyimpan.", "#9e6e82");
            } catch {
                setStatusMsg(wallpaperMsg, "Gagal memuat foto.", "#d65b7b");
            }
        });
    }

    if (applyWallpaperBtn) {
        applyWallpaperBtn.addEventListener("click", async function () {
            const current = getSettingsData();
            let chosenWallpaper = current.wallpaperData || "";

            if (!pendingWallpaperFile && !chosenWallpaper) {
                setStatusMsg(wallpaperMsg, "Unggah fotonya terlebih dahulu ya ♡", "#d65b7b");
                return;
            }

            try {
                if (pendingWallpaperFile) {
                    setStatusMsg(wallpaperMsg, "Sedang mengupload wallpaper ke database...", "#9e6e82");
                    chosenWallpaper = await uploadWallpaperToSupabase(pendingWallpaperFile);
                }

                const updated = {
                    ...current,
                    wallpaperData: chosenWallpaper
                };

                const res = await saveRemoteSettings(updated);
                if (!res.ok) {
                    throw res.error || new Error("Gagal simpan wallpaper ke database");
                }

                pendingWallpaperFile = null;
                pendingWallpaperPreview = "";
                applyWallpaperBackground(chosenWallpaper);
                if (wallpaperPreviewImg && wallpaperPreviewBox && chosenWallpaper) {
                    wallpaperPreviewImg.src = chosenWallpaper;
                    wallpaperPreviewBox.style.display = "block";
                }
                setStatusMsg(wallpaperMsg, "Berhasil memasang & menyimpan wallpaper ke database ♡", "#2b9348");
            } catch (err) {
                console.error("Gagal pasang wallpaper:", err);
                setStatusMsg(wallpaperMsg, `Gagal menyimpan wallpaper: ${err?.message || "cek bucket & tabel"}`, "#d65b7b");
            }
        });
    }

    if (resetWallpaperBtn) {
        resetWallpaperBtn.addEventListener("click", async function () {
            pendingWallpaperFile = null;
            pendingWallpaperPreview = "";
            if (wallpaperFileInput) wallpaperFileInput.value = "";
            if (wallpaperPreviewBox) wallpaperPreviewBox.style.display = "none";

            const current = getSettingsData();
            const updated = {
                ...current,
                wallpaperData: ""
            };

            applyWallpaperBackground("");
            const res = await saveRemoteSettings(updated);
            if (res.ok) {
                setStatusMsg(wallpaperMsg, "Berhasil mengembalikan wallpaper polos di database ♡", "#2b9348");
            } else {
                setStatusMsg(wallpaperMsg, `Gagal mereset wallpaper: ${res.error?.message || "cek tabel app_settings"}`, "#d65b7b");
            }
        });
    }

    if (exportDataBtn) {
        exportDataBtn.addEventListener("click", function () {
            const backupPayload = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith("ourLittleWorld_")) {
                    backupPayload[key] = localStorage.getItem(key);
                }
            }

            const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
                type: "application/json"
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "our-little-world-backup.json";
            link.click();
            URL.revokeObjectURL(url);

            setStatusMsg(dataMsg, "File cadangan JSON berhasil diunduh.", "#2b9348");
        });
    }

    if (clearAllDataBtn) {
        clearAllDataBtn.addEventListener("click", async function () {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith("ourLittleWorld_")) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach((k) => localStorage.removeItem(k));

            pendingWallpaperFile = null;
            pendingWallpaperPreview = "";
            applyWallpaperBackground("");
            if (wallpaperPreviewBox) wallpaperPreviewBox.style.display = "none";
            if (displayNameInput) displayNameInput.value = defaultSettings.displayName;
            if (anniversaryDateInput) anniversaryDateInput.value = defaultSettings.anniversaryDate;
            syncSwatchActiveState(defaultSettings.accent);
            applyAccentColor(defaultSettings.accent);

            const res = await saveRemoteSettings({ ...defaultSettings });
            if (res.ok) {
                setStatusMsg(dataMsg, "Berhasil menghapus & mereset data pengaturan ♡", "#2b9348");
            } else {
                setStatusMsg(dataMsg, `Data lokal terhapus, sinkron database gagal: ${res.error?.message || ""}`, "#d65b7b");
            }
        });
    }

    async function initSettingsPage() {
        let settings = getSettingsData();

        if (displayNameInput) displayNameInput.value = settings.displayName;
        if (anniversaryDateInput) anniversaryDateInput.value = settings.anniversaryDate;
        syncSwatchActiveState(settings.accent);
        applyAccentColor(settings.accent);
        if (settings.wallpaperData) {
            applyWallpaperBackground(settings.wallpaperData);
        }

        const remote = await fetchRemoteSettings();
        if (remote) {
            settings = remote;
            saveSettingsData(settings);
        }

        if (displayNameInput) displayNameInput.value = settings.displayName;
        if (anniversaryDateInput) anniversaryDateInput.value = settings.anniversaryDate;

        syncSwatchActiveState(settings.accent);
        applyAccentColor(settings.accent);

        if (settings.wallpaperData) {
            applyWallpaperBackground(settings.wallpaperData);
            if (wallpaperPreviewImg && wallpaperPreviewBox) {
                wallpaperPreviewImg.src = settings.wallpaperData;
                wallpaperPreviewBox.style.display = "block";
            }
        }
    }

    initSettingsPage();
})();




const TIMELINE_TABLE = "timeline_items";
const TIMELINE_BUCKET = "gallery";

const TIMELINE_SUPABASE_URL = "https://icsnxtsacsbdmhkwlqji.supabase.co";
const TIMELINE_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I";

var categoryMeta = {
    coffee: {
        label: "☕ Coffee",
        defaultPhoto: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80"
    },
    resto: {
        label: "🍽️ Restoran / Makan",
        defaultPhoto: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80"
    },
    wisata: {
        label: "🌿 Wisata",
        defaultPhoto: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80"
    }
};

var timelineCache = [];

function escapeTimelineHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getTimelineClientSync() {
    if (typeof supabaseClient !== "undefined" && supabaseClient && typeof supabaseClient.from === "function") {
        return supabaseClient;
    }
    if (typeof db !== "undefined" && db && typeof db.from === "function") {
        return db;
    }
    if (typeof window !== "undefined") {
        const candidate = window.supabaseClient || window.db || window.sb || window.supabaseApp;
        if (candidate && typeof candidate.from === "function") {
            return candidate;
        }
        if (window.supabase && typeof window.supabase.from === "function") {
            return window.supabase;
        }
      if (!window.__timelineSharedClient && window.supabase && typeof window.supabase.createClient === "function") {
            var _url = (typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "https://icsnxtsacsbdmhkwlqji.supabase.co");
            var _key = (typeof SUPABASE_ANON_KEY !== "undefined" ? SUPABASE_ANON_KEY : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I");
            window.__timelineSharedClient = window.supabase.createClient(_url, _key);
        }
        if (window.__timelineSharedClient) {
            return window.__timelineSharedClient;
        }
    }
    return null;
}

async function getSupabaseClientAsync(timeoutMs = 3500) {
    const start = Date.now();
    while (true) {
        const client = getTimelineClientSync();
        if (client) return client;
        if (Date.now() - start >= timeoutMs) break;
        await new Promise((resolve) => setTimeout(resolve, 60));
    }
    return null;
}

function getSupabaseClient() {
    return getTimelineClientSync();
}

function normalizeTimelineRow(row) {
    return {
        id: row.id,
        place: row.place || row.title || "",
        date: row.event_date || row.date || "",
        category: row.category || "coffee",
        photoSrc: row.photo_url || row.photoSrc || row.photo || ""
    };
}

function getTimelineTimestamp(dateStr) {
    if (!dateStr) return Number.MAX_SAFE_INTEGER;
    const parts = String(dateStr).split("-");
    if (parts.length === 3) {
        const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        if (!Number.isNaN(dt.getTime())) return dt.getTime();
    }
    const fallback = new Date(dateStr).getTime();
    return Number.isNaN(fallback) ? Number.MAX_SAFE_INTEGER : fallback;
}
async function fetchTimelineItems() {
    const client = await getSupabaseClientAsync();
    if (!client) {
        console.error("Klien Supabase tidak ditemukan.");
        return timelineCache;
    }

    const { data, error } = await client
        .from(TIMELINE_TABLE)
        .select("*")
        .order("event_date", { ascending: true });

    if (error) {
        console.error("Gagal memuat timeline:", error);
        return timelineCache;
    }

    timelineCache = (data || []).map(normalizeTimelineRow).sort((a, b) => {
        const diff = getTimelineTimestamp(a.date) - getTimelineTimestamp(b.date);
        if (diff !== 0) return diff;
        return Number(a.id || 0) - Number(b.id || 0);
    });
    return timelineCache;
}

function formatTimelineDate(dateStr) {
    if (!dateStr) return "";
    const parts = String(dateStr).split("-");
    if (parts.length !== 3) return dateStr;
    const months = [
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
        "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    ];
    const year = parts[0];
    const month = months[parseInt(parts[1], 10) - 1] || parts[1];
    const day = parseInt(parts[2], 10);
    return `${day} ${month} ${year}`;
}

function renderCategorySummary(items) {
    const groups = {
        coffee: [],
        resto: [],
        wisata: []
    };

    items.forEach((item) => {
        const key = categoryMeta[item.category] ? item.category : "coffee";
        groups[key].push(item.place);
    });

    const mapConfig = [
        { key: "coffee", countId: "countCoffee", listId: "listCoffee" },
        { key: "resto", countId: "countResto", listId: "listResto" },
        { key: "wisata", countId: "countWisata", listId: "listWisata" }
    ];

    mapConfig.forEach(({ key, countId, listId }) => {
        const countEl = document.getElementById(countId);
        const listEl = document.getElementById(listId);
        if (countEl) countEl.textContent = String(groups[key].length);
        if (listEl) {
            listEl.textContent = groups[key].length > 0
                ? groups[key].join(", ")
                : "Belum ada tempat";
        }
    });
}

function openTimelinePhotoModal(id) {
    const found = timelineCache.find((item) => String(item.id) === String(id));
    const modal = document.getElementById("photoModal");
    const img = document.getElementById("modalImg");
    const caption = document.getElementById("modalCaption");
    const dateEl = document.getElementById("modalDate");

    if (!found || !modal || !img) return;
    const meta = categoryMeta[found.category] || categoryMeta.coffee;

    img.src = found.photoSrc || meta.defaultPhoto;
    img.alt = found.place;
    if (caption) caption.textContent = `${meta.label} — ${found.place}`;
    if (dateEl) dateEl.textContent = formatTimelineDate(found.date);
    modal.classList.remove("hidden");
}

async function deleteTimelineItem(id) {
    const client = await getSupabaseClientAsync();
    const msgEl = document.getElementById("timelineMsg");
    if (!client) return;

    const numericId = /^\d+$/.test(String(id)) ? Number(id) : id;

    const { error } = await client
        .from(TIMELINE_TABLE)
        .delete()
        .eq("id", numericId);

    if (error) {
        console.error("Gagal menghapus timeline:", error);
        if (msgEl) {
            msgEl.textContent = "Gagal menghapus tempat dari timeline.";
            msgEl.style.color = "#d65b7b";
        }
        return;
    }

    await renderTimeline();
    if (msgEl) {
        msgEl.textContent = "Tempat dihapus dari timeline.";
        msgEl.style.color = "#9e6e82";
    }
}

var editingTimelineId = null;

function startEditTimelineItem(id) {
    const found = timelineCache.find((item) => String(item.id) === String(id));
    if (!found) return;

    const form = document.getElementById("addTimelineForm");
    const placeInput = document.getElementById("placeName");
    const dateInput = document.getElementById("placeDate");
    const categoryInput = document.getElementById("placeCategory");
    const msgEl = document.getElementById("timelineMsg");
    const catButtons = document.querySelectorAll("#categoryPicker .cat-btn");

    editingTimelineId = found.id;

    if (placeInput) placeInput.value = found.place || "";
    if (dateInput) dateInput.value = found.date || "";
    if (categoryInput) categoryInput.value = found.category || "coffee";

    catButtons.forEach((b) => {
        b.classList.toggle("active", b.dataset.category === (found.category || "coffee"));
    });

    if (form) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
            if (!submitBtn.dataset.origText) submitBtn.dataset.origText = submitBtn.textContent;
            submitBtn.textContent = "Simpan Perubahan";
        }
        form.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    if (msgEl) {
        msgEl.textContent = "Mode Edit aktif — ubah nama, tanggal, kategori, atau foto lalu klik Simpan Perubahan.";
        msgEl.style.color = "#9e6e82";
    }
}

function cancelEditTimelineItem() {
    editingTimelineId = null;
    const form = document.getElementById("addTimelineForm");
    const categoryInput = document.getElementById("placeCategory");
    const dateInput = document.getElementById("placeDate");
    const catButtons = document.querySelectorAll("#categoryPicker .cat-btn");

    if (form) {
        form.reset();
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn && submitBtn.dataset.origText) {
            submitBtn.textContent = submitBtn.dataset.origText;
        }
    }
    if (categoryInput) categoryInput.value = "coffee";
    catButtons.forEach((b) => b.classList.toggle("active", b.dataset.category === "coffee"));
    if (dateInput) dateInput.value = new Date().toISOString().split("T")[0];
}

async function renderTimeline() {
    const listEl = document.getElementById("timelineList");
    if (!listEl) return;

    const items = await fetchTimelineItems();
    renderCategorySummary(items);

    if (items.length === 0) {
        listEl.innerHTML = `
            <div class="form-card">
                <p style="text-align: center; color: #9e6e82;">
                    Belum ada tempat di timeline. Yuk catat tempat pertama kalian ♡
                </p>
            </div>
        `;
        return;
    }

    listEl.innerHTML = items.map((item, idx) => {
        const meta = categoryMeta[item.category] || categoryMeta.coffee;
        const photoUrl = item.photoSrc || meta.defaultPhoto;

        return `
            <article class="form-card timeline-item" data-id="${escapeTimelineHtml(String(item.id))}">
                <div class="timeline-top">
                    <span class="timeline-badge">#${idx + 1} · ${escapeTimelineHtml(meta.label)}</span>
                    <span class="timeline-date">${escapeTimelineHtml(formatTimelineDate(item.date))}</span>
                </div>

                <h3 class="timeline-title">${escapeTimelineHtml(item.place)}</h3>

                <div class="timeline-photo-wrap">
                    <img
                        class="timeline-photo"
                        src="${escapeTimelineHtml(photoUrl)}"
                        alt="${escapeTimelineHtml(item.place)}"
                        loading="lazy"
                        onclick="openTimelinePhotoModal('${escapeTimelineHtml(String(item.id))}')"
                    >
                </div>

                <div class="form-actions">
                    <button type="button" class="btn-edit" onclick="startEditTimelineItem('${escapeTimelineHtml(String(item.id))}')">Edit</button>
                    <button type="button" class="btn-delete" onclick="deleteTimelineItem('${escapeTimelineHtml(String(item.id))}')">Hapus</button>
                </div>
            </article>
        `;
    }).join("");
}

async function uploadTimelinePhoto(file) {
    const client = await getSupabaseClientAsync();
    if (!client) {
        throw new Error("Klien Supabase belum siap.");
    }

    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const filePath = `timeline/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;

    const { error: uploadError } = await client.storage
        .from(TIMELINE_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false
        });

    if (uploadError) throw uploadError;

    const { data } = client.storage
        .from(TIMELINE_BUCKET)
        .getPublicUrl(filePath);

    return data?.publicUrl || "";
}

function initTimelineModule() {
    const form = document.getElementById("addTimelineForm");
    const listEl = document.getElementById("timelineList");
    if (!form && !listEl) return;

    const placeInput = document.getElementById("placeName");
    const dateInput = document.getElementById("placeDate");
    const categoryInput = document.getElementById("placeCategory");
    const photoInput = document.getElementById("placePhoto");
    const msgEl = document.getElementById("timelineMsg");
    const catButtons = document.querySelectorAll("#categoryPicker .cat-btn");

    const modal = document.getElementById("photoModal");
    const closeModalBtn = document.getElementById("closeModalBtn");

    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().split("T")[0];
    }

    catButtons.forEach((btn) => {
        btn.addEventListener("click", function () {
            const chosen = btn.dataset.category || "coffee";
            if (categoryInput) categoryInput.value = chosen;
            catButtons.forEach((b) => b.classList.toggle("active", b === btn));
        });
    });

    if (form && !form.dataset.bound) {
        form.dataset.bound = "true";
        form.addEventListener("submit", async function (e) {
            e.preventDefault();
            e.stopImmediatePropagation();

            const placeVal = placeInput ? String(placeInput.value || "").trim() : "";
            const dateVal = dateInput ? String(dateInput.value || "").trim() : "";
            const activeCatBtn = document.querySelector("#categoryPicker .cat-btn.active");
            const categoryVal = String(
                (categoryInput && categoryInput.value) ||
                (activeCatBtn && activeCatBtn.dataset.category) ||
                "coffee"
            ).trim() || "coffee";
            const file = photoInput && photoInput.files ? photoInput.files[0] : null;

            if (!placeVal || !dateVal) {
                if (msgEl) {
                    msgEl.textContent = "Nama tempat dan tanggal wajib diisi ya ♡";
                    msgEl.style.color = "#d65b7b";
                }
                return;
            }

            const client = await getSupabaseClientAsync();
            if (!client) {
                if (msgEl) {
                    msgEl.textContent = "Koneksi Supabase belum siap.";
                    msgEl.style.color = "#d65b7b";
                }
                return;
            }

            let photoUrl = "";
            if (file) {
                if (!file.type.startsWith("image/")) {
                    if (msgEl) {
                        msgEl.textContent = "Pilih file gambar yang valid ya.";
                        msgEl.style.color = "#d65b7b";
                    }
                    return;
                }
                if (file.size > 2 * 1024 * 1024) {
                    if (msgEl) {
                        msgEl.textContent = "Ukuran foto maksimal 2 MB.";
                        msgEl.style.color = "#d65b7b";
                    }
                    return;
                }
                try {
                    if (msgEl) {
                        msgEl.textContent = "Mengupload foto...";
                        msgEl.style.color = "#9e6e82";
                    }
                    photoUrl = await uploadTimelinePhoto(file);
                } catch (err) {
                    console.error("Gagal upload foto timeline:", err);
                    if (msgEl) {
                        msgEl.textContent = "Gagal upload foto: " + (err.message || "cek bucket gallery");
                        msgEl.style.color = "#d65b7b";
                    }
                    return;
                }
            }

if (editingTimelineId !== null) {
                const targetEditId = editingTimelineId;
                const existingItem = timelineCache.find((x) => String(x.id) === String(targetEditId));
                const numericEditId = /^\d+$/.test(String(targetEditId)) ? Number(targetEditId) : targetEditId;
                const finalPhotoUrl = photoUrl || (existingItem ? existingItem.photoSrc : "");

                const updatePayload = {
                    title: placeVal,
                    place: placeVal,
                    event_date: dateVal,
                    category: categoryVal,
                    photo_url: finalPhotoUrl
                };

                const { error: updateError } = await client
                    .from(TIMELINE_TABLE)
                    .update(updatePayload)
                    .eq("id", numericEditId);

                if (updateError) {
                    console.error("Gagal update item timeline:", updateError);
                    if (msgEl) {
                        msgEl.textContent = "Gagal update: " + (updateError.message || "cek policy update di Supabase");
                        msgEl.style.color = "#d65b7b";
                    }
                    return;
                }

                await renderTimeline();
                cancelEditTimelineItem();

                if (msgEl) {
                    msgEl.textContent = "Perubahan timeline berhasil disimpan & diurutkan ♡";
                    msgEl.style.color = "#2b9348";
                }
                return;
            }
            
            const payload = {
                title: placeVal,
                place: placeVal,
                event_date: dateVal,
                category: categoryVal,
                photo_url: photoUrl
            };

            const { error: insertError } = await client
                .from(TIMELINE_TABLE)
                .insert([payload]);

            if (insertError) {
                console.error("Gagal simpan item timeline:", insertError);
                if (msgEl) {
                    msgEl.textContent = "Gagal simpan: " + (insertError.message || "cek kolom tabel timeline_items");
                    msgEl.style.color = "#d65b7b";
                }
                return;
            }

            await renderTimeline();

            form.reset();
            if (categoryInput) categoryInput.value = "coffee";
            catButtons.forEach((b) => b.classList.toggle("active", b.dataset.category === "coffee"));
            if (dateInput) dateInput.value = new Date().toISOString().split("T")[0];

            if (msgEl) {
                msgEl.textContent = "Tempat baru berhasil ditambahkan ke timeline ♡";
                msgEl.style.color = "#2b9348";
            }
        });
    }

    if (closeModalBtn && modal) {
        closeModalBtn.addEventListener("click", () => modal.classList.add("hidden"));
        modal.addEventListener("click", (e) => {
            if (e.target === modal) modal.classList.add("hidden");
        });
    }

    renderTimeline();
}

if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initTimelineModule);
    } else {
        initTimelineModule();
    }
}

// ==================== WISHLIST LOGIC ====================
const WISHLIST_TABLE = "wishlist_items";

const wishlistForm = document.getElementById("wishlistForm");
const wishTitleInput = document.getElementById("wishTitle");
const wishCategoryInput = document.getElementById("wishCategory");
const wishLocationInput = document.getElementById("wishLocation");
const wishMapsUrlInput = document.getElementById("wishMapsUrl");
const wishNotesInput = document.getElementById("wishNotes");
const wishlistGrid = document.getElementById("wishlistGrid");
const wishlistMessage = document.getElementById("wishlistMessage");

function escapeWishlistText(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function sanitizeMapsUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return "";
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return parsed.href;
        }
        return "";
    } catch {
        return "";
    }
}

async function fetchWishlistItems() {
    const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
    if (!client) {
        if (wishlistMessage) wishlistMessage.textContent = "Klien Supabase belum siap untuk modul wishlist.";
        return [];
    }

    const { data, error } = await client
        .from(WISHLIST_TABLE)
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Gagal memuat wishlist:", error);
        if (wishlistMessage) wishlistMessage.textContent = "Gagal memuat daftar wishlist.";
        return [];
    }

    return data || [];
}

function renderWishlistItems(items) {
    if (!wishlistGrid) return;

    if (!items.length) {
        wishlistGrid.innerHTML = `<p class="empty-state">Belum ada wishlist nih. Yuk tambahkan keinginan pertama kalian ♡</p>`;
        return;
    }

    wishlistGrid.innerHTML = items.map((item) => {
        const safeMapsUrl = sanitizeMapsUrl(item.maps_url);
        const hasLocation = Boolean(item.location_name && item.location_name.trim());
        const hasPlaceInfo = hasLocation || Boolean(safeMapsUrl);

        return `
            <article class="wish-card ${item.is_done ? "is-done" : ""}" data-id="${item.id}">
                <div class="wish-header">
                    <span class="wish-category">${escapeWishlistText(item.category || "Jalan-jalan")}</span>
                    <button type="button" class="btn-delete-wish" data-delete-id="${item.id}">Hapus</button>
                </div>
                <h3 class="wish-title" style="${item.is_done ? "text-decoration: line-through; opacity: 0.65;" : ""}">
                    ${escapeWishlistText(item.title)}
                </h3>
                ${hasPlaceInfo ? `
                    <div class="wish-place">
                        ${hasLocation ? `<span class="wish-location">📍 ${escapeWishlistText(item.location_name)}</span>` : ""}
                        ${safeMapsUrl ? `<a href="${escapeWishlistText(safeMapsUrl)}" target="_blank" rel="noopener noreferrer" class="wish-maps-link">Buka di Google Maps ↗</a>` : ""}
                    </div>
                ` : ""}
                ${item.notes ? `<p class="wish-notes">${escapeWishlistText(item.notes)}</p>` : ""}
                <label class="wish-toggle">
                    <input type="checkbox" class="wish-checkbox" data-toggle-id="${item.id}" ${item.is_done ? "checked" : ""}>
                    <span>${item.is_done ? "Sudah tercapai ✓" : "Tandai tercapai"}</span>
                </label>
            </article>
        `;
    }).join("");

    wishlistGrid.querySelectorAll(".wish-checkbox").forEach((box) => {
        box.addEventListener("change", async function () {
            const id = box.dataset.toggleId;
            await toggleWishlistDone(id, box.checked);
        });
    });

    wishlistGrid.querySelectorAll(".btn-delete-wish").forEach((btn) => {
        btn.addEventListener("click", async function () {
            const id = btn.dataset.deleteId;
            await deleteWishlistItem(id);
        });
    });
}

async function loadAndRenderWishlist() {
    if (!wishlistGrid) return;
    const items = await fetchWishlistItems();
    renderWishlistItems(items);
}

async function toggleWishlistDone(id, isDone) {
    const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
    if (!client || !id) return;

    const { error } = await client
        .from(WISHLIST_TABLE)
        .update({ is_done: isDone })
        .eq("id", id);

    if (error) {
        console.error("Gagal memperbarui status wishlist:", error);
        if (wishlistMessage) wishlistMessage.textContent = "Gagal memperbarui status wishlist.";
        return;
    }

    await loadAndRenderWishlist();
}

async function deleteWishlistItem(id) {
    const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
    if (!client || !id) return;

    const { error } = await client
        .from(WISHLIST_TABLE)
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Gagal menghapus wishlist:", error);
        if (wishlistMessage) wishlistMessage.textContent = "Gagal menghapus wishlist.";
        return;
    }

    if (wishlistMessage) wishlistMessage.textContent = "Item wishlist dihapus.";
    await loadAndRenderWishlist();
}

if (wishlistForm) {
    wishlistForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
        if (!client) {
            if (wishlistMessage) wishlistMessage.textContent = "Klien Supabase belum siap.";
            return;
        }

        const title = wishTitleInput ? wishTitleInput.value.trim() : "";
        const category = wishCategoryInput ? wishCategoryInput.value.trim() || "Jalan-jalan" : "Jalan-jalan";
        const locationName = wishLocationInput ? wishLocationInput.value.trim() : "";
        const rawMapsUrl = wishMapsUrlInput ? wishMapsUrlInput.value.trim() : "";
        const notes = wishNotesInput ? wishNotesInput.value.trim() : "";

        if (!title) return;

        let mapsUrl = "";
        if (rawMapsUrl) {
            mapsUrl = sanitizeMapsUrl(rawMapsUrl);
            if (!mapsUrl) {
                if (wishlistMessage) {
                    wishlistMessage.textContent = "Format link Google Maps harus diawali http:// atau https:// ya.";
                }
                return;
            }
        }

        const { error } = await client
            .from(WISHLIST_TABLE)
            .insert([{
                title,
                category,
                location_name: locationName,
                maps_url: mapsUrl,
                notes,
                is_done: false
            }]);

        if (error) {
            console.error("Gagal menambah wishlist:", error);
            if (wishlistMessage) wishlistMessage.textContent = "Gagal menyimpan wishlist ke database.";
            return;
        }

        wishlistForm.reset();
        if (wishlistMessage) wishlistMessage.textContent = "Wishlist berhasil ditambahkan ♡";
        await loadAndRenderWishlist();
    });
}


// ==================== TAMBAHAN MODE TAMU (READ-ONLY) ====================
var GUEST_ROLE_KEY = "our_little_world_role";

function setGuestMode(enabled) {
    try {
        if (enabled) {
            sessionStorage.setItem(GUEST_ROLE_KEY, "guest");
        } else {
            sessionStorage.removeItem(GUEST_ROLE_KEY);
        }
    } catch (err) {
        console.warn("Gagal menyimpan status mode tamu:", err);
    }
}

function isGuestMode() {
    try {
        var params = new URLSearchParams(window.location.search || "");
        if (params.get("guest") === "1" || params.get("mode") === "guest") {
            sessionStorage.setItem(GUEST_ROLE_KEY, "guest");
            return true;
        }
        return sessionStorage.getItem(GUEST_ROLE_KEY) === "guest";
    } catch (err) {
        return false;
    }
}

function enterAsGuest(redirectUrl) {
    setGuestMode(true);
    var target = redirectUrl || (window.location.pathname.indexOf("/pages/") !== -1 ? "gallery.html" : "pages/gallery.html");
    window.location.href = target;
}

function exitGuestMode(loginUrl) {
    setGuestMode(false);
    var target = loginUrl || (window.location.pathname.indexOf("/pages/") !== -1 ? "../index.html" : "index.html");
    window.location.href = target;
}

function applyGuestReadOnlyUI() {
    if (!isGuestMode()) return;

    var hideSelectors = [
        "#addPhotoForm",
        "#addTimelineForm",
        "#addSongForm",
        "#resetPlaylistBtn",
        ".form-card form",
        ".btn-delete",
        ".btn-fav",
        "[data-guest-hide='true']"
    ];

    hideSelectors.forEach(function (selector) {
        document.querySelectorAll(selector).forEach(function (el) {
            el.style.display = "none";
        });
    });

    if (!document.getElementById("guestModeBanner")) {
        var container = document.querySelector(".container") || document.body;
        var banner = document.createElement("div");
        banner.id = "guestModeBanner";
        banner.className = "guest-banner";
        banner.innerHTML =
            "<span>👀 Mode Tamu: Hanya bisa melihat kenangan</span>" +
            "<button type='button' class='guest-exit-btn' onclick='exitGuestMode()'>Keluar Tamu</button>";

        container.insertBefore(banner, container.firstChild);
    }
}

if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", applyGuestReadOnlyUI);
    } else {
        applyGuestReadOnlyUI();
    }
    setTimeout(applyGuestReadOnlyUI, 400);
    setInterval(function () {
        if (isGuestMode()) {
            applyGuestReadOnlyUI();
        }
    }, 800);
}

// ==================== TAMBAHAN HEADER TAB & MODE TAMU (4 MENU) ====================
(function () {
    function getGuestNavBasePath() {
        return window.location.pathname.indexOf("/pages/") !== -1 ? "" : "pages/";
    }

    function getGuestActiveTab() {
        var path = (window.location.pathname || "").toLowerCase();
        if (path.indexOf("timeline") !== -1) return "timeline";
        if (path.indexOf("playlist") !== -1 || path.indexOf("music") !== -1) return "playlist";
        if (path.indexOf("wishlist") !== -1) return "wishlist";
        return "gallery";
    }

    function renderGuestTopShell() {
        if (typeof isGuestMode !== "function" || !isGuestMode()) return;

        var container = document.querySelector(".container") || document.body;
        var base = getGuestNavBasePath();
        var active = getGuestActiveTab();

        if (!document.getElementById("guestTopBannerCard")) {
            var bannerCard = document.createElement("div");
            bannerCard.id = "guestTopBannerCard";
            bannerCard.className = "guest-top-banner";
            bannerCard.innerHTML =
                "<div class='guest-top-left'>👀 <strong>Mode Tamu:</strong> Hanya bisa melihat kenangan</div>" +
                "<button type='button' class='guest-exit-btn' onclick='exitGuestMode()'>↪ Keluar Tamu</button>";
            container.insertBefore(bannerCard, container.firstChild);
        }

        if (!document.getElementById("guestNavBarCard")) {
            var navCard = document.createElement("div");
            navCard.id = "guestNavBarCard";
            navCard.className = "guest-nav-bar";

            var tabs = [
                { key: "gallery", label: "🖼️ Gallery", href: base + "gallery.html" },
                { key: "timeline", label: "🗺️ Timeline", href: base + "timeline.html" },
                { key: "playlist", label: "🎵 Playlist", href: base + "playlist.html" },
                { key: "wishlist", label: "✨ Wishlist", href: base + "wishlist.html" }
            ];

            var linksHtml = tabs.map(function (t) {
                var isAct = t.key === active ? " is-active" : "";
                return "<a href='" + t.href + "' class='guest-nav-link" + isAct + "'>" + t.label + "</a>";
            }).join("");

            navCard.innerHTML =
                "<div class='guest-nav-brand'>" +
                    "<div class='guest-nav-title'>Our Little World ♡</div>" +
                    "<div class='guest-nav-sub'>Jejak Kenangan &amp; Cerita Kita</div>" +
                "</div>" +
                "<div class='guest-nav-tabs'>" +
                    linksHtml +
                    "<span class='guest-readonly-pill'>Mode Lihat Saja</span>" +
                "</div>";

            var bannerEl = document.getElementById("guestTopBannerCard");
            if (bannerEl && bannerEl.nextSibling) {
                container.insertBefore(navCard, bannerEl.nextSibling);
            } else {
                container.insertBefore(navCard, container.firstChild);
            }
        }

        var extraHideSelectors = [
            "#addPhotoForm",
            "#addTimelineForm",
            "#addSongForm",
            "#addWishlistForm",
            "[id*='wishlist'][id*='form' i]",
            "[class*='add-form']",
            ".btn-delete",
            ".btn-fav",
            "#resetPlaylistBtn",
            "[data-guest-hide='true']"
        ];

        extraHideSelectors.forEach(function (sel) {
            document.querySelectorAll(sel).forEach(function (el) {
                if (!el.closest("#guestNavBarCard") && !el.closest("#guestTopBannerCard")) {
                    el.style.display = "none";
                }
            });
        });
    }

    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", renderGuestTopShell);
        } else {
            renderGuestTopShell();
        }
        setTimeout(renderGuestTopShell, 300);
        setInterval(function () {
            if (typeof isGuestMode === "function" && isGuestMode()) {
                renderGuestTopShell();
            }
        }, 800);
    }
})();

loadAndRenderWishlist();
