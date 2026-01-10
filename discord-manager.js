const { Client } = require('discord.js-selfbot-v13');
const fs = require('fs');

class DiscordManager {
    constructor() {
        this.clients = new Map(); // Map of accountId -> Discord Client
        this.accounts = []; // Array of account objects
        this.notificationCallbacks = []; // Callbacks to send notifications to
        this.tokensFile = './tokens.json';
        this.configFile = './config.json';
        this.deletedMessages = []; // Array of deleted messages
        this.messageCache = new Map(); // Map of messageId -> message data for tracking deletions
    }

    /**
     * Load accounts from tokens.json
     */
    async loadAccounts() {
        try {
            const data = fs.readFileSync(this.tokensFile, 'utf8');
            const tokensData = JSON.parse(data);
            this.accounts = tokensData.accounts || [];
            console.log(`Loaded ${this.accounts.length} accounts`);
        } catch (error) {
            if (error.code === 'ENOENT') {
                console.log('No tokens file found, starting fresh');
                this.accounts = [];
            } else {
                throw error;
            }
        }
    }

    /**
     * Save accounts to tokens.json
     */
    saveAccounts() {
        try {
            const data = {
                accounts: this.accounts
            };

            fs.writeFileSync(this.tokensFile, JSON.stringify(data, null, 2));
            console.log('Accounts saved successfully');
        } catch (error) {
            console.error('Error saving accounts:', error);
            throw error;
        }
    }

    /**
     * Load configuration from config.json
     */
    loadConfig() {
        try {
            const data = fs.readFileSync(this.configFile, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            console.error('Error loading config:', error);
            return {};
        }
    }

    /**
     * Save configuration to config.json
     */
    saveConfig(config) {
        try {
            fs.writeFileSync(this.configFile, JSON.stringify(config, null, 2));
            console.log('Config saved successfully');
        } catch (error) {
            console.error('Error saving config:', error);
            throw error;
        }
    }

    /**
     * Add a new Discord account
     * @param {string} token - Discord user token
     * @param {string} nickname - Friendly name for the account
     */
    async addAccount(token, nickname) {
        const accountId = Date.now().toString();
        const account = {
            id: accountId,
            nickname: nickname || 'Account ' + (this.accounts.length + 1),
            token: token,
            status: 'connecting',
            lastActivity: new Date().toISOString()
        };

        this.accounts.push(account);
        this.saveAccounts();

        // Connect the client
        await this.connectClient(account);

        return account;
    }

    /**
     * Remove a Discord account
     * @param {string} accountId - The account ID to remove
     */
    async removeAccount(accountId) {
        const client = this.clients.get(accountId);
        if (client) {
            client.destroy();
            this.clients.delete(accountId);
        }

        this.accounts = this.accounts.filter(acc => acc.id !== accountId);
        this.saveAccounts();
    }

    /**
     * Connect a Discord client for an account
     * @param {Object} account - The account object
     */
    async connectClient(account) {
        try {
            const client = new Client({
                checkUpdate: false
            });

            // Set up event listeners
            this.setupEventListeners(client, account);

            // Login
            await client.login(account.token);

            this.clients.set(account.id, client);
            this.updateAccountStatus(account.id, 'online');

            console.log(`Connected account: ${account.nickname}`);
        } catch (error) {
            console.error(`Failed to connect account ${account.nickname}:`, error.message);
            this.updateAccountStatus(account.id, 'error');
            throw error;
        }
    }

    /**
     * Set up event listeners for a Discord client
     * @param {Client} client - The Discord client
     * @param {Object} account - The account object
     */
    setupEventListeners(client, account) {
        const config = this.loadConfig();

        client.on('ready', () => {
            console.log(`${account.nickname} is ready! Logged in as ${client.user.tag}`);
            this.updateAccountStatus(account.id, 'online');
        });

        // Direct Messages
        if (config.notifications.directMessages) {
            client.on('messageCreate', (message) => {
                if (message.channel.type === 'DM' && message.author.id !== client.user.id) {
                    this.sendNotification({
                        accountId: account.id,
                        accountName: account.nickname,
                        type: 'dm',
                        sender: message.author.tag,
                        senderId: message.author.id,
                        senderAvatar: message.author.displayAvatarURL(),
                        content: message.content,
                        channelName: 'Direct Message',
                        timestamp: new Date().toISOString(),
                        channelId: message.channel.id,
                        messageId: message.id
                    });
                }
            });
        }

        // Mentions
        if (config.notifications.mentions) {
            client.on('messageCreate', (message) => {
                if (message.mentions.users.has(client.user.id) && message.author.id !== client.user.id) {
                    this.sendNotification({
                        accountId: account.id,
                        accountName: account.nickname,
                        type: 'mention',
                        sender: message.author.tag,
                        senderId: message.author.id,
                        senderAvatar: message.author.displayAvatarURL(),
                        content: message.content,
                        server: message.guild ? message.guild.name : 'Unknown',
                        channel: message.channel.name || 'DM',
                        channelName: `${message.guild ? message.guild.name : 'DM'} - #${message.channel.name || 'DM'}`,
                        timestamp: new Date().toISOString(),
                        channelId: message.channel.id,
                        messageId: message.id
                    });
                }
            });
        }

        // Friend Requests
        if (config.notifications.friendRequests) {
            client.on('relationshipAdd', (user, type) => {
                if (type === 'INCOMING') {
                    this.sendNotification({
                        accountId: account.id,
                        accountName: account.nickname,
                        type: 'friend_request',
                        sender: user.tag,
                        senderId: user.id,
                        senderAvatar: user.displayAvatarURL(),
                        channelName: 'Friend Request',
                        timestamp: new Date().toISOString()
                    });
                }
            });
        }

        // Cache all DM messages for deletion tracking
        client.on('messageCreate', (message) => {
            // Only cache DM messages
            if (message.channel.type === 'DM') {
                this.messageCache.set(message.id, {
                    id: message.id,
                    content: message.content,
                    author: {
                        id: message.author.id,
                        tag: message.author.tag,
                        username: message.author.username,
                        avatar: message.author.displayAvatarURL()
                    },
                    channelId: message.channel.id,
                    recipientTag: message.channel.recipient ? message.channel.recipient.tag : 'Unknown',
                    timestamp: message.createdTimestamp,
                    accountId: account.id,
                    accountName: account.nickname
                });
            }
        });

        // Track deleted DM messages
        client.on('messageDelete', (message) => {
            // Only track DM deletions
            if (message.channel.type === 'DM') {
                const cachedMessage = this.messageCache.get(message.id);

                if (cachedMessage) {
                    const deletedMsg = {
                        ...cachedMessage,
                        deletedAt: new Date().toISOString()
                    };

                    this.deletedMessages.unshift(deletedMsg);

                    // Keep only last 100 deleted messages
                    if (this.deletedMessages.length > 100) {
                        this.deletedMessages = this.deletedMessages.slice(0, 100);
                    }

                    // Remove from cache
                    this.messageCache.delete(message.id);

                    // Notify clients
                    this.sendNotification({
                        type: 'message_deleted',
                        deletedMessage: deletedMsg
                    });

                    console.log(`Deleted DM tracked: ${cachedMessage.author.tag} - "${cachedMessage.content}"`);
                } else {
                    // Message wasn't cached (might be old), try to get partial info
                    const partialMsg = {
                        id: message.id,
                        content: message.content || '[Content not cached]',
                        author: {
                            id: message.author?.id || 'unknown',
                            tag: message.author?.tag || 'Unknown User',
                            username: message.author?.username || 'Unknown',
                            avatar: message.author?.displayAvatarURL() || null
                        },
                        channelId: message.channel.id,
                        recipientTag: message.channel.recipient ? message.channel.recipient.tag : 'Unknown',
                        timestamp: message.createdTimestamp || Date.now(),
                        accountId: account.id,
                        accountName: account.nickname,
                        deletedAt: new Date().toISOString()
                    };

                    this.deletedMessages.unshift(partialMsg);

                    if (this.deletedMessages.length > 100) {
                        this.deletedMessages = this.deletedMessages.slice(0, 100);
                    }

                    this.sendNotification({
                        type: 'message_deleted',
                        deletedMessage: partialMsg
                    });

                    console.log(`Deleted DM tracked (partial): ${partialMsg.author.tag}`);
                }
            }
        });

        // Error handling
        client.on('error', (error) => {
            console.error(`Error on ${account.nickname}:`, error);
            this.updateAccountStatus(account.id, 'error');
        });

        client.on('disconnect', () => {
            console.log(`${account.nickname} disconnected`);
            this.updateAccountStatus(account.id, 'offline');
        });
    }

    /**
     * Update account status
     * @param {string} accountId - The account ID
     * @param {string} status - The new status
     */
    updateAccountStatus(accountId, status) {
        const account = this.accounts.find(acc => acc.id === accountId);
        if (account) {
            account.status = status;
            account.lastActivity = new Date().toISOString();

            // Notify connected clients about status change
            this.notificationCallbacks.forEach(callback => {
                callback({
                    type: 'status_update',
                    accountId: accountId,
                    status: status
                });
            });
        }
    }

    /**
     * Send a notification to all connected WebSocket clients
     * @param {Object} notification - The notification object
     */
    sendNotification(notification) {
        console.log('Notification:', notification);
        this.notificationCallbacks.forEach(callback => {
            callback(notification);
        });
    }

    /**
     * Register a callback for notifications
     * @param {Function} callback - The callback function
     */
    onNotification(callback) {
        this.notificationCallbacks.push(callback);
    }

    /**
     * Connect all saved accounts
     */
    async connectAll() {
        await this.loadAccounts();

        for (const account of this.accounts) {
            try {
                await this.connectClient(account);
            } catch (error) {
                console.error(`Failed to connect ${account.nickname}:`, error.message);
            }
        }
    }

    /**
     * Get all accounts (without tokens for security)
     */
    getAccounts() {
        return this.accounts.map(acc => ({
            id: acc.id,
            nickname: acc.nickname,
            status: acc.status,
            lastActivity: acc.lastActivity
        }));
    }



    /**
     * Get all servers (guilds) for an account
     * @param {string} accountId - The account ID
     */
    getServers(accountId) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        return client.guilds.cache.map(guild => ({
            id: guild.id,
            name: guild.name,
            icon: guild.iconURL(),
            memberCount: guild.memberCount,
            unread: false // TODO: Implement unread tracking
        }));
    }

    /**
     * Get all DM channels for an account
     * @param {string} accountId - The account ID
     */
    getDMs(accountId) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        return client.channels.cache
            .filter(channel => channel.type === 'DM')
            .map(channel => ({
                id: channel.id,
                type: 'DM',
                recipient: {
                    id: channel.recipient.id,
                    username: channel.recipient.username,
                    tag: channel.recipient.tag,
                    avatar: channel.recipient.displayAvatarURL()
                },
                lastMessageId: channel.lastMessageId,
                unread: false // TODO: Implement unread tracking
            }));
    }

    /**
     * Get channels for a specific server
     * @param {string} accountId - The account ID
     * @param {string} guildId - The server/guild ID
     */
    async getServerChannels(accountId, guildId) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        const guild = client.guilds.cache.get(guildId);
        if (!guild) {
            throw new Error('Server not found');
        }

        return guild.channels.cache
            .filter(channel => channel.type === 'GUILD_TEXT')
            .map(channel => ({
                id: channel.id,
                name: channel.name,
                type: channel.type,
                parentId: channel.parentId,
                position: channel.position
            }))
            .sort((a, b) => a.position - b.position);
    }

    /**
     * Get messages from a channel
     * @param {string} accountId - The account ID
     * @param {string} channelId - The channel ID
     * @param {number} limit - Number of messages to fetch (default 50)
     */
    async getMessages(accountId, channelId, limit = 50) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        const channel = client.channels.cache.get(channelId);
        if (!channel) {
            throw new Error('Channel not found');
        }

        const messages = await channel.messages.fetch({ limit });

        return messages.map(msg => ({
            id: msg.id,
            content: msg.content,
            author: {
                id: msg.author.id,
                username: msg.author.username,
                tag: msg.author.tag,
                avatar: msg.author.displayAvatarURL(),
                bot: msg.author.bot
            },
            timestamp: msg.createdTimestamp,
            edited: msg.editedTimestamp,
            attachments: msg.attachments.map(att => ({
                id: att.id,
                url: att.url,
                filename: att.name,
                size: att.size
            })),
            embeds: msg.embeds.map(embed => embed.toJSON()),
            mentions: msg.mentions.users.map(user => ({
                id: user.id,
                username: user.username,
                tag: user.tag
            }))
        })).reverse(); // Reverse to show oldest first
    }

    /**
     * Send a message to a channel
     * @param {string} accountId - The account ID
     * @param {string} channelId - The channel ID
     * @param {string} content - The message content
     */
    async sendMessage(accountId, channelId, content) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        const channel = client.channels.cache.get(channelId);
        if (!channel) {
            throw new Error('Channel not found');
        }

        const message = await channel.send(content);

        return {
            id: message.id,
            content: message.content,
            author: {
                id: message.author.id,
                username: message.author.username,
                tag: message.author.tag,
                avatar: message.author.displayAvatarURL()
            },
            timestamp: message.createdTimestamp
        };
    }

    /**
     * Get channel info
     * @param {string} accountId - The account ID
     * @param {string} channelId - The channel ID
     */
    getChannelInfo(accountId, channelId) {
        const client = this.clients.get(accountId);
        if (!client) {
            throw new Error('Account not found or not connected');
        }

        const channel = client.channels.cache.get(channelId);
        if (!channel) {
            throw new Error('Channel not found');
        }

        const info = {
            id: channel.id,
            type: channel.type,
            name: channel.name || 'DM'
        };

        if (channel.type === 'DM') {
            info.recipient = {
                id: channel.recipient.id,
                username: channel.recipient.username,
                tag: channel.recipient.tag,
                avatar: channel.recipient.displayAvatarURL()
            };
        } else if (channel.guild) {
            info.guild = {
                id: channel.guild.id,
                name: channel.guild.name
            };
        }

        return info;
    }

    /**
     * Get all deleted messages
     */
    getDeletedMessages() {
        return this.deletedMessages;
    }

    /**
     * Clear deleted messages history
     */
    clearDeletedMessages() {
        this.deletedMessages = [];
        console.log('Deleted messages cleared');
    }
}

module.exports = new DiscordManager();
