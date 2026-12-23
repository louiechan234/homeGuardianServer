const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const USAGE_FILE = path.join(__dirname, 'usage_data.json');
const LOCK_FILE = path.join(__dirname, 'locked_apps.json');

app.use(express.json({ limit: '50mb' }));

let appIcons = {};
let latestKidStatus = "Unknown";
let latestAppsData = [];

function loadLockedApps() {
    try {
        if (fs.existsSync(LOCK_FILE)) {
            const raw = fs.readFileSync(LOCK_FILE, 'utf8');
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) return arr;
        }
    } catch (e) {
        console.error('讀取 locked_apps.json 失敗:', e);
    }
    return [];
}

function saveLockedApps() {
    try {
        fs.writeFileSync(LOCK_FILE, JSON.stringify(lockedApps, null, 2), 'utf8');
    } catch (e) {
        console.error('寫入 locked_apps.json 失敗:', e);
    }
}

let lockedApps = loadLockedApps();

app.post('/data', (req, res) => {
    try {
        const now = new Date();
        const uploadTime = now.toLocaleString('zh-TW', { timeZone: 'Asia/Hong_Kong' });

        if (req.body.rawData) {
            latestAppsData = req.body.rawData;
            req.body.rawData.forEach(app => {
                if (app.iconBase64 && app.iconBase64 !== "") {
                    appIcons[app.packageName] = app.iconBase64;
                }
            });
        }

        if (req.body.currentActiveApp) {
            latestKidStatus = req.body.currentActiveApp;
        }

        const dataToSave = {
            uploadTime: uploadTime,
            currentActiveApp: req.body.currentActiveApp,
            data: req.body.rawData
        };
        fs.writeFileSync(USAGE_FILE, JSON.stringify(dataToSave, null, 4), 'utf8');

        res.status(200).json({ message: "OK" });
    } catch (error) {
        res.status(500).json({ error: "伺服器儲存失敗" });
    }
});

app.get('/view_data', (req, res) => {
    if (fs.existsSync(USAGE_FILE)) {
        res.sendFile(USAGE_FILE);
    } else {
        res.send("目前還沒有收到任何數據喔！");
    }
});

app.get('/get_all_apps', (req, res) => {
    const apps = latestAppsData.map(app => ({
        packageName: app.packageName,
        appName: app.appName,
        totalSeconds: app.totalSeconds,
        isLocked: lockedApps.includes(app.packageName)
    }));
    res.json(apps);
});

app.get('/get_kid_status', (req, res) => {
    res.json({ currentActiveApp: latestKidStatus });
});

app.get('/get_icon/:package', (req, res) => {
    const pkg = req.params.package;
    const base64String = appIcons[pkg];

    if (base64String && base64String.includes('base64,')) {
        const base64Data = base64String.split('base64,')[1];
        const imgBuffer = Buffer.from(base64Data, 'base64');
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(imgBuffer);
    } else {
        res.status(404).send('Not found');
    }
});

app.get('/lock', (req, res) => {
    const pkg = req.query.package;
    if (pkg && !lockedApps.includes(pkg)) {
        lockedApps.push(pkg);
        saveLockedApps();
    }
    res.send("OK");
});

app.get('/unlock', (req, res) => {
    const pkg = req.query.package;
    lockedApps = lockedApps.filter(app => app !== pkg);
    saveLockedApps();
    res.send("OK");
});

app.get('/unlock_all', (req, res) => {
    lockedApps = [];
    saveLockedApps();
    res.send("OK");
});

app.get('/get_lock_status', (req, res) => {
    res.json({ lockedApps: lockedApps });
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
    console.log(`已載入 ${lockedApps.length} 個鎖定 App:`, lockedApps);
});
