<template>
  <div class="profile-page">
    <section class="profile-shell fade-up">
      <div class="profile-layout">
        <aside class="panel profile-card profile-sidebar">
          <div class="profile-user">
            <span class="profile-avatar-wrap">
              <img class="profile-avatar" :src="userAvatar" alt="头像" />
              <span v-if="isLoggedIn" class="thread-author__status" aria-label="在线"></span>
            </span>
            <div class="profile-user__name">
              <span v-if="currentUser && currentUser.prefix" class="user-prefix"
                :style="prefixStyle(currentUser.prefix)">{{ currentUser.prefix.label }}</span>
              {{ currentUser ? currentUser.nickname : '未登录' }}
            </div>
            <div class="profile-follow-stats">
              <span>关注 {{ formatCount(currentUser?.followingCount || 0) }}</span>
              <span>粉丝 {{ formatCount(currentUser?.followerCount || 0) }}</span>
            </div>
            <div class="profile-user__meta">
              <span><i
                  :class="currentUser && currentUser.gender === '男' ? 'fa-solid fa-mars' : 'fa-solid fa-venus'"></i> {{
                    currentUser ? currentUser.region : '请先登录' }}</span>
              <!-- <span></span> -->
              <span>生日：{{ birthDateText }}</span>
              <span>邮箱：{{ currentUser ? currentUser.email : '请先登录' }}</span>
            </div>
            <p class="profile-user__bio">{{ profileBioText }}</p>
            <el-button round plain native-type="button" @click="openEditProfile"><i
                class="fa-solid fa-pen-to-square"></i>
              修改资料</el-button>
          </div>
          <div class="profile-nav">
            <el-button class="profile-nav__item" native-type="button" @click="setSection('create')"><i
                class="fa-solid fa-plus"></i> 发布新帖子</el-button>
            <el-button class="profile-nav__item" :class="{ active: activeSection === 'posts' }" native-type="button"
              @click="setSection('posts')"><i class="fa-solid fa-border-all"></i>&nbsp;全部帖子</el-button>
            <el-button class="profile-nav__item" :class="{ active: activeSection === 'following' }" native-type="button"
              @click="setSection('following')"><i class="fa-solid fa-user-plus"></i>&nbsp;关注&nbsp;{{
                formatCount(currentUser?.followingCount || 0) }}</el-button>
            <el-button class="profile-nav__item" :class="{ active: activeSection === 'followers' }" native-type="button"
              @click="setSection('followers')"><i class="fa-solid fa-user"></i>&nbsp;粉丝&nbsp;{{
                formatCount(currentUser?.followerCount || 0) }}</el-button>
            <el-button class="profile-nav__item" :class="{ active: activeSection === 'groups' }" native-type="button"
              @click="setSection('groups')"><i class="fa-solid fa-users"></i>&nbsp;群组&nbsp;{{
                formatCount(currentUser?.groupCount || 0) }}</el-button>
            <el-button class="profile-nav__item" :class="{ active: activeSection === 'punishments' }"
              native-type="button" @click="setSection('punishments')"><i class="fa-solid fa-gavel"></i>&nbsp;我的处罚<span
                class="profile-nav__count">{{ formatCount(pendingPunishmentCount) }}</span></el-button>
          </div>
        </aside>

        <div class="profile-content">
          <div ref="profileContentHead" class="profile-content-head">
            <div v-if="activeSection === 'posts'" class="section-title section-title--profile">
              <h3>我的帖子</h3>
              <div>
                <el-button v-if="activePostTab === 'trash'" round plain class="trash-danger" native-type="button"
                  @click="clearTrash">
                  <i class="fa-solid fa-trash-can" aria-hidden="true"></i>&nbsp;清空回收站
                </el-button>
                <el-button round plain native-type="button" @click="goBack"><i class="fa-solid fa-arrow-left"
                    aria-hidden="true"></i>&nbsp;返回</el-button>
              </div>
            </div>
            <div v-else-if="activeSection === 'following' || activeSection === 'followers'"
              class="section-title section-title--profile">
              <h3>{{ activeSection === 'following' ? '关注列表' : '我的粉丝' }}</h3>
              <div>
                <el-button round plain native-type="button" @click="goBack">
                  <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>&nbsp;
                  返回</el-button>
              </div>
            </div>
            <div v-else-if="activeSection === 'groups'" class="section-title section-title--profile">
              <h3>群组列表</h3>
              <div>
                <el-button round plain native-type="button" @click="goBack">
                  <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>&nbsp;
                  返回</el-button>
              </div>
            </div>
            <div v-else-if="activeSection === 'punishments'" class="section-title section-title--profile">
              <h3>我的处罚</h3>
              <div>
                <el-button round plain native-type="button" @click="goBack">
                  <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>&nbsp;
                  返回</el-button>
              </div>
            </div>

            <div v-if="activeSection === 'posts'" class="profile-tabs">
              <el-button v-for="tab in postTabs" :key="tab.key" class="profile-tab"
                :class="{ active: activePostTab === tab.key }" native-type="button" @click="setPostTab(tab.key)">
                <i :class="tab.icon" aria-hidden="true"></i> {{ tab.label }}<span class="profile-tab__count">{{
                  postCounts[tab.key] }}</span></el-button>
            </div>
            <div v-else-if="activeSection === 'punishments'" class="profile-tabs">
              <el-button v-for="tab in punishmentTabs" :key="tab.key" class="profile-tab"
                :class="{ active: activePunishmentTab === tab.key }" native-type="button"
                @click="setPunishmentTab(tab.key)">
                <i :class="tab.icon" aria-hidden="true"></i> {{ tab.label }}<span class="profile-tab__count">{{
                  punishmentCounts[tab.key] || 0 }}</span></el-button>
            </div>
          </div>

          <div ref="profileCardContent" class="profile-content-body">
            <div v-if="activeSection === 'posts'" class="panel profile-card"
              :class="{ 'profile-card--loading-placeholder': postLoading }" v-loading="postLoading">

              <div v-if="posts.length === 0 && !postLoading" class="side-card">
                <el-empty class="empty-state-card" description="暂无内容" :image-size="86" />
                <!-- <p class="text-muted" style="margin-bottom: 0;">没有了</p> -->
              </div>

              <div v-else-if="!postLoading" class="thread-list">
                <div v-for="thread in posts" :key="thread.id" class="thread-item profile-thread-item" :class="{
                  'profile-thread-item--clickable': activePostTab === 'published',
                  'profile-thread-item--static': activePostTab !== 'published'
                }" @click="openThread(thread)">
                  <h4>{{ thread.title }}</h4>
                  <p class="text-muted">{{ thread.summary }}</p>
                  <p v-if="activePostTab === 'rejected' && thread.reviewRejectReason" class="text-danger">
                    驳回原因：{{ thread.reviewRejectReason }}
                  </p>
                  <div class="thread-board-tags-line" v-if="thread.boardName || (thread.tags && thread.tags.length)">
                    <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
                    <span v-if="thread.boardName && thread.tags && thread.tags.length">·</span>
                    <span v-if="thread.tags && thread.tags.length">{{ thread.tags.join(' / ') }}</span>
                  </div>
                  <div class="thread-meta">
                    <span>{{ formatThreadTime(getThreadTime(thread)) }}</span>
                    <span v-if="activePostTab === 'published'">浏览：{{ thread.viewCount || 0 }}</span>
                    <span v-if="activePostTab === 'published'">点赞：{{ thread.likeCount || 0 }}</span>
                    <span v-if="activePostTab === 'published'">评论：{{ thread.commentCount || 0 }}</span>
                  </div>

                  <div v-if="activePostTab === 'trash'" class="trash-meta">
                    <span>{{ trashRemainingText(thread) }}</span>
                    <div class="trash-actions">
                      <el-button plain native-type="button" @click.stop="restoreFromTrash(thread)">还原</el-button>
                      <el-button plain class="trash-danger" native-type="button"
                        @click.stop="permanentDelete(thread, 'trash')">永久删除</el-button>
                    </div>
                  </div>

                  <div v-else-if="activePostTab !== 'pending'" class="profile-thread-actions">
                    <el-button round plain native-type="button" @click.stop="openEdit(thread.id)"><i
                        class="fa-solid fa-pen"></i>&nbsp;编辑</el-button>
                    <el-button v-if="activePostTab === 'draft'" round plain class="profile-danger" native-type="button"
                      @click.stop="permanentDelete(thread, 'draft')"><i
                        class="fa-solid fa-trash"></i>&nbsp;删除</el-button>
                    <el-button v-else round plain class="profile-danger" native-type="button"
                      @click.stop="moveToTrash(thread)"><i class="fa-solid fa-trash"></i> 删除</el-button>
                  </div>
                  <div v-else class="profile-thread-actions">
                    <el-tag type="warning" effect="plain">审核中</el-tag>
                  </div>
                </div>
              </div>

              <el-pagination v-if="postTotal >= postPageSize" class="profile-pagination" background
                layout="prev, pager, next, jumper" :total="postTotal" :page-size="postPageSize" :current-page="postPage"
                @current-change="goPostPage" />
            </div>

            <div v-else-if="activeSection === 'following' || activeSection === 'followers'" class="panel profile-card"
              :class="{ 'profile-card--loading-placeholder': followLoading }" v-loading="followLoading">
              <div v-if="activeSection === 'following' && followingUsers.length === 0 && !followLoading"
                class="side-card">
                 <el-empty class="empty-state-card" description="暂无关注" :image-size="86" />
              </div>
              <div v-else-if="activeSection === 'followers' && followerUsers.length === 0 && !followLoading"
                class="side-card">
          
                <el-empty class="empty-state-card" description="暂无粉丝" :image-size="86" />
              </div>
              <div v-else-if="!followLoading" class="follow-user-list">
                <div v-for="user in activeSection === 'following' ? followingUsers : followerUsers" :key="user.id"
                  class="follow-user-item" role="button" tabindex="0" @click="goUserProfile(user.id)"
                  @keyup.enter.prevent="goUserProfile(user.id)" @keyup.space.prevent="goUserProfile(user.id)">
                  <div class="follow-user-main">
                    <span class="avatar-wrap avatar-wrap--comment">
                      <img class="comment-avatar" :src="user.avatarUrl" :alt="user.nickname" />
                    </span>
                    <div class="follow-user-body">
                      <strong>
                        <span v-if="user.prefix" class="user-prefix" :style="prefixStyle(user.prefix)">{{
                          user.prefix.label }}</span>
                        {{ user.nickname }}
                        <el-badge v-if="followBadge(user.followState)" class="author-follow-badge"
                          :value="followBadge(user.followState)" />
                      </strong>
                      <p class="text-muted">{{ user.bio || '暂无个人简介' }}</p>
                    </div>
                  </div>
                  <div v-if="!isSelfUser(user.id)" class="follow-user-actions">
                    <!-- <el-button plain native-type="button" @click.stop="goUserProfile(user.id)">
                    <i class="fa-regular fa-id-card" aria-hidden="true"></i>
                    主页
                  </el-button> -->
                    <el-button plain native-type="button" @click.stop="toggleFollowUser(user)">
                      <i :class="followIcon(user.followState)" aria-hidden="true"></i>
                      {{ followLabel(user.followState) }}
                    </el-button>
                    <el-button plain native-type="button" @click.stop.prevent="goChatWithUser(user.id)">
                      <i class="fa-regular fa-comments" aria-hidden="true"></i>
                      聊天
                    </el-button>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="activeSection === 'groups'" class="panel profile-card">
              <div class="side-card">
                <el-empty class="empty-state-card" description="暂无相关内容" :image-size="86" />
                <!-- <p class="text-muted" style="margin-bottom: 0;">该内容后续会跟进</p> -->
              </div>
            </div>

            <div v-else-if="activeSection === 'punishments'" class="panel profile-card"
              :class="{ 'profile-card--loading-placeholder': punishmentLoading }" v-loading="punishmentLoading">
              <div v-if="!punishmentLoading && punishments.length === 0" class="side-card">
                <!-- <p class="text-muted" style="margin-bottom: 0;">暂无记录</p> -->
                  <el-empty class="empty-state-card" description="暂无记录" :image-size="86" />
              </div>

              <div v-else-if="!punishmentLoading" class="thread-list">
                <article v-for="item in punishments" :key="item.id"
                  class="thread-item profile-thread-item profile-thread-item--static">
                  <h4>{{ item.typeLabel }}处罚</h4>
                  <p class="text-muted">原因：{{ item.reason }}</p>
                  <p v-if="item.status === 'active' && item.appealStatus === 'rejected'" class="text-muted">
                    申述驳回原因：{{ item.appealReviewReason || '管理员未填写' }}
                  </p>
                  <div class="thread-meta">
                    <span>开始：{{ formatPunishmentDateTime(item.startsAt) }}</span>
                    <span>结束：{{ item.endsAt ? formatPunishmentDateTime(item.endsAt) : '永久' }}</span>
                    <span>剩余：{{ item.status === 'active' ? item.remainingText : '已结束' }}</span>
                  </div>
                  <div class="profile-thread-actions">
                    <el-button v-if="item.canAppeal" round plain native-type="button"
                      @click="openPunishmentAppealDrawer(item)">
                      <i class="fa-regular fa-flag" aria-hidden="true"></i>&nbsp;申述
                    </el-button>
                    <el-button v-else-if="item.appealStatus && item.appealStatus !== 'none'" round plain native-type="button"
                      @click="openPunishmentAppealDetailDrawer(item)">
                      <i class="fa-regular fa-eye" aria-hidden="true"></i>&nbsp;查看申述结果
                    </el-button>
                    <el-tag v-else-if="item.status === 'ended'" type="info" effect="plain">处罚结束</el-tag>
                    <el-tag v-else type="success" effect="plain">已申述</el-tag>
                  </div>
                </article>
              </div>

              <el-pagination v-if="punishmentPagination.total > punishmentPagination.pageSize"
                class="profile-pagination" background layout="prev, pager, next, jumper"
                :total="punishmentPagination.total" :page-size="punishmentPagination.pageSize"
                :current-page="punishmentPagination.page" @current-change="goPunishmentPage" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <el-drawer v-model="profileEditDrawerVisible" direction="ltr" size="30%" title="修改资料"
      :before-close="handleProfileDrawerBeforeClose" append-to-body class="profile-drawer">
      <div class="panel profile-card profile-edit-drawer-content">
        <div class="profile-edit-drawer-scroll">
          <form id="profileEditForm" class="profile-form profile-form--vertical" @submit.prevent="saveProfile">
            <div class="profile-edit-drawer-intro side-card">
              <div class="profile-edit-drawer-intro__title">编辑个人资料</div>
              <div class="profile-edit-drawer-intro__desc">请完善资料信息，保存后会同步更新个人主页展示内容。</div>
            </div>
            <div class="profile-avatar-editor">
              <div class="profile-avatar-row">
                <span class="profile-avatar-upload" :class="{ 'is-uploading': uploadingAvatar }" role="button"
                  tabindex="0" @click="openAvatarUpload" @keyup.enter.prevent="openAvatarUpload"
                  @keyup.space.prevent="openAvatarUpload">
                  <img class="profile-avatar profile-avatar--edit" :src="form.avatarUrl || userAvatar" alt="头像预览" />
                  <span class="profile-avatar-upload__mask" aria-hidden="true">
                    <i class="fa-solid fa-camera"></i>
                  </span>
                </span>
                <label class="profile-avatar-nickname">
                  <span class="profile-label-row">
                    <span>用户昵称</span>
                    <span class="profile-label-count">{{ textLength(form.nickname) }}/10</span>
                  </span>
                  <el-autocomplete clearable v-model="form.nickname" class="form-control"
                    :fetch-suggestions="emptySuggestions" :trigger-on-focus="false" placeholder="请输入昵称（最多10字）"
                    :maxlength="10" />
                </label>
              </div>

              <input ref="avatarUploadInput" type="file" accept="image/*" style="display: none;"
                @change="handleAvatarPicked" />
            </div>
            <div class="profile-edit-drawer-section-title">基础信息</div>
            <label>
              性别
              <el-select v-model="form.gender" class="form-control">
                <el-option label="男" value="男" />
                <el-option label="女" value="女" />
              </el-select>
            </label>
            <label>
              所在地区
              <el-autocomplete clearable v-model="form.region" class="form-control"
                :fetch-suggestions="emptySuggestions" :trigger-on-focus="false" placeholder="例如：北京" />
            </label>
            <label>
              出生日期
              <el-date-picker v-model="form.birthDate" type="date" value-format="YYYY-MM-DD" format="YYYY-MM-DD"
                class="form-control" placeholder="选择日期" />
            </label>
            <div class="profile-edit-drawer-section-title">教育信息</div>
            <label>
              <span class="profile-label-row">
                <span>学校</span>
                <span class="profile-label-count">{{ textLength(form.education.school) }}/15</span>
              </span>
              <el-autocomplete clearable v-model="form.education.school" class="form-control"
                :fetch-suggestions="emptySuggestions" :trigger-on-focus="false" placeholder="学校名称" />
            </label>
            <label>
              <span class="profile-label-row">
                <span>专业</span>
                <span class="profile-label-count">{{ textLength(form.education.major) }}/15</span>
              </span>
              <el-autocomplete clearable v-model="form.education.major" class="form-control"
                :fetch-suggestions="emptySuggestions" :trigger-on-focus="false" placeholder="专业" />
            </label>
            <label>
              学历
              <el-select v-model="form.education.level" class="form-control" placeholder="请选择学历">
                <el-option v-for="level in educationLevelOptions" :key="level" :label="level" :value="level" />
              </el-select>
            </label>
            <label>
              入学时间
              <el-date-picker v-model="form.education.enrollDate" type="date" value-format="YYYY-MM-DD"
                format="YYYY-MM-DD" class="form-control" placeholder="选择日期" />
            </label>
            <label class="profile-bio">
              <span class="profile-label-row">
                <span>个人简介</span>
                <span class="profile-label-count">{{ textLength(form.bio) }}/50</span>
              </span>
              <el-input clearable v-model="form.bio" type="textarea" class="form-control" :rows="4"
                placeholder="介绍一下你自己" />
            </label>
          </form>
        </div>
        <div class="profile-edit-drawer-footer">
          <el-button type="primary" native-type="submit" form="profileEditForm" :disabled="saving">
            {{ saving ? '保存中...' : '保存资料' }}
          </el-button>
        </div>
      </div>
    </el-drawer>

    <el-drawer v-model="punishmentAppealDrawerVisible" direction="rtl" size="34%" title="处罚申述" append-to-body
      class="profile-drawer" @closed="onPunishmentAppealDrawerClosed">
      <div class="panel profile-card profile-edit-drawer-content">
        <div class="profile-edit-drawer-scroll">
          <div class="side-card" v-if="punishmentAppealTarget">
            <p class="text-muted">处罚类型：{{ punishmentAppealTarget.typeLabel }}</p>
            <p class="text-muted">处罚原因：{{ punishmentAppealTarget.reason }}</p>
            <p class="text-muted">处罚剩余：{{ punishmentAppealTarget.remainingText }}</p>
          </div>

          <div class="profile-form profile-form--vertical">
            <label>
              <span class="profile-label-row">
                <span>申述原因</span>
                <span class="profile-label-count">{{ punishmentAppealReasonLength }}/200</span>
              </span>
              <el-input v-model="punishmentAppealReason" type="textarea" :rows="5" maxlength="200"
                placeholder="请说明申述原因（最多200字）" />
            </label>

            <div>
              <span class="profile-label-row">
                <span>证据图片</span>
                 <span class="profile-label-count">{{ punishmentAppealUploadFileList.length }}/5</span>
              </span>
               <!-- <el-divider border-style="dashed" /> -->
              <el-upload class="appeal-upload" list-type="picture-card" :http-request="uploadPunishmentAppealEvidence"
                :limit="5" :on-exceed="handlePunishmentAppealUploadExceed"
                :on-remove="handlePunishmentAppealUploadRemove" :file-list="punishmentAppealUploadFileList">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                <template #file="{ file }">
                  <div class="appeal-upload-thumb">
                    <!-- <img :src="file.url" :alt="file.name" /> -->
                    <el-image lazy :src="file.url" :max-scale="7" :scale="0.5"
                  :min-scale="0.5" :preview-src-list="punishmentAppealUploadFileList.map(f => f.url)" show-progress :initial-index="punishmentAppealUploadFileList.findIndex(f => f.uid === file.uid)" fit="contain" />
                    
                    <span class="appeal-upload-actions">
                      <i class="fa-solid fa-trash" @click.stop="removePunishmentAppealFileByUid(file.uid)"></i>
                    </span>
                  </div>
                </template>
              </el-upload>
            </div>

            <div class="profile-thread-actions">
              <el-button round type="primary" native-type="button"
                :disabled="punishmentAppealSubmitting || !canSubmitPunishmentAppeal" @click="submitPunishmentAppeal">
                {{ punishmentAppealSubmitting ? '提交中...' : '提交申述' }}
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>

    <el-drawer v-model="punishmentAppealDetailDrawerVisible" direction="rtl" size="34%" title="申述详情" append-to-body
      class="profile-drawer" @closed="onPunishmentAppealDetailDrawerClosed">
      <div class="panel profile-card profile-edit-drawer-content">
        <div class="profile-edit-drawer-scroll">
          <div class="side-card" v-if="punishmentAppealDetailTarget">
            <p class="text-muted">处罚类型：{{ punishmentAppealDetailTarget.typeLabel || '-' }}</p>
            <p class="text-muted">处罚原因：{{ punishmentAppealDetailTarget.reason || '-' }}</p>
            <p class="text-muted">申述时间：{{ formatPunishmentDateTime(punishmentAppealDetailTarget.appealCreatedAt) }}</p>
          </div>

          <div class="profile-form profile-form--vertical" v-if="punishmentAppealDetailTarget">
            <label>
              处理状态
              <el-input resize="none" autosize :model-value="appealStatusLabel(punishmentAppealDetailTarget.appealStatus)"
                readonly />
            </label>
            <label v-if="punishmentAppealDetailTarget.appealStatus === 'rejected'">
              驳回原因
              <el-input resize="none" autosize :model-value="punishmentAppealDetailTarget.appealReviewReason || '管理员未填写'"
                readonly />
            </label>
            <label>
              申述原因
              <el-input resize="none" autosize :model-value="punishmentAppealDetailTarget.appealReason || '暂无'"
                type="textarea" :rows="5" readonly />
            </label>
            <label>
              证据图片
              <div class="punishment-appeal-detail-evidence"
                v-if="punishmentAppealDetailTarget.appealEvidence && punishmentAppealDetailTarget.appealEvidence.length">
                <a v-for="(url, index) in punishmentAppealDetailTarget.appealEvidence" :key="`${url}-${index}`"
                  target="_blank" rel="noopener noreferrer" class="punishment-appeal-detail-evidence__item">
                  <!-- <img :src="url" :alt="`证据${index + 1}`" /> -->
                  <el-image lazy :src="url" :max-scale="7" :scale="0.8"
                  :min-scale="0.5" :preview-src-list="punishmentAppealDetailTarget.appealEvidence" show-progress :initial-index="index" fit="contain" />
                </a>
                <span class="profile-label-count">{{ punishmentAppealDetailTarget.appealEvidence.length }}/5</span>

              </div>
              <el-empty
                v-else
                class="empty-state-card"
                description="暂无证据图片"
                :image-size="86"
              />
            </label>
          </div>
        </div>
      </div>
    </el-drawer>

    <teleport to="body">
      <el-dialog v-model="dialogVisible" :title="dialogTitle || '提示'" width="420px" :close-on-click-modal="false"
        @close="cancelDialog">
        <div>{{ dialogMessage }}</div>
        <template #footer>
          <el-button v-if="dialogShowCancel" plain native-type="button" @click="cancelDialog">{{ dialogCancelLabel
          }}</el-button>
          <el-button type="primary" native-type="button" @click="confirmDialog">{{ dialogConfirmLabel }}</el-button>
        </template>
      </el-dialog>
      <el-dialog v-model="avatarCropDialogVisible" title="裁剪头像" width="560px" :close-on-click-modal="false"
        @close="handleAvatarCropDialogClose">
        <div class="avatar-cropper-panel">
          <div class="avatar-cropper-main">
            <div class="avatar-cropper-shell avatar-cropper-stage" @pointerdown="startAvatarCropDrag"
              @pointermove="onAvatarCropDrag" @pointerup="endAvatarCropDrag" @pointercancel="endAvatarCropDrag">
              <img ref="avatarCropImage" class="avatar-cropper-image" :src="avatarCropSource" alt="待裁剪头像"
                :style="avatarCropImageStyle" draggable="false" @load="onAvatarCropImageLoad" />
            </div>
            <div class="avatar-cropper-zoom" v-if="avatarCropImageReady">
              <span class="avatar-cropper-zoom__label">缩放</span>
              <el-slider v-model="avatarCropScalePercent" :min="100" :max="avatarCropMaxScalePercent" :step="1"
                @input="onAvatarCropScalePercentInput" />
            </div>
            <el-button link class="avatar-cropper-reselect" native-type="button" @click="openAvatarUpload">
              <i class="fa-solid fa-rotate-right" aria-hidden="true"></i>
              重新选择
            </el-button>
          </div>
          <div class="avatar-cropper-divider" aria-hidden="true"></div>
          <div class="avatar-cropper-preview-wrap">
            <div class="avatar-cropper-preview">
              <img :src="avatarCropPreviewUrl || form.avatarUrl || userAvatar" alt="裁剪预览头像" />
            </div>
            <span class="avatar-cropper-preview__label">预览头像</span>
          </div>
        </div>
        <div class="limit-hint">请选择图片上传：大小180 * 180像素支持JPG、PNG等格式，图片需小于2M</div>
        <template #footer>
          <el-button plain native-type="button" :disabled="uploadingAvatar"
            @click="avatarCropDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="button" :loading="uploadingAvatar"
            @click="confirmAvatarCrop">更新</el-button>
        </template>
      </el-dialog>
    </teleport>
  </div>
</template>

<script>
import { baseLogout, createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'PersonalCenterPage',
  data() {
    return {
      ...createBaseData(),
      activeSection: 'posts',
      activePostTab: 'published',
      postLoading: false,
      punishmentLoading: false,
      posts: [],
      punishments: [],
      postCounts: {
        published: 0,
        draft: 0,
        pending: 0,
        rejected: 0,
        trash: 0
      },
      activePunishmentTab: 'active',
      punishmentCounts: {
        active: 0,
        appealing: 0,
        ended: 0
      },
      form: {
        avatarUrl: '',
        nickname: '',
        gender: '',
        region: '',
        bio: '',
        birthDate: '',
        education: {
          school: '',
          major: '',
          level: '',
          enrollDate: ''
        },
        profileVisibility: {
          gender: true,
          region: true,
          birthDate: true,
          school: true,
          major: true,
          level: true,
          enrollDate: true
        }
      },
      postPage: 1,
      postPageSize: 5,
      postTotal: 0,
      postTotalPages: 1,
      postJump: '',
      punishmentPagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      educationLevelOptions: ['无', '小学', '初中', '高中', '中专', '大专', '大学', '本科', '研究生', '硕士', '博士', '博士后'],
      saving: false,
      uploadingAvatar: false,
      pendingAvatarUpload: null,
      avatarPendingFile: null,
      avatarLocalPreviewUrl: '',
      avatarCropDialogVisible: false,
      avatarCropSource: '',
      avatarCropPreviewUrl: '',
      avatarCropFileName: '',
      avatarCropImageReady: false,
      avatarCropNaturalWidth: 0,
      avatarCropNaturalHeight: 0,
      avatarCropSize: 180,
      avatarCropScale: 1,
      avatarCropMinScale: 1,
      avatarCropMaxScale: 3,
      avatarCropOffsetX: 0,
      avatarCropOffsetY: 0,
      avatarCropDragging: false,
      avatarCropPointerId: null,
      avatarCropDragStartX: 0,
      avatarCropDragStartY: 0,
      avatarCropDragOriginX: 0,
      avatarCropDragOriginY: 0,
      avatarPreviewRaf: 0,
      keepUploadedAvatar: false,
      ossBucket: '',
      ossFolder: '',
      followLoading: false,
      followingUsers: [],
      followerUsers: [],
      profileEditDrawerVisible: false,
      punishmentAppealDrawerVisible: false,
      punishmentAppealTarget: null,
      punishmentAppealReason: '',
      punishmentAppealSubmitting: false,
      punishmentAppealUploadFileList: [],
      punishmentAppealEvidenceUrls: [],
      punishmentAppealDetailDrawerVisible: false,
      punishmentAppealDetailTarget: null,
      overflowNoticeMap: {
        school: false,
        major: false,
        bio: false
      },
      profileEditSnapshot: '',
      profileScrollTaskId: 0
    };
  },
  computed: {
    ...sharedComputed,
    postTabs() {
      return [
        { key: 'published', label: '全部帖子', icon: 'fa-solid fa-border-all' },
        { key: 'draft', label: '草稿箱', icon: 'fa-solid fa-file' },
        { key: 'pending', label: '审核中', icon: 'fa-solid fa-hourglass-half' },
        { key: 'rejected', label: '已驳回', icon: 'fa-solid fa-times-circle' },
        { key: 'trash', label: '回收站', icon: 'fa-solid fa-trash' }
      ];
    },
    punishmentTabs() {
      return [
        { key: 'active', label: '正在处罚', icon: 'fa-solid fa-lock' },
        { key: 'appealing', label: '申述中', icon: 'fa-regular fa-clock' },
        { key: 'ended', label: '处罚结束', icon: 'fa-solid fa-circle-check' }
      ];
    },
    birthDateText() {
      if (!this.currentUser || !this.currentUser.birthDate) {
        return '未填写';
      }
      const date = new Date(this.currentUser.birthDate);
      if (Number.isNaN(date.getTime())) {
        return '未填写';
      }
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },
    profileBioText() {
      return this.currentUser?.bio?.trim() || '暂无个人简介';
    },
    visiblePostPages() {
      const total = this.postTotalPages;
      const current = this.postPage;
      const windowSize = 5;
      let start = Math.max(1, current - Math.floor(windowSize / 2));
      let end = Math.min(total, start + windowSize - 1);
      if (end - start + 1 < windowSize) {
        start = Math.max(1, end - windowSize + 1);
      }
      const pages = [];
      for (let i = start; i <= end; i += 1) {
        pages.push(i);
      }
      return pages;
    },
    avatarCropImageStyle() {
      return {
        transform: `translate(-50%, -50%) translate(${this.avatarCropOffsetX}px, ${this.avatarCropOffsetY}px) scale(${this.avatarCropScale})`
      };
    },
    avatarCropScalePercent: {
      get() {
        return Math.round((this.avatarCropScale / this.avatarCropMinScale) * 100);
      },
      set(value) {
        const nextScale = (Number(value || 100) / 100) * this.avatarCropMinScale;
        this.avatarCropScale = Math.min(this.avatarCropMaxScale, Math.max(this.avatarCropMinScale, nextScale));
      }
    },
    avatarCropMaxScalePercent() {
      return Math.max(100, Math.round((this.avatarCropMaxScale / this.avatarCropMinScale) * 100));
    },
    pendingPunishmentCount() {
      return Number(this.punishmentCounts.active || 0) + Number(this.punishmentCounts.appealing || 0);
    },
    punishmentAppealReasonLength() {
      return Array.from(String(this.punishmentAppealReason || '')).length;
    },
    canSubmitPunishmentAppeal() {
      return this.punishmentAppealReasonLength > 0
        && this.punishmentAppealReasonLength <= 200
        && this.punishmentAppealEvidenceUrls.length >= 1
        && this.punishmentAppealEvidenceUrls.length <= 5;
    }
  },
  methods: {
    ...sharedMethods,
    getPageScrollTop() {
      const scrollingElement = document.scrollingElement || document.documentElement || document.body;
      return (
        window.pageYOffset ||
        (scrollingElement ? scrollingElement.scrollTop : 0) ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0
      );
    },
    setPageScrollTop(top) {
      const safeTop = Math.max(0, Number(top) || 0);
      window.scrollTo({ top: safeTop, left: 0, behavior: 'auto' });
      const scrollingElement = document.scrollingElement || document.documentElement || document.body;
      if (scrollingElement) {
        scrollingElement.scrollTop = safeTop;
      }
      if (document.documentElement) {
        document.documentElement.scrollTop = safeTop;
      }
      if (document.body) {
        document.body.scrollTop = safeTop;
      }
    },
    scrollProfileContentToTop(anchor = 'panel') {
      const head = this.$refs.profileContentHead;
      const panel = this.$el?.querySelector?.('.profile-content-body > .panel.profile-card');
      const content = anchor === 'head'
        ? (head || panel || this.$refs.profileCardContent)
        : (panel || this.$refs.profileCardContent || head);
      if (!content || typeof content.getBoundingClientRect !== 'function') {
        return;
      }
      const rect = content.getBoundingClientRect();
      const pageTop = this.getPageScrollTop();
      const anchorTop = pageTop + rect.top;
      const rootStyles = getComputedStyle(document.documentElement);
      const stickyRaw = rootStyles.getPropertyValue('--profile-sticky-top-dynamic') || '114';
      const stickyTop = Number.parseFloat(String(stickyRaw).replace('px', '').trim()) || 114;
      const headHeight = Number(head?.offsetHeight || 0);
      const offset = anchor === 'head' ? (stickyTop + 6) : (stickyTop + headHeight + 12);
      const targetTop = Math.max(0, anchorTop - offset);
      this.setPageScrollTop(targetTop);
    },
    scheduleProfileContentScroll(anchor = 'panel') {
      const taskId = this.profileScrollTaskId + 1;
      this.profileScrollTaskId = taskId;
      this.$nextTick(() => {
        window.requestAnimationFrame(() => {
          if (this.profileScrollTaskId !== taskId) {
            return;
          }
          this.scrollProfileContentToTop(anchor);
        });
      });
    },
    emitBackTopVisibility(visible) {
      window.dispatchEvent(new CustomEvent('laolong:drawer-visibility', {
        detail: {
          source: 'profile-edit-drawer',
          visible: Boolean(visible)
        }
      }));
    },
    goBack() {
      if (this.activeSection !== 'posts') {
        this.activeSection = 'posts';
        if (this.activePostTab !== 'published') {
          this.activePostTab = 'published';
        }
        this.postPage = 1;
        this.ensurePostData();
        this.scheduleProfileContentScroll('panel');
        return;
      }
      if (this.activePostTab !== 'published') {
        this.activePostTab = 'published';
        this.postPage = 1;
        this.fetchPosts(1);
        this.scheduleProfileContentScroll('panel');
        return;
      }
      const queryFrom = String(this.$route?.query?.from || '').trim();
      const storedFrom = String(sessionStorage.getItem('laolong:back:/profile') || '').trim();
      const current = String(this.$route?.fullPath || '').trim();
      const target = queryFrom || storedFrom;
      if (target && target !== current) {
        this.$router.push(target);
        return;
      }
      if (window.history.length > 1) {
        this.$router.back();
        return;
      }
      this.$router.push('/');
    },
    formatPunishmentDateTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '-';
      }
      const yy = String(date.getFullYear());
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const mi = String(date.getMinutes()).padStart(2, '0');
      return `${yy}/${mm}/${dd} ${hh}:${mi}`;
    },
    syncCurrentUser(user) {
      this.currentUser = user || null;
      if (this.currentUser) {
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
      } else {
        localStorage.removeItem('currentUser');
      }
      window.dispatchEvent(new CustomEvent('current-user-updated', {
        detail: { user: this.currentUser }
      }));
    },
    isSelfUser(userId) {
      return Boolean(this.currentUser && String(this.currentUser.id) === String(userId || ''));
    },
    formatCount(value) {
      const number = Number(value || 0);
      if (!Number.isFinite(number) || number <= 0) {
        return '0';
      }
      if (number >= 10000) {
        const inWan = (number / 10000).toFixed(1).replace(/\.0$/, '');
        return `${inWan}w`;
      }
      return String(Math.floor(number));
    },
    textLength(value) {
      return Array.from(String(value || '')).length;
    },
    enforceTextLimit(value, limit, fieldLabel, fieldKey) {
      const source = String(value || '');
      const chars = Array.from(source);
      if (chars.length <= limit) {
        this.overflowNoticeMap[fieldKey] = false;
        return source;
      }
      if (!this.overflowNoticeMap[fieldKey]) {
        ElMessage.warning(`${fieldLabel}不能超过${limit}个字符`);
        this.overflowNoticeMap[fieldKey] = true;
      }
      return chars.slice(0, limit).join('');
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
    followIcon(state) {
      if (state === 'mutual') {
        return 'fa-solid fa-arrow-right-arrow-left';
      }
      if (state === 'following') {
        return 'fa-solid fa-check';
      }
      return 'fa-solid fa-plus';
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
    followBadge(state) {
      if (state === 'mutual') {
        return '互相关注';
      }
      if (state === 'following') {
        return '已关注';
      }
      return '';
    },
    appealStatusLabel(status) {
      const safeStatus = String(status || '').trim();
      if (safeStatus === 'pending') {
        return '申述审核中';
      }
      if (safeStatus === 'approved') {
        return '申述已通过';
      }
      if (safeStatus === 'rejected') {
        return '申述已驳回';
      }
      return '未申述';
    },
    goUserProfile(userId) {
      if (!userId) {
        return;
      }
      if (this.isSelfUser(userId)) {
        this.$router.push('/profile');
        return;
      }
      const fromQuery = {};
      if (this.activeSection === 'following' || this.activeSection === 'followers') {
        fromQuery.section = this.activeSection;
      }
      const from = Object.keys(fromQuery).length
        ? this.$router.resolve({ path: '/profile', query: fromQuery }).fullPath
        : this.$route.fullPath;
      this.$router.push({ path: '/user', query: { id: userId, from } });
    },
    async goChatWithUser(userId) {
      const peerId = String(userId || '').trim();
      if (!peerId || this.isSelfUser(peerId)) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      window.dispatchEvent(new CustomEvent('open-chat-center', {
        detail: {
          peerId,
          from: this.$route.fullPath || '/profile'
        }
      }));
    },
    normalizePostTab(tab) {
      const allowed = ['published', 'draft', 'pending', 'rejected', 'trash'];
      return allowed.includes(tab) ? tab : 'published';
    },
    applyRouteSection(query = {}) {
      const section = String(query.section || '').trim();
      if (!section) {
        return;
      }
      if (section === 'create') {
        this.openCreatePost();
        return;
      }
      if (section === 'posts') {
        this.activeSection = 'posts';
        this.activePostTab = this.normalizePostTab(query.postTab);
        this.postPage = 1;
        this.ensurePostData();
        this.scheduleProfileContentScroll('panel');
        return;
      }
      if (section === 'punishments') {
        this.activeSection = 'punishments';
        this.activePunishmentTab = ['active', 'appealing', 'ended'].includes(String(query.punishmentTab || '').trim())
          ? String(query.punishmentTab).trim()
          : 'active';
        this.punishmentPagination.page = 1;
        this.fetchPunishments();
        this.fetchPunishmentCounts();
        this.scheduleProfileContentScroll('panel');
        return;
      }
      if (section === 'profile-edit') {
        this.openEditProfile();
        return;
      }
      if (section === 'settings') {
        window.dispatchEvent(new CustomEvent('open-settings-center'));
        this.$router.replace({ path: '/profile' });
        return;
      }
      this.activeSection = section;
      if (section === 'following' || section === 'followers') {
        this.fetchFollowList(section);
      }
      this.scheduleProfileContentScroll('panel');
    },
    captureProfileEditSnapshot() {
      this.profileEditSnapshot = JSON.stringify(this.buildProfilePayload());
    },
    hasProfileEditChanges() {
      const current = JSON.stringify(this.buildProfilePayload());
      return current !== this.profileEditSnapshot;
    },
    openEditProfile() {
      this.captureProfileEditSnapshot();
      this.profileEditDrawerVisible = true;
    },
    async requestCloseProfileDrawer(done) {
      if (!this.hasProfileEditChanges()) {
        this.profileEditDrawerVisible = false;
        if (typeof done === 'function') {
          done();
        }
        return;
      }
      const confirmed = await this.showConfirm({
        title: '放弃修改',
        message: '当前有未保存的资料修改，确定返回吗？',
        confirmLabel: '放弃修改',
        cancelLabel: '继续编辑'
      });
      if (!confirmed) {
        return;
      }
      this.profileEditDrawerVisible = false;
      this.fetchProfile();
      if (typeof done === 'function') {
        done();
      }
    },
    handleProfileDrawerBeforeClose(done) {
      this.requestCloseProfileDrawer(done);
    },
    setSection(key) {
      if (key === 'create') {
        this.openCreatePost();
        return;
      }
      this.activeSection = key;
      if (key === 'posts') {
        this.ensurePostData();
        this.scheduleProfileContentScroll('panel');
        return;
      }
      if (key === 'punishments') {
        this.punishmentPagination.page = 1;
        this.fetchPunishments();
        this.fetchPunishmentCounts();
        this.scheduleProfileContentScroll('panel');
        return;
      }
      if (key === 'following' || key === 'followers') {
        this.fetchFollowList(key);
      }
      this.scheduleProfileContentScroll('panel');
    },
    setPunishmentTab(key) {
      if (this.activePunishmentTab === key) {
        return;
      }
      this.activePunishmentTab = key;
      this.punishmentPagination.page = 1;
      this.fetchPunishments();
      this.scheduleProfileContentScroll('panel');
    },
    goPunishmentPage(page) {
      this.punishmentPagination.page = Number(page || 1);
      this.fetchPunishments();
    },
    openPunishmentAppealDrawer(item) {
      if (!item || !item.id || !item.canAppeal) {
        return;
      }
      this.punishmentAppealTarget = item;
      this.punishmentAppealReason = '';
      this.punishmentAppealUploadFileList = [];
      this.punishmentAppealEvidenceUrls = [];
      this.punishmentAppealDrawerVisible = true;
    },
    openPunishmentAppealDetailDrawer(item) {
      if (!item || !item.id) {
        return;
      }
      this.punishmentAppealDetailTarget = item;
      this.punishmentAppealDetailDrawerVisible = true;
    },
    onPunishmentAppealDrawerClosed() {
      this.punishmentAppealTarget = null;
      this.punishmentAppealReason = '';
      this.punishmentAppealSubmitting = false;
      this.punishmentAppealUploadFileList = [];
      this.punishmentAppealEvidenceUrls = [];
    },
    onPunishmentAppealDetailDrawerClosed() {
      this.punishmentAppealDetailTarget = null;
    },
    handlePunishmentAppealUploadExceed() {
      ElMessage.warning('最多上传5张证据图片');
    },
    handlePunishmentAppealUploadRemove(file) {
      const uid = String(file?.uid || '');
      this.removePunishmentAppealFileByUid(uid);
    },
    removePunishmentAppealFileByUid(uid) {
      const safeUid = String(uid || '');
      this.punishmentAppealUploadFileList = this.punishmentAppealUploadFileList
        .filter((item) => String(item.uid || '') !== safeUid);
      this.punishmentAppealEvidenceUrls = this.punishmentAppealUploadFileList
        .map((item) => String(item.url || ''))
        .filter(Boolean);
    },
    extractOssUploadedUrl(payload) {
      const directUrl = String(payload?.url || '').trim();
      if (directUrl) {
        return directUrl;
      }
      const nestedUrl = String(payload?.data?.url || '').trim();
      if (nestedUrl) {
        return nestedUrl;
      }
      return '';
    },
    async uploadPunishmentAppealEvidence(option) {
      const file = option?.file;
      if (!file) {
        option?.onError?.(new Error('缺少文件'));
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        option?.onError?.(new Error('未登录'));
        return;
      }
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', this.ossFolder || `punishments/${this.currentUser?.id || 'anonymous'}/appeal`);
      if (this.ossBucket) {
        formData.append('bucket', this.ossBucket);
      }
      try {
        const response = await fetch(`${this.apiBase}/api/oss/upload`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          },
          body: formData
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(String(payload?.message || '上传失败'));
        }
        const url = this.extractOssUploadedUrl(payload);
        if (!url) {
          throw new Error('上传失败');
        }
        const uid = String(option?.file?.uid || Date.now());
        const item = {
          uid,
          name: file.name || `evidence-${uid}`,
          status: 'success',
          url
        };
        this.punishmentAppealUploadFileList = [
          ...this.punishmentAppealUploadFileList.filter((row) => String(row.uid || '') !== uid),
          item
        ].slice(0, 5);
        this.punishmentAppealEvidenceUrls = this.punishmentAppealUploadFileList
          .map((row) => String(row.url || ''))
          .filter(Boolean);
        option?.onSuccess?.({ url, uid }, file);
      } catch (error) {
        option?.onError?.(error);
        ElMessage.error(String(error?.message || '上传失败'));
      }
    },
    async submitPunishmentAppeal() {
      if (!this.punishmentAppealTarget?.id || this.punishmentAppealSubmitting || !this.canSubmitPunishmentAppeal) {
        return;
      }
      const evidence = this.punishmentAppealUploadFileList
        .map((row) => String(row.url || '').trim())
        .filter(Boolean)
        .slice(0, 5);
      if (evidence.length < 1 || evidence.length > 5) {
        ElMessage.warning('证据图片需上传1-5张');
        return;
      }
      this.punishmentAppealSubmitting = true;
      try {
        await this.fetchJson(
          `${this.apiBase}/api/punishments/${encodeURIComponent(this.punishmentAppealTarget.id)}/appeal`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.token}`
            },
            body: JSON.stringify({
              reason: this.punishmentAppealReason,
              evidence
            })
          }
        );
        ElMessage.success('申述已提交');
        this.punishmentAppealDrawerVisible = false;
        await this.fetchPunishments();
        await this.fetchPunishmentCounts();
      } catch (error) {
        ElMessage.error(String(error?.message || '提交申述失败'));
      } finally {
        this.punishmentAppealSubmitting = false;
      }
    },
    setPostTab(key) {
      if (this.activePostTab === key) {
        return;
      }
      this.activePostTab = key;
      this.postPage = 1;
      this.fetchPosts(1);
      this.scheduleProfileContentScroll('panel');
    },
    ensureTokenOrRedirect() {
      if (this.token) {
        return true;
      }
      this.loadAuthFromStorage();
      if (!this.token) {
        this.redirectToLogin();
        return false;
      }
      return true;
    },
    ensurePostData() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.fetchPostCounts();
      this.fetchPosts(this.postPage);
    },
    async fetchProfile() {
      if (!this.token) {
        this.redirectToLogin();
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.syncCurrentUser(response.user);
        this.keepUploadedAvatar = false;
        this.pendingAvatarUpload = null;
        this.avatarPendingFile = null;
        this.revokeLocalAvatarPreview();
        this.form.avatarUrl = response.user.avatarUrl || '';
        this.form.nickname = response.user.nickname || '';
        this.form.gender = response.user.gender || '';
        this.form.region = response.user.region || '';
        this.form.bio = response.user.bio || '';
        this.form.birthDate = response.user.birthDate || '';
        this.form.education.school = response.user.education?.school || '';
        this.form.education.major = response.user.education?.major || '';
        this.form.education.level = response.user.education?.level || '';
        this.form.education.enrollDate = response.user.education?.enrollDate || '';
        this.form.profileVisibility = {
          gender: response.user.profileVisibility?.gender !== false,
          region: response.user.profileVisibility?.region !== false,
          birthDate: response.user.profileVisibility?.birthDate !== false,
          school: response.user.profileVisibility?.school !== false,
          major: response.user.profileVisibility?.major !== false,
          level: response.user.profileVisibility?.level !== false,
          enrollDate: response.user.profileVisibility?.enrollDate !== false
        };
        if (this.activeSection === 'posts') {
          this.ensurePostData();
        } else if (this.activeSection === 'punishments') {
          this.fetchPunishments();
          this.fetchPunishmentCounts();
        } else if (this.activeSection === 'following' || this.activeSection === 'followers') {
          this.fetchFollowList(this.activeSection);
        }
      } catch (error) {
        this.redirectToLogin();
      }
    },
    openAvatarUpload() {
      if (this.uploadingAvatar) {
        return;
      }
      const input = this.$refs.avatarUploadInput;
      if (!input) {
        return;
      }
      input.value = '';
      input.click();
    },
    revokeAvatarCropSource() {
      if (this.avatarCropSource && this.avatarCropSource.startsWith('blob:')) {
        URL.revokeObjectURL(this.avatarCropSource);
      }
      this.avatarCropSource = '';
      this.avatarCropFileName = '';
    },
    revokeLocalAvatarPreview() {
      if (this.avatarLocalPreviewUrl && this.avatarLocalPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(this.avatarLocalPreviewUrl);
      }
      this.avatarLocalPreviewUrl = '';
    },
    resetAvatarCropTransform() {
      this.avatarCropImageReady = false;
      this.avatarCropNaturalWidth = 0;
      this.avatarCropNaturalHeight = 0;
      this.avatarCropScale = 1;
      this.avatarCropMinScale = 1;
      this.avatarCropMaxScale = 3;
      this.avatarCropOffsetX = 0;
      this.avatarCropOffsetY = 0;
      this.avatarCropDragging = false;
      this.avatarCropPointerId = null;
      this.avatarCropDragStartX = 0;
      this.avatarCropDragStartY = 0;
      this.avatarCropDragOriginX = 0;
      this.avatarCropDragOriginY = 0;
    },
    clampAvatarCropOffset() {
      if (!this.avatarCropImageReady) {
        return;
      }
      const scaledWidth = this.avatarCropNaturalWidth * this.avatarCropScale;
      const scaledHeight = this.avatarCropNaturalHeight * this.avatarCropScale;
      const maxX = Math.max((scaledWidth - this.avatarCropSize) / 2, 0);
      const maxY = Math.max((scaledHeight - this.avatarCropSize) / 2, 0);
      this.avatarCropOffsetX = Math.min(maxX, Math.max(-maxX, this.avatarCropOffsetX));
      this.avatarCropOffsetY = Math.min(maxY, Math.max(-maxY, this.avatarCropOffsetY));
    },
    onAvatarCropImageLoad(event) {
      const image = event?.target || this.$refs.avatarCropImage;
      if (!image) {
        return;
      }
      const naturalWidth = Number(image.naturalWidth || 0);
      const naturalHeight = Number(image.naturalHeight || 0);
      if (!naturalWidth || !naturalHeight) {
        return;
      }
      this.avatarCropNaturalWidth = naturalWidth;
      this.avatarCropNaturalHeight = naturalHeight;
      const minScale = Math.max(this.avatarCropSize / naturalWidth, this.avatarCropSize / naturalHeight);
      this.avatarCropMinScale = minScale;
      this.avatarCropMaxScale = Math.max(minScale * 3, minScale);
      this.avatarCropScale = minScale;
      this.avatarCropOffsetX = 0;
      this.avatarCropOffsetY = 0;
      this.avatarCropImageReady = true;
      this.scheduleAvatarCropPreview();
    },
    onAvatarCropScalePercentInput() {
      this.clampAvatarCropOffset();
      this.scheduleAvatarCropPreview();
    },
    startAvatarCropDrag(event) {
      if (!this.avatarCropImageReady || this.uploadingAvatar) {
        return;
      }
      this.avatarCropDragging = true;
      this.avatarCropPointerId = event.pointerId;
      this.avatarCropDragStartX = event.clientX;
      this.avatarCropDragStartY = event.clientY;
      this.avatarCropDragOriginX = this.avatarCropOffsetX;
      this.avatarCropDragOriginY = this.avatarCropOffsetY;
      event.currentTarget?.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    },
    onAvatarCropDrag(event) {
      if (!this.avatarCropDragging) {
        return;
      }
      if (this.avatarCropPointerId !== null && event.pointerId !== this.avatarCropPointerId) {
        return;
      }
      const deltaX = event.clientX - this.avatarCropDragStartX;
      const deltaY = event.clientY - this.avatarCropDragStartY;
      this.avatarCropOffsetX = this.avatarCropDragOriginX + deltaX;
      this.avatarCropOffsetY = this.avatarCropDragOriginY + deltaY;
      this.clampAvatarCropOffset();
      this.scheduleAvatarCropPreview();
      event.preventDefault();
    },
    endAvatarCropDrag(event) {
      if (this.avatarCropPointerId !== null && event.pointerId !== this.avatarCropPointerId) {
        return;
      }
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
      this.avatarCropDragging = false;
      this.avatarCropPointerId = null;
    },
    revokeAvatarCropPreview() {
      if (this.avatarCropPreviewUrl && this.avatarCropPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(this.avatarCropPreviewUrl);
      }
      this.avatarCropPreviewUrl = '';
    },
    cancelAvatarPreviewFrame() {
      if (this.avatarPreviewRaf) {
        cancelAnimationFrame(this.avatarPreviewRaf);
        this.avatarPreviewRaf = 0;
      }
    },
    async getAvatarCroppedCanvas(size = 350) {
      if (!this.avatarCropImageReady) {
        return null;
      }
      const image = this.$refs.avatarCropImage;
      if (!image) {
        return null;
      }
      const cropSourceSize = this.avatarCropSize / this.avatarCropScale;
      const sourceWidth = this.avatarCropNaturalWidth;
      const sourceHeight = this.avatarCropNaturalHeight;
      let sx = (sourceWidth / 2) - ((this.avatarCropSize / 2 + this.avatarCropOffsetX) / this.avatarCropScale);
      let sy = (sourceHeight / 2) - ((this.avatarCropSize / 2 + this.avatarCropOffsetY) / this.avatarCropScale);
      const maxSx = Math.max(0, sourceWidth - cropSourceSize);
      const maxSy = Math.max(0, sourceHeight - cropSourceSize);
      sx = Math.min(maxSx, Math.max(0, sx));
      sy = Math.min(maxSy, Math.max(0, sy));

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) {
        return null;
      }
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, sx, sy, cropSourceSize, cropSourceSize, 0, 0, size, size);
      return canvas;
    },
    async updateAvatarCropPreview() {
      const canvas = await this.getAvatarCroppedCanvas(180);
      if (!canvas) {
        return;
      }
      const blob = await new Promise((resolve) => {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.9);
      });
      if (!blob) {
        return;
      }
      this.revokeAvatarCropPreview();
      this.avatarCropPreviewUrl = URL.createObjectURL(blob);
    },
    scheduleAvatarCropPreview() {
      this.cancelAvatarPreviewFrame();
      this.avatarPreviewRaf = requestAnimationFrame(() => {
        this.avatarPreviewRaf = 0;
        this.updateAvatarCropPreview();
      });
    },
    destroyAvatarCropper() {
      this.cancelAvatarPreviewFrame();
      this.avatarCropDragging = false;
      this.avatarCropPointerId = null;
    },
    handleAvatarCropDialogClose() {
      this.destroyAvatarCropper();
      this.revokeAvatarCropPreview();
      this.revokeAvatarCropSource();
      this.resetAvatarCropTransform();
    },
    async uploadAvatarFile(file) {
      if (!this.ensureTokenOrRedirect()) {
        return null;
      }
      this.uploadingAvatar = true;
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', this.ossFolder || `temp/${this.currentUser?.id || 'anonymous'}/avatar`);
        if (this.ossBucket) {
          formData.append('bucket', this.ossBucket);
        }
        const response = await this.fetchJson(`${this.apiBase}/api/oss/upload`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          },
          body: formData
        });
        const data = response?.data || {};
        if (!data.url) {
          throw new Error('missing avatar url');
        }
        return {
          url: data.url,
          key: data.key,
          bucket: data.bucket
        };
      } catch (error) {
        ElMessage.error('头像上传失败，请稍后重试');
        return null;
      } finally {
        this.uploadingAvatar = false;
      }
    },
    async deleteOssObject(item) {
      if (!item || !item.key || !item.bucket || !this.token) {
        return;
      }
      try {
        await this.fetchJson(`${this.apiBase}/api/oss/object`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ key: item.key, bucket: item.bucket })
        });
      } catch (error) {
        // ignore
      }
    },
    async cleanupPendingAvatarUpload() {
      if (!this.pendingAvatarUpload || this.keepUploadedAvatar) {
        return;
      }
      const target = this.pendingAvatarUpload;
      this.pendingAvatarUpload = null;
      await this.deleteOssObject(target);
    },
    async handleAvatarPicked(event) {
      const file = event?.target?.files?.[0];
      if (!file) {
        return;
      }
      if (Number(file.size || 0) > 5 * 1024 * 1024) {
        ElMessage.error('头像图片不能超过5MB');
        return;
      }
      if (!String(file.type || '').toLowerCase().startsWith('image/')) {
        ElMessage.error('头像仅支持图片文件');
        return;
      }
      this.destroyAvatarCropper();
      this.revokeAvatarCropPreview();
      this.revokeAvatarCropSource();
      this.avatarCropSource = URL.createObjectURL(file);
      this.avatarCropFileName = file.name || 'avatar.jpg';
      this.avatarCropDialogVisible = true;
    },
    async confirmAvatarCrop() {
      if (!this.avatarCropImageReady || this.uploadingAvatar) {
        return;
      }
      const canvas = await this.getAvatarCroppedCanvas(350);
      if (!canvas) {
        ElMessage.error('裁剪失败，请重试');
        return;
      }
      const blob = await new Promise((resolve) => {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.92);
      });
      if (!blob) {
        ElMessage.error('头像生成失败，请重试');
        return;
      }
      const baseName = String(this.avatarCropFileName || 'avatar').replace(/\.[^.]+$/, '') || 'avatar';
      const croppedFile = new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      this.avatarCropDialogVisible = false;
      this.avatarPendingFile = croppedFile;
      this.keepUploadedAvatar = false;
      await this.cleanupPendingAvatarUpload();
      this.revokeLocalAvatarPreview();
      this.avatarLocalPreviewUrl = URL.createObjectURL(blob);
      this.form.avatarUrl = this.avatarLocalPreviewUrl;
    },
    async fetchFollowList(type) {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.followLoading = true;
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/profile/follows?type=${type}`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const list = response.data || [];
        if (type === 'following') {
          this.followingUsers = list;
        } else {
          this.followerUsers = list;
        }
      } catch (error) {
        if (type === 'following') {
          this.followingUsers = [];
        } else {
          this.followerUsers = [];
        }
      } finally {
        this.followLoading = false;
      }
    },
    async toggleFollowUser(user) {
      if (!user || !user.id || this.isSelfUser(user.id)) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const state = user.followState || 'none';
      const method = state === 'following' || state === 'mutual' ? 'DELETE' : 'POST';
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
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/users/${user.id}/follow`, {
          method,
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        user.followState = response.data.followState;
        user.following = response.data.following;
        user.followedBy = response.data.followedBy;
        await this.fetchProfile();
        if (this.activeSection === 'following' || this.activeSection === 'followers') {
          await this.fetchFollowList(this.activeSection);
        }
      } catch (error) {
        ElMessage.error('关注操作失败，请稍后重试');
      }
    },
    async fetchPostCounts() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const results = await Promise.all(this.postTabs.map((tab) => this.fetchPostCount(tab.key)));
      const nextCounts = { ...this.postCounts };
      this.postTabs.forEach((tab, index) => {
        nextCounts[tab.key] = results[index];
      });
      this.postCounts = nextCounts;
    },
    async fetchPostCount(status) {
      try {
        const params = new URLSearchParams({
          page: '1',
          pageSize: '1',
          status
        });
        const response = await this.fetchJson(`${this.apiBase}/api/profile/threads?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        return Number(response.pagination?.total || 0);
      } catch (error) {
        return 0;
      }
    },
    async fetchPunishments() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.punishmentLoading = true;
      try {
        const response = await this.fetchJson(
          `${this.apiBase}/api/punishments?status=${encodeURIComponent(this.activePunishmentTab)}&page=${this.punishmentPagination.page}&pageSize=${this.punishmentPagination.pageSize}`,
          {
            headers: {
              Authorization: `Bearer ${this.token}`
            }
          }
        );
        const data = response?.data || {};
        this.punishments = Array.isArray(data.items) ? data.items : [];
        this.punishmentPagination.total = Number(data?.pagination?.total || 0);
      } catch (error) {
        this.punishments = [];
        this.punishmentPagination.total = 0;
      } finally {
        this.punishmentLoading = false;
      }
    },
    async fetchPunishmentCounts() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const keys = ['active', 'appealing', 'ended'];
      const next = { active: 0, appealing: 0, ended: 0 };
      await Promise.all(keys.map(async (key) => {
        try {
          const response = await this.fetchJson(
            `${this.apiBase}/api/punishments?status=${encodeURIComponent(key)}&page=1&pageSize=1`,
            {
              headers: {
                Authorization: `Bearer ${this.token}`
              }
            }
          );
          next[key] = Number(response?.data?.pagination?.total || 0);
        } catch (error) {
          next[key] = 0;
        }
      }));
      this.punishmentCounts = next;
    },
    async fetchPosts(page) {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const nextPage = Number(page || 1);
      this.postLoading = true;
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          pageSize: String(this.postPageSize),
          status: this.activePostTab
        });
        const response = await this.fetchJson(`${this.apiBase}/api/profile/threads?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.posts = response.data || [];
        const pagination = response.pagination || {};
        this.postPage = pagination.page || nextPage;
        this.postTotal = pagination.total || 0;
        this.postTotalPages = pagination.totalPages || 1;
      } catch (error) {
        this.posts = [];
        this.postPage = 1;
        this.postTotal = 0;
        this.postTotalPages = 1;
      } finally {
        this.postLoading = false;
      }
    },
    openEdit(threadId) {
      if (!threadId) {
        return;
      }
      this.$router.push({ path: '/editor', query: { id: threadId, from: this.$route.fullPath } });
    },
    openThread(thread) {
      if (!thread || this.activePostTab !== 'published') {
        return;
      }
      const from = this.$router.resolve({
        path: '/profile',
        query: {
          section: 'posts',
          postTab: this.activePostTab
        }
      }).fullPath;
      this.$router.push({
        path: '/post',
        query: {
          id: thread.id,
          from
        }
      });
    },
    getThreadTime(thread) {
      return thread.publishedAt || thread.updatedAt || thread.createdAt;
    },
    async moveToTrash(thread) {
      if (!thread) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const confirmed = await this.showConfirm({
        title: '确认删除',
        message: '确定删除该帖子？将进入回收站，可在30天内还原',
        confirmLabel: '删除',
        cancelLabel: '取消'
      });
      if (!confirmed) {
        return;
      }
      try {
        await this.fetchJson(`${this.apiBase}/api/threads/${thread.id}/trash`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.fetchPosts(1);
        this.fetchPostCounts();
      } catch (error) {
        ElMessage.error('删除失败，请稍后重试');
      }
    },
    async restoreFromTrash(thread) {
      if (!thread) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      try {
        await this.fetchJson(`${this.apiBase}/api/threads/${thread.id}/restore`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        ElMessage.success('帖子已还原');
        this.fetchPosts(1);
        this.fetchPostCounts();
      } catch (error) {
        ElMessage.error('还原失败，请稍后重试');
      }
    },
    async permanentDelete(thread, scope) {
      if (!thread) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const tip = scope === 'draft' ? '确定永久删除草稿？删除后不可恢复' : '确定永久删除？删除后不可恢复';
      const confirmed = await this.showConfirm({
        title: '确认删除',
        message: tip,
        confirmLabel: '删除',
        cancelLabel: '取消'
      });
      if (!confirmed) {
        return;
      }
      try {
        await this.fetchJson(`${this.apiBase}/api/threads/${thread.id}/permanent`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        ElMessage.success(scope === 'draft' ? '草稿已永久删除' : '帖子已永久删除');
        this.fetchPosts(1);
        this.fetchPostCounts();
      } catch (error) {
        ElMessage.error('删除失败，请稍后重试');
      }
    },
    async clearTrash() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const confirmed = await this.showConfirm({
        title: '确认清空回收站',
        message: '确定清空回收站？该操作不可恢复',
        confirmLabel: '清空',
        cancelLabel: '取消'
      });
      if (!confirmed) {
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/threads/trash/clear`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const deleted = Number(response?.data?.deletedCount || 0);
        ElMessage.success(deleted > 0 ? `已清空回收站（${deleted}条）` : '回收站已是空');
        this.fetchPosts(1);
        this.fetchPostCounts();
      } catch (error) {
        ElMessage.error('清空失败，请稍后重试');
      }
    },
    trashRemainingText(thread) {
      if (!thread || !thread.deletedAt) {
        return '已过期';
      }
      const deletedAt = new Date(thread.deletedAt).getTime();
      if (Number.isNaN(deletedAt)) {
        return '已过期';
      }
      const expireAt = deletedAt + 30 * 24 * 60 * 60 * 1000;
      const diff = expireAt - Date.now();
      if (diff <= 0) {
        return '已过期';
      }
      const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
      return `剩余 ${days} 天`;
    },
    formatPostDate(dateValue) {
      if (!dateValue) {
        return '';
      }
      const date = new Date(dateValue);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const now = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      if (year === now.getFullYear()) {
        return `${month}月${day}日`;
      }
      return `${year}年${month}月`;
    },
    async goPostPage(page) {
      const nextPage = Math.min(this.postTotalPages, Math.max(1, Number(page || 1)));
      if (nextPage === this.postPage) {
        return;
      }
      await this.preservePageScroll(() => this.fetchPosts(nextPage));
    },
    jumpPostPage() {
      if (!this.postJump) {
        return;
      }
      const nextPage = Number(this.postJump);
      this.postJump = '';
      if (!Number.isFinite(nextPage)) {
        return;
      }
      this.goPostPage(nextPage);
    },
    buildProfilePayload(nicknameOverride = undefined) {
      const normalizedNickname = nicknameOverride === undefined
        ? String(this.form.nickname || '').trim()
        : String(nicknameOverride || '').trim();
      return {
        nickname: normalizedNickname,
        avatarUrl: this.form.avatarUrl,
        gender: this.form.gender,
        region: this.form.region,
        bio: this.form.bio,
        birthDate: this.form.birthDate,
        education: {
          school: this.form.education.school,
          major: this.form.education.major,
          level: this.form.education.level,
          enrollDate: this.form.education.enrollDate
        },
        profileVisibility: {
          gender: this.form.profileVisibility.gender,
          region: this.form.profileVisibility.region,
          birthDate: this.form.profileVisibility.birthDate,
          school: this.form.profileVisibility.school,
          major: this.form.profileVisibility.major,
          level: this.form.profileVisibility.level,
          enrollDate: this.form.profileVisibility.enrollDate
        }
      };
    },
    async saveProfile() {
      if (!this.token) {
        this.redirectToLogin();
        return;
      }
      const nickname = String(this.form.nickname || '').trim();
      if (!nickname) {
        ElMessage.error('昵称不能为空');
        return;
      }
      if (Array.from(nickname).length > 10) {
        ElMessage.error('昵称不能超过10个字符');
        return;
      }
      if (this.textLength(this.form.education.school) > 15) {
        ElMessage.error('学校不能超过15个字符');
        return;
      }
      if (this.textLength(this.form.education.major) > 15) {
        ElMessage.error('专业不能超过15个字符');
        return;
      }
      if (this.textLength(this.form.bio) > 50) {
        ElMessage.error('个人简介不能超过50个字符');
        return;
      }
      this.saving = true;
      let avatarUpload = null;
      try {
        if (this.avatarPendingFile) {
          avatarUpload = await this.uploadAvatarFile(this.avatarPendingFile);
          if (!avatarUpload || !avatarUpload.url) {
            this.saving = false;
            return;
          }
        }
        const payload = this.buildProfilePayload(nickname);
        if (avatarUpload?.url) {
          payload.avatarUrl = avatarUpload.url;
        }
        const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify(payload)
        });
        this.syncCurrentUser(response.user);
        this.keepUploadedAvatar = true;
        this.pendingAvatarUpload = null;
        this.avatarPendingFile = null;
        this.revokeLocalAvatarPreview();
        this.form.avatarUrl = response.user.avatarUrl || '';
        this.captureProfileEditSnapshot();
        this.profileEditDrawerVisible = false;
        ElMessage.success('资料已更新');
      } catch (error) {
        if (avatarUpload) {
          await this.deleteOssObject(avatarUpload);
        }
        ElMessage.error('更新失败，请稍后重试');
      } finally {
        this.saving = false;
      }
    },
    logout() {
      baseLogout.call(this);
      this.redirectToLogin();
    },
    openCreatePost() {
      this.$router.push({ path: '/editor', query: { from: this.$route.fullPath } });
    },
    redirectToLogin() {
      this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath } });
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    this.fetchProfile();
    this.fetchPunishmentCounts();
    if (this.activeSection === 'posts') {
      this.ensurePostData();
    }
  },
  beforeUnmount() {
    this.profileScrollTaskId += 1;
    this.emitBackTopVisibility(false);
    this.destroyAvatarCropper();
    this.revokeAvatarCropPreview();
    this.revokeAvatarCropSource();
    this.revokeLocalAvatarPreview();
    this.cleanupPendingAvatarUpload();
  },
  watch: {
    profileEditDrawerVisible(nextValue) {
      this.emitBackTopVisibility(nextValue);
    },
    'form.education.school'(nextValue) {
      const trimmed = this.enforceTextLimit(nextValue, 15, '学校', 'school');
      if (trimmed !== nextValue) {
        this.form.education.school = trimmed;
      }
    },
    'form.education.major'(nextValue) {
      const trimmed = this.enforceTextLimit(nextValue, 15, '专业', 'major');
      if (trimmed !== nextValue) {
        this.form.education.major = trimmed;
      }
    },
    'form.bio'(nextValue) {
      const trimmed = this.enforceTextLimit(nextValue, 50, '个人简介', 'bio');
      if (trimmed !== nextValue) {
        this.form.bio = trimmed;
      }
    },
    '$route.query': {
      immediate: true,
      handler(nextQuery) {
        this.applyRouteSection(nextQuery || {});
      }
    }
  }
};
</script>
