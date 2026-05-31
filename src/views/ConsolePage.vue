<template>
    <div class="console-page">
        <section class="profile-shell console-shell fade-up">
            <div class="console-layout">
                <aside class="panel profile-card profile-sidebar console-sidebar">
                    <div class="console-sidebar__head">
                        <h3>控制台</h3>
                        <p class="text-muted">工作区</p>
                        
                    </div>
                    <nav class="console-nav">
                        <router-link class="console-nav__item" to="/console/overview">
                            <i class="fa-solid fa-gauge"></i> 总览
                        </router-link>
                        <router-link class="console-nav__item" to="/console/site">
                            <i class="fa-solid fa-chart-line"></i> 网站管理
                        </router-link>
                        <router-link class="console-nav__item" to="/console/users">
                            <i class="fa-solid fa-users-gear"></i> 用户管理
                        </router-link>
                        <router-link  class="console-nav__item" to="/console/appeals">
                            <i class="fa-solid fa-scale-balanced"></i> 处罚申述
                        </router-link>
                        <router-link class="console-nav__item" to="/console/content">
                            <i class="fa-solid fa-folder-tree"></i> 审核管理
                        </router-link>
                    </nav>
                </aside>

                <main class="console-content">
                    <router-view />
                </main>
            </div>
        </section>
    </div>
</template>

<script>
// import { R } from 'vue-router/dist/router-CWoNjPRp.mjs';

export default {
    name: 'ConsolePage',
    computed: {
        isAdmin() {
            return String(this.currentUser?.role || '') === 'admin';
        }
    },
};
</script>

<style scoped>
.console-page {
    min-height: 100%;
}

.console-shell {
    padding: 0;
}

.console-layout {
    display: grid;
    grid-template-columns: 280px 1fr;
    gap: 16px;
    align-items: start;
}

.console-sidebar {
    z-index: 3;
}

.console-sidebar__head h3 {
    margin: 0;
}

.console-sidebar__head p {
    margin: 8px 0 0;
    font-size: 13px;
}

.console-nav {
    margin-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.console-nav__item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    color: inherit;
    border: 1px solid rgba(27, 42, 58, 0.08);
    text-decoration: none;
}

.console-nav__item.router-link-active {
    color: var(--el-color-primary);
    border-color: color-mix(in srgb, var(--el-color-primary) 50%, #ffffff);
    background: color-mix(in srgb, var(--el-color-primary) 8%, #ffffff);
}

.console-content {
    min-width: 0;
}

@media (max-width: 980px) {
    .console-layout {
        grid-template-columns: 1fr;
    }

    .console-sidebar {
        position: static;
    }

    .console-nav {
        flex-direction: row;
        flex-wrap: wrap;
    }
}
</style>
