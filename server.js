const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
const discordManager = require('./discord-manager');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Store connected WebSocket clients
const wsClients = new Set();

// WebSocket connection handling
wss.on('connection', (ws) => {
    console.log('New WebSocket client connected');
    wsClients.add(ws);

    // Send current accounts status
    ws.send(JSON.stringify({
        type: 'accounts_list',
        accounts: discordManager.getAccounts()
    }));

    // Send current config
    const config = discordManager.loadConfig();
    ws.send(JSON.stringify({
        type: 'config',
        config: config
    }));

    ws.on('close', () => {
        console.log('WebSocket client disconnected');
        wsClients.delete(ws);
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        wsClients.delete(ws);
    });
});

// Broadcast to all connected WebSocket clients
function broadcast(data) {
    const message = JSON.stringify(data);
    wsClients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Register notification callback with Discord manager
discordManager.onNotification((notification) => {
    broadcast(notification);
});

// REST API Endpoints

// Get all accounts
app.get('/api/accounts', (req, res) => {
    res.json({
        success: true,
        accounts: discordManager.getAccounts()
    });
});

// Add a new account
app.post('/api/accounts', async (req, res) => {
    try {
        const { token, nickname } = req.body;

        if (!token) {
            return res.status(400).json({
                success: false,
                error: 'Token is required'
            });
        }

        const account = await discordManager.addAccount(token, nickname);

        // Broadcast account list update
        broadcast({
            type: 'accounts_list',
            accounts: discordManager.getAccounts()
        });

        res.json({
            success: true,
            account: {
                id: account.id,
                nickname: account.nickname,
                status: account.status
            }
        });
    } catch (error) {
        console.error('Error adding account:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Remove an account
app.delete('/api/accounts/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await discordManager.removeAccount(id);

        // Broadcast account list update
        broadcast({
            type: 'accounts_list',
            accounts: discordManager.getAccounts()
        });

        res.json({
            success: true
        });
    } catch (error) {
        console.error('Error removing account:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get configuration
app.get('/api/config', (req, res) => {
    try {
        const config = discordManager.loadConfig();
        res.json({
            success: true,
            config: config
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Update configuration
app.post('/api/config', (req, res) => {
    try {
        const config = req.body;
        discordManager.saveConfig(config);

        // Broadcast config update
        broadcast({
            type: 'config',
            config: config
        });

        res.json({
            success: true,
            config: config
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Set encryption password
app.post('/api/encryption/password', (req, res) => {
    try {
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({
                success: false,
                error: 'Password is required'
            });
        }

        discordManager.setEncryptionPassword(password);

        res.json({
            success: true
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get servers for an account
app.get('/api/accounts/:id/servers', (req, res) => {
    try {
        const { id } = req.params;
        const servers = discordManager.getServers(id);
        res.json({
            success: true,
            servers: servers
        });
    } catch (error) {
        console.error('Error fetching servers:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get DMs for an account
app.get('/api/accounts/:id/dms', (req, res) => {
    try {
        const { id } = req.params;
        const dms = discordManager.getDMs(id);
        res.json({
            success: true,
            dms: dms
        });
    } catch (error) {
        console.error('Error fetching DMs:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get channels for a server
app.get('/api/accounts/:id/servers/:guildId/channels', async (req, res) => {
    try {
        const { id, guildId } = req.params;
        const channels = await discordManager.getServerChannels(id, guildId);
        res.json({
            success: true,
            channels: channels
        });
    } catch (error) {
        console.error('Error fetching server channels:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get messages from a channel
app.get('/api/accounts/:id/channels/:channelId/messages', async (req, res) => {
    try {
        const { id, channelId } = req.params;
        const limit = parseInt(req.query.limit) || 50;
        const messages = await discordManager.getMessages(id, channelId, limit);
        res.json({
            success: true,
            messages: messages
        });
    } catch (error) {
        console.error('Error fetching messages:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Send a message to a channel
app.post('/api/accounts/:id/channels/:channelId/messages', async (req, res) => {
    try {
        const { id, channelId } = req.params;
        const { content } = req.body;

        if (!content) {
            return res.status(400).json({
                success: false,
                error: 'Message content is required'
            });
        }

        const message = await discordManager.sendMessage(id, channelId, content);

        // Broadcast the new message to all connected clients
        broadcast({
            type: 'message_sent',
            accountId: id,
            channelId: channelId,
            message: message
        });

        res.json({
            success: true,
            message: message
        });
    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get channel info
app.get('/api/accounts/:id/channels/:channelId', (req, res) => {
    try {
        const { id, channelId } = req.params;
        const channelInfo = discordManager.getChannelInfo(id, channelId);
        res.json({
            success: true,
            channel: channelInfo
        });
    } catch (error) {
        console.error('Error fetching channel info:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Clear all data endpoint
app.post('/api/clear-all-data', async (req, res) => {
    try {
        console.log('Clearing all data...');

        // Disconnect all Discord clients properly before clearing
        for (const [accountId, client] of discordManager.clients.entries()) {
            try {
                console.log(`Disconnecting client: ${accountId}`);
                await client.destroy();
            } catch (error) {
                console.error(`Error disconnecting client ${accountId}:`, error);
            }
        }

        // Clear accounts and clients from memory
        discordManager.accounts = [];
        discordManager.clients.clear();

        // Reset tokens.json to empty
        const emptyTokens = {
            encrypted: false,
            accounts: []
        };
        fs.writeFileSync('./tokens.json', JSON.stringify(emptyTokens, null, 2));

        // Reset config.json to defaults
        const defaultConfig = {
            encryptionEnabled: false,
            requirePasswordOnLaunch: false,
            notifications: {
                directMessages: true,
                mentions: true,
                serverMessages: true,
                friendRequests: true
            },
            ui: {
                theme: 'dark',
                soundEnabled: true
            }
        };
        fs.writeFileSync('./config.json', JSON.stringify(defaultConfig, null, 2));

        // Broadcast update to all clients
        broadcast({
            type: 'accounts_list',
            accounts: []
        });

        broadcast({
            type: 'config',
            config: defaultConfig
        });

        console.log('All data cleared successfully');

        res.json({
            success: true,
            message: 'All data cleared successfully'
        });
    } catch (error) {
        console.error('Error clearing data:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Initialize and connect accounts on startup
async function initialize() {
    try {
        const config = discordManager.loadConfig();

        // Check if encryption is enabled
        const tokensData = JSON.parse(fs.readFileSync('./tokens.json', 'utf8'));

        if (tokensData.encrypted && config.encryptionEnabled) {
            console.log('Encryption is enabled. Waiting for password from GUI...');
            // Password will be set via API when user enters it in GUI
        } else {
            // No encryption, connect all accounts
            await discordManager.connectAll();
        }
    } catch (error) {
        console.error('Initialization error:', error);
    }
}

// Start server
server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║   Discord Multi-Account Notifier                          ║
║   Server running on http://localhost:${PORT}                ║
║   Open this URL in your browser to access the GUI         ║
╚═══════════════════════════════════════════════════════════╝
    `);
    initialize();
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\nShutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
