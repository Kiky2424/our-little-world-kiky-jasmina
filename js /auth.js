
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;
    const message = document.getElementById("loginMessage");

    // Login simulasi untuk pengembangan
    if (username === "love" && password === "love211126") {
        sessionStorage.setItem("isLoggedIn", "true");
        window.location.href = "dashboard.html";
    } else {
        message.textContent = "Username atau password salah ♡";
        message.style.color = "#d65b7b";
    }
});
