function loginUser() {
    const userSecret = document.getElementById("userSecret").value;
    if (!userSecret) {
        document.getElementById("loginError").textContent = "Please enter your secret.";
        return;
    }

    fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userSecret })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            localStorage.setItem("fcs_token", userSecret);
            window.location.href = "/";
        } else {
            document.getElementById("loginError").textContent = "Invalid user secret.";
        }
    })
    .catch(error => {
        document.getElementById("loginError").textContent = "An error occurred. Please try again.";
        console.error("Login error:", error);
    });
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("loginModal").style.display = "flex";
});
