import { createRouter, createWebHashHistory } from 'vue-router';
import HomePage from '../views/HomePage.vue';
import BoardCenterPage from '../views/BoardCenterPage.vue';
import SearchPage from '../views/SearchPage.vue';
import LoginPage from '../views/LoginPage.vue';
import PostDetailPage from '../views/PostDetailPage.vue';
import PersonalCenterPage from '../views/PersonalCenterPage.vue';
import CreatePostPage from '../views/CreatePostPage.vue';
import UserProfilePage from '../views/UserProfilePage.vue';
import MessageCenterPage from '../views/MessageCenterPage.vue';
import ChatCenterPage from '../views/ChatCenterPage.vue';
import ConsolePage from '../views/ConsolePage.vue';
import ConsoleOverviewPage from '../views/console/ConsoleOverviewPage.vue';
import ConsoleUsersPage from '../views/console/ConsoleUsersPage.vue';
import ConsoleContentPage from '../views/console/ConsoleContentPage.vue';
import ConsoleAppealsPage from '../views/console/ConsoleAppealsPage.vue';
import ConsoleSitePage from '../views/console/ConsoleSitePage.vue';
import NotFoundPage from '../views/NotFoundPage.vue';

const API_BASE = (() => {
	if (typeof window === 'undefined' || !window.location) {
		return 'http://localhost:3000';
	}
	const { hostname, origin } = window.location;
	if (hostname === 'localhost' || hostname === '127.0.0.1') {
		return 'http://localhost:3000';
	}
	return origin;
})();
const ENTITY_ID_REGEX = /^\d{16}$/;
const CONSOLE_ROLES = new Set(['admin']);

const normalizeQueryValue = (value) => String(value || '').trim();
const isEntityId = (value) => ENTITY_ID_REGEX.test(normalizeQueryValue(value));

const buildAuthHeaders = () => {
	const token = localStorage.getItem('token') || '';
	if (!token) {
		return {};
	}
	return {
		Authorization: `Bearer ${token}`
	};
};

const checkResourceExists = async (url) => {
	try {
		const response = await fetch(url, {
			headers: buildAuthHeaders()
		});
		if (response.status === 404) {
			return false;
		}
		return true;
	} catch (error) {
		return true;
	}
};

const readCurrentUser = () => {
	try {
		const raw = localStorage.getItem('currentUser');
		if (!raw) {
			return null;
		}
		return JSON.parse(raw);
	} catch (error) {
		return null;
	}
};

const canAccessConsole = () => {
	const token = String(localStorage.getItem('token') || '').trim();
	const user = readCurrentUser();
	const role = String(user?.role || '').trim();
	return Boolean(token) && CONSOLE_ROLES.has(role);
};

const forceScrollTop = () => {
	window.scrollTo({ left: 0, top: 0, behavior: 'auto' });
	const scrollingElement = document.scrollingElement || document.documentElement || document.body;
	if (scrollingElement) {
		scrollingElement.scrollTop = 0;
		scrollingElement.scrollLeft = 0;
	}
	if (document.documentElement) {
		document.documentElement.scrollTop = 0;
		document.documentElement.scrollLeft = 0;
	}
	if (document.body) {
		document.body.scrollTop = 0;
		document.body.scrollLeft = 0;
	}
};

const router = createRouter({
	history: createWebHashHistory(),
	scrollBehavior(to, from, savedPosition) {
		const isPathChanged = to.path !== from.path;
		if (!isPathChanged) {
			return false;
		}
		if (to.path === '/post' && isPathChanged) {
			return { left: 0, top: 0 };
		}
		if (to.path === '/login' && isPathChanged) {
			return { left: 0, top: 0 };
		}
			if (to.path === '/profile' && isPathChanged) {
				return { left: 0, top: 0 };
			}
			if (to.path === '/user' && isPathChanged) {
				return { left: 0, top: 0 };
			}
			if (to.path === '/messages' && isPathChanged) {
				return { left: 0, top: 0 };
			}
		if (savedPosition) {
			return savedPosition;
		}
		return undefined;
	},
	routes: [
		{ path: '/', component: HomePage },
		{ path: '/board-center', component: BoardCenterPage },
		{ path: '/search', component: SearchPage },
		{ path: '/login', component: LoginPage },
		{ path: '/post', component: PostDetailPage },
		{ path: '/profile', component: PersonalCenterPage },
		{ path: '/user', component: UserProfilePage },
		{ path: '/editor', component: CreatePostPage },
		{ path: '/messages', component: MessageCenterPage },
		{ path: '/chat', component: ChatCenterPage },
		{
			path: '/console',
			component: ConsolePage,
			children: [
				{ path: '', redirect: '/console/overview' },
				{ path: 'overview', component: ConsoleOverviewPage },
				{ path: 'users', component: ConsoleUsersPage },
				{ path: 'appeals', component: ConsoleAppealsPage },
				{ path: 'content', component: ConsoleContentPage },
				{ path: 'site', component: ConsoleSitePage }
			]
		},
		{ path: '/punishments', redirect: { path: '/profile', query: { section: 'punishments' } } },
		{ path: '/punishments/appeal', redirect: { path: '/profile', query: { section: 'punishments' } } },
		{ path: '/settings', redirect: { path: '/profile', query: { section: 'settings' } } },
		{ path: '/404', component: NotFoundPage },
		{ path: '/:pathMatch(.*)*', redirect: '/404' }
	]
});

router.beforeEach(async (to, _from, next) => {
	const from = _from;
	if (to.path === '/messages' && from && from.path && from.path !== '/messages') {
		sessionStorage.setItem('laolong:back:/messages', String(from.fullPath || '/').trim() || '/');
	}
	if (to.path === '/chat' && from && from.path && from.path !== '/chat') {
		sessionStorage.setItem('laolong:back:/chat', String(from.fullPath || '/').trim() || '/');
	}
	if (to.path === '/profile' && from && from.path && from.path !== '/profile') {
		sessionStorage.setItem('laolong:back:/profile', String(from.fullPath || '/').trim() || '/');
	}

	if (to.path === '/404' || to.path === '/login') {
		next();
		return;
	}

	if (to.path === '/console' || to.path.startsWith('/console/')) {
		if (!canAccessConsole()) {
			next('/404');
			return;
		}
		next();
		return;
	}

	if (to.path === '/punishments' || to.path.startsWith('/punishments/')) {
		const token = String(localStorage.getItem('token') || '').trim();
		if (!token) {
			next({ path: '/login', query: { redirect: to.fullPath || '/punishments' } });
			return;
		}
		next();
		return;
	}

	if (to.path === '/post') {
		const threadId = normalizeQueryValue(to.query.id);
		if (!isEntityId(threadId)) {
			next('/404');
			return;
		}
		const exists = await checkResourceExists(`${API_BASE}/api/threads/${encodeURIComponent(threadId)}`);
		next(exists ? true : '/404');
		return;
	}

	if (to.path === '/user') {
		const userId = normalizeQueryValue(to.query.id);
		if (!isEntityId(userId)) {
			next('/404');
			return;
		}
		const exists = await checkResourceExists(`${API_BASE}/api/users/${encodeURIComponent(userId)}/profile`);
		next(exists ? true : '/404');
		return;
	}

	if (to.path === '/editor') {
		const editId = normalizeQueryValue(to.query.id);
		if (!editId) {
			next();
			return;
		}
		if (!isEntityId(editId)) {
			next('/404');
			return;
		}
		const exists = await checkResourceExists(`${API_BASE}/api/threads/${encodeURIComponent(editId)}/edit`);
		next(exists ? true : '/404');
		return;
	}

	if (to.path === '/profile') {
		const profileId = normalizeQueryValue(to.query.id);
		if (!profileId) {
			next();
			return;
		}
		if (!isEntityId(profileId)) {
			next('/404');
			return;
		}
		const exists = await checkResourceExists(`${API_BASE}/api/users/${encodeURIComponent(profileId)}/profile`);
		next(exists ? true : '/404');
		return;
	}

	next();
});

router.afterEach((to, from) => {
	if (to.path === from.path) {
		return;
	}
	if (to.path === '/profile' || to.path === '/user' || to.path === '/messages' || to.path === '/console' || to.path.startsWith('/console/') || to.path === '/punishments' || to.path.startsWith('/punishments/')) {
		window.requestAnimationFrame(() => {
			forceScrollTop();
		});
	}
});

export default router;
