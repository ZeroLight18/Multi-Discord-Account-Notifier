// WebSocket connection
let ws = null;
let accounts = [];
let notifications = [];
let deletedMessages = [];
let config = {};

// State management
let currentAccount = null;
let currentNavTab = 'servers'; // 'servers' or 'dms'
let currentChannel = null;
let messages = [];
let servers = [];
let dms = [];

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    connectWebSocket();
    loadConfig();
    loadDeletedMessages();



    // Auto-resize textarea
    const messageInput = document.getElementById('messageInput');
    if (messageInput) {
        messageInput.addEventListener('input', function () {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
        });

        // Send message on Enter (Shift+Enter for new line)
        messageInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    }

    // Initialize resize functionality for notifications panel
    initializeNotificationsResize();
});

// WebSocket connection
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${window.location.host}`);

    ws.onopen = () => {
        console.log('Connected to server');
        showToast('Connected', 'Successfully connected to server', 'success');
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
    };

    ws.onclose = () => {
        console.log('Disconnected from server');
        showToast('Disconnected', 'Connection lost. Reconnecting...', 'error');
        setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };
}

// Handle WebSocket messages
function handleWebSocketMessage(data) {
    switch (data.type) {
        case 'accounts_list':
            accounts = data.accounts;
            renderAccounts();
            break;
        case 'config':
            config = data.config;
            updateConfigUI();
            break;
        case 'dm':
        case 'mention':
        case 'friend_request':
            addNotification(data);
            break;
        case 'status_update':
            updateAccountStatus(data.accountId, data.status);
            break;
        case 'message_sent':
            // Real-time message update
            if (currentChannel && currentChannel.id === data.channelId) {
                addMessageToChat(data.message);
            }
            break;
        case 'message_deleted':
            addDeletedMessage(data.deletedMessage);
            break;
        case 'deleted_messages_cleared':
            deletedMessages = [];
            renderDeletedMessages();
            updateNotificationCounts();
            break;
    }
}

// Load configuration
async function loadConfig() {
    try {
        const response = await fetch('/api/config');
        const data = await response.json();
        if (data.success) {
            config = data.config;
            updateConfigUI();
            // Tokens are automatically encrypted with machine-specific key
            // No password modal needed
        }
    } catch (error) {
        console.error('Error loading config:', error);
    }
}

// Update config UI
function updateConfigUI() {
    document.getElementById('notifyDirectMessages').checked = config.notifications?.directMessages !== false;
    document.getElementById('notifyMentions').checked = config.notifications?.mentions !== false;
    document.getElementById('notifyServerMessages').checked = config.notifications?.serverMessages !== false;
    document.getElementById('notifyFriendRequests').checked = config.notifications?.friendRequests !== false;
    document.getElementById('soundEnabled').checked = config.ui?.soundEnabled !== false;
}

// Toggle password visibility
function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const button = input.parentElement.querySelector('.password-toggle');

    if (input.type === 'password') {
        input.type = 'text';
        button.innerHTML = '<img src="/images/close.png" alt="Hide" style="width: 16px; height: 16px;">';
    } else {
        input.type = 'password';
        button.innerHTML = '<img src="/images/visibility.png" alt="Show" style="width: 16px; height: 16px;">';
    }
}

// Password modal functions removed - encryption is automatic with machine-specific key

// ============================================
// ACCOUNT MANAGEMENT
// ============================================

// Render accounts list
function renderAccounts() {
    const accountsList = document.getElementById('accountsList');
    const accountCount = document.getElementById('accountCount');

    accountCount.textContent = accounts.length;

    if (accounts.length === 0) {
        accountsList.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 1rem;">No accounts added</p>';
        return;
    }

    accountsList.innerHTML = accounts.map((account, index) => `
        <div class="account-item ${currentAccount && currentAccount.id === account.id ? 'active' : ''}" 
             data-account-id="${account.id}"
             data-index="${index}"
             draggable="true">
            <div class="account-info">
                <div class="status-indicator ${account.status}"></div>
                <span class="account-name">${escapeHtml(account.nickname)}</span>
            </div>
            <div class="account-actions">
                <button class="btn-icon-sm delete-account-btn" data-account-id="${account.id}" title="Remove account">
                    <img src="/images/delete.png" alt="Delete" style="width: 16px; height: 16px;">
                </button>
            </div>
        </div>
    `).join('');

    // Add event listeners for account selection, deletion, and drag-and-drop
    accountsList.querySelectorAll('.account-item').forEach(item => {
        const accountId = item.dataset.accountId;

        // Click on account item (but not on delete button)
        item.addEventListener('click', (e) => {
            if (!e.target.closest('.delete-account-btn')) {
                selectAccount(accountId);
            }
        });

        // Click on delete button
        const deleteBtn = item.querySelector('.delete-account-btn');
        if (deleteBtn) {
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeAccount(accountId);
            });
        }

        // Drag and drop handlers
        item.addEventListener('dragstart', handleAccountDragStart);
        item.addEventListener('dragover', handleAccountDragOver);
        item.addEventListener('drop', handleAccountDrop);
        item.addEventListener('dragend', handleAccountDragEnd);
        item.addEventListener('dragleave', handleAccountDragLeave);
    });
}

// Drag and drop state for accounts
let draggedAccountIndex = null;

// Account drag handlers
function handleAccountDragStart(event) {
    draggedAccountIndex = parseInt(event.currentTarget.dataset.index);
    event.currentTarget.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
}

function handleAccountDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const targetItem = event.currentTarget;
    if (targetItem && !targetItem.classList.contains('dragging')) {
        targetItem.classList.add('drag-over');
    }
}

function handleAccountDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
}

function handleAccountDrop(event) {
    event.preventDefault();

    const targetItem = event.currentTarget;
    targetItem.classList.remove('drag-over');

    const targetIndex = parseInt(targetItem.dataset.index);

    if (draggedAccountIndex !== null && draggedAccountIndex !== targetIndex) {
        // Reorder accounts array
        const [draggedAccount] = accounts.splice(draggedAccountIndex, 1);
        accounts.splice(targetIndex, 0, draggedAccount);

        // Save new order to backend
        saveAccountOrder();

        // Re-render
        renderAccounts();
    }
}

function handleAccountDragEnd(event) {
    event.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.account-item').forEach(item => {
        item.classList.remove('drag-over');
    });
    draggedAccountIndex = null;
}

// Save account order to backend
async function saveAccountOrder() {
    try {
        const accountIds = accounts.map(acc => acc.id);
        await fetch('/api/accounts/reorder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accountIds })
        });
    } catch (error) {
        console.error('Error saving account order:', error);
    }
}

// Select account
async function selectAccount(accountId) {
    const account = accounts.find(acc => acc.id === accountId);
    if (!account) return;

    currentAccount = account;
    renderAccounts();

    // Update navigation header
    document.getElementById('navTitle').textContent = account.nickname;

    // Load servers/DMs for this account
    await loadNavigation();
}

// Update account status
function updateAccountStatus(accountId, status) {
    const account = accounts.find(acc => acc.id === accountId);
    if (account) {
        account.status = status;
        renderAccounts();
    }
}

// Add account
async function addAccount() {
    const token = document.getElementById('accountToken').value.trim();
    const nickname = document.getElementById('accountNickname').value.trim();
    const errorDiv = document.getElementById('addAccountError');

    if (!token) {
        errorDiv.textContent = 'Please enter a Discord token';
        errorDiv.classList.add('active');
        return;
    }

    try {
        const response = await fetch('/api/accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, nickname })
        });

        const data = await response.json();

        if (data.success) {
            closeAddAccountModal();
            showToast('Success', 'Account added successfully', 'success');
        } else {
            errorDiv.textContent = data.error || 'Failed to add account';
            errorDiv.classList.add('active');
        }
    } catch (error) {
        errorDiv.textContent = 'Error adding account';
        errorDiv.classList.add('active');
    }
}

// Remove account
async function removeAccount(accountId) {
    if (!confirm('Are you sure you want to remove this account?')) {
        return;
    }

    try {
        const response = await fetch(`/api/accounts/${accountId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (data.success) {
            if (currentAccount && currentAccount.id === accountId) {
                currentAccount = null;
                clearNavigation();
                clearChat();
            }
            showToast('Success', 'Account removed', 'success');
        } else {
            showToast('Error', data.error || 'Failed to remove account', 'error');
        }
    } catch (error) {
        showToast('Error', 'Failed to remove account', 'error');
    }
}

// ============================================
// NAVIGATION (SERVERS/DMS)
// ============================================

// Switch navigation tab
function switchNavTab(tab) {
    currentNavTab = tab;

    // Update tab UI
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    // Reload navigation
    loadNavigation();
}

// Load navigation (servers or DMs)
async function loadNavigation() {
    if (!currentAccount) {
        clearNavigation();
        return;
    }

    const navigationList = document.getElementById('navigationList');
    navigationList.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading...</p></div>';

    try {
        if (currentNavTab === 'servers') {
            await loadServers();
        } else {
            await loadDMs();
        }
    } catch (error) {
        console.error('Error loading navigation:', error);
        navigationList.innerHTML = '<div class="empty-state"><div class="empty-icon">❌</div><p>Error loading data</p></div>';
    }
}

// Load servers
async function loadServers() {
    const response = await fetch(`/api/accounts/${currentAccount.id}/servers`);
    const data = await response.json();

    if (data.success) {
        servers = data.servers;
        renderServers();
    }
}

// Render servers
function renderServers() {
    const navigationList = document.getElementById('navigationList');

    if (servers.length === 0) {
        navigationList.innerHTML = '<div class="empty-state"><img src="/images/chatbubble.png" alt="Servers" style="width: 48px; height: 48px;"><p>No servers found</p></div>';
        return;
    }

    navigationList.innerHTML = servers.map(server => `
        <div class="nav-item" onclick="selectServer('${server.id}')">
            <img src="/images/chatbubble.png" alt="Server" style="width: 20px; height: 20px;">
            <div class="nav-item-info">
                <div class="nav-item-name">${escapeHtml(server.name)}</div>
                <div class="nav-item-subtitle">${server.memberCount} members</div>
            </div>
        </div>
    `).join('');
}

// Select server
async function selectServer(serverId) {
    // For now, just show a message. Full implementation would load channels
    showToast('Server Selected', 'Channel selection coming soon!', 'info');
}

// Load DMs
async function loadDMs() {
    const response = await fetch(`/api/accounts/${currentAccount.id}/dms`);
    const data = await response.json();

    if (data.success) {
        dms = data.dms;
        renderDMs();
    }
}

// Render DMs
function renderDMs() {
    const navigationList = document.getElementById('navigationList');

    if (dms.length === 0) {
        navigationList.innerHTML = '<div class="empty-state"><img src="/images/chatbubble.png" alt="DMs" style="width: 48px; height: 48px;"><p>No DMs found</p></div>';
        return;
    }

    navigationList.innerHTML = dms.map((dm, index) => {
        const avatarHtml = dm.recipient.avatar
            ? `<img src="${dm.recipient.avatar}" class="avatar avatar-sm" alt="${escapeHtml(dm.recipient.username)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="avatar-fallback avatar-sm" style="display:none;">${dm.recipient.username.substring(0, 2).toUpperCase()}</div>`
            : `<div class="avatar-fallback avatar-sm">${dm.recipient.username.substring(0, 2).toUpperCase()}</div>`;

        return `
            <div class="nav-item ${currentChannel && currentChannel.id === dm.id ? 'active' : ''}" 
                 data-dm-id="${dm.id}"
                 data-index="${index}"
                 draggable="true">
                ${avatarHtml}
                <div class="nav-item-info">
                    <div class="nav-item-name">${escapeHtml(dm.recipient.username)}</div>
                    <div class="nav-item-subtitle">${dm.recipient.tag}</div>
                </div>
            </div>
        `;
    }).join('');

    // Add event listeners for DM selection and drag-and-drop
    navigationList.querySelectorAll('.nav-item').forEach(item => {
        const dmId = item.dataset.dmId;

        // Click to select DM
        item.addEventListener('click', () => {
            selectDM(dmId);
        });

        // Drag and drop handlers
        item.addEventListener('dragstart', handleDMDragStart);
        item.addEventListener('dragover', handleDMDragOver);
        item.addEventListener('drop', handleDMDrop);
        item.addEventListener('dragend', handleDMDragEnd);
        item.addEventListener('dragleave', handleDMDragLeave);
    });
}

// Select DM
async function selectDM(dmId) {
    const dm = dms.find(d => d.id === dmId);
    if (!dm) return;

    currentChannel = dm;
    renderDMs(); // Re-render to show active state

    // Update chat header
    document.getElementById('chatTitle').textContent = dm.recipient.username;
    document.getElementById('chatSubtitle').textContent = dm.recipient.tag;

    // Load messages
    await loadMessages();

    // Show message input
    document.getElementById('messageInputContainer').style.display = 'block';
}

// Drag and drop state for DMs
let draggedDMIndex = null;

// DM drag handlers
function handleDMDragStart(event) {
    draggedDMIndex = parseInt(event.currentTarget.dataset.index);
    event.currentTarget.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
}

function handleDMDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    const targetItem = event.currentTarget;
    if (targetItem && !targetItem.classList.contains('dragging')) {
        targetItem.classList.add('drag-over');
    }
}

function handleDMDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
}

function handleDMDrop(event) {
    event.preventDefault();

    const targetItem = event.currentTarget;
    targetItem.classList.remove('drag-over');

    const targetIndex = parseInt(targetItem.dataset.index);

    if (draggedDMIndex !== null && draggedDMIndex !== targetIndex) {
        // Reorder DMs array
        const [draggedDM] = dms.splice(draggedDMIndex, 1);
        dms.splice(targetIndex, 0, draggedDM);

        // Save new order to localStorage
        saveDMOrder();

        // Re-render
        renderDMs();
    }
}

function handleDMDragEnd(event) {
    event.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('drag-over');
    });
    draggedDMIndex = null;
}

// Save DM order to localStorage (per account)
function saveDMOrder() {
    if (!currentAccount) return;

    const dmIds = dms.map(dm => dm.id);
    const key = `dm_order_${currentAccount.id}`;
    localStorage.setItem(key, JSON.stringify(dmIds));
}

// Load DM order from localStorage
function loadDMOrder() {
    if (!currentAccount) return null;

    const key = `dm_order_${currentAccount.id}`;
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
}

// Clear navigation
function clearNavigation() {
    document.getElementById('navigationList').innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">👈</div>
            <p>Select an account to view servers and DMs</p>
        </div>
    `;
}

// ============================================
// MESSAGING
// ============================================

// Load messages
async function loadMessages() {
    if (!currentAccount || !currentChannel) return;

    const messagesContainer = document.getElementById('messagesContainer');
    messagesContainer.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><p>Loading messages...</p></div>';

    try {
        const response = await fetch(`/api/accounts/${currentAccount.id}/channels/${currentChannel.id}/messages?limit=50`);
        const data = await response.json();

        if (data.success) {
            messages = data.messages;
            renderMessages();
        }
    } catch (error) {
        console.error('Error loading messages:', error);
        messagesContainer.innerHTML = '<div class="empty-state"><div class="empty-icon">❌</div><p>Error loading messages</p></div>';
    }
}

// Render messages
function renderMessages() {
    const messagesContainer = document.getElementById('messagesContainer');

    if (messages.length === 0) {
        messagesContainer.innerHTML = '<div class="empty-state"><img src="/images/chatbubble.png" alt="Messages" style="width: 48px; height: 48px;"><p>No messages yet</p></div>';
        return;
    }

    messagesContainer.innerHTML = messages.map(msg => {
        const time = new Date(msg.timestamp).toLocaleTimeString();
        const avatarHtml = msg.author.avatar
            ? `<img src="${msg.author.avatar}" class="avatar avatar-lg" alt="${escapeHtml(msg.author.username)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="avatar-fallback avatar-lg" style="display:none;">${msg.author.username.substring(0, 2).toUpperCase()}</div>`
            : `<div class="avatar-fallback avatar-lg">${msg.author.username.substring(0, 2).toUpperCase()}</div>`;

        return `
            <div class="message">
                ${avatarHtml}
                <div class="message-content">
                    <div class="message-header">
                        <span class="message-author">${escapeHtml(msg.author.username)}</span>
                        <span class="message-time">${time}</span>
                    </div>
                    <div class="message-text">${escapeHtml(msg.content)}</div>
                </div>
            </div>
        `;
    }).join('');

    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Add message to chat (real-time)
function addMessageToChat(message) {
    messages.push(message);
    renderMessages();
}

// Send message
async function sendMessage() {
    if (!currentAccount || !currentChannel) return;

    const messageInput = document.getElementById('messageInput');
    const content = messageInput.value.trim();

    if (!content) return;

    try {
        const response = await fetch(`/api/accounts/${currentAccount.id}/channels/${currentChannel.id}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content })
        });

        const data = await response.json();

        if (data.success) {
            messageInput.value = '';
            messageInput.style.height = 'auto';
            // Message will be added via WebSocket broadcast
        } else {
            showToast('Error', 'Failed to send message', 'error');
        }
    } catch (error) {
        console.error('Error sending message:', error);
        showToast('Error', 'Failed to send message', 'error');
    }
}

// Clear chat
function clearChat() {
    document.getElementById('chatTitle').textContent = 'Welcome';
    document.getElementById('chatSubtitle').textContent = 'Select a conversation to start chatting';
    document.getElementById('messagesContainer').innerHTML = `
        <div class="empty-state">
            <img src="/images/chatbubble.png" alt="Chat" style="width: 48px; height: 48px;">
            <h3>No conversation selected</h3>
            <p>Choose a server or DM to view messages</p>
        </div>
    `;
    document.getElementById('messageInputContainer').style.display = 'none';
    currentChannel = null;
    messages = [];
}

// ============================================
// NOTIFICATIONS
// ============================================

// Toggle notifications panel
function toggleNotifications() {
    const panel = document.getElementById('notificationsPanel');
    panel.classList.toggle('collapsed');
}

// Add notification
function addNotification(notification) {
    notifications.unshift(notification);
    renderNotifications();
    updateNotificationCount();

    // Show toast
    const typeLabels = {
        dm: 'New DM',
        mention: 'New Mention',
        friend_request: 'Friend Request'
    };

    showToast(
        typeLabels[notification.type] || 'Notification',
        `From ${notification.sender} on ${notification.accountName}`,
        'info'
    );

    // Play sound if enabled
    if (config.ui?.soundEnabled) {
        playNotificationSound();
    }
}

// Render notifications
function renderNotifications() {
    const notificationsList = document.getElementById('notificationsList');

    if (notifications.length === 0) {
        notificationsList.innerHTML = `
            <div class="empty-state">
                <img src="/images/notifications.png" alt="No notifications" style="width: 48px; height: 48px;">
                <p>No notifications yet</p>
            </div>
        `;
        return;
    }

    notificationsList.innerHTML = notifications.map(notif => {
        const time = new Date(notif.timestamp).toLocaleTimeString();

        // Avatar HTML with fallback
        const avatarHtml = notif.senderAvatar
            ? `<img src="${notif.senderAvatar}" class="avatar" alt="${escapeHtml(notif.sender)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="avatar-fallback" style="display:none;">${notif.sender.substring(0, 2).toUpperCase()}</div>`
            : `<div class="avatar-fallback">${notif.sender.substring(0, 2).toUpperCase()}</div>`;

        // Source information (account + channel/server)
        const sourceInfo = notif.channelName
            ? `<div class="notification-source">📍 ${escapeHtml(notif.accountName)} • ${escapeHtml(notif.channelName)}</div>`
            : `<div class="notification-source">📍 ${escapeHtml(notif.accountName)}</div>`;

        let content = '';
        if (notif.type === 'dm') {
            content = `
                <div class="notification-sender">
                    ${avatarHtml}
                    <span><img src="/images/chatbubble.png" alt="DM" style="width: 16px; height: 16px; vertical-align: middle; margin-right: 4px;">${escapeHtml(notif.sender)}</span>
                </div>
                ${sourceInfo}
                <div class="notification-content">${escapeHtml(notif.content)}</div>
            `;
        } else if (notif.type === 'mention') {
            content = `
                <div class="notification-sender">
                    ${avatarHtml}
                    <span>@${escapeHtml(notif.sender)}</span>
                </div>
                ${sourceInfo}
                <div class="notification-content">${escapeHtml(notif.content)}</div>
            `;
        } else if (notif.type === 'friend_request') {
            content = `
                <div class="notification-sender">
                    ${avatarHtml}
                    <span><img src="/images/security.png" alt="Friend Request" style="width: 16px; height: 16px; vertical-align: middle; margin-right: 4px;">${escapeHtml(notif.sender)}</span>
                </div>
                ${sourceInfo}
                <div class="notification-content">Sent you a friend request</div>
            `;
        }

        return `
            <div class="notification-card" onclick="handleNotificationClick('${notif.accountId}', '${notif.channelId || ''}', '${notif.type}')">
                <div class="notification-header">
                    <span class="notification-type ${notif.type}">${notif.type.replace('_', ' ')}</span>
                    <span class="notification-time">${time}</span>
                </div>
                ${content}
            </div>
        `;
    }).join('');
}

// Handle notification click
async function handleNotificationClick(accountId, channelId, type) {
    // Switch to the account
    await selectAccount(accountId);

    // If it's a DM or mention with a channel, open it
    if (channelId && type !== 'friend_request') {
        // Switch to DMs tab
        currentNavTab = 'dms';
        document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.nav-tab')[1].classList.add('active');

        // Load DMs and select the channel
        await loadDMs();
        await selectDM(channelId);
    }

    showToast('Navigated', 'Jumped to notification', 'success');
}

// Update notification count
function updateNotificationCount() {
    document.getElementById('notificationCount').textContent = notifications.length;
}

// Clear notifications
function clearNotifications() {
    notifications = [];
    renderNotifications();
    updateNotificationCount();
    showToast('Cleared', 'All notifications cleared', 'success');
}

// Initialize notifications panel resize functionality
function initializeNotificationsResize() {
    const header = document.getElementById('notificationsHeader');
    const panel = document.getElementById('notificationsPanel');
    const toggleBtn = document.getElementById('toggleBtn');
    let isResizing = false;
    let startY = 0;
    let startHeight = 0;

    // Make entire header draggable for resizing
    header.addEventListener('mousedown', (e) => {
        // Don't start resize if clicking the toggle button
        if (e.target.closest('#toggleBtn')) {
            return;
        }

        // Only resize if panel is not collapsed
        if (!panel.classList.contains('collapsed')) {
            isResizing = true;
            startY = e.clientY;
            startHeight = panel.offsetHeight;
            document.body.style.cursor = 'ns-resize';
            e.preventDefault();
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;

        const deltaY = startY - e.clientY;
        const newHeight = Math.max(100, Math.min(600, startHeight + deltaY));
        panel.style.height = newHeight + 'px';
    });

    document.addEventListener('mouseup', () => {
        if (isResizing) {
            isResizing = false;
            document.body.style.cursor = '';
        }
    });
}

// Toggle notifications panel
function toggleNotifications(event) {
    if (event) {
        event.stopPropagation();
    }
    const panel = document.getElementById('notificationsPanel');
    panel.classList.toggle('collapsed');
}

// ============================================
// DELETED MESSAGES
// ============================================

// Current active tab
let currentNotificationTab = 'notifications';

// Switch notification tabs
function switchNotificationTab(tab) {
    currentNotificationTab = tab;

    // Update tab buttons
    document.querySelectorAll('.notification-tab').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });

    if (tab === 'notifications') {
        document.getElementById('notificationsTabContent').classList.add('active');
    } else {
        document.getElementById('deletedTabContent').classList.add('active');
    }
}

// Toggle deleted messages panel (now just toggles notifications panel)
function toggleDeletedMessages() {
    toggleNotifications();
    // Switch to deleted tab
    if (!document.getElementById('notificationsPanel').classList.contains('collapsed')) {
        switchNotificationTab('deleted');
    }
}

// Add deleted message
function addDeletedMessage(deletedMsg) {
    deletedMessages.unshift(deletedMsg);
    renderDeletedMessages();
    updateNotificationCounts();

    // Show toast
    showToast(
        'Message Deleted',
        `${deletedMsg.author.username} deleted a message`,
        'info'
    );
}

// Render deleted messages
function renderDeletedMessages() {
    const deletedMessagesList = document.getElementById('deletedMessagesList');

    if (deletedMessages.length === 0) {
        deletedMessagesList.innerHTML = `
            <div class="empty-state">
                <img src="/images/delete.png" alt="No deleted messages" style="width: 48px; height: 48px;">
                <p>No deleted messages yet</p>
            </div>
        `;
        return;
    }

    deletedMessagesList.innerHTML = deletedMessages.map(msg => {
        const time = new Date(msg.deletedAt).toLocaleString();
        const sentTime = new Date(msg.timestamp).toLocaleString();

        // Avatar HTML with fallback
        const avatarHtml = msg.author.avatar
            ? `<img src="${msg.author.avatar}" class="avatar" alt="${escapeHtml(msg.author.username)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="avatar-fallback" style="display:none;">${msg.author.username.substring(0, 2).toUpperCase()}</div>`
            : `<div class="avatar-fallback">${msg.author.username.substring(0, 2).toUpperCase()}</div>`;

        return `
            <div class="deleted-message-card">
                <div class="deleted-message-header">
                    <span class="deleted-message-type">Deleted DM</span>
                    <span class="deleted-message-time">${time}</span>
                </div>
                <div class="deleted-message-sender">
                    ${avatarHtml}
                    <span>${escapeHtml(msg.author.tag)}</span>
                </div>
                <div class="deleted-message-source">📍 ${escapeHtml(msg.accountName)} • DM with ${escapeHtml(msg.recipientTag)}</div>
                <div class="deleted-message-content">${escapeHtml(msg.content)}</div>
                <div class="deleted-message-meta">Originally sent: ${sentTime}</div>
            </div>
        `;
    }).join('');
}

// Update notification counts (combined)
function updateNotificationCounts() {
    const notifCount = notifications.length;
    const deletedCount = deletedMessages.length;
    const totalCount = notifCount + deletedCount;

    document.getElementById('notificationCount').textContent = notifCount;
    document.getElementById('deletedMessageCount').textContent = deletedCount;
    document.getElementById('totalNotificationCount').textContent = totalCount;
}

// Update old updateNotificationCount to use new function
function updateNotificationCount() {
    updateNotificationCounts();
}

// Update old updateDeletedMessageCount to use new function
function updateDeletedMessageCount() {
    updateNotificationCounts();
}

// Clear deleted messages
async function clearDeletedMessages() {
    try {
        const response = await fetch('/api/deleted-messages/clear', {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success) {
            deletedMessages = [];
            renderDeletedMessages();
            updateNotificationCounts();
            showToast('Cleared', 'All deleted messages cleared', 'success');
        } else {
            showToast('Error', 'Failed to clear deleted messages', 'error');
        }
    } catch (error) {
        console.error('Error clearing deleted messages:', error);
        showToast('Error', 'Failed to clear deleted messages', 'error');
    }
}

// Load deleted messages on startup
async function loadDeletedMessages() {
    try {
        const response = await fetch('/api/deleted-messages');
        const data = await response.json();

        if (data.success) {
            deletedMessages = data.deletedMessages;
            renderDeletedMessages();
            updateNotificationCounts();
        }
    } catch (error) {
        console.error('Error loading deleted messages:', error);
    }
}

// ============================================
// MODALS
// ============================================

// Open add account modal
function openAddAccountModal() {
    document.getElementById('addAccountModal').classList.add('active');
    document.getElementById('accountToken').value = '';
    document.getElementById('accountNickname').value = '';
    document.getElementById('addAccountError').classList.remove('active');
}

// Close add account modal
function closeAddAccountModal() {
    document.getElementById('addAccountModal').classList.remove('active');
}

// Open settings modal
function openSettings() {
    document.getElementById('settingsModal').classList.add('active');
    document.getElementById('settingsError').classList.remove('active');
}

// Close settings modal
function closeSettings() {
    document.getElementById('settingsModal').classList.remove('active');
}

// Save settings
async function saveSettings() {
    const errorDiv = document.getElementById('settingsError');

    const newConfig = {
        encryptionEnabled: true, // Always enabled
        requirePasswordOnLaunch: document.getElementById('requirePasswordOnLaunch').checked,
        notifications: {
            directMessages: document.getElementById('notifyDirectMessages').checked,
            mentions: document.getElementById('notifyMentions').checked,
            serverMessages: document.getElementById('notifyServerMessages').checked,
            friendRequests: document.getElementById('notifyFriendRequests').checked
        },
        ui: {
            theme: 'dark',
            soundEnabled: document.getElementById('soundEnabled').checked
        }
    };

    // If startup password is being enabled, hash and save it
    if (newConfig.requirePasswordOnLaunch && !config.requirePasswordOnLaunch) {
        const password = document.getElementById('newStartupPassword').value;
        if (!password) {
            errorDiv.textContent = 'Please enter a startup password';
            errorDiv.classList.add('active');
            return;
        }

        // Hash the password using CryptoJS (loaded from CDN)
        if (typeof CryptoJS === 'undefined') {
            errorDiv.textContent = 'Error: Crypto library not loaded';
            errorDiv.classList.add('active');
            return;
        }

        newConfig.startupPasswordHash = CryptoJS.SHA256(password).toString();
    } else if (!newConfig.requirePasswordOnLaunch) {
        // Remove password hash if disabling
        newConfig.startupPasswordHash = null;
    } else {
        // Keep existing hash if already enabled
        newConfig.startupPasswordHash = config.startupPasswordHash;
    }

    try {
        const response = await fetch('/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newConfig)
        });

        const data = await response.json();

        if (data.success) {
            config = data.config;
            closeSettings();
            showToast('Success', 'Settings saved successfully', 'success');

            if (newConfig.requirePasswordOnLaunch && !config.requirePasswordOnLaunch) {
                showToast('Info', 'You will need to enter this password when starting the server', 'info');
            }
        } else {
            errorDiv.textContent = data.error || 'Failed to save settings';
            errorDiv.classList.add('active');
        }
    } catch (error) {
        errorDiv.textContent = 'Error saving settings';
        errorDiv.classList.add('active');
    }
}

// ============================================
// DATA MANAGEMENT
// ============================================

// Confirm clear all data
function confirmClearAllData() {
    const confirmed = confirm(
        '⚠️ WARNING: This will permanently delete:\n\n' +
        '• All connected accounts\n' +
        '• All notifications\n' +
        '• All settings (reset to default)\n' +
        '• All encrypted tokens\n\n' +
        'This action CANNOT be undone!\n\n' +
        'Are you absolutely sure you want to continue?'
    );

    if (confirmed) {
        const doubleConfirm = confirm(
            '🚨 FINAL WARNING 🚨\n\n' +
            'This is your last chance to cancel.\n\n' +
            'Click OK to permanently delete all data.'
        );

        if (doubleConfirm) {
            clearAllData();
        }
    }
}

// Clear all data
async function clearAllData() {
    try {
        const response = await fetch('/api/clear-all-data', {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success) {
            showToast('Success', 'All data cleared successfully', 'success');
            closeSettings();

            // Reload page after 1 second
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } else {
            showToast('Error', data.error || 'Failed to clear data', 'error');
        }
    } catch (error) {
        console.error('Error clearing data:', error);
        showToast('Error', 'Failed to clear data', 'error');
    }
}

// ============================================
// UTILITIES
// ============================================

// Show toast notification
function showToast(title, message, type = 'info') {
    const toastContainer = document.getElementById('toastContainer');

    const icons = {
        success: '✅',
        error: '❌',
        info: 'ℹ️'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <div class="toast-icon">${icons[type]}</div>
        <div class="toast-content">
            <div class="toast-title">${escapeHtml(title)}</div>
            <div class="toast-message">${escapeHtml(message)}</div>
        </div>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Play notification sound
function playNotificationSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.value = 800;
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
        console.error('Error playing sound:', error);
    }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Close modals when clicking outside
window.onclick = function (event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
}

// Handle Enter key in password input
document.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const passwordModal = document.getElementById('passwordModal');
        if (passwordModal.classList.contains('active')) {
            submitEncryptionPassword();
        }
    }
});
