const API_URL = "https://script.google.com/macros/s/AKfycbxLqx0tReMbe1tbU0j-05h0dvEFFvMFASC5nD9QQxkhvwd4yG9g6t3LKjc7ncVVDeAz/exec";

// --- Authentication & Routing ---
const App = {
    token: localStorage.getItem('auth_token'),
    user: JSON.parse(localStorage.getItem('user_info') || 'null'),

    init: function(allowedRoles) {
        allowedRoles = allowedRoles || [];
        if (!this.token || !this.user) {
            if (!window.location.href.includes('login.html')) {
                window.location.href = 'login.html';
            }
            return false;
        }

        // Role Protection
        if (allowedRoles.length > 0 && !allowedRoles.includes(this.user.role)) {
            this.redirectBasedOnRole();
            return false;
        }

        this.setupSidebar();
        this.renderUserInfo();
        return true;
    },

    redirectBasedOnRole: function() {
        if (!this.user) { 
            if (!window.location.pathname.endsWith('login.html')) window.location.href = 'login.html'; 
            return; 
        }
        var target = 'login.html';
        switch(this.user.role) {
            case 'Admin': target = 'dashboard.html'; break;
            case 'Customer Service': target = 'cs-dashboard.html'; break;
            case 'Delegate': target = 'delegate-dashboard.html'; break;
            case 'Representative': target = 'delegate-dashboard.html'; break;
            case 'Lawyer': target = 'lawyer-dashboard.html'; break;
        }
        if (!window.location.pathname.endsWith(target)) {
            window.location.href = target;
        }
    },

    logout: function() {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_info');
        window.location.href = 'login.html';
    },

    // --- API Helper ---
    apiCall: async function(action, data) {
        data = data || {};
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ token: this.token, action: action, data: data })
            });
            const result = await response.json();
            if (!result.success && (result.errorCode === 'UNAUTHORIZED' || result.message === 'غير مصرح بالدخول. يرجى تسجيل الدخول مجدداً.')) {
                this.logout();
                return { success: false, message: 'تم تسجيل الخروج تلقائياً.' };
            }
            return result;
        } catch (err) {
            console.error("API Error:", err);
            return { success: false, message: "حدث خطأ في الاتصال بالخادم." };
        }
    },

    // --- UI Helpers ---
    setupSidebar: function() {
        var sidebar = document.getElementById('sidebar');
        if (!sidebar) return;

        var navLinksContainer = sidebar.querySelector('.nav-links');
        if (!navLinksContainer) return;

        var linksHTML = '';
        var currentPage = window.location.pathname.split('/').pop() || 'dashboard.html';
        var role = this.user ? this.user.role : '';

        var createLink = function(href, icon, text) {
            var active = currentPage === href ? 'active' : '';
            return '<a href="' + href + '" class="nav-item ' + active + '"><i class="' + icon + '"></i> ' + text + '</a>';
        };

        if (role === 'Admin') {
            linksHTML += createLink('dashboard.html', 'ri-dashboard-line', 'لوحة التحكم');
            linksHTML += createLink('crm.html', 'ri-filter-3-line', 'إدارة العملاء');
            linksHTML += createLink('users.html', 'ri-user-settings-line', 'إدارة المستخدمين');
        } else if (role === 'Customer Service') {
            linksHTML += createLink('cs-dashboard.html', 'ri-dashboard-line', 'لوحة المهام');
            linksHTML += createLink('crm.html', 'ri-filter-3-line', 'إدارة العملاء');
        } else if (role === 'Delegate' || role === 'Representative') {
            linksHTML += createLink('delegate-dashboard.html', 'ri-dashboard-line', 'لوحة المندوب');
            linksHTML += createLink('crm.html', 'ri-filter-3-line', 'إدارة العملاء');
        } else if (role === 'Lawyer') {
            linksHTML += createLink('lawyer-dashboard.html', 'ri-dashboard-line', 'لوحة المحامي');
            linksHTML += createLink('crm.html', 'ri-filter-3-line', 'إدارة العملاء');
        }

        navLinksContainer.innerHTML = linksHTML;
    },

    renderUserInfo: function() {
        var userNameEl = document.getElementById('userName');
        var userRoleEl = document.getElementById('userRole');
        var userAvatarEl = document.getElementById('userAvatar');

        if (this.user) {
            if (userNameEl) userNameEl.textContent = this.user.full_name || 'المستخدم';
            if (userRoleEl) userRoleEl.textContent = this.user.role || 'موظف';
            if (userAvatarEl) userAvatarEl.textContent = (this.user.full_name || 'A').charAt(0).toUpperCase();
        }
    },

    showToast: function(message, type) {
        type = type || 'success';
        var container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        var toast = document.createElement('div');
        toast.className = 'toast ' + type;
        var icon = type === 'success' ? 'ri-check-line' : 'ri-error-warning-line';
        toast.innerHTML = '<i class="' + icon + '" style="font-size:24px;"></i> <span>' + message + '</span>';
        
        container.appendChild(toast);
        
        // Trigger reflow to enable transition
        void toast.offsetWidth;
        toast.classList.add('show');

        setTimeout(function() {
            toast.classList.remove('show');
            setTimeout(function() { toast.remove(); }, 300);
        }, 3000);
    },

    showLoading: function(show) {
        if (show === undefined) show = true;
        var loader = document.getElementById('global-loader');
        if (!loader && show) {
            loader = document.createElement('div');
            loader.id = 'global-loader';
            loader.className = 'modal-overlay active';
            loader.innerHTML = '<i class="ri-loader-4-line ri-spin" style="font-size:40px; color:var(--clr-gold);"></i>';
            document.body.appendChild(loader);
        } else if (loader) {
            loader.style.display = show ? 'flex' : 'none';
        }
    },

    getStatusBadge: function(status) {
        var mapping = {
            'New Lead': { cls: 'badge-new', text: 'جديد' },
            'NEW': { cls: 'badge-new', text: 'جديد' },
            'Contacting': { cls: 'badge-contacting', text: 'جاري التواصل' },
            'Scheduled': { cls: 'badge-scheduled', text: 'مجدول' },
            'Attended': { cls: 'badge-attended', text: 'حضر الاستشارة' },
            'Quotation': { cls: 'badge-quotation', text: 'عرض سعر' },
            'Closed Successfully': { cls: 'badge-closed-success', text: 'مغلق (ناجح)' },
            'Closed Rejected': { cls: 'badge-closed-rejected', text: 'مغلق (مرفوض)' },
            'IN_PROGRESS': { cls: 'badge-contacting', text: 'قيد التنفيذ' },
            'UNDER_REVIEW': { cls: 'badge-scheduled', text: 'تحت المراجعة' },
            'ASSIGNED': { cls: 'badge-scheduled', text: 'تم التعيين' },
            'WAITING_CLIENT': { cls: 'badge-quotation', text: 'بانتظار العميل' },
            'WAITING_LAWYER': { cls: 'badge-quotation', text: 'بانتظار المحامي' },
            'WAITING_REPRESENTATIVE': { cls: 'badge-quotation', text: 'بانتظار المندوب' },
            'COMPLETED': { cls: 'badge-closed-success', text: 'مكتمل' },
            'CLOSED': { cls: 'badge-closed-rejected', text: 'مغلق' },
            'CANCELLED': { cls: 'badge-closed-rejected', text: 'ملغي' }
        };
        var st = mapping[status] || { cls: '', text: status };
        return '<span class="badge ' + st.cls + '">' + st.text + '</span>';
    },

    formatDate: function(dateStr) {
        if (!dateStr) return '-';
        try {
            var d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('ar-SA') + ' ' + d.toLocaleTimeString('ar-SA', {hour:'2-digit', minute:'2-digit'});
        } catch(e) {
            return dateStr;
        }
    },

    autoRefreshTimer: null,

    startAutoRefresh: function(callback, intervalMs) {
        intervalMs = intervalMs || 60000;
        this.stopAutoRefresh();
        this.autoRefreshTimer = setInterval(function() {
            if (!document.hidden) {
                callback();
            }
        }, intervalMs);
        // Also refresh when tab becomes visible
        document.addEventListener('visibilitychange', function() {
            if (!document.hidden && callback) {
                callback();
            }
        });
    },

    stopAutoRefresh: function() {
        if (this.autoRefreshTimer) {
            clearInterval(this.autoRefreshTimer);
            this.autoRefreshTimer = null;
        }
    }
};

window.App = App;
