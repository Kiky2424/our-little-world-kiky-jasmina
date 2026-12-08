async function waitForSupabaseClient(timeoutMs = 2500) {
    const SUPABASE_URL = "https://icsnxtsacsbdmhkwlqji.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imljc254dHNhY3NiZG1oa3dscWppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU4NjYsImV4cCI6MjExMTYyMTg2Nn0.gngym9hXXDdygQa62yg1tEG3fXAcVn2S6SMZjQpZh-I";

    const start = Date.now();
    while ((!window.supabase || typeof window.supabase.createClient !== "function") && Date.now() - start < timeoutMs) {
        await new Promise((r) => setTimeout(r, 50));
    }

    if (window.supabase && typeof window.supabase.createClient === "function") {
        return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return null;
}

async function syncAppSettingsFromDatabase() {
    const SETTINGS_KEY = "ourLittleWorld_settings_v1";
    const SETTINGS_TABLE = "app_settings";
    const SETTINGS_ROW_ID = "default";

    const accentMap = {
        rose: "#c46d91",
        blush: "#d982a6",
        mauve: "#a85b7c",
        peach: "#d68a7a"
    };

    let current = {
        displayName: "Kiky & Mina",
        anniversaryDate: "2026-11-21",
        accent: "rose",
        wallpaperData: ""
    };

    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) current = { ...current, ...JSON.parse(raw) };
    } catch {}

    const client = await waitForSupabaseClient();
    if (client) {
        try {
            const { data, error } = await client
                .from(SETTINGS_TABLE)
                .select("*")
                .eq("id", SETTINGS_ROW_ID)
                .maybeSingle();

            if (!error && data) {
                current = {
                    displayName: data.display_name || current.displayName,
                    anniversaryDate: data.anniversary_date || current.anniversaryDate,
                    accent: accentMap[data.accent] ? data.accent : current.accent,
                    wallpaperData: data.wallpaper_url || ""
                };
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(current));
            } else if (error) {
                console.error("Gagal membaca app_settings dari Supabase:", error);
            }
        } catch (err) {
            console.error("Error saat sinkron app_settings:", err);
        }
    }

    return current;
}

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

// 3. Sinkronisasi Nama, Tanggal/Hari, Aksen Warna, dan Wallpaper dari Settings & Database
(function setupDashboardSync() {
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

    function renderDashboardSettings(s) {
        const nameEl = document.getElementById("dashboardName");
        if (nameEl && s.displayName) {
            nameEl.textContent = s.displayName;
        }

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

        const theme = themeMap[s.accent] || themeMap.rose;
        const root = document.documentElement;
        root.style.setProperty("--accent-main", theme.main);
        root.style.setProperty("--accent-soft", theme.soft);
        root.style.setProperty("--bg-top", theme.top);
        root.style.setProperty("--bg-bottom", theme.bottom);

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
        } else {
            document.body.style.backgroundImage = "";
            document.body.style.backgroundSize = "";
            document.body.style.backgroundPosition = "";
            document.body.style.backgroundAttachment = "";
        }
    }

    async function runSync() {
        let localSettings = { ...defaultSettings };
        try {
            const raw = localStorage.getItem(SETTINGS_KEY);
            if (raw) {
                localSettings = { ...defaultSettings, ...JSON.parse(raw) };
            }
        } catch {}
        renderDashboardSettings(localSettings);

        const remoteSettings = await syncAppSettingsFromDatabase();
        if (remoteSettings) {
            renderDashboardSettings({ ...defaultSettings, ...remoteSettings });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", runSync);
    } else {
        runSync();
    }

    window.addEventListener("pageshow", runSync);
})();
