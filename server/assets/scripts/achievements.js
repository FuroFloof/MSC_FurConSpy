document.addEventListener("DOMContentLoaded", () => {
    fetchAchievements();
    document.getElementById("sortAchievements").addEventListener("change", toggleTypeDropdown);
    document.getElementById("sortByType").addEventListener("change", fetchAchievements);
    document.getElementById("markDoneBtn").addEventListener("click", toggleAchievementCompletion);
});

function fetchAchievements() {
    fetch("/api/achievements/all")
        .then(response => response.json())
        .then(async (data) => {
            if (!data.success || !Array.isArray(data.achievements)) {
                throw new Error("Invalid data structure");
            }

            // Fetch completed achievements for the current user
            const userToken = getToken();
            let completedAchievements = [];
            if (userToken) {
                completedAchievements = await fetchCompletedAchievements(userToken);
            }

            renderAchievements(data.achievements, completedAchievements);
        })
        .catch(error => console.error("Error fetching achievements:", error));
}

function toggleTypeDropdown() {
    const sortBy = document.getElementById("sortAchievements").value;
    const typeDropdown = document.getElementById("sortByType");

    if (sortBy === "type") {
        typeDropdown.classList.remove("hidden");
    } else {
        typeDropdown.classList.add("hidden");
    }

    fetchAchievements(); // Refresh the list with the new sorting
}

function sortAchievements(achievements) {
    const sortBy = document.getElementById("sortAchievements").value;
    const typeFilter = document.getElementById("sortByType").value;

    let sorted = [...achievements];

    switch (sortBy) {
        case "alphabetical":
            sorted.sort((a, b) => a.ach_name.localeCompare(b.ach_name));
            break;
        case "recentlyAdded":
            sorted.sort((a, b) => b.ach_id - a.ach_id); // Assuming ach_id increments with new achievements
            break;
        case "recentlyCompleted":
            sorted.sort((a, b) => b.ach_last_completed - a.ach_last_completed); // Assuming ach_last_completed exists
            break;
        case "amountCompleted":
            sorted.sort((a, b) => b.ach_completed_count - a.ach_completed_count); // Assuming ach_completed_count exists
            break;
        case "type":
            sorted = sorted.filter(ach => ach.ach_type === typeFilter);
            break;
    }

    return sorted;
}

async function fetchCompletedAchievements(userToken) {
    try {
        const response = await fetch(`/api/achievement/completed/${userToken}`);
        const data = await response.json();
        return data.success ? data.completedAchievements : [];
    } catch (error) {
        console.error("Error fetching completed achievements:", error);
        return [];
    }
}

async function renderAchievements(achievements, completedAchievements) {
    const achievementsList = document.getElementById("achievementsList");
    achievementsList.innerHTML = "";

    const sortedAchievements = sortAchievements(achievements);

    // Extract achievement IDs from completedAchievements
    const completedIds = completedAchievements.map(entry => entry.ach_completed);

    for (const ach of sortedAchievements) {
        const creatorName = await fetchCreatorName(ach["ach_creator"]);
        const isCompleted = completedIds.includes(ach["ach_id"]);

        const item = document.createElement("div");
        item.classList.add("achievement-item");
        if (isCompleted) {
            item.classList.add("completed"); // Apply the dark green background if completed
        }

        item.innerHTML = `
            <img src="${ach["ach_image_path"]}" class="achievement-icon">
            <div class="achievement-info">
                <div class="achievement-name">${ach["ach_name"]}</div>
                <div class="achievement-type">${ach["ach_type"]}</div>
            </div>
            <div class="creator">${creatorName}</div>
        `;
        item.onclick = () => openAchievementModal(ach, isCompleted);
        achievementsList.appendChild(item);
    }
}




async function fetchCreatorName(creatorId) {
    const response = await fetch(`/api/getnamebyid/${creatorId}`);
    const data = await response.json();
    return data.name || "Unknown";
}

function updateSort() {
    const sortBy = document.getElementById("sortAchievements").value;
    const sortByTypeDropdown = document.getElementById("sortByType");

    // Show/hide the type dropdown
    if (sortBy === "type") {
        sortByTypeDropdown.classList.remove("hidden");
    } else {
        sortByTypeDropdown.classList.add("hidden");
    }

    fetchAchievements();
}

async function openAchievementModal(ach) {
    document.getElementById("modalTitle").textContent = ach["ach_name"];
    document.getElementById("modalImage").src = ach["ach_image_path"];
    document.getElementById("modalDescription").textContent = ach["ach_description"];
    document.getElementById("modalInstructions").textContent = ach["ach_instructions"];

    fetch(`/api/getpfpbyid/${ach["ach_creator"]}`)
        .then(response => response.json())
        .then(data => {
            document.getElementById("modalCreatorPfp").src = data.profilePicture;
        });

    const creatorName = await fetchCreatorName(ach["ach_creator"]);
    document.getElementById("modalCreatorName").textContent = creatorName;

    const userToken = getToken();
    if (userToken) {
        updateMarkDoneButton(ach["ach_id"], userToken);
    }

    document.getElementById("achievementModal").style.display = "flex";
}

async function updateMarkDoneButton(achievementID, userToken) {
    const markDoneBtn = document.getElementById("markDoneBtn");

    fetch(`/api/achievement/doneState/${achievementID}/${userToken}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                if (data.completed) {
                    markDoneBtn.textContent = "Mark as Incomplete";
                    markDoneBtn.style.backgroundColor = "#00B569";
                } else {
                    markDoneBtn.textContent = "Mark as Complete";
                    markDoneBtn.style.backgroundColor = "#F76359";
                }
                markDoneBtn.setAttribute("data-achievement-id", achievementID);
            }
        })
        .catch(error => console.error("Error checking achievement state:", error));
}

async function toggleAchievementCompletion() {
    const userToken = getToken();
    if (!userToken) {
        alert("You must be logged in to mark achievements as done.");
        return;
    }

    const achievementID = document.getElementById("markDoneBtn").getAttribute("data-achievement-id");

    fetch(`/api/achievement/toggleDone/${achievementID}/${userToken}`, {
        method: "POST"
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            updateMarkDoneButton(achievementID, userToken);
        } else {
            alert("Error: " + data.error);
        }
    })
    .catch(error => console.error("Error toggling achievement state:", error));
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = "none";
    location = location;
}

function openCreateAchievementModal() {
    if (!getToken()) {
        alert("You must be logged in to create an achievement.");
        return;
    }
    document.getElementById("achievementCreateModal").style.display = "flex";
}

async function submitAchievement() {
    const userToken = getToken();
    if (!userToken) {
        alert("You must be logged in to create an achievement.");
        return;
    }

    const imageInput = document.getElementById("achievementImage").files[0];
    const achievementName = document.getElementById("achievementName").value.trim();
    const achievementDescription = document.getElementById("achievementDescription").value.trim();
    const achievementInstructions = document.getElementById("achievementInstructions").value.trim();
    const achievementType = document.getElementById("achievementType").value;

    if (!imageInput || !achievementName || !achievementInstructions) {
        alert("Name, image, and instructions are required.");
        return;
    }

    const scaledImage = await scaleImage(imageInput, 1024);

    const formData = new FormData();
    formData.append("userSecret", userToken);
    formData.append("image", scaledImage);
    formData.append("name", achievementName);
    formData.append("description", achievementDescription);
    formData.append("instructions", achievementInstructions);
    formData.append("type", achievementType);

    fetch("/api/achievement/create", {
        method: "POST",
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert("Achievement created successfully!");
            closeModal("achievementCreateModal");
            fetchAchievements(); // Refresh list
        } else {
            alert("Error: " + data.error);
        }
    })
    .catch(error => console.error("Error creating achievement:", error));
}

// Scale image while keeping aspect ratio
function scaleImage(file, maxSize) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (event) {
            const img = new Image();
            img.onload = function () {
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");

                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxSize) {
                        height *= maxSize / width;
                        width = maxSize;
                    }
                } else {
                    if (height > maxSize) {
                        width *= maxSize / height;
                        height = maxSize;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => resolve(blob), "image/png");
            };
            img.src = event.target.result;
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}