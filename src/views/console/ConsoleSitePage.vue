<template>
    <section class="panel profile-card console-block">
        <div class="section-title section-title--profile console-site__header">
            <div>
                <h3>网站管理</h3>
                <p class="text-muted console-site__subtitle">公告管理</p>
            </div>
            <el-button v-if="isAdmin" type="primary" native-type="button" @click="openCreateDialog">新增公告</el-button>
        </div>

        <div v-if="!isAdmin" class="side-card">
            <p class="text-muted">仅管理员可使用该页面</p>
        </div>

        <div v-else>
            <div class="console-toolbar">
                <el-input v-model="keyword" placeholder="搜索公告内容" clearable @keyup.enter="fetchAnnouncements(1)">
                    <template #append>
                        <el-button native-type="button" @click="fetchAnnouncements(1)">搜索</el-button>
                    </template>
                </el-input>
            </div>

            <el-table :data="announcements" border stripe class="console-site-table" v-loading="loading">
                <el-table-column label="公告内容" min-width="420">
                    <template #default="scope">
                        <div class="announcement-cell">{{ scope.row.content }}</div>
                    </template>
                </el-table-column>
                <el-table-column label="发布时间" width="170">
                    <template #default="scope">
                        {{ formatDateTime(scope.row.createdAt) }}
                    </template>
                </el-table-column>
                <el-table-column label="更新时间" width="170">
                    <template #default="scope">
                        {{ formatDateTime(scope.row.updatedAt) }}
                    </template>
                </el-table-column>
                <el-table-column label="操作" width="180" fixed="right">
                    <template #default="scope">
                        <div class="announcement-actions">
                            <el-button size="small" plain native-type="button" @click="openEditDialog(scope.row)">编辑</el-button>
                            <el-button
                                size="small"
                                type="danger"
                                plain
                                native-type="button"
                                :loading="deletingId === scope.row.id"
                                @click="removeAnnouncement(scope.row)"
                            >
                                删除
                            </el-button>
                        </div>
                    </template>
                </el-table-column>
            </el-table>

            <el-pagination
                v-if="pagination.total > pagination.pageSize"
                class="profile-pagination"
                background
                layout="prev, pager, next, jumper"
                :total="pagination.total"
                :page-size="pagination.pageSize"
                :current-page="pagination.page"
                @current-change="fetchAnnouncements"
            />

            <el-dialog
                v-model="dialogVisible"
                :title="editingId ? '编辑公告' : '新增公告'"
                width="560px"
                :close-on-click-modal="false"
                append-to-body
                align-center
                destroy-on-close
                @closed="resetDialog"
            >
                <div class="profile-form profile-form--vertical">
                    <label>
                        公告内容
                        <el-input v-model="form.content" type="textarea" :rows="5" maxlength="255" show-word-limit />
                    </label>
                  
                </div>
                <template #footer>
                    <el-button plain native-type="button" @click="dialogVisible = false">取消</el-button>
                    <el-button type="primary" native-type="button" :loading="submitting" @click="submitAnnouncement">
                        {{ editingId ? '保存' : '发布公告' }}
                    </el-button>
                </template>
            </el-dialog>
        </div>
    </section>
</template>

<script>
import { createBaseData, sharedMethods } from '../../../js/app_spa.js';
import { ElMessage, ElMessageBox } from 'element-plus';

function createDefaultForm() {
    return {
        content: ''
    };
}

export default {
    name: 'ConsoleSitePage',
    data() {
        return {
            ...createBaseData(),
            loading: false,
            keyword: '',
            announcements: [],
            pagination: {
                page: 1,
                pageSize: 10,
                total: 0
            },
            dialogVisible: false,
            editingId: '',
            form: createDefaultForm(),
            submitting: false,
            deletingId: ''
        };
    },
    computed: {
        isAdmin() {
            return String(this.currentUser?.role || '') === 'admin';
        }
    },
    methods: {
        ...sharedMethods,
        formatDateTime(value) {
            if (!value) {
                return '-';
            }
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) {
                return '-';
            }
            const yy = String(date.getFullYear()).slice(-2);
            const mm = String(date.getMonth() + 1).padStart(2, '0');
            const dd = String(date.getDate()).padStart(2, '0');
            const hh = String(date.getHours()).padStart(2, '0');
            const mi = String(date.getMinutes()).padStart(2, '0');
            return `${yy}/${mm}/${dd} ${hh}:${mi}`;
        },
        async fetchAnnouncements(page = 1) {
            this.pagination.page = Number(page || 1);
            this.loading = true;
            try {
                const params = new URLSearchParams({
                    keyword: this.keyword,
                    page: String(this.pagination.page),
                    pageSize: String(this.pagination.pageSize)
                });
                const response = await this.fetchJson(`${this.apiBase}/api/admin/announcements?${params.toString()}`, {
                    headers: { Authorization: `Bearer ${this.token}` }
                });
                const data = response?.data || {};
                this.announcements = Array.isArray(data.items) ? data.items : [];
                this.pagination.total = Number(data?.pagination?.total || 0);
            } catch (error) {
                ElMessage.error(String(error?.message || '加载公告失败'));
            } finally {
                this.loading = false;
            }
        },
        openCreateDialog() {
            this.editingId = '';
            this.form = createDefaultForm();
            this.dialogVisible = true;
        },
        openEditDialog(row) {
            this.editingId = String(row?.id || '');
            this.form = {
                content: String(row?.content || '')
            };
            this.dialogVisible = true;
        },
        resetDialog() {
            this.editingId = '';
            this.form = createDefaultForm();
            this.submitting = false;
        },
        async submitAnnouncement() {
            const content = String(this.form.content || '').trim();
            if (!content) {
                ElMessage.warning('公告内容不能为空');
                return;
            }

            this.submitting = true;
            try {
                const isEdit = Boolean(this.editingId);
                const url = isEdit
                    ? `${this.apiBase}/api/admin/announcements/${encodeURIComponent(this.editingId)}`
                    : `${this.apiBase}/api/admin/announcements`;
                await this.fetchJson(url, {
                    method: isEdit ? 'PUT' : 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.token}`
                    },
                    body: JSON.stringify({
                        content
                    })
                });
                ElMessage.success(isEdit ? '公告已更新' : '公告已发布');
                this.dialogVisible = false;
                await this.fetchAnnouncements(isEdit ? this.pagination.page : 1);
            } catch (error) {
                ElMessage.error(String(error?.message || (this.editingId ? '更新公告失败' : '发布公告失败')));
            } finally {
                this.submitting = false;
            }
        },
        async removeAnnouncement(row) {
            const announcementId = String(row?.id || '');
            if (!announcementId) {
                return;
            }

            try {
                await ElMessageBox.confirm('删除后首页将不再展示该公告，是否继续？', '删除公告', {
                    confirmButtonText: '删除',
                    cancelButtonText: '取消',
                    type: 'warning'
                });
            } catch (error) {
                return;
            }

            this.deletingId = announcementId;
            try {
                await this.fetchJson(`${this.apiBase}/api/admin/announcements/${encodeURIComponent(announcementId)}`, {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${this.token}` }
                });
                ElMessage.success('公告已删除');
                const nextPage = this.announcements.length === 1 && this.pagination.page > 1
                    ? this.pagination.page - 1
                    : this.pagination.page;
                await this.fetchAnnouncements(nextPage);
            } catch (error) {
                ElMessage.error(String(error?.message || '删除公告失败'));
            } finally {
                this.deletingId = '';
            }
        }
    },
    mounted() {
        this.loadAuthFromStorage();
        if (this.isAdmin) {
            this.fetchAnnouncements(1);
        }
    }
};
</script>

<style scoped>
.console-site__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
}

.console-site__subtitle {
    margin: 6px 0 0;
    font-size: 13px;
}

.announcement-cell {
    line-height: 1.7;
    white-space: pre-wrap;
    word-break: break-word;
}

.announcement-actions {
    display: flex;
    gap: 8px;
}

@media (max-width: 768px) {
    .console-site__header {
        align-items: flex-start;
        flex-direction: column;
    }

    .announcement-actions {
        flex-direction: column;
    }
}
</style>