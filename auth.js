
"use strict";

const API_URL = window.GPH_CONFIG.USERS_API;

const signInForm = document.getElementById("signInForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

// Show login messages
function showMessage(message, success = false) {
    let messageElement = document.getElementById("authMessage");

    if (!messageElement) {
        messageElement = document.createElement("p");
        messageElement.id = "authMessage";
        messageElement.style.marginTop = "12px";
        messageElement.style.textAlign = "center";

        signInForm.appendChild(messageElement);
    }

    messageElement.textContent = message;
    messageElement.style.color = success ? "green" : "red";
}

// Login form submission
signInForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage("Please enter your email and password.");
        return;
    }

    const submitButton = signInForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "PLEASE WAIT...";

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Login failed.");
        }

        if (!result.token || !result.user) {
            throw new Error("Login response is missing user information.");
        }

        // Save login information
        localStorage.setItem("token", result.token);
        localStorage.setItem("user", JSON.stringify(result.user));

        showMessage("Login successful! Opening dashboard...", true);

        // Redirect to dashboard
        window.location.href = "index.html";

    } catch (error) {
        console.error("Login error:", error);

        showMessage(
            error.message || "Unable to connect to the server."
        );

        submitButton.disabled = false;
        submitButton.textContent = "SIGN IN";
    }
});
