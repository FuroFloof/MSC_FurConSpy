let adminPassword = null;

async function fetchCons() {
    return null; // Placeholder for database call
}

async function fetchUsers() {
    return null; // Placeholder for database call
}

async function fetchAchievements() {
    return null; // Placeholder for database call
}

async function fetchPOIs() {
    return null; // Placeholder for database call
}

async function fetchMaps() {
    return null; // Placeholder for database call
}

function verifyAdminPassword() {
    const passwordInput = document.getElementById("adminPassword").value;
    fetch("/api/verify-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            adminPassword = passwordInput;
            document.getElementById("adminAuthModal").style.display = "none";
            document.getElementById("adminPanel").classList.remove("hidden");
        } else {
            document.getElementById("authError").textContent = "Incorrect password";
        }
    });
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = "flex";
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = "none";
}

async function showData(modalId, fetchFunction) {
    const data = await fetchFunction();
    document.getElementById(`${modalId}Content`).innerText = JSON.stringify(data, null, 2);
    openModal(modalId);
}

function submitData(modalId) {
    const formData = new FormData();
    formData.append("password", adminPassword);

    if (modalId === 'createCon') {
        formData.append("conName", document.getElementById("conName").value);
        formData.append("conYear", parseInt(document.getElementById("conYear").value));
    } else if (modalId === 'createMap') {
        formData.append("mapName", document.getElementById("mapName").value);
        formData.append("mapFloor", parseInt(document.getElementById("mapFloor").value));
        formData.append("mapConName", document.getElementById("mapConName").value);
        const mapImage = document.getElementById("mapImage").files[0];
        if (mapImage) formData.append("mapImage", mapImage);
    } else if (modalId === 'createUser') {
        formData.append("username", document.getElementById("userDisplayName").value);
        formData.append("userSecret", document.getElementById("userSecret").value);
    } else if (modalId === 'updateProfilePic') {
        formData.append("userSecret", document.getElementById("profileUserSecret").value);
        const profilePic = document.getElementById("profilePic").files[0];
        if (profilePic) formData.append("profilePic", profilePic);
    } else if (modalId === 'removeAchievement') {
        formData.append("achievementId", parseInt(document.getElementById("achievementId").value));
    } else if (modalId === 'removePoi') {
        formData.append("poiId", parseInt(document.getElementById("poiId").value));
    } else if (modalId === 'removeMap') {
        formData.append("removeMapConName", document.getElementById("removeMapConName").value);
        formData.append("removeMapFloor", parseInt(document.getElementById("removeMapFloor").value));
    }

    fetch(`/api/admin/update/${modalId}`, {
        method: "POST",
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            closeModal(modalId);
        } else {
            alert("Failed to submit data");
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("adminAuthModal").style.display = "flex";
});
