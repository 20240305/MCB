(function () {
    'use strict';

    // 本地开发指向本机后端；部署后改成实际后端地址（如 https://api.你的域名.com/api）
    var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
        ? 'http://localhost:3000/api'
        : 'https://api.maochi.online/api';

    var el = {
        topicList: document.getElementById('topicList'),
        topicForm: document.getElementById('topicForm'),
        topicTitle: document.getElementById('topicTitle'),
        pond: document.getElementById('pond'),
        pondHint: document.getElementById('pondHint'),
        identity: document.getElementById('identity'),
        postForm: document.getElementById('postForm'),
        postContent: document.getElementById('postContent'),
        refreshBtn: document.getElementById('refreshBtn'),
        notifyBtn: document.getElementById('notifyBtn'),
        notifyBadge: document.getElementById('notifyBadge'),
        notifyPanel: document.getElementById('notifyPanel'),
        notifyBody: document.getElementById('notifyBody'),
        postDialog: document.getElementById('postDialog'),
        dialogClose: document.getElementById('dialogClose'),
        dialogPost: document.getElementById('dialogPost'),
        replyCount: document.getElementById('replyCount'),
        replyList: document.getElementById('replyList'),
        replyForm: document.getElementById('replyForm'),
        replyContent: document.getElementById('replyContent')
    };

    var state = {
        topics: [],
        topicId: null,
        posts: [],
        replies: [],
        activePostId: null,
        refreshTick: 0
    };

    /* ---------------- 工具函数 ---------------- */

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function timeText(timestamp) {
        var diff = Math.floor((Date.now() - timestamp) / 60000);
        if (diff < 1) return '刚刚';
        if (diff < 60) return diff + ' 分钟前';
        if (diff < 1440) return Math.floor(diff / 60) + ' 小时前';
        return Math.floor(diff / 1440) + ' 天前';
    }

    /**
     * 登录占位：目前站点还没有登录功能，统一返回 null。
     * 以后接入登录后，这里返回 { id, nickname, avatar } 即可，
     * 页面里的头像、昵称和通知归属会自动跟着变。
     */
    function getCurrentUser() {
        return null;
    }

    function nameOf(author) {
        return author && author.nickname ? author.nickname : '匿名用户';
    }

    function avatarHTML(author) {
        if (author && author.avatar) {
            return '<span class="avatar"><img src="' + escapeHTML(author.avatar) + '" alt=""></span>';
        }
        return '<span class="avatar">匿</span>';
    }

    /* ---------------- 数据层：Node + SQLite 接口 ---------------- */

    function request(path, options) {
        var config = Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {});
        return fetch(API_BASE + path, config).then(function (res) {
            return res.json().catch(function () { return null; }).then(function (data) {
                if (!res.ok) {
                    throw new Error(data && data.error ? data.error : '请求失败');
                }
                return data;
            });
        });
    }

    var api = {
        listTopics: function () {
            return request('/topics');
        },
        createTopic: function (title) {
            return request('/topics', { method: 'POST', body: JSON.stringify({ title: title }) });
        },
        listPosts: function (topicId) {
            return request('/topics/' + encodeURIComponent(topicId) + '/posts');
        },
        createPost: function (topicId, content) {
            return request('/topics/' + encodeURIComponent(topicId) + '/posts', {
                method: 'POST',
                body: JSON.stringify({ content: content })
            });
        },
        listReplies: function (postId) {
            return request('/posts/' + encodeURIComponent(postId) + '/replies');
        },
        createReply: function (postId, content) {
            return request('/posts/' + encodeURIComponent(postId) + '/replies', {
                method: 'POST',
                body: JSON.stringify({ content: content })
            });
        },
        listNotifications: function (userId) {
            if (!userId) return Promise.resolve([]);
            return request('/notifications');
        }
    };

    /* ---------------- 渲染 ---------------- */

    function renderIdentity() {
        var user = getCurrentUser();
        el.identity.innerHTML =
            avatarHTML(user) +
            '<span>' + (user ? escapeHTML(user.nickname) : '未登录，将以匿名身份发言') + '</span>';
    }

    function renderTopics() {
        el.topicList.innerHTML = state.topics.map(function (topic) {
            var active = topic.id === state.topicId ? ' active' : '';
            return '<button type="button" class="topic-chip' + active + '" data-topic="' +
                escapeHTML(topic.id) + '">' + escapeHTML(topic.title) + '</button>';
        }).join('');
    }

    function replyCountOf(postId) {
        var post = state.posts.find(function (item) {
            return item.id === postId;
        });
        return post ? (post.replyCount || 0) : 0;
    }

    function leafHTML(post) {
        var badge = replyCountOf(post.id);
        return '<article class="leaf" data-post="' + escapeHTML(post.id) + '"' +
            ' style="left:' + post.__x + '%;top:' + post.__y + '%;--tilt:' + post.__tilt + 'deg;--delay:' + post.__delay + 's;">' +
            '<div class="leaf-top">' + avatarHTML(post.author) +
            '<span class="leaf-name">' + escapeHTML(nameOf(post.author)) + '</span></div>' +
            '<p class="leaf-content">' + escapeHTML(post.content) + '</p>' +
            (badge ? '<span class="reply-badge">' + badge + '</span>' : '') +
            '</article>';
    }

    function layoutPosts(posts) {
        var count = posts.length;
        var cols = count <= 2 ? Math.max(count, 1) : (count <= 6 ? 3 : 4);
        var rows = Math.max(Math.ceil(count / cols), 1);
        posts.forEach(function (post, index) {
            var col = index % cols;
            var row = Math.floor(index / cols);
            var seed = index * 13 + state.refreshTick * 7;
            var jitterX = (Math.sin(seed) + 1) / 2 * 8;
            var jitterY = (Math.cos(seed * 1.7) + 1) / 2 * 8;
            post.__x = 12 + (col + 0.5) * (76 / cols) + jitterX * 0.4;
            post.__y = 16 + (row + 0.5) * (68 / rows) + jitterY * 0.3;
            post.__tilt = Math.round(Math.sin(seed * 2.3) * 6);
            post.__delay = ((seed % 10) / 5).toFixed(1);
        });
    }

    function renderPosts(animateNew) {
        layoutPosts(state.posts);
        var total = state.posts.length;
        el.pond.querySelectorAll('.leaf').forEach(function (node) {
            node.remove();
        });
        if (!total) {
            el.pondHint.hidden = false;
            el.pondHint.textContent = state.topicId ? '这个话题还没有叶子，来写第一片吧' : '选择一个话题，开始留言';
            return;
        }
        el.pondHint.hidden = true;
        el.pond.insertAdjacentHTML('beforeend', state.posts.map(function (post) {
            return leafHTML(post);
        }).join(''));
        if (animateNew) {
            var last = el.pond.querySelector('.leaf:last-of-type');
            if (last) last.classList.add('is-new');
        }
    }

    function renderReplyList() {
        var replies = state.replies;
        el.replyCount.textContent = String(replies.length);
        if (!replies.length) {
            el.replyList.innerHTML = '<p class="reply-empty">还没有人追问，来问第一句吧。</p>';
            return;
        }
        el.replyList.innerHTML = replies.map(function (reply) {
            return '<div class="reply-item">' +
                '<div class="reply-meta">' + avatarHTML(reply.author) +
                '<span>' + escapeHTML(nameOf(reply.author)) + '</span>' +
                '<span>· ' + timeText(reply.createdAt) + '</span></div>' +
                '<p>' + escapeHTML(reply.content) + '</p></div>';
        }).join('');
    }

    function renderDialogPost() {
        var post = state.posts.find(function (item) {
            return item.id === state.activePostId;
        });
        if (!post) return;
        el.dialogPost.innerHTML =
            '<div class="leaf-top">' + avatarHTML(post.author) +
            '<span class="leaf-name">' + escapeHTML(nameOf(post.author)) +
            ' · ' + timeText(post.createdAt) + '</span></div>' +
            '<p>' + escapeHTML(post.content) + '</p>';
    }

    function renderNotifications() {
        var user = getCurrentUser();
        api.listNotifications(user ? user.id : null).then(function (items) {
            if (!user) {
                el.notifyBadge.hidden = true;
                el.notifyBody.innerHTML = '<p class="notify-empty">登录后可在这里收到追问通知。<br>通知按“话题 → 发言 → 追问”展示；当前未登录，只展示占位。</p>';
                return;
            }
            var count = items.reduce(function (sum, item) {
                return sum + item.replies.length;
            }, 0);
            el.notifyBadge.hidden = count === 0;
            el.notifyBadge.textContent = String(count);
            if (!items.length) {
                el.notifyBody.innerHTML = '<p class="notify-empty">暂时没有新的追问。</p>';
                return;
            }
            el.notifyBody.innerHTML = items.map(function (item) {
                return '<div class="notify-topic">' + escapeHTML(item.topic ? item.topic.title : '未知话题') + '</div>' +
                    '<div class="notify-post">' + escapeHTML(item.post.content.slice(0, 30)) + '</div>' +
                    item.replies.map(function (reply) {
                        return '<div class="notify-reply">└ ' + escapeHTML(reply.content) + '</div>';
                    }).join('');
            }).join('');
        }).catch(function (error) {
            console.error(error);
        });
    }

    /* ---------------- 交互 ---------------- */

    function showError(error) {
        console.error(error);
        el.pondHint.hidden = false;
        el.pondHint.textContent = '无法连接后端：' + (error && error.message ? error.message : '请先启动 mcb-server');
    }

    function selectTopic(topicId) {
        state.topicId = topicId;
        renderTopics();
        api.listPosts(topicId).then(function (posts) {
            state.posts = posts;
            renderPosts(false);
        }).catch(showError);
    }

    function openDialog(postId) {
        state.activePostId = postId;
        state.replies = [];
        el.postDialog.hidden = false;
        renderDialogPost();
        renderReplyList();
        el.replyContent.value = '';
        el.replyContent.focus();

        api.listReplies(postId).then(function (replies) {
            if (state.activePostId !== postId) return;
            state.replies = replies;
            renderReplyList();
        }).catch(showError);
    }

    function closeDialog() {
        el.postDialog.hidden = true;
        state.activePostId = null;
        state.replies = [];
    }

    function bindEvents() {
        el.topicList.addEventListener('click', function (event) {
            var chip = event.target.closest('.topic-chip');
            if (chip) selectTopic(Number(chip.dataset.topic) || chip.dataset.topic);
        });

        el.topicForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var title = el.topicTitle.value.trim();
            if (!title) return;
            api.createTopic(title).then(function (topic) {
                el.topicTitle.value = '';
                return api.listTopics().then(function (topics) {
                    state.topics = topics;
                    selectTopic(topic.id);
                });
            }).catch(showError);
        });

        el.postForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var content = el.postContent.value.trim();
            if (!content || !state.topicId) return;
            api.createPost(state.topicId, content).then(function (post) {
                el.postContent.value = '';
                state.posts.push(post);
                renderPosts(true);
            }).catch(showError);
        });

        el.pond.addEventListener('click', function (event) {
            var leaf = event.target.closest('.leaf');
            if (leaf) openDialog(Number(leaf.dataset.post) || leaf.dataset.post);
        });

        el.dialogClose.addEventListener('click', closeDialog);
        el.postDialog.addEventListener('click', function (event) {
            if (event.target === el.postDialog) closeDialog();
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') closeDialog();
        });

        el.replyForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var content = el.replyContent.value.trim();
            if (!content || !state.activePostId) return;
            var postId = state.activePostId;
            api.createReply(postId, content).then(function (reply) {
                el.replyContent.value = '';
                state.replies.push(reply);
                var post = state.posts.find(function (item) {
                    return item.id === postId;
                });
                if (post) post.replyCount = (post.replyCount || 0) + 1;
                renderReplyList();
                renderPosts(false);
                renderNotifications();
            }).catch(showError);
        });

        el.refreshBtn.addEventListener('click', function () {
            state.refreshTick += 1;
            Promise.all([api.listTopics(), api.listPosts(state.topicId)]).then(function (result) {
                state.topics = result[0];
                state.posts = result[1];
                renderTopics();
                renderPosts(false);
            }).catch(showError);
        });

        el.notifyBtn.addEventListener('click', function () {
            el.notifyPanel.hidden = !el.notifyPanel.hidden;
            if (!el.notifyPanel.hidden) renderNotifications();
        });

        document.addEventListener('click', function (event) {
            if (!el.notifyPanel.hidden && !event.target.closest('.notify-wrap')) {
                el.notifyPanel.hidden = true;
            }
        });
    }

    function init() {
        if (new URLSearchParams(location.search).get('embed') === '1') {
            document.body.classList.add('is-embed');
        }
        renderIdentity();
        renderTopics();

        api.listTopics().then(function (topics) {
            state.topics = topics;
            renderTopics();
            if (state.topics.length) {
                selectTopic(state.topics[0].id);
            } else {
                renderPosts(false);
                el.pondHint.hidden = false;
                el.pondHint.textContent = '还没有话题，先在右上角建立一个';
            }
        }).catch(showError);

        bindEvents();
    }

    init();
})();
