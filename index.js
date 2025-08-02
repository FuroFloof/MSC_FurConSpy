/*************************************************************
 *  Front/server.js
 *************************************************************/

//
// Required Packages
//
const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const sharp = require('sharp');
const fs = require('fs');

//
// Configuration
//
const FRONTEND_PORT = 62026;
const ADMIN_PASSWORD = "asd";
const DB_PATH = path.join(__dirname, 'server', 'db', 'database.db');
const UPLOADS_DIR = path.join(__dirname, 'server', 'assets', 'cdn', 'pfp');

// Ensure upload directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

//
// Initialize Express
//
const app = express();
app.use(express.json()); // Enable JSON parsing for API requests
app.use(express.urlencoded({ extended: true }));


// Initialize SQLite Database Connection
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Database connection error:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
    }
});

// Admin Authentication Function
function AuthenticateAdmin(pass) {
    return pass === ADMIN_PASSWORD;
}

// Multer Configuration for File Uploads
const upload = multer({ dest: 'uploads/' });

// Serve static files (CSS, JS, images, etc.)
app.use('/assets', express.static(path.join(__dirname, 'server', 'assets')));

// Serve “public” HTML pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'index.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'login.html'));
});

app.get('/map', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'map.html'));
});

app.get('/achievements', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'achievements.html'));
});

app.get('/submit-achievement', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'achievements.html'));
});  

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'admin.html'));
});

app.get('/favicon.ico', (req, res) => {
    res.sendFile(path.join(__dirname, 'server', 'assets', 'images', 'favicon.ico'));
});

// Debug API Admin Verification Endpoint
app.post('/api/verify-admin', (req, res) => {
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ success: false, error: "Missing password" });
    }

    const isPassRight = AuthenticateAdmin(password);

    res.json({ success: isPassRight, message: "Debug verification successful" });
});


app.post('/api/admin/update/createUser', upload.none(), (req, res) => {
    const { password, username, userSecret } = req.body;

    console.log("Received payload:", req.body); // Debugging log

    if (!AuthenticateAdmin(password)) {
        return res.status(403).json({ success: false, error: "Invalid admin password" });
    }

    if (!username || !userSecret) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
    }

    db.get("SELECT user_id FROM USER WHERE user_secret = ?", [userSecret], (err, row) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (row) {
            return res.status(409).json({ success: false, error: "User secret already exists" });
        }

        db.run("INSERT INTO USER (user_name, user_secret) VALUES (?, ?)", [username, userSecret], function(err) {
            if (err) {
                return res.status(500).json({ success: false, error: err.message });
            }
            res.json({ success: true, userId: this.lastID });
        });
    });
});


// Update User Profile Picture Endpoint
app.post('/api/admin/update/updateProfilePic', upload.single('profilePic'), (req, res) => {
    const { password, userSecret } = req.body;
    const file = req.file;

    if (!AuthenticateAdmin(password)) {
        return res.status(403).json({ success: false, error: "Invalid admin password" });
    }

    if (!userSecret || !file) {
        return res.status(400).json({ success: false, error: "Missing required fields" });
    }

    const outputFilePath = path.join(UPLOADS_DIR, `${userSecret}.png`);

    sharp(file.path)
        .resize(512, 512)
        .png()
        .toFile(outputFilePath, (err) => {
            if (err) {
                return res.status(500).json({ success: false, error: err.message });
            }

            // Delete the temp file after processing is complete
            // fs.unlink(file.path, (err) => {
            //     if (err) {
            //         console.error("Error deleting temp file:", err);
            //     }
            // });

            db.run("UPDATE USER SET user_profile_picture_path = ? WHERE user_secret = ?", [ `/assets/cdn/pfp/${userSecret}.png`, userSecret ], function (err) {
                if (err) {
                    return res.status(500).json({ success: false, error: err.message });
                }
                res.json({ success: true, message: "Profile picture updated successfully" });
            });
        });

});






app.post('/api/auth/login', (req, res) => {
    const { userSecret } = req.body;

    if (!userSecret) {
        return res.status(400).json({ success: false, error: "Missing user secret" });
    }

    db.get("SELECT * FROM USER WHERE user_secret = ?", [userSecret], (err, user) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (!user) {
            return res.status(401).json({ success: false, error: "Invalid user secret" });
        }

        // Update session count and last login date
        const newSessionCount = user["user_session_count"] + 1;
        const lastLoginDate = Date.now();
        var firstLoginDate = user["user_first_login_date"];

        if(firstLoginDate == 0){
            firstLoginDate = Date.now();
        }

        db.run("UPDATE USER SET user_last_login_date = ?, user_session_count = ?, user_first_login_date = ? WHERE user_secret = ?",
            [lastLoginDate, newSessionCount, firstLoginDate, userSecret], function (err) {
                if (err) {
                    return res.status(500).json({ success: false, error: err.message });
                }

                // Return user data
                res.json({
                    success: true,
                    userId: user["user_id"],
                    displayName: user["user_name"],
                    profilePicture: user["user_profile_picture_path"]
                });
            });
    });
});

// Get User Data Endpoint
app.get('/api/getuserdata/:userSecret', (req, res) => {
    const userSecret = req.params.userSecret;

    db.get("SELECT user_id, user_name, user_profile_picture_path, user_first_login_date, user_last_login_date, user_session_count FROM USER WHERE user_secret = ?", 
        [userSecret], (err, user) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found" });
        }

        res.json({
            success: true,
            userId: user["user_id"],
            displayName: user["user_name"],
            profilePicture: user["user_profile_picture_path"],
            firstLoginDate: user["user_first_login_date"],
            lastLoginDate: user["user_last_login_date"],
            sessionCount: user["user_session_count"]
        });
    });
});

app.get('/api/achievements/all', (req, res) => {
    db.all("SELECT * FROM CON_ACHIEVEMENT", [], (err, rows) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        res.json({ success: true, achievements: rows });
    });
});


// ✅ Get User Name by ID
app.get('/api/getnamebyid/:id', (req, res) => {
    const userId = req.params.id;

    db.get("SELECT user_name FROM USER WHERE user_id = ?", [userId], (err, row) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (!row) {
            return res.status(404).json({ success: false, error: "User not found" });
        }

        res.json({ success: true, name: row["user_name"] });
    });
});

// ✅ Get User Profile Picture by ID
app.get('/api/getpfpbyid/:id', (req, res) => {
    const userId = req.params.id;

    db.get("SELECT user_profile_picture_path FROM USER WHERE user_id = ?", [userId], (err, row) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (!row) {
            return res.status(404).json({ success: false, error: "User not found" });
        }

        res.json({ success: true, profilePicture: row["user_profile_picture_path"] });
    });
});


app.post('/api/achievement/create', upload.single('image'), (req, res) => {
    const { userSecret, name, description, instructions, type } = req.body;
    const file = req.file;

    if (!userSecret || !name || !instructions || !type || !file) {
        return res.status(400).json({ success: false, error: "Missing required fields." });
    }

    // Validate user
    db.get("SELECT user_id FROM USER WHERE user_secret = ?", [userSecret], (err, user) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        if (!user) return res.status(403).json({ success: false, error: "Invalid user." });

        const nowTime = Date.now();

        const userId = user["user_id"];
        const outputFilePath = `server/assets/cdn/achievements/${nowTime}-${userId}.png`;

        sharp(file.path)
            .resize({ width: 1024, height: 1024, fit: "inside" })
            .png()
            .toFile(outputFilePath, (err) => {
                if (err) return res.status(500).json({ success: false, error: err.message });

                // Delete temp file
                fs.unlink(file.path, () => {});

                // Insert into database
                db.run(
                    "INSERT INTO CON_ACHIEVEMENT (ach_name, ach_description, ach_instructions, ach_type, ach_image_path, ach_creator, ach_date_created) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [name, description, instructions, type, `/assets/cdn/achievements/${nowTime}-${userId}.png`, userId, nowTime],
                    function (err) {
                        if (err) {
                            return res.status(500).json({ success: false, error: err.message });
                        }
                        res.json({ success: true, achievementId: this.lastID });
                    }
                );
            });
    });
});


app.get('/api/achievement/doneState/:achievementID/:userSecret', (req, res) => {
    const { achievementID, userSecret } = req.params;

    db.get("SELECT user_id FROM USER WHERE user_secret = ?", [userSecret], (err, user) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        if (!user) return res.status(404).json({ success: false, error: "User not found" });

        db.get("SELECT * FROM CON_ACHIEVEMENT_DONE WHERE ach_completed = ? AND user_id = ?", 
            [achievementID, user["user_id"]], (err, row) => {
                if (err) return res.status(500).json({ success: false, error: err.message });

                res.json({ success: true, completed: !!row });
            });
    });
});

app.post('/api/achievement/toggleDone/:achievementID/:userSecret', (req, res) => {
    const { achievementID, userSecret } = req.params;

    db.get("SELECT user_id FROM USER WHERE user_secret = ?", [userSecret], (err, user) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        if (!user) return res.status(404).json({ success: false, error: "User not found" });

        const userId = user["user_id"];

        db.get("SELECT * FROM CON_ACHIEVEMENT_DONE WHERE ach_completed = ? AND user_id = ?", 
            [achievementID, userId], (err, row) => {
                if (err) return res.status(500).json({ success: false, error: err.message });

                if (row) {
                    // User already completed it → UNDO the achievement
                    db.run("DELETE FROM CON_ACHIEVEMENT_DONE WHERE ach_completed = ? AND user_id = ?", 
                        [achievementID, userId], (err) => {
                            if (err) return res.status(500).json({ success: false, error: err.message });

                            res.json({ success: true, message: "Achievement unmarked", completed: false });
                        });
                } else {
                    // User has NOT completed it → Mark as done
                    db.run("INSERT INTO CON_ACHIEVEMENT_DONE (ach_completed, user_id, ach_date_of_completion) VALUES (?, ?, ?)", 
                        [achievementID, userId, Date.now()], (err) => {
                            if (err) return res.status(500).json({ success: false, error: err.message });

                            res.json({ success: true, message: "Achievement marked as done", completed: true });
                        });
                }
            });
    });
});


app.get('/api/achievement/completed/:userSecret', (req, res) => {
    const userSecret = req.params.userSecret;

    // Step 1: Get User ID from the secret
    db.get("SELECT user_id FROM USER WHERE user_secret = ?", [userSecret], (err, user) => {
        if (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
        if (!user) {
            return res.status(404).json({ success: false, error: "User not found" });
        }

        const userId = user.user_id;

        // Step 2: Get all completed achievements for the user
        db.all("SELECT * FROM CON_ACHIEVEMENT_DONE WHERE user_id = ?", [userId], (err, rows) => {
            if (err) {
                return res.status(500).json({ success: false, error: err.message });
            }

            const completedAchievements = rows;
            res.json({ success: true, completedAchievements });
        });
    });
});




// Start Frontend Server
app.listen(FRONTEND_PORT, () => {
    console.log(`Server running on port http://localhost:${FRONTEND_PORT}`);
});