================================================================================
                    DISCORD MULTI-ACCOUNT CLIENT
================================================================================

A powerful desktop application for managing multiple Discord accounts with 
real-time notifications, message viewing, and encrypted token storage.

⚠️  WARNING: This application uses Discord self-bot functionality which 
    VIOLATES Discord's Terms of Service. Use at your own risk!

================================================================================
FEATURES
================================================================================

✅ Multiple Discord Accounts
   - Add unlimited Discord accounts
   - Switch between accounts seamlessly
   - View account status in real-time

✅ Real-Time Notifications
   - Direct messages (DMs)
   - Mentions in servers
   - Friend requests
   - Server messages (optional)

✅ Message Management
   - Browse servers and DMs
   - View message history
   - Send messages from any account
   - Click notifications to jump to conversations

✅ Security Features
   - AES-256 token encryption
   - Password protection
   - Secure token storage
   - Optional password on launch

✅ Modern Interface
   - Dark theme with smooth animations
   - Sound alerts
   - Collapsible notification panel
   - Responsive design

================================================================================
QUICK START
================================================================================

PREREQUISITES:
- Node.js v16 or higher (Download: https://nodejs.org/)
- Windows 10/11 (tested platform)

INSTALLATION:

1. Install Node.js from https://nodejs.org/
   
2. Open Command Prompt in this folder and run:
   npm install

3. Start the application:
   - Easy Way: Double-click "Start Discord Notifier.bat"
   - Manual Way: Run "node server.js" then open http://localhost:3000

4. Add your first account:
   - Click "➕ Add Account"
   - Enter a nickname
   - Paste your Discord token (see below)
   - Click "Add Account"

================================================================================
GETTING YOUR DISCORD TOKEN
================================================================================

1. Open Discord (desktop app or web browser)
2. Press Ctrl + Shift + I to open Developer Tools
3. Go to the Console tab
4. Paste this code and press Enter:

(webpackChunkdiscord_app.push([[''],{},e=>{m=[];for(let c in e.c)m.push(e.c[c])}]),m).find(m=>m?.exports?.default?.getToken!==void 0).exports.default.getToken()

5. Copy the token (without quotes)
6. Paste it into the application

⚠️  NEVER SHARE YOUR TOKEN WITH ANYONE!

================================================================================
CONFIGURATION
================================================================================

Click the ⚙️ Settings button to configure:

SECURITY:
- Enable Token Encryption (AES-256)
- Set encryption password
- Require password on app start

NOTIFICATIONS:
- Direct Messages
- Mentions
- Server Messages
- Friend Requests

INTERFACE:
- Sound Alerts

DANGER ZONE:
- Clear All Data (removes all accounts, tokens, and settings)

================================================================================
PROJECT STRUCTURE
================================================================================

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
│   ├── app.js
│   └── images/
├── Start Discord Notifier.bat # Quick launcher
├── README.txt                 # This file
├── LICENSE.txt                # MIT License
├── SETUP.md                   # Detailed setup guide
└── DISTRIBUTION.md            # Distribution instructions

================================================================================
TROUBLESHOOTING
================================================================================

"Port 3000 already in use"
→ Close any apps using port 3000, or change the port in server.js (line 13)

"Failed to connect account"
→ Verify your Discord token is correct
→ Check internet connection
→ Discord may have rate-limited your account

"Encryption password required"
→ You enabled password protection
→ Enter your encryption password
→ If forgotten, delete tokens.json and re-add accounts

App won't start
→ Ensure Node.js is installed (run: node --version)
→ Run "npm install" in the project folder
→ Check console for error messages

================================================================================
LEGAL WARNING
================================================================================

⚠️  IMPORTANT: This application uses Discord user tokens with self-bot 
    functionality, which VIOLATES Discord's Terms of Service.

Using this application may result in:
- Account suspension
- Permanent bans
- Loss of Discord access

USE AT YOUR OWN RISK. The authors are NOT responsible for any consequences
including but not limited to account termination, data loss, or any other
damages.

By using this software, you acknowledge and accept these risks.

================================================================================
VERSION
================================================================================

Version: 1.0.0
Last Updated: January 2026

================================================================================
