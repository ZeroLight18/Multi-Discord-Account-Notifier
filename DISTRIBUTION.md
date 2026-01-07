# Distribution Guide

## Creating a Lightweight Package

This guide explains how to create the smallest possible distribution package for sharing.

### Method 1: Minimal Package (Recommended)

**Size**: ~100KB (without node_modules)

1. **Clean the project**:
   ```bash
   # Ensure no personal data
   copy config.example.json config.json
   copy tokens.example.json tokens.json
   ```

2. **Remove unnecessary files**:
   - Delete `node_modules/` folder
   - Delete `launcher/node_modules/` folder (if exists)
   - Delete any `.rar`, `.zip`, or `.exe` files

3. **Create archive**:
   - Zip the entire `DiscordAccount` folder
   - Name it `Discord-Notifier-v1.0.zip`

4. **Share with instructions**:
   Recipients must:
   - Extract the zip
   - Install Node.js
   - Run `npm install`
   - Run `Start Discord Notifier.bat`

### Method 2: Ready-to-Run Package

**Size**: ~50-100MB (with node_modules)

1. **Clean the project** (same as Method 1)

2. **Ensure dependencies are installed**:
   ```bash
   npm install
   ```

3. **Create archive**:
   - Zip the entire `DiscordAccount` folder (including `node_modules/`)
   - Name it `Discord-Notifier-v1.0-Portable.zip`

4. **Share with instructions**:
   Recipients must:
   - Extract the zip
   - Install Node.js (required for runtime)
   - Run `Start Discord Notifier.bat`

### Method 3: Electron Launcher (Optional)

**Size**: ~150MB (full Electron package)

If you want to include the Electron launcher:

1. **Install launcher dependencies**:
   ```bash
   cd launcher
   npm install
   cd ..
   ```

2. **Create archive** with both main app and launcher

3. **Share with instructions**:
   Recipients can:
   - Run `Start Discord Notifier.bat` for browser version
   - Or `cd launcher && npm start` for desktop app

## File Size Comparison

| Package Type | Size | Requires npm install | Requires Node.js |
|--------------|------|---------------------|------------------|
| Minimal | ~100KB | ✅ Yes | ✅ Yes |
| Ready-to-Run | ~50-100MB | ❌ No | ✅ Yes |
| With Electron | ~150MB+ | ❌ No | ✅ Yes |

## What to Include

### Essential Files (Always Include)
- `server.js`
- `discord-manager.js`
- `encryption-manager.js`
- `package.json`
- `config.example.json`
- `tokens.example.json`
- `public/` folder (all files)
- `Start Discord Notifier.bat`
- `README.md`
- `LICENSE.txt`
- `.gitignore`

### Optional Files
- `launcher/` folder (for Electron support)
- `CONTRIBUTING.md`
- `GITHUB_CHECKLIST.md`
- `PROJECT_COMPLETE.md`

### Never Include
- `node_modules/` (unless doing ready-to-run package)
- `tokens.json` (personal data)
- `config.json` (personal settings)
- `*.rar`, `*.zip`, `*.exe` files
- `.git/` folder

## Optimizing for Size

### Remove Development Files

You can safely remove these to reduce size:
- `CONTRIBUTING.md`
- `GITHUB_CHECKLIST.md`
- `PROJECT_COMPLETE.md`
- `launcher/` folder (if not using Electron)

### Minimize node_modules

If including `node_modules/`, you can reduce size by:
```bash
npm prune --production
```

This removes development dependencies.

## Quick Distribution Checklist

- [ ] Verify `tokens.json` is empty or has example data
- [ ] Verify `config.json` has default settings
- [ ] Delete `node_modules/` (for minimal package)
- [ ] Delete any build artifacts (`.exe`, `.rar`, etc.)
- [ ] Test the package on a clean system
- [ ] Create clear README with setup instructions
- [ ] Zip the folder
- [ ] Share!

## Recommended Distribution

For the best balance of size and ease of use:

1. **Create Minimal Package** (~100KB)
2. **Provide clear installation instructions**
3. **Link to Node.js download** in README
4. **Include the batch launcher** for easy startup

This gives recipients a tiny download and simple setup process.
