/**
 * Profile Management System for Animal Marketplace
 */

class ProfileManager {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('currentUser')) || this.createGuestUser();
        this.animals = JSON.parse(localStorage.getItem('animals')) || [];
        this.orders = JSON.parse(localStorage.getItem('orders')) || [];
        this.watchlist = JSON.parse(localStorage.getItem('watchlist')) || [];
        this.currentOrderToCancel = null;
        this.currentFilter = 'all';
        this.initialize();
    }
    
    createGuestUser() {
        return {
            id: 'guest_' + Date.now(),
            name: 'Guest User',
            email: 'guest@example.com',
            phone: '',
            location: '',
            bio: '',
            avatar: 'https://ui-avatars.com/api/?name=Guest+User&background=667eea&color=fff',
            joinDate: new Date().toISOString().split('T')[0],
            rating: 0
        };
    }
    
    initialize() {
        this.loadProfileData();
        this.setupEventListeners();
        this.loadListings();
        this.loadWatchlist();
        this.loadOrders();
        this.updateStats();
    }
    
    loadProfileData() {
        // Update avatar
        const profileAvatar = document.getElementById('profileAvatar');
        if (profileAvatar) {
            profileAvatar.src = this.currentUser.avatar || 
                'https://ui-avatars.com/api/?name=' + encodeURIComponent(this.currentUser.name) + '&background=667eea&color=fff';
        }
        
        // Update user info
        document.getElementById('userName')?.textContent = this.currentUser.name;
        document.getElementById('userLocation')?.textContent = this.currentUser.location || 'Not specified';
        
        // Update form fields
        const updateField = (id, value) => {
            const element = document.getElementById(id);
            if (element) element.value = value || '';
        };
        
        updateField('fullName', this.currentUser.name);
        updateField('email', this.currentUser.email);
        updateField('phone', this.currentUser.phone);
        updateField('dob', this.currentUser.dob);
        updateField('city', this.currentUser.city);
        updateField('state', this.currentUser.state);
        updateField('address', this.currentUser.address);
        updateField('bio', this.currentUser.bio);
        
        // Update avatar upload
        const avatarInput = document.getElementById('avatarInput');
        if (avatarInput) {
            avatarInput.addEventListener('change', (e) => {
                this.handleAvatarUpload(e);
            });
        }
    }
    
    handleAvatarUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (file.size > 2 * 1024 * 1024) {
            this.showNotification('Image size should be less than 2MB', 'warning');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (e) => {
            this.currentUser.avatar = e.target.result;
            document.getElementById('profileAvatar').src = e.target.result;
            this.saveUserData();
            this.showNotification('Profile picture updated successfully', 'success');
        };
        reader.readAsDataURL(file);
    }
    
    loadListings() {
        const container = document.getElementById('listingsContainer');
        if (!container) return;
        
        // Get user's listings
        const userListings = this.animals.filter(animal => 
            animal.sellerId === this.currentUser.id
        );
        
        if (userListings.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-list fa-3x text-muted mb-3"></i>
                    <h5>No listings yet</h5>
                    <p class="text-muted">Start by listing your first animal for adoption</p>
                    <a href="sell.html" class="btn btn-primary">List Animal</a>
                </div>
            `;
            return;
        }
        
        let html = '';
        userListings.forEach(listing => {
            const statusClass = listing.sold ? 'status-sold' : 'status-available';
            const statusText = listing.sold ? 'Sold' : 'Available';
            
            html += `
                <div class="listing-item">
                    <div class="row align-items-center">
                        <div class="col-md-3">
                            <img src="${listing.image}" alt="${listing.name}" 
                                 class="img-fluid rounded" style="height: 100px; object-fit: cover;">
                        </div>
                        <div class="col-md-6">
                            <h6 class="mb-1">${listing.name}</h6>
                            <p class="text-muted small mb-2">${listing.breed} • ${listing.age}</p>
                            <span class="listing-status ${statusClass}">${statusText}</span>
                        </div>
                        <div class="col-md-3 text-end">
                            <h5 class="text-primary mb-2">₹${listing.price.toLocaleString('en-IN')}</h5>
                            <button class="btn btn-sm btn-outline-primary" 
                                    onclick="profileManager.editListing('${listing.id}')">
                                <i class="fas fa-edit me-1"></i> Edit
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    loadOrders() {
        const container = document.getElementById('ordersContainer');
        if (!container) return;
        
        // Get user's orders
        const userOrders = this.orders.filter(order => 
            order.buyerId === this.currentUser.id
        );
        
        // Filter orders by status
        let filteredOrders = userOrders;
        if (this.currentFilter !== 'all') {
            filteredOrders = userOrders.filter(order => 
                order.status.toLowerCase() === this.currentFilter
            );
        }
        
        // Sort orders by date (newest first)
        filteredOrders.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // Update count
        const totalOrders = userOrders.length;
        document.getElementById('ordersCount')?.textContent = `${filteredOrders.length} orders`;
        document.getElementById('ordersBadge')?.textContent = totalOrders;
        document.getElementById('totalOrders')?.textContent = totalOrders;
        
        if (filteredOrders.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-shopping-bag fa-3x text-muted mb-3"></i>
                    <h5>No orders found</h5>
                    <p class="text-muted">${this.currentFilter === 'all' ? 'Your purchase history will appear here' : 'No ' + this.currentFilter + ' orders'}</p>
                    ${this.currentFilter === 'all' ? '<a href="marketplace.html" class="btn btn-primary">Browse Animals</a>' : ''}
                </div>
            `;
            return;
        }
        
        let html = '';
        filteredOrders.forEach(order => {
            const statusClass = `status-${order.status.toLowerCase()}`;
            const canCancel = order.status === 'pending';
            
            html += `
                <div class="order-card">
                    <div class="order-header">
                        <div>
                            <h6 class="mb-1">Order #${order.orderId}</h6>
                            <p class="text-muted small mb-0">
                                <i class="fas fa-calendar me-1"></i> ${order.date}
                            </p>
                        </div>
                        <div class="text-end">
                            <span class="listing-status ${statusClass}">
                                ${order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                            </span>
                            <p class="text-muted small mb-0 mt-1">
                                ${order.paymentMethod || 'Cash on Delivery'}
                            </p>
                        </div>
                    </div>
                    
                    <div class="order-items">
                        ${order.items.map(item => `
                            <div class="order-item">
                                <img src="${item.image}" alt="${item.name}" class="order-item-image">
                                <div class="flex-grow-1">
                                    <h6 class="mb-1">${item.name}</h6>
                                    <p class="text-muted small mb-2">${item.breed} • ${item.age}</p>
                                    <div class="d-flex justify-content-between">
                                        <span>Quantity: ${item.quantity || 1}</span>
                                        <span class="text-primary fw-bold">₹${(item.price * (item.quantity || 1)).toLocaleString('en-IN')}</span>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    
                    <div class="order-total">
                        <h5>Total: ₹${order.total.toLocaleString('en-IN')}</h5>
                    </div>
                    
                    <div class="order-actions">
                        ${canCancel ? `
                            <button class="btn btn-cancel" onclick="profileManager.showCancelModal('${order.orderId}')">
                                <i class="fas fa-times me-1"></i> Cancel Order
                            </button>
                        ` : ''}
                        <button class="btn btn-view" onclick="profileManager.viewOrderDetails('${order.orderId}')">
                            <i class="fas fa-eye me-1"></i> View Details
                        </button>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    filterOrders(filter) {
        this.currentFilter = filter;
        
        // Update filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        event.target.classList.add('active');
        
        this.loadOrders();
    }
    
    showCancelModal(orderId) {
        this.currentOrderToCancel = orderId;
        
        // Setup reason selection listener
        const cancellationReason = document.getElementById('cancellationReason');
        if (cancellationReason) {
            cancellationReason.addEventListener('change', (e) => {
                const otherReasonContainer = document.getElementById('otherReasonContainer');
                if (otherReasonContainer) {
                    otherReasonContainer.style.display = e.target.value === 'other' ? 'block' : 'none';
                }
            });
        }
        
        // Show modal
        const modalElement = document.getElementById('cancelOrderModal');
        if (modalElement) {
            const modal = new bootstrap.Modal(modalElement);
            modal.show();
        }
    }
    
    confirmCancelOrder() {
        if (!this.currentOrderToCancel) return;
        
        const reason = document.getElementById('cancellationReason')?.value || 'change_of_mind';
        const otherReason = document.getElementById('otherReason')?.value || '';
        const cancellationReason = reason === 'other' ? otherReason : reason;
        
        // Find the order
        const orderIndex = this.orders.findIndex(order => order.orderId === this.currentOrderToCancel);
        if (orderIndex === -1) {
            this.showNotification('Order not found', 'error');
            return;
        }
        
        // Update order status
        this.orders[orderIndex].status = 'cancelled';
        this.orders[orderIndex].cancelledDate = new Date().toISOString().split('T')[0];
        this.orders[orderIndex].cancellationReason = cancellationReason;
        
        // Make animals available again
        this.orders[orderIndex].items.forEach(item => {
            const animalIndex = this.animals.findIndex(a => a.id === item.id);
            if (animalIndex > -1) {
                this.animals[animalIndex].sold = false;
                delete this.animals[animalIndex].soldDate;
                delete this.animals[animalIndex].buyer;
            }
        });
        
        // Save changes
        localStorage.setItem('orders', JSON.stringify(this.orders));
        localStorage.setItem('animals', JSON.stringify(this.animals));
        
        // Close modal
        const modalElement = document.getElementById('cancelOrderModal');
        if (modalElement) {
            const modal = bootstrap.Modal.getInstance(modalElement);
            modal.hide();
        }
        
        // Reset form
        if (document.getElementById('cancellationReason')) {
            document.getElementById('cancellationReason').value = 'change_of_mind';
        }
        const otherReasonContainer = document.getElementById('otherReasonContainer');
        if (otherReasonContainer) {
            otherReasonContainer.style.display = 'none';
        }
        if (document.getElementById('otherReason')) {
            document.getElementById('otherReason').value = '';
        }
        
        // Reload orders and listings
        this.loadOrders();
        this.loadListings();
        this.updateStats();
        
        // Show notification
        this.showNotification('Order cancelled successfully', 'success');
        
        // Reset current order
        this.currentOrderToCancel = null;
    }
    
    viewOrderDetails(orderId) {
        const order = this.orders.find(o => o.orderId === orderId);
        if (!order) {
            this.showNotification('Order not found', 'error');
            return;
        }
        
        let details = `Order ID: ${order.orderId}\n`;
        details += `Date: ${order.date}\n`;
        details += `Status: ${order.status}\n`;
        details += `Total: ₹${order.total.toLocaleString('en-IN')}\n`;
        details += `Payment: ${order.paymentMethod || 'Cash on Delivery'}\n`;
        details += `Delivery: ${order.deliveryMethod || 'Pickup'}\n\n`;
        details += `Items:\n`;
        order.items.forEach(item => {
            details += `- ${item.name} (₹${item.price.toLocaleString('en-IN')})\n`;
        });
        
        if (order.shippingAddress) {
            details += `\nShipping Address:\n`;
            details += `${order.shippingAddress}\n`;
        }
        
        alert(details);
    }
    
    loadWatchlist() {
        const container = document.getElementById('watchlistContainer');
        if (!container) return;
        
        const watchlistAnimals = this.animals.filter(animal => 
            this.watchlist.includes(animal.id) && !animal.sold
        );
        
        const watchlistBadge = document.getElementById('watchlistBadge');
        if (watchlistBadge) {
            watchlistBadge.textContent = watchlistAnimals.length;
        }
        
        if (watchlistAnimals.length === 0) {
            container.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-heart fa-3x text-muted mb-3"></i>
                    <h5>Watchlist is empty</h5>
                    <p class="text-muted">Add animals to your watchlist to save them for later</p>
                    <a href="marketplace.html" class="btn btn-primary">Browse Animals</a>
                </div>
            `;
            return;
        }
        
        let html = '';
        watchlistAnimals.forEach(animal => {
            html += `
                <div class="listing-item">
                    <div class="row align-items-center">
                        <div class="col-md-3">
                            <img src="${animal.image}" alt="${animal.name}" 
                                 class="img-fluid rounded" style="height: 100px; object-fit: cover;">
                        </div>
                        <div class="col-md-6">
                            <h6 class="mb-1">${animal.name}</h6>
                            <p class="text-muted small mb-2">${animal.breed} • ${animal.location}</p>
                            <span class="badge bg-primary">${animal.category}</span>
                        </div>
                        <div class="col-md-3 text-end">
                            <h5 class="text-primary mb-2">₹${animal.price.toLocaleString('en-IN')}</h5>
                            <button class="btn btn-sm btn-danger" 
                                    onclick="profileManager.removeFromWatchlist('${animal.id}')">
                                <i class="fas fa-trash me-1"></i> Remove
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    updateStats() {
        // Listings count
        const listingsCount = this.animals.filter(a => a.sellerId === this.currentUser.id).length;
        const animalsListedElement = document.getElementById('animalsListed');
        if (animalsListedElement) {
            animalsListedElement.textContent = listingsCount;
        }
        
        // Orders count
        const ordersCount = this.orders.filter(o => o.buyerId === this.currentUser.id).length;
        const totalOrdersElement = document.getElementById('totalOrders');
        if (totalOrdersElement) {
            totalOrdersElement.textContent = ordersCount;
        }
        
        // Calculate average rating
        const userListings = this.animals.filter(a => a.sellerId === this.currentUser.id);
        const ratings = userListings.map(l => l.rating || 0);
        const averageRating = ratings.length > 0 ? 
            (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '0.0';
        const userRatingElement = document.getElementById('userRating');
        if (userRatingElement) {
            userRatingElement.textContent = averageRating;
        }
    }
    
    saveProfile() {
        this.currentUser.name = document.getElementById('fullName')?.value || '';
        this.currentUser.email = document.getElementById('email')?.value || '';
        this.currentUser.phone = document.getElementById('phone')?.value || '';
        this.currentUser.dob = document.getElementById('dob')?.value || '';
        this.currentUser.city = document.getElementById('city')?.value || '';
        this.currentUser.state = document.getElementById('state')?.value || '';
        this.currentUser.address = document.getElementById('address')?.value || '';
        this.currentUser.bio = document.getElementById('bio')?.value || '';
        this.currentUser.location = this.currentUser.city ? 
            `${this.currentUser.city}, ${this.currentUser.state}` : '';
        
        this.saveUserData();
        this.loadProfileData();
        this.showNotification('Profile updated successfully', 'success');
    }
    
    saveUserData() {
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        this.updateStats();
    }
    
    removeFromWatchlist(animalId) {
        const index = this.watchlist.indexOf(animalId);
        if (index > -1) {
            this.watchlist.splice(index, 1);
            localStorage.setItem('watchlist', JSON.stringify(this.watchlist));
            this.loadWatchlist();
            this.updateStats();
            this.showNotification('Removed from watchlist', 'info');
        }
    }
    
    editListing(animalId) {
        // In a real application, this would redirect to an edit page
        this.showNotification('Edit functionality coming soon!', 'info');
    }
    
    updatePassword() {
        const currentPassword = document.getElementById('currentPassword')?.value;
        const newPassword = document.getElementById('newPassword')?.value;
        
        if (!currentPassword || !newPassword) {
            this.showNotification('Please fill both password fields', 'warning');
            return;
        }
        
        if (newPassword.length < 6) {
            this.showNotification('New password must be at least 6 characters', 'warning');
            return;
        }
        
        // In a real app, you would verify current password with backend
        this.showNotification('Password updated successfully', 'success');
        if (document.getElementById('currentPassword')) {
            document.getElementById('currentPassword').value = '';
        }
        if (document.getElementById('newPassword')) {
            document.getElementById('newPassword').value = '';
        }
    }
    
    deleteAccount() {
        if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
            localStorage.removeItem('currentUser');
            this.showNotification('Account deleted successfully', 'info');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
        }
    }
    
    showNotification(message, type = 'info') {
        const alert = document.createElement('div');
        alert.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
        alert.style.zIndex = '9999';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        document.body.appendChild(alert);
        
        setTimeout(() => {
            if (alert.parentElement) {
                alert.remove();
            }
        }, 3000);
    }
    
    setupEventListeners() {
        // Profile form submission
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveProfile();
            });
        }
        
        // Tab switching
        document.querySelectorAll('[data-bs-toggle="pill"]').forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.getAttribute('data-bs-target');
                setTimeout(() => {
                    if (target === '#listings') this.loadListings();
                    if (target === '#orders') this.loadOrders();
                    if (target === '#watchlist') this.loadWatchlist();
                }, 300);
            });
        });
    }
}

// Initialize profile manager
const profileManager = new ProfileManager();

// Make functions globally available
function resetForm() {
    if (confirm('Reset all changes?')) {
        profileManager.loadProfileData();
    }
}