const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const createWindow = () => {
  // En production (après build), __dirname pointe souvent vers app.asar
  // En dev, il pointe vers le dossier du projet.
  
  // Chemin de l'icone
  let iconPath;
  if (app.isPackaged) {
    iconPath = path.join(process.resourcesPath, 'app.asar', 'public/icon.png');
  } else {
    iconPath = path.join(__dirname, 'public/icon.png');
  }

  // Fallback pour Windows si besoin
  if (process.platform === 'win32' && !fs.existsSync(iconPath)) {
     const icoPath = path.join(__dirname, 'public/icon.ico');
     if (fs.existsSync(icoPath)) {
         iconPath = icoPath;
     }
  }

  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: "Loyus Signature",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false, 
      devTools: false 
    },
    icon: iconPath
  });

  // Load the index.html of the app.
  if (process.env.ELECTRON_START_URL) {
      mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
      // En production, on charge le fichier compilé
      mainWindow.loadFile(path.join(__dirname, 'dist/index.html'));
  }

  // Open external links in default browser, not Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Remove menu bar for cleaner look
  mainWindow.setMenuBarVisibility(false);
};

// --- IPC HANDLERS ---
// Écoute la demande du Frontend pour ouvrir le dossier système
ipcMain.on('open-user-data', () => {
    const userDataPath = app.getPath('userData');
    shell.openPath(userDataPath);
});

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});