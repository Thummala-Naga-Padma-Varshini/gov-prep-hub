
const API_URL = window.GPH_CONFIG.USERS_API;

const registerForm = document.getElementById("registerForm");

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const message = document.getElementById("registerMessage");
    const button = registerForm.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "CREATING ACCOUNT...";
    message.textContent = "";

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Registration failed.");
        }

        message.textContent = "Account created successfully! Redirecting to login...";
        message.style.color = "#397A63";

        setTimeout(() => {
            window.location.href = "auth.html";
        }, 1500);

    } catch (error) {
        message.textContent = error.message || "Unable to connect to the server.";
        message.style.color = "#B4534B";

        button.disabled = false;
        button.textContent = "CREATE ACCOUNT";
    }
});
