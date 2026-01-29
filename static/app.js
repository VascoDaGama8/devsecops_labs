let authToken = null;
let currentUser = null;
let currentChat = null;
let allListings = [];
let myListings = [];
let allMessages = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    showLoading(true);
    
    await autoLogin();
    
    updateUserInfo();
    
    initializeRouter();
    
    handleRoute();
    
    setupEventListeners();
    
    showLoading(false);
}


async function autoLogin() {
    const userLoggedOut = localStorage.getItem('userLoggedOut');
    if (userLoggedOut === 'true') {
        return;
    }
    
    const savedToken = localStorage.getItem('authToken');
    const savedUser = localStorage.getItem('currentUser');
    
    if (savedToken && savedUser) {
        try {
            const response = await fetch('/auth/me', {
                headers: { 'Authorization': `Bearer ${savedToken}` }
            });
            
            if (response.ok) {
                authToken = savedToken;
                currentUser = JSON.parse(savedUser);
                updateUserInfo();
                return;
            } else {
                localStorage.removeItem('authToken');
                localStorage.removeItem('currentUser');
            }
        } catch (error) {
            console.error('Token verification failed:', error);
            localStorage.removeItem('authToken');
            localStorage.removeItem('currentUser');
        }
    }
    
}

function updateNavMenu() {
    const createMenuItem = document.querySelector('.nav-link[data-route="create"]');
    const myListingsMenuItem = document.querySelector('.nav-link[data-route="my-listings"]');
    const messagesMenuItem = document.querySelector('.nav-link[data-route="messages"]');
    
    if (!currentUser) {
        if (createMenuItem) createMenuItem.parentElement.style.display = 'none';
        if (myListingsMenuItem) myListingsMenuItem.parentElement.style.display = 'none';
        if (messagesMenuItem) messagesMenuItem.parentElement.style.display = 'none';
    } else {
        if (createMenuItem) createMenuItem.parentElement.style.display = '';
        if (myListingsMenuItem) myListingsMenuItem.parentElement.style.display = '';
        if (messagesMenuItem) messagesMenuItem.parentElement.style.display = '';
    }
}

function updateUserInfo() {
    const userInfo = document.getElementById('userInfo');
    const userAvatar = document.getElementById('userAvatar');
    const userName = document.getElementById('userName');
    const userRole = document.getElementById('userRole');
    
    if (!currentUser) {
        if (userInfo) userInfo.classList.add('hidden');
        
        let loginSection = document.getElementById('loginSection');
        if (!loginSection) {
            loginSection = document.createElement('div');
            loginSection.id = 'loginSection';
            loginSection.className = 'user-info';
            loginSection.innerHTML = `
                <button id="loginBtn" class="btn btn-primary btn-sm" onclick="showLoginModal()">
                    <i class="fas fa-sign-in-alt"></i> Войти
                </button>
            `;
            document.querySelector('.topbar-right').appendChild(loginSection);
        }
        loginSection.classList.remove('hidden');
        updateNavMenu();
        return;
    }
    
    const loginSection = document.getElementById('loginSection');
    if (loginSection) loginSection.classList.add('hidden');
    
    if (userInfo) userInfo.classList.remove('hidden');
    if (userAvatar) userAvatar.textContent = currentUser.username[0].toUpperCase();
    if (userName) userName.textContent = currentUser.username;
    
    if (userRole) {
        if (currentUser.is_admin) {
            userRole.innerHTML = '<span class="admin-badge">Admin</span>';
        } else {
            userRole.textContent = 'Пользователь';
        }
    }
    
    updateNavMenu();
    
    if (!document.getElementById('logoutBtn')) {
        const logoutBtn = document.createElement('button');
        logoutBtn.id = 'logoutBtn';
        logoutBtn.className = 'btn btn-sm btn-secondary logout-btn';
        logoutBtn.innerHTML = '<i class="fas fa-sign-out-alt"></i> Выйти';
        logoutBtn.onclick = logout;
        
        const userInfo = document.getElementById('userInfo');
        if (userInfo) {
            userInfo.appendChild(logoutBtn);
        }
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    localStorage.setItem('userLoggedOut', 'true');
    
    authToken = null;
    currentUser = null;
    allListings = [];
    myListings = [];
    allMessages = [];
    
    window.location.reload();
}

function showLoginModal() {
    showModal('loginModal');
}

async function handleLogin(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    const username = formData.get('username');
    const password = formData.get('password');
    
    if (!username || !password) {
        showToast('Заполните все поля!', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        const response = await fetch('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        if (response.ok) {
            const data = await response.json();
            authToken = data.access_token;
            currentUser = data.user;
            
            localStorage.removeItem('userLoggedOut');
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateUserInfo();
            closeModal('loginModal');
            showToast(`Добро пожаловать, ${currentUser.username}!`, 'success');
            
            handleRoute();
        } else {
            const error = await response.json();
            showToast(error.detail || 'Ошибка входа', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('Ошибка соединения', 'error');
    } finally {
        showLoading(false);
    }
}

async function manualLogin() {
    showLoginModal();
}


const routes = {
    '/listings': renderListingsPage,
    '/my-listings': renderMyListingsPage,
    '/create': renderCreatePage,
    '/messages': renderMessagesPage,
    '/user': renderUserListingsPage
};

function initializeRouter() {
    window.addEventListener('popstate', handleRoute);
    
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-route]');
        if (link) {
            e.preventDefault();
            const route = link.getAttribute('data-route');
            navigateTo('/' + route);
        }
    });
}

function navigateTo(path) {
    if ((path === '/create' || path === '/my-listings' || path === '/messages') && !currentUser) {
        showToast('Необходимо авторизоваться', 'error');
        history.pushState(null, '', '/listings');
        handleRoute();
        return;
    }
    
    history.pushState(null, '', path);
    handleRoute();
}

function handleRoute() {
    const path = window.location.pathname;
    const route = routes[path] || routes['/listings'];
    
    updateActiveNavigation(path);
    
    route();
}

function updateActiveNavigation(path) {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    const activeLink = document.querySelector(`[data-route="${path.substring(1)}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
}


function setupEventListeners() {
    const createForm = document.getElementById('createForm');
    if (createForm) {
        createForm.addEventListener('submit', handleCreateListing);
    }
    
    const messageForm = document.getElementById('messageForm');
    if (messageForm) {
        messageForm.addEventListener('submit', handleSendMessage);
    }
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.add('hidden');
        }
    });
}


async function renderListingsPage() {
    showLoading(true);
    
    try {
        const response = await fetch('/ads/?size=1000');
        const data = await response.json();
        allListings = data.items || [];
        
        const visibleListings = allListings.filter(listing => !listing.hidden);
        
        const content = `
            <div class="page-header">
                <h1 class="page-title">Все объявления</h1>
                <div class="page-actions">
                    <button class="btn btn-secondary" onclick="showFilterModal()" style="margin-right: 10px;">
                        <i class="fas fa-filter"></i>
                        Фильтры
                    </button>
                    <button class="btn btn-primary" onclick="showModal('createModal')">
                        <i class="fas fa-plus"></i>
                        Создать объявление
                    </button>
                </div>
            </div>
            <div class="listings-grid" id="listingsGrid">
                ${visibleListings.map(listing => renderListingCard(listing)).join('')}
            </div>
            ${visibleListings.length === 0 ? '<div class="empty-state"><p>Объявлений пока нет</p></div>' : ''}
        `;
        
        document.getElementById('page-content').innerHTML = content;
    } catch (error) {
        console.error('Error loading listings:', error);
        showToast('Ошибка загрузки объявлений', 'error');
    }
    
    showLoading(false);
}

async function renderMyListingsPage() {
    showLoading(true);
    
    try {
        const response = await fetch('/ads/my', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();
        myListings = data.items || [];
        
        const content = `
            <div class="page-header">
                <h1 class="page-title">Мои объявления</h1>
                <div class="page-actions">
                    <button class="btn btn-primary" onclick="showModal('createModal')">
                        <i class="fas fa-plus"></i>
                        Создать объявление
                    </button>
                </div>
            </div>
            <div class="listings-grid" id="myListingsGrid">
                ${myListings.map(listing => renderListingCard(listing, true)).join('')}
            </div>
            ${myListings.length === 0 ? '<div class="empty-state"><p>У вас пока нет объявлений</p></div>' : ''}
        `;
        
        document.getElementById('page-content').innerHTML = content;
    } catch (error) {
        console.error('Error loading my listings:', error);
        showToast('Ошибка загрузки моих объявлений', 'error');
    }
    
    showLoading(false);
}

async function renderUserListingsPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const userId = urlParams.get('id');
    
    if (!userId) {
        showToast('Пользователь не указан', 'error');
        navigateTo('/listings');
        return;
    }
    
    showLoading(true);
    
    try {
        const response = await fetch(`/ads/user/${userId}`);
        const data = await response.json();
        const userListings = data.items || [];
        
        const visibleListings = userListings.filter(listing => !listing.hidden);
        
        const content = `
            <div class="page-header">
                <h1 class="page-title">Объявления пользователя #${userId}</h1>
                <div class="page-actions">
                    <button class="btn btn-secondary" onclick="navigateTo('/listings')">
                        <i class="fas fa-arrow-left"></i>
                        Назад
                    </button>
                </div>
            </div>
            <div class="listings-grid" id="userListingsGrid">
                ${visibleListings.map(listing => renderListingCard(listing, false)).join('')}
            </div>
            ${visibleListings.length === 0 ? '<div class="empty-state"><p>У этого пользователя нет объявлений</p></div>' : ''}
        `;
        
        document.getElementById('page-content').innerHTML = content;
    } catch (error) {
        console.error('Error loading user listings:', error);
        showToast('Ошибка загрузки объявлений пользователя', 'error');
    }
    
    showLoading(false);
}

function viewUserListings(userId) {
    navigateTo(`/user?id=${userId}`);
}

function renderCreatePage() {
    const content = `
        <div class="page-header">
            <h1 class="page-title">Создать объявление</h1>
        </div>
        <div class="card" style="max-width: 600px; margin: 0 auto;">
            <div class="card-body">
                <form id="mainCreateForm">
                    <div class="form-group">
                        <label for="mainTitle">Название *</label>
                        <input type="text" id="mainTitle" name="title" required>
                    </div>
                    <div class="form-group">
                        <label for="mainDescription">Описание</label>
                        <textarea id="mainDescription" name="description" rows="4"></textarea>
                    </div>
                    <div class="form-group">
                        <label for="mainPrice">Цена *</label>
                        <input type="number" id="mainPrice" name="price" min="0" step="0.01" required>
                    </div>
                    <div class="form-group">
                        <label for="mainPhoto">Фото</label>
                        <input type="file" id="mainPhoto" name="photo" accept="image/*">
                    </div>
                    <div class="page-actions">
                        <button type="button" class="btn btn-secondary" onclick="navigateTo('/listings')">Отмена</button>
                        <button type="submit" class="btn btn-primary">Создать объявление</button>
                    </div>
                </form>
            </div>
        </div>
    `;
    
    document.getElementById('page-content').innerHTML = content;
    
    const mainCreateForm = document.getElementById('mainCreateForm');
    if (mainCreateForm) {
        mainCreateForm.addEventListener('submit', handleCreateListing);
    }
}

async function renderMessagesPage() {
    showLoading(true);
    
    if (!currentUser || !authToken) {
        const content = `
            <div class="page-header">
                <h1 class="page-title">Сообщения</h1>
            </div>
            <div class="login-required">
                <div class="login-required-content">
                    <i class="fas fa-lock" style="font-size: 64px; margin-bottom: 24px; opacity: 0.5; color: var(--text-muted);"></i>
                    <h2>Необходима авторизация</h2>
                    <p>Для просмотра сообщений необходимо войти в систему</p>
                    <button class="btn btn-primary" onclick="showLoginModal()">
                        <i class="fas fa-sign-in-alt"></i>
                        Войти
                    </button>
                </div>
            </div>
        `;
        document.getElementById('page-content').innerHTML = content;
        showLoading(false);
        return;
    }
    
    try {
        const listingsResponse = await fetch('/ads/');
        const listingsData = await listingsResponse.json();
        allListings = listingsData.items || [];
        
        const response = await fetch('/messages/my', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();
        allMessages = data || [];
        
        const chats = groupMessagesByListing(allMessages);
        
        const content = `
            <div class="page-header">
                <h1 class="page-title">Сообщения</h1>
            </div>
            <div class="messenger-container">
                <div class="chats-sidebar">
                    <div class="chats-header">Диалоги</div>
                    <div class="chats-list" id="chatsList">
                        ${chats.length > 0 ? chats.map(chat => renderChatItem(chat)).join('') : 
                          '<div class="empty-state" style="padding: 20px; text-align: center; color: var(--text-muted);">Нет диалогов</div>'}
                    </div>
                </div>
                <div class="chat-main" id="chatMain">
                    <div class="empty-state">
                        <i class="fas fa-comments" style="font-size: 64px; margin-bottom: 16px; opacity: 0.5;"></i>
                        <p>Выберите диалог для начала общения</p>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('page-content').innerHTML = content;
        
        setupChatHandlers(chats);
        
    } catch (error) {
        console.error('Error loading messages:', error);
        showToast('Ошибка загрузки сообщений', 'error');
    }
    
    showLoading(false);
}


function renderListingCard(listing, isOwner = false) {
    const imageUrl = listing.photo_path ? `/ads/attachments/${listing.photo_path}` : null;
    const createdDate = new Date(listing.created_at).toLocaleDateString('ru-RU');
    const isHidden = listing.hidden;
    
    const actualIsOwner = isOwner || (currentUser && currentUser.id === listing.user_id);
    
    return `
        <div class="listing-card ${isHidden ? 'hidden-listing' : ''}">
            ${isHidden ? '<div class="hidden-badge">Скрыто</div>' : ''}
            <div class="listing-image">
                ${imageUrl ? 
                    `<img src="${imageUrl}" alt="${listing.title}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                     <div class="placeholder" style="display: none;"><i class="fas fa-image"></i></div>` :
                    `<div class="placeholder"><i class="fas fa-image"></i></div>`
                }
            </div>
            <div class="listing-content">
                <h3 class="listing-title">${escapeHtml(listing.title)}</h3>
                ${listing.description ? `<p class="listing-description">${escapeHtml(listing.description)}</p>` : ''}
                <div class="listing-price">${listing.price} ₽</div>
                <div class="listing-meta">
                    <span>Создано: ${createdDate}</span>
                    ${!actualIsOwner ? 
                        `<button class="btn-icon" onclick="viewUserListings(${listing.user_id})" title="Объявления продавца">
                            <i class="fas fa-user"></i>
                        </button>` : 
                        ''
                    }
                </div>
                <div class="listing-actions">
                    ${actualIsOwner ? 
                        `<div class="owner-actions">
                            ${!isHidden ? 
                                `<button class="btn btn-warning btn-sm" onclick="hideListing(${listing.id})">
                                    <i class="fas fa-eye-slash"></i>
                                    Скрыть
                                </button>` :
                                `<button class="btn btn-success btn-sm" onclick="showListing(${listing.id})">
                                    <i class="fas fa-eye"></i>
                                    Показать
                                </button>`
                            }
                            <span class="text-muted ms-2">Ваше объявление</span>
                        </div>` :
                        currentUser ? 
                        `<button class="btn btn-primary btn-sm" onclick="openMessageModal(${listing.user_id}, ${listing.id})">
                            <i class="fas fa-envelope"></i>
                            Написать
                        </button>` :
                        `<div class="listing-info">
                            <span class="text-muted">Авторизуйтесь для связи с продавцом</span>
                        </div>`
                    }
                </div>
            </div>
        </div>
    `;
}

async function handleCreateListing(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    showLoading(true);
    
    try {
        const response = await fetch('/ads/create', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });
        
        if (response.ok) {
            showToast('Объявление создано успешно!', 'success');
            form.reset();
            
            const modal = document.getElementById('createModal');
            if (modal) modal.classList.add('hidden');
            
            if (window.location.pathname === '/create') {
                navigateTo('/listings');
            } else {
                handleRoute();
            }
        } else {
            const error = await response.json();
            throw new Error(error.detail || 'Ошибка создания объявления');
        }
    } catch (error) {
        console.error('Error creating listing:', error);
        showToast(error.message, 'error');
    }
    
    showLoading(false);
}

async function hideListing(listingId) {
    try {
        const response = await fetch(`/ads/${listingId}/hide`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            showToast('Объявление скрыто', 'success');
            handleRoute();
        } else {
            throw new Error('Ошибка скрытия объявления');
        }
    } catch (error) {
        console.error('Error hiding listing:', error);
        showToast(error.message, 'error');
    }
}

async function showListing(listingId) {
    try {
        const response = await fetch(`/ads/${listingId}/show`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        if (response.ok) {
            showToast('Объявление показано', 'success');
            handleRoute();
        } else {
            throw new Error('Ошибка показа объявления');
        }
    } catch (error) {
        console.error('Error showing listing:', error);
        showToast(error.message, 'error');
    }
}



function groupMessagesByListing(messages) {
    if (!currentUser) return [];
    
    const groups = {};
    
    const userMessages = messages.filter(message => 
        message.from_user_id === currentUser.id || message.to_user_id === currentUser.id
    );
    
    userMessages.forEach(message => {
        const key = message.listing_id;
        if (!groups[key]) {
            const otherUserId = message.from_user_id === currentUser.id 
                ? message.to_user_id 
                : message.from_user_id;
            
            groups[key] = {
                listing_id: message.listing_id,
                other_user_id: otherUserId,
                messages: [],
                lastMessage: null
            };
        }
        groups[key].messages.push(message);
        
        if (!groups[key].lastMessage || 
            new Date(message.created_at) > new Date(groups[key].lastMessage.created_at)) {
            groups[key].lastMessage = message;
        }
    });
    
    return Object.values(groups).sort((a, b) => 
        new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at)
    );
}

function renderChatItem(chat) {
    const listing = allListings.find(l => l.id === chat.listing_id) || 
                   myListings.find(l => l.id === chat.listing_id);
    const listingTitle = listing ? listing.title : `Объявление #${chat.listing_id}`;
    
    const otherUserName = chat.other_user_id ? `User #${chat.other_user_id}` : 'Неизвестный пользователь';
    
    const lastMessageText = chat.lastMessage ? 
        (chat.lastMessage.body_text.length > 40 ? 
         chat.lastMessage.body_text.substring(0, 40) + '...' : 
         chat.lastMessage.body_text) : 
        'Нет сообщений';
    
    const isLastMessageOwn = chat.lastMessage && currentUser && 
                            chat.lastMessage.from_user_id === currentUser.id;
    const messagePreview = isLastMessageOwn ? `Вы: ${lastMessageText}` : lastMessageText;
    
    return `
        <div class="chat-item" data-listing-id="${chat.listing_id}">
            <div class="chat-title">${escapeHtml(listingTitle)}</div>
            <div class="chat-user">${escapeHtml(otherUserName)}</div>
            <div class="chat-preview">${escapeHtml(messagePreview)}</div>
        </div>
    `;
}

function setupChatHandlers(chats) {
    const chatItems = document.querySelectorAll('.chat-item');
    chatItems.forEach(item => {
        item.addEventListener('click', () => {
            const listingId = parseInt(item.dataset.listingId);
            const chat = chats.find(c => c.listing_id === listingId);
            if (chat) {
                openChat(chat);
                
                chatItems.forEach(ci => ci.classList.remove('active'));
                item.classList.add('active');
            }
        });
    });
}

function openChat(chat) {
    const listing = allListings.find(l => l.id === chat.listing_id) || 
                   myListings.find(l => l.id === chat.listing_id);
    const listingTitle = listing ? listing.title : `Объявление #${chat.listing_id}`;
    
    currentChat = chat;
    
    const chatMain = document.getElementById('chatMain');
    chatMain.innerHTML = `
        <div class="chat-header">
            <h3>${escapeHtml(listingTitle)}</h3>
            <div class="chat-actions">
                <button class="btn btn-sm btn-secondary" onclick="refreshChat()">
                    <i class="fas fa-sync-alt"></i>
                </button>
            </div>
        </div>
        <div class="chat-messages" id="chatMessages">
            ${chat.messages.map(message => renderMessage(message)).join('')}
        </div>
        <div class="chat-input">
            <textarea 
                id="chatInputField" 
                class="chat-input-field" 
                placeholder="Напишите сообщение..."
                rows="1"
                onkeydown="handleChatInputKeydown(event)"
            ></textarea>
            <label for="chatFileInput" class="btn btn-sm btn-secondary" style="margin: 0; padding: 8px 12px; cursor: pointer;">
                <i class="fas fa-paperclip"></i>
            </label>
            <input type="file" id="chatFileInput" style="display: none;" onchange="handleFileSelect(event)">
            <button class="chat-send-btn" onclick="sendChatMessage()" id="chatSendBtn" disabled>
                <i class="fas fa-paper-plane"></i>
            </button>
        </div>
    `;
    
    const messagesContainer = document.getElementById('chatMessages');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    const inputField = document.getElementById('chatInputField');
    inputField.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
        
        const sendBtn = document.getElementById('chatSendBtn');
        sendBtn.disabled = !this.value.trim();
    });
}

function handleChatInputKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendChatMessage();
    }
}

let selectedFile = null;

function handleFileSelect(event) {
    selectedFile = event.target.files[0];
    const inputField = document.getElementById('chatInputField');
    if (selectedFile) {
        inputField.placeholder = `Файл выбран: ${selectedFile.name}`;
    } else {
        inputField.placeholder = 'Напишите сообщение...';
    }
}

async function sendChatMessage() {
    const inputField = document.getElementById('chatInputField');
    const messageText = inputField.value.trim();
    
    if (!messageText && !selectedFile) return;
    if (!currentChat) return;
    
    const sendBtn = document.getElementById('chatSendBtn');
    sendBtn.disabled = true;
    
    try {
        const formData = new FormData();
        formData.append('to_user_id', currentChat.other_user_id || 1);
        formData.append('listing_id', currentChat.listing_id);
        formData.append('body_text', messageText || ' ');
        
        if (selectedFile) {
            formData.append('attachment', selectedFile);
        }
        
        const response = await fetch('/messages/send', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });
        
        if (response.ok) {
            inputField.value = '';
            inputField.style.height = 'auto';
            inputField.placeholder = 'Напишите сообщение...';
            selectedFile = null;
            document.getElementById('chatFileInput').value = '';
            
            await refreshChat();
        } else {
            showToast('Ошибка отправки сообщения', 'error');
        }
    } catch (error) {
        console.error('Error sending message:', error);
        showToast('Ошибка отправки сообщения', 'error');
    } finally {
        sendBtn.disabled = false;
    }
}

async function refreshChat() {
    if (!currentChat) return;
    
    try {
        const response = await fetch('/messages/my', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();
        allMessages = data || [];
        
        const chats = groupMessagesByListing(allMessages);
        const updatedChat = chats.find(c => c.listing_id === currentChat.listing_id);
        
        if (updatedChat) {
            currentChat = updatedChat;
            
            const messagesContainer = document.getElementById('chatMessages');
            messagesContainer.innerHTML = currentChat.messages.map(message => renderMessage(message)).join('');
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    } catch (error) {
        console.error('Error refreshing chat:', error);
    }
}

function renderMessage(message) {
    const isOwn = currentUser && message.from_user_id === currentUser.id;
    const messageDate = new Date(message.created_at).toLocaleString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit'
    });
    
    return `
        <div class="message ${isOwn ? 'own' : ''}">
            <div class="message-bubble">
                <div class="message-text">${escapeHtml(message.body_text)}</div>
                ${message.attachment_path ? 
                    `<div class="message-attachment">
                        <a href="/ads/attachments/${message.attachment_path}" target="_blank">
                            <i class="fas fa-paperclip"></i> ${message.attachment_path}
                        </a>
                    </div>` : ''
                }
            </div>
            <div class="message-meta">
                <span>${messageDate}</span>
                ${isOwn ? '<span>Вы</span>' : `<span>User #${message.from_user_id}</span>`}
            </div>
        </div>
    `;
}

function openMessageModal(toUserId, listingId) {
    document.getElementById('messageToUserId').value = toUserId;
    document.getElementById('messageListingId').value = listingId;
    showModal('messageModal');
}

async function handleSendMessage(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    showLoading(true);
    
    try {
        const response = await fetch('/messages/send', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` },
            body: formData
        });
        
        if (response.ok) {
            showToast('Сообщение отправлено!', 'success');
            form.reset();
            closeModal('messageModal');
            
            if (window.location.pathname === '/messages') {
                setTimeout(() => {
                    renderMessagesPage();
                }, 500);
            }
        } else {
            const error = await response.json();
            throw new Error(error.detail || 'Ошибка отправки сообщения');
        }
    } catch (error) {
        console.error('Error sending message:', error);
        showToast(error.message, 'error');
    }
    
    showLoading(false);
}


function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => modal.classList.add('show'), 10);
        
        document.body.style.overflow = 'hidden';
        
        modal.onclick = (e) => {
            if (e.target === modal) {
                closeModal(modalId);
            }
        };
        
        const escapeHandler = (e) => {
            if (e.key === 'Escape') {
                closeModal(modalId);
                document.removeEventListener('keydown', escapeHandler);
            }
        };
        document.addEventListener('keydown', escapeHandler);
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
        }, 200);
        
        if (modalId === 'createModal') {
            document.getElementById('createForm').reset();
        }
        if (modalId === 'messageModal') {
            document.getElementById('messageForm').reset();
        }
        if (modalId === 'loginModal') {
            document.getElementById('loginForm').reset();
        }
    }
}

function showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
        if (show) {
            loading.classList.remove('hidden');
        } else {
            loading.classList.add('hidden');
        }
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            container.removeChild(toast);
        }, 300);
    }, 4000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showFilterModal() {
    const modalHTML = `
        <div id="filterModal" class="modal">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Фильтры объявлений</h2>
                    <button class="modal-close" onclick="closeModal('filterModal')" title="Закрыть">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <form id="filterForm" onsubmit="applyFilters(event)">
                        <div class="form-group">
                            <label for="filterPriceMin">
                                <i class="fas fa-ruble-sign"></i>
                                Цена от
                            </label>
                            <input type="number" id="filterPriceMin" name="price_min" min="0" step="0.01" placeholder="Минимальная цена">
                        </div>
                        <div class="form-group">
                            <label for="filterPriceMax">
                                <i class="fas fa-ruble-sign"></i>
                                Цена до
                            </label>
                            <input type="number" id="filterPriceMax" name="price_max" min="0" step="0.01" placeholder="Максимальная цена">
                        </div>
                        <div class="form-group">
                            <label for="filterTitle">
                                <i class="fas fa-search"></i>
                                Поиск в названии
                            </label>
                            <input type="text" id="filterTitle" name="title" placeholder="Введите текст для поиска">
                        </div>
                        <div class="form-group">
                            <label for="filterUserId">
                                <i class="fas fa-user"></i>
                                ID пользователя
                            </label>
                            <input type="number" id="filterUserId" name="user_id" min="1" placeholder="Введите ID пользователя">
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" onclick="closeModal('filterModal')">
                                <i class="fas fa-times"></i>
                                Отмена
                            </button>
                            <button type="button" class="btn btn-secondary" onclick="resetFilters()">
                                <i class="fas fa-redo"></i>
                                Сбросить
                            </button>
                            <button type="submit" class="btn btn-primary">
                                <i class="fas fa-check"></i>
                                Применить
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;
    
    const existingModal = document.getElementById('filterModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    showModal('filterModal');
}

async function applyFilters(e) {
    e.preventDefault();
    showLoading(true);
    
    const form = e.target;
    const formData = new FormData(form);
    
    const filters = {};
    
    if (formData.get('price_min')) filters.price_min = formData.get('price_min');
    if (formData.get('price_max')) filters.price_max = formData.get('price_max');
    if (formData.get('title')) filters.title = formData.get('title');
    if (formData.get('user_id')) filters.user_id = formData.get('user_id');
    
    if (Object.keys(filters).length === 0) {
        showToast('Выберите хотя бы один фильтр', 'warning');
        showLoading(false);
        return;
    }
    
    try {
        const response = await fetch('/ads/filter', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(filters)
        });
        
        if (response.ok) {
            const data = await response.json();
            displayFilteredResults(data.items || []);
            closeModal('filterModal');
            showToast(`Найдено объявлений: ${data.total}`, 'success');
        } else {
            const error = await response.json();
            showToast(error.detail || 'Ошибка применения фильтров', 'error');
        }
    } catch (error) {
        console.error('Filter error:', error);
        showToast('Ошибка соединения', 'error');
    }
    
    showLoading(false);
}

function displayFilteredResults(items) {
    const content = `
        <div class="page-header">
            <h1 class="page-title">Результаты фильтрации</h1>
            <div class="page-actions">
                <button class="btn btn-secondary" onclick="renderListingsPage()">
                    <i class="fas fa-times"></i>
                    Сбросить фильтры
                </button>
                <button class="btn btn-secondary" onclick="showFilterModal()" style="margin-left: 10px;">
                    <i class="fas fa-filter"></i>
                    Изменить фильтры
                </button>
            </div>
        </div>
        <div class="listings-grid">
            ${items.map(item => renderListingCard(item)).join('')}
        </div>
        ${items.length === 0 ? '<div class="empty-state"><p>Ничего не найдено</p></div>' : ''}
    `;
    
    document.getElementById('page-content').innerHTML = content;
}

function resetFilters() {
    document.getElementById('filterForm').reset();
    closeModal('filterModal');
    renderListingsPage();
}

window.showModal = showModal;
window.closeModal = closeModal;
window.openMessageModal = openMessageModal;
window.hideListing = hideListing;
window.showListing = showListing;
window.navigateTo = navigateTo;
window.logout = logout;
window.manualLogin = manualLogin;
window.showLoginModal = showLoginModal;
window.showFilterModal = showFilterModal;
window.applyFilters = applyFilters;
window.resetFilters = resetFilters;
window.handleChatInputKeydown = handleChatInputKeydown;
window.handleFileSelect = handleFileSelect;
window.sendChatMessage = sendChatMessage;
window.refreshChat = refreshChat;