const tabs = [
    { name: "Home", path: "/" },
    { name: "Login", path: "/login" },
    { name: "Map", path: "/map" },
    { name: "Achievements", path: "/achievements" },
    { name: "Admin", path: "/admin" }
];

function generateTabs() {
    const tabList = document.getElementById("tabList");
    tabList.innerHTML = "";
    
    tabs.forEach(tab => {
        // Skip the login button if already logged in
        if (tab.name === "Login" && getToken()) return;

        const button = document.createElement("button");
        button.textContent = tab.name;
        button.onclick = () => window.location.href = tab.path;
        tabList.appendChild(button);
    });

    // If user is logged in, add Logout button instead of Login
    if (getToken()) {
        const logoutButton = document.createElement("button");
        logoutButton.textContent = "Logout";
        logoutButton.onclick = Logout;
        tabList.appendChild(logoutButton);
    }
}

function toggleMenu() {
    alert("Menu clicked!"); // Replace with actual menu functionality
}

function getToken(){
    const userToken = localStorage.getItem("fcs_token")

    if (userToken) {
        return userToken;
    }else{
        return null;
    }
}

function populateProfilePicture() {
    const userToken = getToken();
    const profileImg = document.getElementById("profilePicture");

    if (!userToken) {
        profileImg.src = "/assets/cdn/pfp/placeholder.png";
        return;
    }

    fetch(`/api/getuserdata/${userToken}`)
        .then(response => response.json())
        .then(data => {
            if (data.success && data.profilePicture) {
                profileImg.src = data.profilePicture;
            } else {
                profileImg.src = "/assets/cdn/pfp/placeholder.png";
            }
        })
        .catch(error => {
            console.error("Error fetching profile picture:", error);
            profileImg.src = "/assets/cdn/pfp/placeholder.png";
        });
}


function Logout(){
    localStorage.setItem("fcs_token", "");
    location = location;
}

document.addEventListener("DOMContentLoaded", () => {
    generateTabs();
    populateProfilePicture();
});