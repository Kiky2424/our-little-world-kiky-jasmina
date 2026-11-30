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

    const accentMap = {
        rose: "#c46d91",
        blush: "#d982a6",
        mauve: "#a85b7c",
        peach: "#d68a7a"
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

    // Terapkan aksen warna
    const accentColor = accentMap[s.accent] || accentMap.rose;
    document.documentElement.style.setProperty("--accent-main", accentColor);
    document.querySelectorAll("h1, h2, .brand").forEach((el) => {
        el.style.color = accentColor;
    });

    // Terapkan wallpaper jika ada
    if (s.wallpaperData) {
        document.body.style.backgroundImage = `linear-gradient(rgba(255, 241, 245, 0.72), rgba(255, 241, 245, 0.72)), url("${s.wallpaperData}")`;
        document.body.style.backgroundSize = "cover";
        document.body.style.backgroundPosition = "center";
        document.body.style.backgroundAttachment = "fixed";
    }
})();
