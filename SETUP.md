# Discord Multi-Account Client - Setup Guide

## 🚀 Quick Start

### Prerequisites
- **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
- Windows 10/11 (tested platform)

### Installation Steps

1. **Install Node.js**
   - Download from https://nodejs.org/
   - Run the installer
   - Verify installation: Open Command Prompt and type `node --version`

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Start the Application**
   - **Easy Way**: Double-click `Start Discord Notifier.bat`
   - **Manual Way**: Run `node server.js` then open http://localhost:3000

4. **First Time Setup**
   - Click "➕ Add Account"
   - Enter a nickname for your account
   - Paste your Discord token (see below)
   - Click "Add Account"

## 🔑 Getting Your Discord Token

1. Open Discord (desktop app or web)
2. Press `Ctrl + Shift + I` to open Developer Tools
3. Go to the **Console** tab
4. Paste this code and press Enter:
   ```javascript
   (webpackChunkdiscord_app.push([[''],{},e=>{m=[];for(let c in e.c)m.push(e.c[c])}]),m).find(m=>m?.exports?.default?.getToken!==void 0).exports.default.getToken()
   ```
5. Copy the token (without quotes)
6. Paste it into the app

⚠️ **Never share your token with anyone!**

## ⚙️ Configuration

### Settings Menu (⚙️ button)

**Security**
- Enable Token Encryption (AES-256)
- Set encryption password
- Require password on app start

**Notifications**
- Direct Messages
- Mentions
- Server Messages
- Friend Requests

**Interface**
- Sound Alerts

**Danger Zone**
- Clear All Data (resets everything)

## 📁 Project Structure

```
DiscordAccount/
├── server.js                   # Backend server
├── discord-manager.js          # Discord client management
├── encryption-manager.js       # Token encryption
├── package.json               # Dependencies
├── config.json                # Your settings (auto-created)
├── tokens.json                # Your tokens (auto-created)
├── public/                    # Web interface
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── Start Discord Notifier.bat # Quick launcher
```

## 🔧 Troubleshooting

### "Port 3000 already in use"
- Close any apps using port 3000
- Or change the port in `server.js` (line 13)

### "Failed to connect account"
- Verify your Discord token is correct
- Check internet connection
- Discord may have rate-limited your account

### "Encryption password required"
- You enabled password protection
- Enter your encryption password
- If forgotten, delete `tokens.json` and re-add accounts

### App won't start
- Ensure Node.js is installed (`node --version`)
- Run `npm install` in the project folder
- Check console for error messages

## 🎯 Features

- ✅ Multiple Discord accounts
- ✅ Real-time notifications (DMs, mentions, friend requests)
- ✅ Browse servers and DMs
- ✅ View and send messages
- ✅ Clickable notifications (jump to conversation)
- ✅ AES-256 token encryption
- ✅ Password protection
- ✅ Dark theme with animations
- ✅ Sound alerts

## ⚠️ Legal Warning

**This app uses Discord user tokens with self-bot functionality, which VIOLATES Discord's Terms of Service.**

Using this may result in:
- Account suspension
- Permanent bans
- Loss of Discord access

**Use at your own risk. Authors are not responsible for consequences.**

## 📦 Distribution

To share with others:
1. Delete `node_modules/` folder
2. Ensure `tokens.json` and `config.json` have no personal data
3. Zip the folder
4. Recipients run `npm install` then start the app

## 🆘 Need Help?

1. Check the troubleshooting section above
2. Verify Node.js is installed correctly
3. Make sure all dependencies are installed (`npm install`)
4. Check the console for error messages
