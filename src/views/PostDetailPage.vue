<template>
    <section class="content-grid post-detail-content-grid" style="grid-template-columns: 1fr;">
        <div class="panel fade-up delay-1" :class="{ 'loading-placeholder--lg': loading }" v-loading="loading">
            <div class="section-title">
                <h3>帖子详情</h3>
                <div>
                    <el-button round plain native-type="button" @click="goBack">返回</el-button>
                </div>
            </div>

            <div v-if="offlineMode" class="text-danger" style="margin-bottom: 12px;">离线演示模式</div>

            <div v-if="!thread && !loading" class="side-card">
                <h4>未找到帖子</h4>
                <p class="text-muted" style="margin-bottom: 0;">请返回列表重新选择</p>
            </div>
            <div v-else-if="!loading">
                <div class="thread-title-row">
                    <h4>{{ thread.title }}</h4>

                </div>
                <div class="thread-author thread-author--compact">
                    <span class="thread-author__avatar-wrap">
                        <img class="thread-author__avatar thread-author__avatar--lg"
                            :src="thread.authorAvatar || 'img/head/default_head.png'" :alt="thread.author"
                            @click="goUserProfile(thread.authorId)" />
                        <span v-if="thread.authorOnline" class="thread-author__status" aria-label="在线"></span>
                    </span>
                    <span class="thread-author__name">
                        <el-button class="author-name-link" native-type="button" @click="goUserProfile(thread.authorId)">
                            <span v-if="thread.authorPrefix" class="user-prefix"
                                :style="prefixStyle(thread.authorPrefix)">{{ thread.authorPrefix.label }}</span>
                            {{ thread.author }}
                        </el-button>
                    </span>
                    <span class="thread-like-wrap" :class="{ active: thread.liked, 'like-bump': threadLikeFx }">
                        <button
                            class="thread-like thread-like--icon"
                            type="button"
                            aria-label="点赞帖子"
                            @click="toggleThreadLike"
                        >
                            <i :class="thread.liked ? 'fa-solid fa-heart' : 'fa-regular fa-heart'" aria-hidden="true"></i>
                        </button>
                        <span class="thread-like-count">{{ thread.likeCount || 0 }}</span>
                    </span>
                    <el-button v-if="!isSelfUser(thread.authorId)" plain class="thread-follow-btn"
                        :class="followActionClass(thread.authorId)" native-type="button"
                        @click="toggleFollowUser(thread, 'button')">
                        <i :class="followButtonIcon(thread.authorId, thread.authorFollowState)" aria-hidden="true"></i>
                        <span>{{ followLabel(thread.authorFollowState) }}</span>
                    </el-button>
                </div>
                <div class="thread-meta" style="margin-bottom: 12px;">
                    <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
                    <span v-if="thread.tags && thread.tags.length">{{ thread.tags.join(' / ') }}</span>
                    <span>{{ timeLabel }}{{ timeText }}</span>
                    <span>浏览：{{ thread.viewCount || 0 }}</span>
                    <span>评论：{{ commentTotal }}</span>
                </div>
                <p class="text-muted">{{ thread.summary }}</p>
                <div ref="threadContent" class="thread-content" v-html="thread.content"></div>
                <teleport to="body">
                    <el-image-viewer
                        v-if="threadImageViewerVisible"
                        :url-list="threadImagePreviewList"
                        :initial-index="threadImageViewerIndex"
                        :teleported="true"
                        @close="closeThreadImageViewer"
                    />
                </teleport>

                <div class="comment-box">
                    <div v-if="!isLoggedIn" class="comment-login-tip">
                        <span>登录后参与评论&nbsp;</span>
                        <el-button plain native-type="button" @click="goLogin">去登录</el-button>
                    </div>
                    <div v-else class="comment-input">
                        <el-autocomplete
                            v-model="commentText"
                            :fetch-suggestions="emptySuggestions"
                            :trigger-on-focus="false"
                            placeholder="发表评论"
                            :maxlength="500"
                            @keyup.enter="postComment"
                        />
                        <span class="input-char-count">{{ commentCharCount }}/500</span>
                        <el-button v-if="commentText.trim()" plain class="search-clear" native-type="button"
                            aria-label="清空评论" @click="clearCommentInput">
                            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                        </el-button>
                        <el-button round type="primary" native-type="button" :disabled="!commentText.trim()"
                            @click="postComment">发送</el-button>
                    </div>
                </div>

                <div class="mt-3 loading-mask--transparent" style="padding-top: 10px;" :class="{ 'loading-placeholder--sm': commentLoading }" v-loading="commentLoading">
                    <div v-if="!comments.length && !commentLoading" class="side-card">
                        <p class="text-muted" style="margin-bottom: 0;">还没有评论，快来抢沙发</p>
                    </div>
                    <div v-else-if="!commentLoading" class="comment-list">
                        <div v-for="comment in comments" :key="comment.id" class="comment-item"
                            :data-comment-id="comment.id"
                            :class="{ 'comment-item--targeted': isTargetedComment(comment.id) }">
                            <span class="avatar-wrap avatar-wrap--comment">
                                <img class="comment-avatar" :src="comment.avatarUrl" :alt="comment.author"
                                    @click="goUserProfile(comment.authorId)" />
                            </span>
                            <div class="comment-body">
                                <div class="comment-header">
                                    <strong>
                                        <span v-if="comment.authorPrefix" class="user-prefix"
                                            :style="prefixStyle(comment.authorPrefix)">{{ comment.authorPrefix.label
                                            }}</span>
                                        <el-button class="author-name-link" native-type="button"
                                            @click="goUserProfile(comment.authorId)">{{ comment.author }}</el-button>
                                        <el-badge v-if="isThreadAuthor(comment.authorId)" class="author-badge" value="作者" />
                                        <el-badge v-if="followBadge(comment.authorFollowState)"
                                            class="author-follow-badge" :value="followBadge(comment.authorFollowState)" />
                                        <el-button v-if="canShowAvatarFollow(comment)" class="comment-follow-icon"
                                            :class="avatarFollowClass(comment.authorId)" type="button"
                                            :title="followLabel(comment.authorFollowState)"
                                            @click="toggleFollowUser(comment, 'avatar')">
                                            <i :class="avatarFollowIcon(comment.authorId)" aria-hidden="true"></i>
                                        </el-button>
                                    </strong>
                                </div>
                                <p class="comment-content">{{ comment.content }}</p>
                                <div class="comment-actions">
                                    <span class="comment-time">{{ formatRelativeTime(new Date(comment.time)) }}</span>
                                    <div class="comment-actions__right">
                                        <button class="comment-like comment-like--icon"
                                            :class="{ active: comment.liked, 'like-bump': isCommentLikeFx(comment.id) }"
                                            type="button" aria-label="点赞评论" @click="toggleCommentLike(comment)">
                                            <i :class="comment.liked ? 'fa-solid fa-thumbs-up' : 'fa-regular fa-thumbs-up'"
                                                aria-hidden="true"></i>
                                        </button>
                                        <span class="comment-like-count">{{ comment.likeCount }}</span>
                                        <button class="comment-reply" type="button"
                                            @click="toggleReplyBox(comment)">回复</button>
                                        <button class="comment-report" type="button"
                                            @click="reportComment(comment)">举报</button>
                                        <button v-if="canDeleteComment(comment)" class="comment-delete" type="button"
                                            @click="openDeleteModal('comment', comment)">删除</button>
                                        <span class="comment-reply-count" type="info" effect="plain">回复 {{ comment.replyCount }}</span>
                                    </div>
                                </div>
                                <div v-if="comment.showReply && comment.replyBoxAt === 'comment'" class="reply-box" :data-reply-box-at="'comment'">
                                    <div class="reply-input">
                                        <el-autocomplete
                                            v-model="replyDrafts[comment.id]"
                                            :fetch-suggestions="emptySuggestions"
                                            :trigger-on-focus="false"
                                            :placeholder="'回复 ' + (replyTargets[comment.id] || comment.replyToName || comment.author)"
                                            :maxlength="500"
                                            @keyup.enter="postReply(comment, replyTargets[comment.id])"
                                        />
                                        <span class="input-char-count">{{ replyCharCount(comment.id) }}/500</span>
                                        <el-button v-if="replyDrafts[comment.id] && replyDrafts[comment.id].trim()"
                                            plain class="search-clear" native-type="button" aria-label="清空回复"
                                            @click="clearReplyDraft(comment)">
                                            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                                        </el-button>
                                        <el-button round plain native-type="button"
                                            @click="closeReplyBox(comment)">关闭</el-button>
                                        <el-button round type="primary" native-type="button"
                                            :disabled="!replyDrafts[comment.id] || !replyDrafts[comment.id].trim()"
                                            @click="postReply(comment, replyTargets[comment.id])">回复</el-button>
                                    </div>
                                </div>
                                <div v-if="comment.replies && comment.replies.length" class="reply-list"
                                    :class="{ 'reply-list--expanded': comment.replyExpanded }">
                                    <transition-group name="reply-item-fade" tag="div" class="reply-list__inner">
                                        <div v-for="reply in visibleReplies(comment)" :key="reply.id"
                                            class="reply-item-wrap">
                                            <div class="reply-item" :data-reply-id="reply.id"
                                                :class="{ 'reply-item--targeted': isTargetedReply(reply.id) }">
                                                <span class="avatar-wrap avatar-wrap--comment">
                                                    <img class="reply-avatar" :src="reply.avatarUrl" :alt="reply.author"
                                                        @click="goUserProfile(reply.authorId)" />
                                                </span>
                                                <div class="reply-body">
                                                    <div class="reply-header">
                                                        <strong>
                                                            <span v-if="reply.authorPrefix" class="user-prefix"
                                                                :style="prefixStyle(reply.authorPrefix)">{{
                                                                    reply.authorPrefix.label }}</span>
                                                            <el-button class="author-name-link" native-type="button"
                                                                @click="goUserProfile(reply.authorId)">{{ reply.author
                                                                }}</el-button>
                                                            <el-badge v-if="isThreadAuthor(reply.authorId)"
                                                                class="author-badge" value="作者" />
                                                            <el-badge v-if="followBadge(reply.authorFollowState)"
                                                                class="author-follow-badge"
                                                                :value="followBadge(reply.authorFollowState)" />
                                                            <el-button v-if="canShowAvatarFollow(reply)"
                                                                class="comment-follow-icon"
                                                                :class="avatarFollowClass(reply.authorId)" type="button"
                                                                :title="followLabel(reply.authorFollowState)"
                                                                @click="toggleFollowUser(reply, 'avatar')">
                                                                <i :class="avatarFollowIcon(reply.authorId)"
                                                                    aria-hidden="true"></i>
                                                            </el-button>
                                                        </strong>
                                                        <span class="reply-to">回复</span>
                                                        <strong>{{ reply.replyToName || comment.author }}</strong>
                                                    </div>
                                                    <p class="reply-content">{{ reply.content }}</p>
                                                    <div class="comment-actions">
                                                        <span class="reply-time">{{ formatRelativeTime(new
                                                            Date(reply.time))
                                                            }}</span>
                                                        <button class="comment-like comment-like--icon"
                                                            :class="{ active: reply.liked, 'like-bump': isReplyLikeFx(reply.id) }"
                                                            type="button" aria-label="点赞回复" @click="toggleReplyLike(reply)">
                                                            <i :class="reply.liked ? 'fa-solid fa-thumbs-up' : 'fa-regular fa-thumbs-up'"
                                                                aria-hidden="true"></i>
                                                        </button>
                                                        <span class="comment-like-count">{{ reply.likeCount }}</span>
                                                        <button class="comment-reply" type="button"
                                                            @click="replyToReply(comment, reply)">回复</button>
                                                        <button class="comment-report" type="button"
                                                            @click="reportReply(reply)">举报</button>
                                                        <button v-if="canDeleteReply(reply)" class="comment-delete"
                                                            type="button"
                                                            @click="openDeleteModal('reply', comment, reply)">删除</button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div v-if="comment.showReply && comment.replyBoxAt === reply.id"
                                                class="reply-box reply-box--align" :data-reply-box-at="String(reply.id)">
                                                <div class="reply-box__spacer"></div>
                                                <div class="reply-input">
                                                    <el-autocomplete
                                                        round
                                                        v-model="replyDrafts[comment.id]"
                                                        :fetch-suggestions="emptySuggestions"
                                                        :trigger-on-focus="false"
                                                        :placeholder="'回复 ' + (replyTargets[comment.id] || comment.replyToName || comment.author)"
                                                        :maxlength="500"
                                                        @keyup.enter="postReply(comment, replyTargets[comment.id])"
                                                    />
                                                    <span class="input-char-count">{{ replyCharCount(comment.id) }}/500</span>
                                                    <el-button
                                                    round
                                                        v-if="replyDrafts[comment.id] && replyDrafts[comment.id].trim()"
                                                        plain class="search-clear" native-type="button"
                                                        aria-label="清空回复" @click="clearReplyDraft(comment)">
                                                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                                                    </el-button>
                                                    <el-button plain native-type="button"
                                                    round
                                                        @click="closeReplyBox(comment)">关闭</el-button>
                                                    <el-button type="primary" native-type="button"
                                                    round
                                                        :disabled="!replyDrafts[comment.id] || !replyDrafts[comment.id].trim()"
                                                        @click="postReply(comment, replyTargets[comment.id])">回复</el-button>
                                                </div>
                                            </div>
                                        </div>
                                    </transition-group>
                                </div>
                                <div v-if="comment.replyCount > 1" class="reply-toggle">
                                    <template v-if="!isLoggedIn">
                                        <button v-if="!comment.replyExpanded && guestExpandableReplies(comment) > 0"
                                            class="reply-load" type="button" @click="toggleReplies(comment)">展开{{
                                                guestExpandableReplies(comment) }}条回复</button>
                                        <button v-if="comment.replyExpanded" class="reply-load" type="button"
                                            @click="toggleReplies(comment)">收起</button>
                                        <template v-if="comment.replyCount > replyPreviewLimit">
                                            <span class="comment-preview-tip__text">未登录查看更多？</span>
                                            <button class="reply-load" type="button" @click="goLogin">去登录</button>
                                        </template>
                                    </template>
                                    <template v-else>
                                        <button v-if="!comment.replyExpanded && remainingReplies(comment) > 0"
                                            class="reply-load" type="button" @click="toggleReplies(comment)">展开{{
                                                remainingReplies(comment) }}条回复</button>
                                        <button v-else-if="comment.replyExpanded && remainingReplies(comment) > 0"
                                            class="reply-load" type="button" @click="loadMoreReplies(comment)">展开{{
                                                remainingReplies(comment) }}条回复</button>
                                        <button v-if="comment.replyExpanded" class="reply-load" type="button"
                                            @click="toggleReplies(comment)">收起</button>
                                    </template>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div v-if="!isLoggedIn && commentTotal > commentPreviewLimit" class="comment-preview-tip">
                        <span class="comment-preview-tip__text">未登录查看更多？</span>
                        <el-button plain native-type="button" @click="goLogin">去登录</el-button>
                    </div>
                    <el-pagination
                        v-if="isLoggedIn && commentTotal > commentPageSize"
                        class="comment-pagination"
                        background
                        layout="prev, pager, next, jumper"
                        :total="commentTotal"
                        :page-size="commentPageSize"
                        :current-page="commentPage"
                        @current-change="goCommentPage"
                    />
                </div>
            </div>
        </div>
        <teleport to="body">
            <el-dialog
                v-model="deleteDialogVisible"
                title="确认删除"
                width="420px"
                :close-on-click-modal="false"
                @close="closeDeleteDialog"
            >
                <div>确定删除这条{{ deleteTargetLabel() }}吗？</div>
                <template #footer>
                    <el-button plain native-type="button" @click="closeDeleteDialog">取消</el-button>
                    <el-button type="danger" native-type="button" @click="confirmDelete">删除</el-button>
                </template>
            </el-dialog>
            <el-dialog
                v-model="dialogVisible"
                :title="dialogTitle || '提示'"
                width="420px"
                :close-on-click-modal="false"
                @close="cancelDialog"
            >
                <div>{{ dialogMessage }}</div>
                <template #footer>
                    <el-button v-if="dialogShowCancel" plain native-type="button" @click="cancelDialog">{{
                                    dialogCancelLabel }}</el-button>
                    <el-button type="primary" native-type="button" @click="confirmDialog">{{ dialogConfirmLabel
                            }}</el-button>
                </template>
            </el-dialog>
        </teleport>
    </section>
</template>

<script>
import { baseLogout, createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElImageViewer, ElMessage } from 'element-plus';

export default {
    name: 'PostDetailPage',
    data() {
        return {
            ...createBaseData(),
            threadId: '',
            thread: null,
            loading: false,
            offlineMode: false,
            commentText: '',
            comments: [],
            commentPage: 1,
            commentPageSize: 10,
            commentTotal: 0,
            commentPreviewLimit: 5,
            commentJump: '',
            commentLoading: false,
            sendCooldownMs: 3000,
            lastCommentSentAt: 0,
            lastReplySentAt: 0,
            replyPageSize: 5,
            replyPreviewLimit: 5,
            replyDrafts: {},
            replyTargets: {},
            deleteTarget: null,
            deleteDialogVisible: false,
            wsClient: null,
            followActionFxByAuthor: {},
            followAvatarFxByAuthor: {},
            threadLikeFx: false,
            commentLikeFxById: {},
            replyLikeFxById: {},
            targetCommentId: '',
            targetReplyId: '',
            highlightedCommentId: '',
            highlightedReplyId: '',
            highlightTimer: null,
            threadImagePreviewList: [],
            threadImageViewerVisible: false,
            threadImageViewerIndex: 0,
            threadContentObserver: null,
            threadEnhanceTimer: null,
            isEnhancingThreadContent: false
        };
    },
    computed: {
        ...sharedComputed,
        timeLabel() {
            if (!this.thread) {
                return '';
            }
            const createdAt = new Date(this.thread.time);
            const updatedAt = this.thread.updatedAt ? new Date(this.thread.updatedAt) : null;
            if (updatedAt && !Number.isNaN(updatedAt.getTime()) && updatedAt.getTime() > createdAt.getTime()) {
                return '编辑于';
            }
            return '发布于';
        },
        timeText() {
            if (!this.thread) {
                return '';
            }
            const createdAt = new Date(this.thread.time);
            const updatedAt = this.thread.updatedAt ? new Date(this.thread.updatedAt) : null;
            const target = updatedAt && updatedAt.getTime() > createdAt.getTime() ? updatedAt : createdAt;
            return this.formatDateTime(target);
        },
        commentTotalPages() {
            if (!this.commentTotal) {
                return 1;
            }
            return Math.ceil(this.commentTotal / this.commentPageSize);
        },
        commentCharCount() {
            return this.textLength(this.commentText);
        }
    },
    methods: {
        ...sharedMethods,
        textLength(value) {
            return Array.from(String(value || '')).length;
        },
        replyCharCount(commentId) {
            return this.textLength(this.replyDrafts[commentId]);
        },
        isSelfUser(userId) {
            return Boolean(this.currentUser && String(this.currentUser.id) === String(userId || ''));
        },
        normalizeFollowState(entity) {
            if (!entity || typeof entity !== 'object') {
                return;
            }
            const following = Boolean(entity.authorFollowing ?? entity.following);
            const followedBy = Boolean(entity.authorFollowedBy ?? entity.followedBy);
            entity.authorFollowing = following;
            entity.authorFollowedBy = followedBy;
            if (following && followedBy) {
                entity.authorFollowState = 'mutual';
            } else if (following) {
                entity.authorFollowState = 'following';
            } else if (followedBy) {
                entity.authorFollowState = 'followedBy';
            } else {
                entity.authorFollowState = 'none';
            }
        },
        inferFollowStateByAuthor(authorId, fallbackEntity = null) {
            const targetAuthorId = String(authorId || '');
            if (!targetAuthorId) {
                return {
                    authorFollowing: false,
                    authorFollowedBy: false,
                    authorFollowState: 'none'
                };
            }
            if (this.isSelfUser(targetAuthorId)) {
                return {
                    authorFollowing: false,
                    authorFollowedBy: false,
                    authorFollowState: 'none'
                };
            }

            let following = false;
            let followedBy = false;

            const absorb = (entity) => {
                if (!entity || String(entity.authorId || '') !== targetAuthorId) {
                    return;
                }
                if (entity.authorFollowing === true) {
                    following = true;
                }
                if (entity.authorFollowedBy === true) {
                    followedBy = true;
                }
                if (entity.authorFollowState === 'following' || entity.authorFollowState === 'mutual') {
                    following = true;
                }
                if (entity.authorFollowState === 'followedBy' || entity.authorFollowState === 'mutual') {
                    followedBy = true;
                }
            };

            absorb(fallbackEntity);

            if (this.thread) {
                absorb(this.thread);
            }
            this.comments.forEach((comment) => {
                absorb(comment);
                (comment.replies || []).forEach((reply) => absorb(reply));
            });

            return {
                authorFollowing: following,
                authorFollowedBy: followedBy,
                authorFollowState: following && followedBy
                    ? 'mutual'
                    : following
                        ? 'following'
                        : followedBy
                            ? 'followedBy'
                            : 'none'
            };
        },
        applyInferredFollowState(entity) {
            if (!entity || !entity.authorId) {
                return;
            }
            const inferred = this.inferFollowStateByAuthor(entity.authorId, entity);
            entity.authorFollowing = inferred.authorFollowing;
            entity.authorFollowedBy = inferred.authorFollowedBy;
            entity.authorFollowState = inferred.authorFollowState;
        },
        followLabel(state) {
            if (state === 'mutual') {
                return '互相关注';
            }
            if (state === 'following') {
                return '已关注';
            }
            if (state === 'followedBy') {
                return '回关';
            }
            return '关注';
        },
        followBadge(state) {
            if (state === 'mutual') {
                return '互相关注';
            }
            if (state === 'following') {
                return '已关注';
            }
            return '';
        },
        boardPathText(thread) {
            if (!thread) {
                return '';
            }
            const moduleName = String(thread.moduleName || '').trim();
            const boardName = String(thread.boardName || '').trim();
            if (moduleName && boardName) {
                return `${moduleName}-${boardName}`;
            }
            return boardName || moduleName;
        },
        followActionClass(authorId) {
            const key = String(authorId || '');
            return this.followActionFxByAuthor[key] || '';
        },
        followButtonIcon(authorId, followState) {
            const key = String(authorId || '');
            const fxClass = this.followActionFxByAuthor[key] || '';
            if (fxClass === 'follow-action--follow' || fxClass === 'follow-action--refollow') {
                return 'fa-solid fa-check follow-icon-check-animate';
            }
            if (followState === 'mutual') {
                return 'fa-solid fa-arrow-right-arrow-left';
            }
            if (followState === 'following' || followState === 'mutual') {
                return 'fa-solid fa-check';
            }
            return 'fa-solid fa-plus';
        },
        triggerFollowAction(authorId, actionType) {
            const key = String(authorId || '');
            if (!key) {
                return;
            }
            this.followActionFxByAuthor = {
                ...this.followActionFxByAuthor,
                [key]: `follow-action--${actionType}`
            };
            window.setTimeout(() => {
                const next = { ...this.followActionFxByAuthor };
                delete next[key];
                this.followActionFxByAuthor = next;
            }, 420);
        },
        canShowAvatarFollow(entity) {
            if (!entity || !entity.authorId || this.isSelfUser(entity.authorId)) {
                return false;
            }
            const key = String(entity.authorId || '');
            const fxState = this.followAvatarFxByAuthor[key] || '';
            if (fxState === 'success') {
                return true;
            }
            const state = entity.authorFollowState || 'none';
            return state === 'none' || state === 'followedBy';
        },
        avatarFollowClass(authorId) {
            const key = String(authorId || '');
            const fxState = this.followAvatarFxByAuthor[key] || '';
            return {
                'is-success': fxState === 'success'
            };
        },
        avatarFollowIcon(authorId) {
            const key = String(authorId || '');
            const fxState = this.followAvatarFxByAuthor[key] || '';
            if (fxState === 'success') {
                return 'fa-solid fa-check';
            }
            return 'fa-solid fa-plus';
        },
        triggerAvatarFollowSuccess(authorId) {
            const key = String(authorId || '');
            if (!key) {
                return;
            }
            this.followAvatarFxByAuthor = {
                ...this.followAvatarFxByAuthor,
                [key]: 'success'
            };
            window.setTimeout(() => {
                const next = { ...this.followAvatarFxByAuthor };
                delete next[key];
                this.followAvatarFxByAuthor = next;
            }, 860);
        },
        triggerThreadLikeFx() {
            this.threadLikeFx = true;
            window.setTimeout(() => {
                this.threadLikeFx = false;
            }, 320);
        },
        triggerCommentLikeFx(commentId) {
            const key = String(commentId || '');
            if (!key) {
                return;
            }
            this.commentLikeFxById = {
                ...this.commentLikeFxById,
                [key]: true
            };
            window.setTimeout(() => {
                const next = { ...this.commentLikeFxById };
                delete next[key];
                this.commentLikeFxById = next;
            }, 320);
        },
        triggerReplyLikeFx(replyId) {
            const key = String(replyId || '');
            if (!key) {
                return;
            }
            this.replyLikeFxById = {
                ...this.replyLikeFxById,
                [key]: true
            };
            window.setTimeout(() => {
                const next = { ...this.replyLikeFxById };
                delete next[key];
                this.replyLikeFxById = next;
            }, 320);
        },
        isCommentLikeFx(commentId) {
            return Boolean(this.commentLikeFxById[String(commentId || '')]);
        },
        isReplyLikeFx(replyId) {
            return Boolean(this.replyLikeFxById[String(replyId || '')]);
        },
        applyThreadLikePayload(payload = {}) {
            if (!this.thread || String(this.thread.id || '') !== String(payload.threadId || '')) {
                return;
            }
            this.thread.likeCount = Number(payload.likeCount || 0);
            if (this.currentUser && String(this.currentUser.id || '') === String(payload.userId || '')) {
                this.thread.liked = Boolean(payload.liked);
            }
            this.triggerThreadLikeFx();
        },
        applyCommentLikePayload(payload = {}) {
            if (String(this.threadId || '') !== String(payload.threadId || '')) {
                return;
            }
            const target = this.comments.find((comment) => String(comment.id || '') === String(payload.commentId || ''));
            if (!target) {
                return;
            }
            target.likeCount = Number(payload.likeCount || 0);
            if (this.currentUser && String(this.currentUser.id || '') === String(payload.userId || '')) {
                target.liked = Boolean(payload.liked);
            }
            this.triggerCommentLikeFx(target.id);
        },
        applyReplyLikePayload(payload = {}) {
            if (String(this.threadId || '') !== String(payload.threadId || '')) {
                return;
            }
            const comment = this.comments.find((item) => String(item.id || '') === String(payload.commentId || ''));
            if (!comment) {
                return;
            }
            const target = (comment.replies || []).find((reply) => String(reply.id || '') === String(payload.replyId || ''));
            if (!target) {
                return;
            }
            target.likeCount = Number(payload.likeCount || 0);
            if (this.currentUser && String(this.currentUser.id || '') === String(payload.userId || '')) {
                target.liked = Boolean(payload.liked);
            }
            this.triggerReplyLikeFx(target.id);
        },
        handleNewReplyPayload(payload = {}) {
            if (!payload || String(payload.threadId || '') !== String(this.threadId || '')) {
                return;
            }
            const comment = this.comments.find((item) => String(item.id || '') === String(payload.commentId || ''));
            if (!comment) {
                return;
            }
            const exists = (comment.replies || []).some((item) => String(item.id || '') === String(payload.id || ''));
            if (!exists) {
                const normalized = {
                    ...payload,
                    authorOnline: this.resolveAuthorOnline(payload.authorOnline, payload.authorId)
                };
                this.applyInferredFollowState(normalized);
                comment.replies.push(normalized);
                this.sortReplies(comment.replies);
            }
            comment.replyCount = Number(comment.replyCount || 0) + (exists ? 0 : 1);
            comment.replyTotal = Number(comment.replyTotal || 0) + (exists ? 0 : 1);
            comment.replyExpanded = true;
        },
        goUserProfile(userId) {
            if (!userId) {
                return;
            }
            if (this.isSelfUser(userId)) {
                this.$router.push('/profile');
                return;
            }
            this.$router.push({ path: '/user', query: { id: userId, from: this.$route.fullPath } });
        },
        applyFollowStateByAuthor(authorId, state, following, followedBy) {
            if (!authorId) {
                return;
            }
            const applyState = (entity) => {
                if (!entity || String(entity.authorId || '') !== String(authorId)) {
                    return;
                }
                entity.authorFollowState = state;
                entity.authorFollowing = Boolean(following);
                entity.authorFollowedBy = Boolean(followedBy);
            };
            if (this.thread && String(this.thread.authorId || '') === String(authorId)) {
                this.thread.authorFollowState = state;
                this.thread.authorFollowing = Boolean(following);
                this.thread.authorFollowedBy = Boolean(followedBy);
            }
            this.comments.forEach((comment) => {
                applyState(comment);
                (comment.replies || []).forEach((reply) => applyState(reply));
            });
        },
        async toggleFollowUser(entity, source = 'button') {
            if (!entity || !entity.authorId) {
                return;
            }
            if (this.isSelfUser(entity.authorId)) {
                return;
            }
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            const currentState = entity.authorFollowState || 'none';
            const method = currentState === 'following' || currentState === 'mutual' ? 'DELETE' : 'POST';
            if (method === 'DELETE') {
                const confirmed = await this.showConfirm({
                    title: '确认取消关注',
                    message: '确定取消关注该用户吗？',
                    confirmLabel: '取消关注',
                    cancelLabel: '再想想'
                });
                if (!confirmed) {
                    return;
                }
            }
            const actionType = method === 'DELETE'
                ? 'unfollow'
                : (currentState === 'followedBy' ? 'refollow' : 'follow');
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/users/${entity.authorId}/follow`, {
                    method,
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                this.applyFollowStateByAuthor(entity.authorId, response.data.followState, response.data.following, response.data.followedBy);
                this.triggerFollowAction(entity.authorId, actionType);
                if (source === 'avatar' && method === 'POST') {
                    this.triggerAvatarFollowSuccess(entity.authorId);
                }
            } catch (error) {
                this.offlineMode = true;
            }
        },
        resolveAuthorOnline(online, authorId) {
            if (this.currentUser && String(this.currentUser.id) === String(authorId)) {
                return true;
            }
            return Boolean(online);
        },
        isThreadAuthor(authorId) {
            if (!this.thread) {
                return false;
            }
            return String(authorId || '') === String(this.thread.authorId || '');
        },
        async fetchThread() {
            if (!this.threadId) {
                this.loading = false;
                return;
            }

            this.loading = true;
            try {
                const headers = {};
                if (this.token) {
                    headers.Authorization = `Bearer ${this.token}`;
                }
                const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.threadId}`, { headers });
                this.thread = response.data;
                this.commentTotal = Number(this.thread.commentCount || 0);
                if (!this.thread.tags) {
                    this.thread.tags = [];
                }
                if (typeof this.thread.likeCount !== 'number') {
                    this.thread.likeCount = 0;
                }
                this.thread.liked = Boolean(this.thread.liked);
                this.thread.authorOnline = this.resolveAuthorOnline(this.thread.authorOnline, this.thread.authorId);
                this.normalizeFollowState(this.thread);
                this.offlineMode = false;
                await this.trackView();
                await this.fetchComments(1);
                await this.locateAndScrollToTarget();
                this.$nextTick(() => {
                    this.setupThreadContentEnhancements();
                });
            } catch (error) {
                this.offlineMode = true;
                const threads = this.getMockThreads();
                this.thread = threads.find((item) => item.id === this.threadId) || threads[0] || null;
                if (this.thread) {
                    this.commentTotal = this.thread.comments ? this.thread.comments.length : 0;
                    this.thread.likeCount = Number(this.thread.likeCount || 0);
                    this.thread.liked = Boolean(this.thread.liked);
                    this.comments = (this.thread.comments || []).map((comment) => ({
                        ...comment,
                        avatarUrl: 'img/head/default_head.png',
                        authorFollowing: false,
                        authorFollowedBy: false,
                        authorFollowState: 'none',
                        replyToName: comment.author,
                        replyBoxAt: 'comment',
                        replyCount: 0,
                        likeCount: 0,
                        liked: false,
                        replies: [],
                        replyPage: 1,
                        replyTotal: 0,
                        replyLoading: false,
                        replyExpanded: false
                    }));
                    this.$nextTick(() => {
                        this.setupThreadContentEnhancements();
                    });
                }
            } finally {
                this.loading = false;
            }
        },
        async trackView() {
            if (!this.thread) {
                return;
            }
            const headers = {};
            if (this.token) {
                headers.Authorization = `Bearer ${this.token}`;
            }
            const guestId = localStorage.getItem('guestId') || '';
            if (guestId) {
                headers['X-Guest-Id'] = guestId;
            }
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.thread.id}/views`, {
                    method: 'POST',
                    headers
                });
                if (response.data && response.data.guestId) {
                    localStorage.setItem('guestId', response.data.guestId);
                }
                if (response.data && typeof response.data.viewCount === 'number') {
                    this.thread.viewCount = response.data.viewCount;
                }
            } catch (error) {
                this.offlineMode = true;
            }
        },
        async fetchComments(page = 1) {
            if (!this.threadId) {
                return;
            }
            this.commentLoading = true;
            try {
                const headers = {};
                if (this.token) {
                    headers.Authorization = `Bearer ${this.token}`;
                }
                const safePage = this.isLoggedIn ? page : 1;
                const requestCommentPageSize = this.isLoggedIn ? this.commentPageSize : this.commentPreviewLimit;
                const requestReplyPageSize = this.isLoggedIn ? this.replyPageSize : this.replyPreviewLimit;
                const response = await this.fetchJson(
                    `${this.apiBase}/api/threads/${this.threadId}/comments?page=${safePage}&pageSize=${requestCommentPageSize}&replyPageSize=${requestReplyPageSize}`,
                    { headers }
                );
                const payload = response.data;
                this.commentPage = payload.page;
                this.commentPageSize = payload.pageSize;
                this.commentTotal = payload.total;
                this.comments = (payload.comments || []).map((comment) => ({
                    ...comment,
                    authorOnline: this.resolveAuthorOnline(comment.authorOnline, comment.authorId),
                    replies: (comment.replies || []).map((reply) => ({
                        ...reply,
                        authorOnline: this.resolveAuthorOnline(reply.authorOnline, reply.authorId)
                    })),
                    replyToName: comment.author,
                    replyBoxAt: 'comment',
                    replyPage: 1,
                    replyTotal: comment.replyCount,
                    replyLoading: false,
                    replyExpanded: false
                }));
                this.comments.forEach((comment) => {
                    this.normalizeFollowState(comment);
                    (comment.replies || []).forEach((reply) => this.normalizeFollowState(reply));
                    this.sortReplies(comment.replies);
                });
            } catch (error) {
                this.comments = [];
                this.offlineMode = true;
            } finally {
                this.commentLoading = false;
            }
        },
        async fetchProfile() {
            if (!this.token) {
                return;
            }
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                this.currentUser = response.user;
                localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
            } catch (error) {
                this.logout();
            }
        },
        requireLoginOrRedirect() {
            if (this.token) {
                return true;
            }
            this.loadAuthFromStorage();
            if (!this.token) {
                this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath } });
                return false;
            }
            return true;
        },
        async toggleThreadLike() {
            if (!this.thread) {
                return;
            }
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.thread.id}/likes`, {
                    method: this.thread.liked ? 'DELETE' : 'POST',
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                this.thread.liked = response.data.liked;
                this.thread.likeCount = response.data.likeCount;
                this.triggerThreadLikeFx();
            } catch (error) {
                this.offlineMode = true;
            }
        },
        async postComment() {
            if (!this.commentText.trim() || !this.thread) {
                return;
            }
            if (this.textLength(this.commentText) > 500) {
                ElMessage.error('评论内容不能超过500字');
                return;
            }
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (!this.ensureSendAllowed('comment')) {
                return;
            }
            const payload = {
                content: this.commentText.trim(),
                threadId: this.thread.id
            };
            try {
                await this.fetchJson(`${this.apiBase}/api/threads/${this.thread.id}/comments`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.token}`
                    },
                    body: JSON.stringify(payload)
                });
                this.commentText = '';
                await this.fetchComments(1);
            } catch (error) {
                this.lastCommentSentAt = 0;
                if (this.handleCommentReplySendError(error)) {
                    return;
                }
                this.offlineMode = true;
            }
        },
        clearCommentInput() {
            this.commentText = '';
        },
        async postReply(comment, replyToNameOverride) {
            const replyText = String(this.replyDrafts[comment.id] || '').trim();
            if (!replyText) {
                return;
            }
            if (this.textLength(replyText) > 500) {
                ElMessage.error('回复内容不能超过500字');
                return;
            }
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (!this.ensureSendAllowed('reply')) {
                return;
            }
            const replyToName = replyToNameOverride || this.replyTargets[comment.id] || comment.replyToName || comment.author;
            const replyToId = comment.replyBoxAt && comment.replyBoxAt !== 'comment' ? comment.replyBoxAt : null;
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.thread.id}/comments/${comment.id}/replies`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.token}`
                    },
                    body: JSON.stringify({ content: replyText, replyToName, replyToId })
                });
                const reply = response.data;
                const exists = (comment.replies || []).some((item) => String(item.id || '') === String(reply.id || ''));
                if (!exists) {
                    this.applyInferredFollowState(reply);
                    comment.replies.push(reply);
                    this.sortReplies(comment.replies);
                    comment.replyCount += 1;
                    comment.replyTotal += 1;
                }
                this.replyDrafts[comment.id] = '';
                comment.replyToName = comment.author;
                comment.replyBoxAt = 'comment';
                comment.showReply = false;
                comment.replyExpanded = true;
                delete this.replyTargets[comment.id];
            } catch (error) {
                this.lastReplySentAt = 0;
                if (this.handleCommentReplySendError(error)) {
                    return;
                }
                this.offlineMode = true;
            }
        },
        clearReplyDraft(comment) {
            this.replyDrafts[comment.id] = '';
        },
        async loadMoreReplies(comment) {
            if (!this.isLoggedIn) {
                return;
            }
            if (comment.replyLoading) {
                return;
            }
            if (comment.replies.length >= comment.replyCount) {
                return;
            }
            const nextPage = comment.replyPage + 1;
            comment.replyLoading = true;
            try {
                const headers = {};
                if (this.token) {
                    headers.Authorization = `Bearer ${this.token}`;
                }
                const response = await this.fetchJson(
                    `${this.apiBase}/api/threads/${this.thread.id}/comments/${comment.id}/replies?page=${nextPage}&pageSize=${this.replyPageSize}`,
                    { headers }
                );
                const payload = response.data;
                comment.replies.push(
                    ...(payload.replies || []).map((reply) => ({
                        ...reply,
                        authorOnline: this.resolveAuthorOnline(reply.authorOnline, reply.authorId)
                    }))
                );
                this.sortReplies(comment.replies);
                comment.replyPage = payload.page;
                comment.replyTotal = payload.total;
            } catch (error) {
                this.offlineMode = true;
            } finally {
                comment.replyLoading = false;
            }
        },
        sortReplies(replies) {
            if (!Array.isArray(replies)) {
                return;
            }
            replies.sort((a, b) => {
                const likeDiff = Number(b.likeCount || 0) - Number(a.likeCount || 0);
                if (likeDiff !== 0) {
                    return likeDiff;
                }
                return new Date(b.time).getTime() - new Date(a.time).getTime();
            });
        },
        async copyTextToClipboard(text) {
            const content = String(text || '');
            if (!content.trim()) {
                throw new Error('empty code');
            }
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(content);
                return;
            }
            const textarea = document.createElement('textarea');
            textarea.value = content;
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            const copied = document.execCommand('copy');
            document.body.removeChild(textarea);
            if (!copied) {
                throw new Error('copy failed');
            }
        },
        async copyThreadCodeBlock(text) {
            try {
                await this.copyTextToClipboard(text);
                ElMessage.success('代码已复制');
            } catch (error) {
                ElMessage.error('复制失败，请手动复制');
            }
        },
        setupThreadCodeCopyButtons() {
            const container = this.$refs.threadContent;
            if (!container) {
                return;
            }
            const codeBlocks = container.querySelectorAll('pre');
            codeBlocks.forEach((block) => {
                if (block.querySelector('.thread-code-copy-btn')) {
                    return;
                }
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'thread-code-copy-btn';
                button.setAttribute('aria-label', '复制代码');
                button.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>';
                button.onclick = (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const codeElement = block.querySelector('code');
                    const content = codeElement ? codeElement.textContent : block.textContent;
                    this.copyThreadCodeBlock(content || '');
                };
                block.appendChild(button);
            });
        },
        bindThreadImagePreviewClicks(container) {
            const previewImages = Array.from(
                container.querySelectorAll('.thread-content-el-image .el-image__inner.el-image__preview, .thread-content img')
            );
            this.threadImagePreviewList = previewImages
                .map((img) => String(img.getAttribute('src') || '').trim())
                .filter(Boolean);
            previewImages.forEach((imgNode, index) => {
                const openPreview = (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    this.openThreadImageViewer(index);
                };
                imgNode.style.cursor = 'zoom-in';
                imgNode.onclick = openPreview;
                const wrap = imgNode.closest('.thread-content-el-image__inner');
                if (wrap) {
                    wrap.style.cursor = 'zoom-in';
                    wrap.onclick = openPreview;
                }
            });
        },
        teardownThreadImagePreview() {
            this.threadImagePreviewList = [];
            this.threadImageViewerVisible = false;
            this.threadImageViewerIndex = 0;
        },
        openThreadImageViewer(index) {
            this.threadImageViewerIndex = Math.max(0, Number(index || 0));
            this.threadImageViewerVisible = true;
        },
        closeThreadImageViewer() {
            this.threadImageViewerVisible = false;
        },
        getThreadImageRenderMeta(imageNode) {
            const src = String(imageNode?.getAttribute('src') || '').trim();
            const alt = String(imageNode?.getAttribute('alt') || '').trim();
            const dataWidth = Number(imageNode?.getAttribute('data-width') || imageNode?.getAttribute('width') || 0);
            const styleWidthMatch = String(imageNode?.getAttribute('style') || '').match(/width\s*:\s*(\d+(?:\.\d+)?)px/i);
            const styleWidth = styleWidthMatch ? Number(styleWidthMatch[1]) : 0;
            const renderWidth = Number.isFinite(dataWidth) && dataWidth > 0
                ? dataWidth
                : (Number.isFinite(styleWidth) && styleWidth > 0 ? styleWidth : 0);
            const align = String(imageNode?.getAttribute('data-align') || '').trim().toLowerCase();
            const margin = align === 'left'
                ? '10px auto 10px 0'
                : (align === 'right' ? '10px 0 10px auto' : '10px auto');
            return {
                src,
                alt,
                renderWidth,
                margin
            };
        },
        createThreadElImageNode(imageMeta) {
            const outer = document.createElement('span');
            outer.className = 'thread-content-el-image';

            const elImage = document.createElement('div');
            elImage.className = 'el-image thread-content-el-image__inner';
            elImage.style.display = 'block';
            elImage.style.maxWidth = '100%';
            elImage.style.margin = imageMeta.margin;
            elImage.style.width = imageMeta.renderWidth > 0 ? `${Math.round(imageMeta.renderWidth)}px` : 'auto';

            const innerImg = document.createElement('img');
            innerImg.className = 'el-image__inner el-image__preview';
            innerImg.setAttribute('src', imageMeta.src);
            innerImg.setAttribute('alt', imageMeta.alt);
            innerImg.style.objectFit = 'cover';
            innerImg.style.maxWidth = '100%';
            innerImg.style.height = 'auto';
            innerImg.style.display = 'block';

            elImage.appendChild(innerImg);
            outer.appendChild(elImage);
            return outer;
        },
        convertThreadContentImagesToElImage(container) {
            const imageNodes = Array.from(container.querySelectorAll('img'))
                .filter((img) => !img.closest('.thread-content-el-image'));
            imageNodes.forEach((imageNode) => {
                const meta = this.getThreadImageRenderMeta(imageNode);
                if (!meta.src) {
                    return;
                }
                imageNode.replaceWith(this.createThreadElImageNode(meta));
            });
            this.bindThreadImagePreviewClicks(container);
        },
        setupThreadImagePreview() {
            const container = this.$refs.threadContent;
            if (!container) {
                return;
            }
            this.closeThreadImageViewer();
            this.convertThreadContentImagesToElImage(container);
            if (!this.threadImagePreviewList.length) {
                return;
            }
        },
        scheduleThreadContentEnhancements() {
            if (this.threadEnhanceTimer) {
                clearTimeout(this.threadEnhanceTimer);
                this.threadEnhanceTimer = null;
            }
            this.threadEnhanceTimer = window.setTimeout(() => {
                this.threadEnhanceTimer = null;
                this.$nextTick(() => {
                    this.setupThreadContentEnhancements();
                });
            }, 0);
        },
        observeThreadContentChanges() {
            const container = this.$refs.threadContent;
            if (!container) {
                return;
            }
            if (this.threadContentObserver) {
                this.threadContentObserver.disconnect();
                this.threadContentObserver = null;
            }
            this.threadContentObserver = new MutationObserver(() => {
                if (this.isEnhancingThreadContent) {
                    return;
                }
                this.scheduleThreadContentEnhancements();
            });
            this.threadContentObserver.observe(container, {
                childList: true,
                subtree: true
            });
        },
        disconnectThreadContentObserver() {
            if (this.threadContentObserver) {
                this.threadContentObserver.disconnect();
                this.threadContentObserver = null;
            }
            if (this.threadEnhanceTimer) {
                clearTimeout(this.threadEnhanceTimer);
                this.threadEnhanceTimer = null;
            }
        },
        setupThreadContentEnhancements() {
            const container = this.$refs.threadContent;
            if (!container || this.isEnhancingThreadContent) {
                return;
            }
            this.isEnhancingThreadContent = true;
            try {
                this.setupThreadCodeCopyButtons();
                this.setupThreadImagePreview();
            } finally {
                this.isEnhancingThreadContent = false;
            }
            this.observeThreadContentChanges();
        },
        visibleReplies(comment) {
            if (!comment || !Array.isArray(comment.replies)) {
                return [];
            }
            if (!this.isLoggedIn) {
                if (comment.replyExpanded) {
                    return comment.replies.slice(0, this.replyPreviewLimit);
                }
                return comment.replies.slice(0, 1);
            }
            if (comment.replyExpanded) {
                return comment.replies;
            }
            return comment.replies.slice(0, 1);
        },
        guestExpandableReplies(comment) {
            if (!comment) {
                return 0;
            }
            const total = Number(comment.replyCount || 0);
            if (total <= 1) {
                return 0;
            }
            return Math.min(total - 1, Math.max(this.replyPreviewLimit - 1, 0));
        },
        remainingReplies(comment) {
            if (!comment) {
                return 0;
            }
            if (!this.isLoggedIn) {
                const shown = comment.replyExpanded
                    ? Math.min(Number(comment.replies?.length || 0), this.replyPreviewLimit)
                    : Math.min(Number(comment.replies?.length || 0), 1);
                return Math.max(Number(comment.replyCount || 0) - shown, 0);
            }
            const shown = comment.replyExpanded ? comment.replies.length : Math.min(comment.replies.length, 1);
            return Math.max(comment.replyCount - shown, 0);
        },
        async toggleReplies(comment) {
            if (comment.replyExpanded) {
                comment.replyExpanded = false;
                return;
            }
            comment.replyExpanded = true;
            if (this.isLoggedIn && comment.replyCount > 0) {
                const initialTarget = Math.min(Number(comment.replyCount || 0), this.replyPageSize);
                while ((comment.replies || []).length < initialTarget) {
                    const beforeLength = (comment.replies || []).length;
                    await this.loadMoreReplies(comment);
                    if ((comment.replies || []).length <= beforeLength) {
                        break;
                    }
                }
            }
        },
        async toggleCommentLike(comment) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/comments/${comment.id}/likes`, {
                    method: comment.liked ? 'DELETE' : 'POST',
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                comment.liked = response.data.liked;
                comment.likeCount = response.data.likeCount;
                this.triggerCommentLikeFx(comment.id);
            } catch (error) {
                this.offlineMode = true;
            }
        },
        async toggleReplyLike(reply) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            try {
                const response = await this.fetchJson(`${this.apiBase}/api/replies/${reply.id}/likes`, {
                    method: reply.liked ? 'DELETE' : 'POST',
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                reply.liked = response.data.liked;
                reply.likeCount = response.data.likeCount;
                this.triggerReplyLikeFx(reply.id);
            } catch (error) {
                this.offlineMode = true;
            }
        },
        canDeleteComment(comment) {
            return Boolean(this.currentUser && String(comment.authorId || '') === String(this.currentUser.id || ''));
        },
        canDeleteReply(reply) {
            return Boolean(this.currentUser && String(reply.authorId || '') === String(this.currentUser.id || ''));
        },
        deleteTargetLabel() {
            if (!this.deleteTarget) {
                return '';
            }
            return this.deleteTarget.type === 'comment' ? '评论' : '回复';
        },
        async openDeleteModal(type, comment, reply) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (type === 'comment' && !this.canDeleteComment(comment)) {
                return;
            }
            if (type === 'reply' && !this.canDeleteReply(reply)) {
                return;
            }
            this.deleteTarget = { type, comment, reply };
            this.deleteDialogVisible = true;
        },
        closeDeleteDialog() {
            this.deleteDialogVisible = false;
            this.deleteTarget = null;
        },
        async confirmDelete() {
            if (!this.deleteTarget) {
                return;
            }
            const { type, comment, reply } = this.deleteTarget;
            if (type === 'comment') {
                await this.deleteComment(comment);
            } else if (type === 'reply') {
                await this.deleteReply(comment, reply);
            }
            this.deleteDialogVisible = false;
            this.deleteTarget = null;
        },
        async deleteComment(comment) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (!this.canDeleteComment(comment)) {
                return;
            }
            try {
                await this.fetchJson(`${this.apiBase}/api/comments/${comment.id}`, {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                this.comments = this.comments.filter((item) => item.id !== comment.id);
                this.commentTotal = Math.max(this.commentTotal - 1, 0);
            } catch (error) {
                this.offlineMode = true;
            }
        },
        async deleteReply(comment, reply) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (!this.canDeleteReply(reply)) {
                return;
            }
            try {
                await this.fetchJson(`${this.apiBase}/api/replies/${reply.id}`, {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${this.token}`
                    }
                });
                comment.replies = comment.replies.filter((item) => item.id !== reply.id);
                comment.replyCount = Math.max(comment.replyCount - 1, 0);
                comment.replyTotal = Math.max(comment.replyTotal - 1, 0);
            } catch (error) {
                this.offlineMode = true;
            }
        },
        scrollToContentTop() {
            const header = document.querySelector('.site-header');
            const content = document.querySelector('.post-detail-content-grid');
            const headerHeight = header ? header.offsetHeight : 0;
            const offset = 12;
            if (!content) {
                window.scrollTo({ top: 0, behavior: 'auto' });
                return;
            }
            const absoluteTop = window.pageYOffset + content.getBoundingClientRect().top;
            const nextTop = Math.max(0, absoluteTop - headerHeight - offset);
            window.scrollTo({ top: nextTop, behavior: 'auto' });
        },
        scrollToElementWithHeaderOffset(element) {
            if (!element) {
                return;
            }
            const rect = element.getBoundingClientRect();
            const absoluteCenter = window.pageYOffset + rect.top + rect.height / 2;
            const viewportCenter = window.innerHeight / 2;
            const nextTop = Math.max(0, absoluteCenter - viewportCenter);
            window.scrollTo({ top: nextTop, behavior: 'smooth' });
        },
        isTargetedComment(commentId) {
            return String(commentId || '') !== '' && String(commentId || '') === String(this.highlightedCommentId || '');
        },
        isTargetedReply(replyId) {
            return String(replyId || '') !== '' && String(replyId || '') === String(this.highlightedReplyId || '');
        },
        markTargetHighlight({ commentId = '', replyId = '' } = {}) {
            this.highlightedCommentId = String(commentId || '');
            this.highlightedReplyId = String(replyId || '');
            if (this.highlightTimer) {
                clearTimeout(this.highlightTimer);
                this.highlightTimer = null;
            }
            this.highlightTimer = window.setTimeout(() => {
                this.highlightedCommentId = '';
                this.highlightedReplyId = '';
                this.highlightTimer = null;
            }, 1500);
        },
        async locateAndScrollToTarget() {
            const targetCommentId = String(this.targetCommentId || '').trim();
            const targetReplyId = String(this.targetReplyId || '').trim();
            if (!targetCommentId && !targetReplyId) {
                return;
            }

            let targetComment = this.comments.find((item) => String(item.id || '') === targetCommentId);
            if (!targetComment && targetCommentId && this.isLoggedIn) {
                const maxPage = Math.max(1, Number(this.commentTotalPages || 1));
                for (let page = 2; page <= maxPage; page += 1) {
                    await this.fetchComments(page);
                    targetComment = this.comments.find((item) => String(item.id || '') === targetCommentId);
                    if (targetComment) {
                        break;
                    }
                }
            }

            if (!targetComment) {
                this.targetCommentId = '';
                this.targetReplyId = '';
                return;
            }

            if (targetReplyId) {
                targetComment.replyExpanded = true;
                let targetReply = (targetComment.replies || []).find((item) => String(item.id || '') === targetReplyId);
                while (this.isLoggedIn && !targetReply && (targetComment.replies || []).length < Number(targetComment.replyCount || 0)) {
                    await this.loadMoreReplies(targetComment);
                    targetReply = (targetComment.replies || []).find((item) => String(item.id || '') === targetReplyId);
                }
                await this.$nextTick();
                if (targetReply) {
                    const replyEl = document.querySelector(`.reply-item[data-reply-id="${targetReplyId}"]`);
                    this.scrollToElementWithHeaderOffset(replyEl);
                    this.markTargetHighlight({ commentId: targetCommentId, replyId: targetReplyId });
                } else {
                    const commentEl = document.querySelector(`.comment-item[data-comment-id="${targetCommentId}"]`);
                    this.scrollToElementWithHeaderOffset(commentEl);
                    this.markTargetHighlight({ commentId: targetCommentId });
                }
            } else {
                await this.$nextTick();
                const commentEl = document.querySelector(`.comment-item[data-comment-id="${targetCommentId}"]`);
                this.scrollToElementWithHeaderOffset(commentEl);
                this.markTargetHighlight({ commentId: targetCommentId });
            }

            this.targetCommentId = '';
            this.targetReplyId = '';
        },
        reportComment() {
            ElMessage.success('举报已提交，我们会尽快处理');
        },
        reportReply() {
            ElMessage.success('举报已提交，我们会尽快处理');
        },
        closeAllReplyBoxes(exceptCommentId = null) {
            this.comments.forEach((item) => {
                if (exceptCommentId && item.id === exceptCommentId) {
                    return;
                }
                item.showReply = false;
                item.replyToName = item.author;
                item.replyBoxAt = 'comment';
                delete this.replyTargets[item.id];
            });
        },
        focusReplyInput(commentId, replyBoxAt = 'comment') {
            this.$nextTick(() => {
                const commentEl = document.querySelector(`.comment-item[data-comment-id="${String(commentId || '')}"]`);
                if (!commentEl) {
                    return;
                }
                const boxes = Array.from(commentEl.querySelectorAll('.reply-box'));
                if (!boxes.length) {
                    return;
                }
                const targetBox = boxes.find((box) => String(box.dataset.replyBoxAt || 'comment') === String(replyBoxAt || 'comment')) || boxes[0];
                const input = targetBox.querySelector('.el-input__inner');
                if (!input || typeof input.focus !== 'function') {
                    return;
                }
                input.focus();
                if (typeof input.setSelectionRange === 'function') {
                    const length = String(input.value || '').length;
                    input.setSelectionRange(length, length);
                }
            });
        },
        toggleReplyBox(comment) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            if (comment.showReply && comment.replyBoxAt === 'comment') {
                this.focusReplyInput(comment.id, 'comment');
                return;
            }
            this.closeAllReplyBoxes(comment.id);
            comment.showReply = true;
            comment.replyExpanded = true;
            comment.replyToName = comment.author;
            comment.replyBoxAt = 'comment';
            this.replyTargets[comment.id] = comment.author;
            this.focusReplyInput(comment.id, 'comment');
        },
        closeReplyBox(comment) {
            comment.showReply = false;
            delete this.replyTargets[comment.id];
        },
        replyToReply(comment, reply) {
            if (!this.requireLoginOrRedirect()) {
                return;
            }
            this.closeAllReplyBoxes(comment.id);
            comment.showReply = true;
            comment.replyExpanded = true;
            comment.replyToName = reply.author;
            comment.replyBoxAt = reply.id;
            this.replyTargets[comment.id] = reply.author;
            this.focusReplyInput(comment.id, reply.id);
        },
        async jumpToCommentPage() {
            const target = Number.parseInt(this.commentJump, 10);
            if (Number.isNaN(target)) {
                return;
            }
            const safePage = Math.min(Math.max(target, 1), this.commentTotalPages);
            this.commentJump = '';
            await this.goCommentPage(safePage);
        },
        async goCommentPage(page) {
            const safePage = Math.min(Math.max(Number(page || 1), 1), this.commentTotalPages || 1);
            await this.preservePageScroll(() => this.fetchComments(safePage));
        },
        connectWebSocket() {
            try {
                if (this.wsClient) {
                    this.wsClient.close();
                }
                const wsUrl = this.token
                    ? `${this.wsUrl}?token=${encodeURIComponent(this.token)}`
                    : this.wsUrl;
                const ws = new WebSocket(wsUrl);
                this.wsClient = ws;
                ws.onmessage = (event) => {
                    if (!this.thread) {
                        return;
                    }
                    const message = JSON.parse(event.data);
                    if (message.type === 'new-comment') {
                        const incomingComment = {
                            ...(message.payload || {}),
                            authorOnline: this.resolveAuthorOnline(message.payload?.authorOnline, message.payload?.authorId)
                        };
                        this.applyInferredFollowState(incomingComment);
                        if (incomingComment.threadId === this.thread.id) {
                            const exists = this.comments.some((item) => String(item.id || '') === String(incomingComment.id || ''));
                            this.commentTotal += exists ? 0 : 1;
                            if (this.commentPage === 1) {
                                if (!exists) {
                                    this.comments.unshift({
                                        ...incomingComment,
                                        replies: (incomingComment.replies || []).map((reply) => {
                                            const normalizedReply = {
                                                ...reply,
                                                authorOnline: this.resolveAuthorOnline(reply.authorOnline, reply.authorId)
                                            };
                                            this.applyInferredFollowState(normalizedReply);
                                            return normalizedReply;
                                        }),
                                        replyPage: 1,
                                        replyTotal: incomingComment.replyCount || 0,
                                        replyLoading: false
                                    });
                                    this.applyInferredFollowState(this.comments[0]);
                                    if (this.comments.length > this.commentPageSize) {
                                        this.comments.pop();
                                    }
                                }
                            }
                        }
                        return;
                    }
                    if (message.type === 'new-reply') {
                        this.handleNewReplyPayload(message.payload || {});
                        return;
                    }
                    if (message.type === 'thread-like-updated') {
                        this.applyThreadLikePayload(message.payload || {});
                        return;
                    }
                    if (message.type === 'comment-like-updated') {
                        this.applyCommentLikePayload(message.payload || {});
                        return;
                    }
                    if (message.type === 'reply-like-updated') {
                        this.applyReplyLikePayload(message.payload || {});
                    }
                };
                ws.onopen = () => {
                    this.offlineMode = false;
                };
                ws.onerror = () => {
                    this.offlineMode = true;
                };
            } catch (error) {
                this.offlineMode = true;
            }
        },
        logout() {
            baseLogout.call(this);
            if (this.wsClient) {
                this.wsClient.close();
                this.wsClient = null;
            }
        },
        formatDateTime(date) {
            if (!date || Number.isNaN(date.getTime())) {
                return '';
            }
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            const hour = String(date.getHours()).padStart(2, '0');
            return `${year}年${month}月${day}日${hour}时`;
        },
        formatRelativeTime(date) {
            if (!date || Number.isNaN(date.getTime())) {
                return '';
            }
            const now = Date.now();
            const diff = now - date.getTime();
            if (diff < 60 * 1000) {
                return '刚刚';
            }
            if (diff < 60 * 60 * 1000) {
                return `${Math.floor(diff / (60 * 1000))}分钟前`;
            }
            if (diff < 24 * 60 * 60 * 1000) {
                return `${Math.floor(diff / (60 * 60 * 1000))}小时前`;
            }
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            const hour = String(date.getHours()).padStart(2, '0');
            const minute = String(date.getMinutes()).padStart(2, '0');
            return `${year}-${month}-${day} ${hour}:${minute}`;
        },
        getSendCooldownRemaining(lastSentAt) {
            const elapsed = Date.now() - Number(lastSentAt || 0);
            return Math.max(0, Number(this.sendCooldownMs || 0) - elapsed);
        },
        ensureSendAllowed(type) {
            const isReply = type === 'reply';
            const key = isReply ? 'lastReplySentAt' : 'lastCommentSentAt';
            const label = isReply ? '回复' : '评论';
            const remaining = this.getSendCooldownRemaining(this[key]);
            if (remaining > 0) {
                const seconds = (remaining / 1000).toFixed(1).replace(/\.0$/, '');
                ElMessage.warning(`${label}发送过于频繁，请${seconds}秒后再试`);
                return false;
            }
            this[key] = Date.now();
            return true;
        },
        handleCommentReplySendError(error) {
            const status = Number(error?.status || 0);
            const message = String(error?.message || '').trim();
            if (status === 403 && /禁言|禁止聊天|chat_forbidden/i.test(message)) {
                ElMessage.error('您已被禁言');
                return true;
            }
            if (message) {
                ElMessage.error(message);
                return true;
            }
            return false;
        },
        goLogin() {
            this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath } });
        },
        goBack() {
            const from = this.$route.query.from;
            if (from) {
                this.$router.push(from);
                return;
            }
            this.$router.push({ path: '/' });
        },
        getMockThreads() {
            return [
                {
                    id: 't-1001',
                    title: '深度学习模型在编译优化中的应用',
                    summary: '从 LLVM Pass 角度讨论模型辅助优化的可行性',
                    author: 'Luna',
                    authorAvatar: 'img/head/default_head.png',
                    time: '2026-02-22',
                    tags: ['AI', '后端'],
                    likeCount: 12,
                    liked: false,
                    comments: [
                        { id: 'c-1', author: 'Kai', content: '能否分享一下训练数据的构成？', time: '2026-02-22 12:45' }
                    ]
                },
                {
                    id: 't-1002',
                    title: '前端可视化：大规模图渲染的性能方案',
                    summary: '对比 Canvas/WebGL/WebGPU 的实践心得',
                    author: 'Mira',
                    authorAvatar: 'img/head/default_head.png',
                    time: '2026-02-21',
                    tags: ['前端', '算法'],
                    likeCount: 8,
                    liked: false,
                    comments: [
                        { id: 'c-2', author: 'Nico', content: 'WebGPU 的内存管理成本如何？', time: '2026-02-21 18:30' }
                    ]
                },
                {
                    id: 't-1003',
                    title: '数据库冷热分层策略在高校科研平台的落地',
                    summary: '混合存储与分区索引的实战笔记',
                    author: 'Iris',
                    authorAvatar: 'img/head/default_head.png',
                    time: '2026-02-20',
                    tags: ['数据库', '后端'],
                    likeCount: 4,
                    liked: false,
                    comments: []
                }
            ];
        }
    },
    watch: {
        '$route.fullPath': {
            immediate: true,
            handler() {
                const nextId = this.$route.query.id;
                this.targetCommentId = String(this.$route.query.commentId || '').trim();
                this.targetReplyId = String(this.$route.query.replyId || '').trim();
                this.$nextTick(() => {
                    this.scrollToContentTop();
                });
                this.threadId = nextId || '';
                if (!this.token) {
                    this.loadAuthFromStorage();
                }
                this.thread = null;
                this.disconnectThreadContentObserver();
                this.teardownThreadImagePreview();
                this.comments = [];
                this.commentPage = 1;
                this.commentTotal = 0;
                if (this.threadId) {
                    this.fetchThread();
                }
            }
        }
    },
    mounted() {
        this.$nextTick(() => {
            this.scrollToContentTop();
        });
        this.initTheme();
        this.loadAuthFromStorage();
        this.connectWebSocket();
        if (this.token) {
            this.fetchProfile();
        }
    },
    beforeUnmount() {
        if (this.wsClient) {
            this.wsClient.close();
            this.wsClient = null;
        }
        if (this.highlightTimer) {
            clearTimeout(this.highlightTimer);
            this.highlightTimer = null;
        }
        this.disconnectThreadContentObserver();
        this.teardownThreadImagePreview();
    }
};
</script>
