/**
 * Animal Marketplace - Main Application Controller
 * Professional Pet Adoption & Sales Platform
 */

class AnimalMarketplace {
    constructor() {
        this.state = {
            animals: [],
            users: [],
            currentUser: null,
            cart: [],
            watchlist: [],
            orders: [],
            currentPage: 1,
            itemsPerPage: 12,
            filters: {
                category: 'all',
                priceRange: [0, 100000],
                location: '',
                sortBy: 'newest',
                search: ''
            },
            isLoading: false
        };

        this.initialize();
    }

    async initialize() {
        console.log('🚀 Initializing Animal Marketplace...');
        
        try {
            await this.loadInitialData();
            this.setupEventListeners();
            this.initializeComponents();
            this.updateUI();
            
            console.log('✅ Application initialized successfully');
            this.showNotification('Welcome to Animal Marketplace!', 'success');
            
        } catch (error) {
            console.error('❌ Initialization failed:', error);
            this.showNotification('Failed to initialize application', 'error');
        }
    }

    async loadInitialData() {
        // Load animals
        const animalsData = localStorage.getItem('animals');
        this.state.animals = animalsData ? JSON.parse(animalsData) : await this.generateSampleAnimals();
        
        // Load users
        const usersData = localStorage.getItem('users');
        this.state.users = usersData ? JSON.parse(usersData) : this.generateSampleUsers();
        
        // Load current user
        this.state.currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
        
        // Load cart
        this.state.cart = JSON.parse(localStorage.getItem('cart')) || [];
        
        // Load watchlist
        this.state.watchlist = JSON.parse(localStorage.getItem('watchlist')) || [];
        
        // Load orders
        this.state.orders = JSON.parse(localStorage.getItem('orders')) || [];
        
        this.saveState();
    }

    async generateSampleAnimals() {
        console.log('📦 Generating sample animal data...');
        
        const sampleAnimals = [
            {
                id: 'animal_1',
                name: "Golden Retriever Puppy",
                price: 15000,
                description: "Healthy 8-week old Golden Retriever puppy with AKC registration. Great family pet, already vaccinated and vet-checked.",
                contact: "+91 98765 43210",
                image: "https://images.unsplash.com/photo-1552053831-71594a27632d?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&h=600&q=80",
                date: "2024-01-15",
                category: "dogs",
                location: "Mumbai, Maharashtra",
                seller: "Rajesh Sharma",
                sellerId: "user_001",
                sold: false,
                age: "8 weeks",
                breed: "Golden Retriever",
                rating: 4.8,
                reviews: 42,
                vaccinated: true,
                microchipped: true,
                tags: ["family-friendly", "good-with-kids", "house-trained"],
                views: 150,
                status: "available"
            },
            {
                id: 'animal_2',
                name: "Persian Kitten",
                price: 12000,
                description: "Beautiful white Persian kitten, 3 months old. Litter trained and very affectionate. Comes with health guarantee.",
                contact: "+91 98765 43211",
                image: "https://images.unsplash.com/photo-1514888286974-6d03bde4ba2?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&h=600&q=80",
                date: "2024-01-14",
                category: "cats",
                location: "Delhi, NCR",
                seller: "Priya Patel",
                sellerId: "user_002",
                sold: false,
                age: "3 months",
                breed: "Persian",
                rating: 4.9,
                reviews: 31,
                vaccinated: true,
                microchipped: false,
                tags: ["purebred", "show-quality", "indoor"],
                views: 120,
                status: "available"
            }
        ];

        localStorage.setItem('animals', JSON.stringify(sampleAnimals));
        return sampleAnimals;
    }

    generateSampleUsers() {
        const users = [
            {
                id: "user_001",
                username: "rajesh_sharma",
                email: "rajesh@example.com",
                name: "Rajesh Sharma",
                phone: "+91 98765 43210",
                location: "Mumbai, Maharashtra",
                bio: "Animal lover and professional breeder with 10+ years experience.",
                profileImage: "https://randomuser.me/api/portraits/men/32.jpg",
                joinedDate: "2023-01-15",
                rating: 4.9,
                totalSales: 42,
                verified: true,
                address: "123 Pet Street, Andheri West",
                city: "Mumbai",
                state: "Maharashtra",
                pincode: "400053"
            },
            {
                id: "user_002",
                username: "priya_patel",
                email: "priya@example.com",
                name: "Priya Patel",
                phone: "+91 98765 43211",
                location: "Delhi, NCR",
                bio: "Cat breeder specializing in Persian and Himalayan breeds.",
                profileImage: "https://randomuser.me/api/portraits/women/44.jpg",
                joinedDate: "2023-03-20",
                rating: 4.8,
                totalSales: 28,
                verified: true,
                address: "456 Cat Lane, South Delhi",
                city: "Delhi",
                state: "Delhi",
                pincode: "110001"
            }
        ];

        localStorage.setItem('users', JSON.stringify(users));
        return users;
    }

    setupEventListeners() {
        // Global event listeners
        document.addEventListener('click', this.handleGlobalClick.bind(this));
        
        // Search functionality
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce(this.handleSearch.bind(this), 300));
        }
        
        // Filter functionality
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.handleFilterChange(btn.dataset.category);
            });
        });
        
        // Load more functionality
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.loadMoreAnimals();
            });
        }
        
        // Initialize tooltips
        this.initializeTooltips();
    }

    initializeComponents() {
        // Initialize tooltips
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(tooltipTriggerEl => {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });

        // Initialize popovers
        const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'));
        popoverTriggerList.map(popoverTriggerEl => {
            return new bootstrap.Popover(popoverTriggerEl);
        });

        // Update UI based on authentication state
        this.updateAuthUI();
    }

    handleGlobalClick(event) {
        // Handle dropdown toggles
        if (event.target.matches('.dropdown-toggle')) {
            event.preventDefault();
            const dropdown = event.target.closest('.dropdown');
            dropdown.classList.toggle('show');
        }
        
        // Close dropdowns when clicking outside
        if (!event.target.matches('.dropdown-toggle') && !event.target.closest('.dropdown-menu')) {
            document.querySelectorAll('.dropdown.show').forEach(dropdown => {
                dropdown.classList.remove('show');
            });
        }
    }

    handleSearch(event) {
        const query = event.target.value.trim();
        this.state.filters.search = query;
        this.state.currentPage = 1;
        this.filterAndRenderAnimals();
    }

    handleFilterChange(category) {
        this.state.filters.category = category;
        this.state.currentPage = 1;
        this.filterAndRenderAnimals();
        
        // Update active button state
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === category);
        });
    }

    filterAndRenderAnimals() {
        let filtered = this.state.animals.filter(animal => !animal.sold);
        
        // Apply category filter
        if (this.state.filters.category !== 'all') {
            filtered = filtered.filter(animal => 
                animal.category.toLowerCase() === this.state.filters.category.toLowerCase()
            );
        }
        
        // Apply search filter
        if (this.state.filters.search) {
            const query = this.state.filters.search.toLowerCase();
            filtered = filtered.filter(animal =>
                animal.name.toLowerCase().includes(query) ||
                animal.description.toLowerCase().includes(query) ||
                animal.breed.toLowerCase().includes(query) ||
                animal.location.toLowerCase().includes(query) ||
                animal.tags?.some(tag => tag.toLowerCase().includes(query))
            );
        }
        
        // Apply sorting
        filtered = this.sortAnimals(filtered, this.state.filters.sortBy);
        
        // Update state
        this.state.filteredAnimals = filtered;
        
        // Render animals
        this.renderAnimals();
    }

    sortAnimals(animals, sortBy) {
        switch (sortBy) {
            case 'price-low':
                return [...animals].sort((a, b) => a.price - b.price);
            case 'price-high':
                return [...animals].sort((a, b) => b.price - a.price);
            case 'rating':
                return [...animals].sort((a, b) => b.rating - a.rating);
            case 'newest':
                return [...animals].sort((a, b) => new Date(b.date) - new Date(a.date));
            default:
                return animals;
        }
    }

    renderAnimals() {
        const container = document.getElementById('animalsGrid');
        if (!container) return;
        
        // Calculate pagination
        const startIndex = 0;
        const endIndex = this.state.currentPage * this.state.itemsPerPage;
        const animalsToShow = this.state.filteredAnimals?.slice(startIndex, endIndex) || [];
        
        if (animalsToShow.length === 0) {
            container.innerHTML = this.getNoResultsHTML();
            return;
        }
        
        let html = '';
        animalsToShow.forEach(animal => {
            html += this.getAnimalCardHTML(animal);
        });
        
        container.innerHTML = html;
        
        // Update load more button visibility
        this.updateLoadMoreButton();
    }

    getAnimalCardHTML(animal) {
        const isInWatchlist = this.state.watchlist.includes(animal.id);
        const isNew = this.isAnimalNew(animal.date);
        
        return `
            <div class="col-lg-3 col-md-4 col-sm-6 mb-4">
                <div class="animal-card" data-animal-id="${animal.id}">
                    <div class="animal-image-container">
                        <img src="${animal.image}" class="animal-image" alt="${animal.name}" loading="lazy">
                        <button class="watchlist-btn ${isInWatchlist ? 'active' : ''}" 
                                onclick="app.toggleWatchlist('${animal.id}')"
                                data-bs-toggle="tooltip" title="${isInWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}">
                            <i class="fas fa-heart"></i>
                        </button>
                        <div class="position-absolute top-0 end-0 m-3">
                            <span class="price-badge">₹${animal.price.toLocaleString('en-IN')}</span>
                            ${isNew ? '<span class="badge bg-success ms-2">NEW</span>' : ''}
                        </div>
                    </div>
                    <div class="animal-details">
                        <span class="badge bg-primary mb-2">${animal.category}</span>
                        <h5 class="mb-2">${animal.name}</h5>
                        <p class="text-muted small mb-2">${animal.breed} • ${animal.age}</p>
                        <p class="small mb-3">${animal.description.substring(0, 80)}...</p>
                        <div class="d-flex justify-content-between align-items-center">
                            <span class="text-muted small">
                                <i class="fas fa-map-marker-alt me-1"></i>${animal.location}
                            </span>
                            <button class="btn btn-sm btn-primary" 
                                    onclick="app.viewAnimalDetail('${animal.id}')">
                                View Details
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    viewAnimalDetail(animalId) {
        window.location.href = `animal-detail.html?id=${animalId}`;
    }

    toggleWatchlist(animalId) {
        const index = this.state.watchlist.indexOf(animalId);
        
        if (index === -1) {
            this.state.watchlist.push(animalId);
            this.showNotification('Added to watchlist', 'success');
        } else {
            this.state.watchlist.splice(index, 1);
            this.showNotification('Removed from watchlist', 'info');
        }
        
        localStorage.setItem('watchlist', JSON.stringify(this.state.watchlist));
        this.renderAnimals();
    }

    addToCart(animalId) {
        const animal = this.state.animals.find(a => a.id === animalId);
        
        if (!animal) {
            this.showNotification('Animal not found', 'error');
            return false;
        }

        if (animal.sold) {
            this.showNotification('This animal has already been sold', 'warning');
            return false;
        }

        // Check if already in cart
        if (this.state.cart.some(item => item.id === animalId)) {
            this.showNotification('Already in cart', 'info');
            return false;
        }

        // Add to cart
        this.state.cart.push({
            ...animal,
            cartId: 'cart_' + Date.now(),
            addedDate: new Date().toISOString(),
            quantity: 1
        });

        localStorage.setItem('cart', JSON.stringify(this.state.cart));
        this.updateCartCount();
        this.showNotification(`${animal.name} added to cart`, 'success');
        
        return true;
    }

    async checkout(animalId = null) {
        if (!this.state.currentUser) {
            this.showNotification('Please login to checkout', 'warning');
            window.location.href = 'login.html';
            return;
        }

        let items = [];
        let total = 0;

        if (animalId) {
            // Single item checkout
            const animal = this.state.animals.find(a => a.id === animalId);
            if (!animal) {
                this.showNotification('Animal not found', 'error');
                return;
            }
            items = [{...animal, quantity: 1}];
            total = animal.price;
        } else {
            // Cart checkout
            if (this.state.cart.length === 0) {
                this.showNotification('Your cart is empty', 'warning');
                return;
            }
            items = [...this.state.cart];
            total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        }

        // Create order
        const order = {
            orderId: 'ORD_' + Date.now(),
            date: new Date().toISOString().split('T')[0],
            items: items,
            total: total,
            status: 'pending',
            buyerId: this.state.currentUser.id,
            buyerName: this.state.currentUser.name,
            shippingAddress: this.state.currentUser.address || '',
            paymentMethod: 'Cash on Delivery',
            deliveryMethod: 'pickup'
        };

        // Add to orders
        this.state.orders.unshift(order);
        localStorage.setItem('orders', JSON.stringify(this.state.orders));

        // Mark animals as sold
        items.forEach(item => {
            const animalIndex = this.state.animals.findIndex(a => a.id === item.id);
            if (animalIndex > -1) {
                this.state.animals[animalIndex].sold = true;
                this.state.animals[animalIndex].soldDate = order.date;
                this.state.animals[animalIndex].buyer = this.state.currentUser.name;
            }
        });

        // Save animals
        localStorage.setItem('animals', JSON.stringify(this.state.animals));

        // Clear cart if cart checkout
        if (!animalId) {
            this.state.cart = [];
            localStorage.setItem('cart', JSON.stringify(this.state.cart));
            this.updateCartCount();
        }

        this.showNotification('Order placed successfully!', 'success');
        
        // Redirect to orders page
        setTimeout(() => {
            window.location.href = 'profile.html#orders';
        }, 1500);
    }

    cancelOrder(orderId) {
        const orderIndex = this.state.orders.findIndex(o => o.orderId === orderId);
        if (orderIndex === -1) {
            this.showNotification('Order not found', 'error');
            return;
        }

        const order = this.state.orders[orderIndex];
        
        // Check if order can be cancelled (only pending orders)
        if (order.status !== 'pending') {
            this.showNotification('Only pending orders can be cancelled', 'warning');
            return;
        }

        // Update order status
        order.status = 'cancelled';
        order.cancelledDate = new Date().toISOString().split('T')[0];

        // Make animals available again
        order.items.forEach(item => {
            const animalIndex = this.state.animals.findIndex(a => a.id === item.id);
            if (animalIndex > -1) {
                this.state.animals[animalIndex].sold = false;
                delete this.state.animals[animalIndex].soldDate;
                delete this.state.animals[animalIndex].buyer;
            }
        });

        // Save changes
        localStorage.setItem('orders', JSON.stringify(this.state.orders));
        localStorage.setItem('animals', JSON.stringify(this.state.animals));

        this.showNotification('Order cancelled successfully', 'success');
        
        // Reload page if on profile page
        if (window.location.pathname.includes('profile.html')) {
            setTimeout(() => location.reload(), 1000);
        }
    }

    updateCartCount() {
        const count = this.state.cart.length;
        const countElements = document.querySelectorAll('.cart-count, #cartCount');
        
        countElements.forEach(element => {
            element.textContent = count;
            element.style.display = count > 0 ? 'inline' : 'none';
        });
    }

    updateWatchlistCount() {
        const count = this.state.watchlist.length;
        const countElements = document.querySelectorAll('.watchlist-count, #watchlistCount');
        
        countElements.forEach(element => {
            element.textContent = count;
            element.style.display = count > 0 ? 'inline' : 'none';
        });
    }

    updateStats() {
        // Update dashboard stats
        const totalAnimals = this.state.animals.length;
        const availableAnimals = this.state.animals.filter(a => !a.sold).length;
        const soldAnimals = this.state.animals.filter(a => a.sold).length;
        const totalUsers = this.state.users.length;

        document.getElementById('totalAnimals')?.textContent = totalAnimals;
        document.getElementById('availableAnimals')?.textContent = availableAnimals;
        document.getElementById('adoptedAnimals')?.textContent = soldAnimals;
        document.getElementById('sellersCount')?.textContent = totalUsers;
    }

    updateAuthUI() {
        const authElements = document.querySelectorAll('[data-auth]');
        authElements.forEach(element => {
            const authState = element.dataset.auth;
            const isLoggedIn = !!this.state.currentUser;
            
            if ((authState === 'authenticated' && !isLoggedIn) ||
                (authState === 'unauthenticated' && isLoggedIn)) {
                element.style.display = 'none';
            } else {
                element.style.display = '';
            }
        });
        
        // Update user info
        if (this.state.currentUser) {
            const userElements = document.querySelectorAll('[data-user]');
            userElements.forEach(element => {
                const prop = element.dataset.user;
                element.textContent = this.state.currentUser[prop] || '';
            });
        }
    }

    updateUI() {
        this.updateCartCount();
        this.updateWatchlistCount();
        this.updateStats();
        this.updateAuthUI();
    }

    isAnimalNew(dateString) {
        const listingDate = new Date(dateString);
        const today = new Date();
        const diffTime = today - listingDate;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
    }

    getNoResultsHTML() {
        return `
            <div class="col-12">
                <div class="text-center py-5">
                    <i class="fas fa-search fa-3x text-muted mb-3"></i>
                    <h4 class="mb-3">No animals found</h4>
                    <p class="text-muted mb-4">Try adjusting your search filters or check back later.</p>
                    <button class="btn btn-primary" onclick="app.resetFilters()">
                        <i class="fas fa-redo me-2"></i> Reset Filters
                    </button>
                </div>
            </div>
        `;
    }

    loadMoreAnimals() {
        this.state.currentPage++;
        this.renderAnimals();
    }

    updateLoadMoreButton() {
        const button = document.getElementById('loadMoreBtn');
        if (!button) return;
        
        const totalAnimals = this.state.filteredAnimals?.length || 0;
        const showingAnimals = Math.min(this.state.currentPage * this.state.itemsPerPage, totalAnimals);
        
        button.style.display = showingAnimals < totalAnimals ? 'block' : 'none';
        button.innerHTML = `Load More (${showingAnimals}/${totalAnimals})`;
    }

    resetFilters() {
        this.state.filters = {
            category: 'all',
            priceRange: [0, 100000],
            location: '',
            sortBy: 'newest',
            search: ''
        };
        
        this.state.currentPage = 1;
        
        // Reset UI
        const searchInput = document.getElementById('searchInput');
        if (searchInput) searchInput.value = '';
        
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === 'all');
        });
        
        this.filterAndRenderAnimals();
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    showNotification(message, type = 'info') {
        const toast = new Toast(message, type);
        toast.show();
    }

    saveState() {
        localStorage.setItem('animals', JSON.stringify(this.state.animals));
        localStorage.setItem('users', JSON.stringify(this.state.users));
        localStorage.setItem('cart', JSON.stringify(this.state.cart));
        localStorage.setItem('watchlist', JSON.stringify(this.state.watchlist));
        localStorage.setItem('orders', JSON.stringify(this.state.orders));
        
        if (this.state.currentUser) {
            localStorage.setItem('currentUser', JSON.stringify(this.state.currentUser));
        }
    }

    initializeTooltips() {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }
}

/**
 * Toast Notification Class
 */
class Toast {
    constructor(message, type = 'info') {
        this.message = message;
        this.type = type;
        this.duration = 5000;
    }

    show() {
        const container = document.querySelector('.toast-container') || this.createContainer();
        const toast = this.createToast();
        
        container.appendChild(toast);
        
        // Animate in
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        
        // Auto remove
        setTimeout(() => {
            this.hide(toast);
        }, this.duration);
    }

    createContainer() {
        const container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
        return container;
    }

    createToast() {
        const toast = document.createElement('div');
        toast.className = `custom-toast ${this.type}`;
        toast.innerHTML = `
            <div class="d-flex align-items-center">
                <div class="flex-shrink-0">
                    <i class="fas ${this.getIcon()} fa-2x me-3" 
                       style="color: ${this.getColor()}"></i>
                </div>
                <div class="flex-grow-1">
                    <h6 class="mb-1">${this.getTitle()}</h6>
                    <p class="mb-0">${this.message}</p>
                </div>
                <button type="button" class="btn-close" onclick="this.parentElement.parentElement.remove()"></button>
            </div>
        `;
        return toast;
    }

    hide(toast) {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    getIcon() {
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        return icons[this.type] || 'fa-info-circle';
    }

    getColor() {
        const colors = {
            success: '#4CAF50',
            error: '#f44336',
            warning: '#ff9800',
            info: '#2196F3'
        };
        return colors[this.type] || '#2196F3';
    }

    getTitle() {
        const titles = {
            success: 'Success!',
            error: 'Error!',
            warning: 'Warning!',
            info: 'Info'
        };
        return titles[this.type] || 'Info';
    }
}

// Initialize application
const app = new AnimalMarketplace();

// Make app globally available
window.app = app;