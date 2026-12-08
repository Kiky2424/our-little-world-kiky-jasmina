// 1. Cek apakah user sudah login dari index.html
if (sessionStorage.getItem("isLoggedIn") !== "true") {
    window.location.href = "index.html";
}

// 2. Fungsi tombol Logout
const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
        sessionStorage.removeItem("isLoggedIn");
        window.location.href = "index.html";
    });
}

// 3. Sinkronisasi Nama, Tanggal/Hari, Aksen Warna, dan Wallpaper dari Settings
(function syncSettingsToDashboard() {
    const SETTINGS_KEY = "ourLittleWorld_settings_v1";
    const defaultSettings = {
        displayName: "Kiky & Mina",
        anniversaryDate: "2026-11-21",
        accent: "rose",
        wallpaperData: ""
    };

    const themeMap = {
        rose: {
            main: "#c46d91",
            soft: "#ffd6e7",
            top: "#fff4f8",
            bottom: "#ffe6f0"
        },
        blush: {
            main: "#d982a6",
            soft: "#ffdce9",
            top: "#fff5f9",
            bottom: "#ffe9f2"
        },
        mauve: {
            main: "#a85b7c",
            soft: "#f7d4e4",
            top: "#fdf2f7",
            bottom: "#f9e3ee"
        },
        peach: {
            main: "#d68a7a",
            soft: "#ffe0d6",
            top: "#fff6f2",
            bottom: "#ffe9e2"
        }
    };

    let s = { ...defaultSettings };
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) {
            s = { ...defaultSettings, ...JSON.parse(raw) };
        }
    } catch {}

    // Update Nama Sapaan di <span id="dashboardName">
    const nameEl = document.getElementById("dashboardName");
    if (nameEl && s.displayName) {
        nameEl.textContent = s.displayName;
    }

    // Hitung jumlah hari sejak tanggal dari Settings (fallback ke 2026-11-21)
    const dateStr = s.anniversaryDate || "2026-11-21";
    const startDate = new Date(`${dateStr}T00:00:00`);
    const daysEl = document.getElementById("daysTogether");
    if (daysEl && !Number.isNaN(startDate.getTime())) {
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const diffTime = Math.abs(todayStart - startDate);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        daysEl.textContent = String(diffDays);
    }

    // Terapkan aksen warna via CSS variables
    const theme = themeMap[s.accent] || themeMap.rose;
    const root = document.documentElement;
    root.style.setProperty("--accent-main", theme.main);
    root.style.setProperty("--accent-soft", theme.soft);
    root.style.setProperty("--bg-top", theme.top);
    root.style.setProperty("--bg-bottom", theme.bottom);

    // Terapkan wallpaper jika ada (tetap pertahankan layer radial & linear gradient kaca)
    if (s.wallpaperData) {
        document.body.style.backgroundImage = `
            radial-gradient(circle at 12% 15%, var(--accent-soft) 0%, transparent 45%),
            radial-gradient(circle at 88% 82%, var(--accent-soft) 0%, transparent 48%),
            linear-gradient(145deg, rgba(255, 244, 248, 0.76) 0%, rgba(255, 230, 240, 0.76) 60%, rgba(255, 248, 251, 0.76) 100%),
            url("${s.wallpaperData}")
        `;
        document.body.style.backgroundSize = "auto, auto, auto, cover";
        document.body.style.backgroundPosition = "0 0, 0 0, 0 0, center";
        document.body.style.backgroundAttachment = "scroll, scroll, scroll, fixed";
    }
})();
