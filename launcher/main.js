const { app, BrowserWindow, Tray, Menu } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let serverProcess = null;
const PORT = 3000;

// Determine app path
const isDev = !app.isPackaged;
const appPath = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app');

// Use Electron's built-in Node.js (process.execPath is electron.exe which includes Node.js)
const nodePath = process.execPath;

console.log('=== Discord Notifier Starting ===');
console.log('isDev:', isDev);
console.log('appPath:', appPath);
console.log('nodePath:', nodePath);
console.log('execPath:', process.execPath);
console.log('resourcesPath:', process.resourcesPath);

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        icon: path.join(__dirname, 'icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            devTools: true
        },
        autoHideMenuBar: true,
        show: false // Don't show until server is ready
    });

    // Load the web interface
    mainWindow.loadURL(`http://localhost:${PORT}`);

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('close', () => {
        // Quit the app completely when window is closed
        app.isQuitting = true;
        stopServer();
        app.quit();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function createTray() {
    const iconPath = path.join(__dirname, 'icon.png');
    tray = new Tray(iconPath);

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Show App',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                app.isQuitting = true;
                stopServer();
                app.quit();
            }
        }
    ]);

    tray.setToolTip('Discord Notifier');
    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
        if (mainWindow) {
            mainWindow.show();
        }
    });
}

function startServer() {
    if (serverProcess) {
        return;
    }

    // Check if node.exe exists (only in production)
    if (!isDev && !fs.existsSync(nodePath)) {
        console.error('Node.exe not found at:', nodePath);
        // Show error window
        const { dialog } = require('electron');
        dialog.showErrorBox('Error', `Node.js not found at: ${nodePath}\n\nPlease ensure node.exe is in the application folder.`);
        return;
    }

    // Start the Node.js server in a separate process
    const serverPath = path.join(appPath, 'server.js');

    console.log('Starting server...');
    console.log('Node path:', nodePath);
    console.log('Server path:', serverPath);
    console.log('Working directory:', appPath);

    if (!fs.existsSync(serverPath)) {
        console.error('Server.js not found at:', serverPath);
        const { dialog } = require('electron');
        dialog.showErrorBox('Error', `Server file not found at: ${serverPath}`);
        return;
    }

    serverProcess = spawn(nodePath, [serverPath], {
        cwd: appPath,
        env: { ...process.env, NODE_ENV: 'production' },
        stdio: ['pipe', 'pipe', 'pipe']
    });

    serverProcess.stdout.on('data', (data) => {
        console.log(`Server: ${data}`);

        // Check if server is ready
        if (data.toString().includes('Server running')) {
            // Server is ready, create window
            if (!mainWindow) {
                createWindow();
            }
        }
    });

    serverProcess.stderr.on('data', (data) => {
        console.error(`Server Error: ${data}`);
    });

    serverProcess.on('close', (code) => {
        console.log(`Server process exited with code ${code}`);
        serverProcess = null;
    });

    serverProcess.on('error', (err) => {
        console.error('Failed to start server:', err);
        const { dialog } = require('electron');
        dialog.showErrorBox('Server Error', `Failed to start server: ${err.message}`);
    });
}

function stopServer() {
    if (serverProcess) {
        serverProcess.kill();
        serverProcess = null;
    }
}

app.whenReady().then(() => {
    startServer();
    createTray();
});

app.on('window-all-closed', () => {
    // Don't quit, just hide to tray
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverProcess) {
        createWindow();
    }
});

app.on('before-quit', () => {
    stopServer();
});
