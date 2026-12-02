(function () {
    'use strict';

    var STORAGE_KEY = 'mcb_leaf_wall_v1';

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

    function uid(prefix) {
        return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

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

    function authorOf(author) {
        return author || null;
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

    /* ---------------- 数据层（当前用 localStorage，后续可换成后端接口） ---------------- */

    function readStore() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            var data = JSON.parse(raw);
            if (!data || !Array.isArray(data.topics)) return null;
            return data;
        } catch (error) {
            return null;
        }
    }

    function writeStore(data) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
            // 存储不可用时只在当前会话内生效
        }
    }

    function seedIfEmpty() {
        if (readStore()) return;
        var now = Date.now();
        var demoUser = {
            id: 'demo',
            nickname: 'MCB',
            avatar: '../../../media/image/resource/resource_logo.jpg'
        };
        writeStore({
            topics: [
                { id: 't_weather', title: '今天的天气', createdAt: now - 3600000 },
                { id: 't_code', title: '编程求助', createdAt: now - 7200000 }
            ],
            posts: [
                {
                    id: 'p_1',
                    topicId: 't_weather',
                    content: '今天的云像被打翻的牛奶，铺了半个天空。',
                    author: null,
                    createdAt: now - 2400000
                },
                {
                    id: 'p_2',
                    topicId: 't_weather',
                    content: '我在公司楼下晒了十分钟太阳，风是凉的，光很暖。',
                    author: demoUser,
                    createdAt: now - 1800000
                },
                {
                    id: 'p_3',
                    topicId: 't_code',
                    content: 'JS 里 ?? 和 || 到底什么时候用？总感觉两者差不多。',
                    author: null,
                    createdAt: now - 1500000
                },
                {
                    id: 'p_4',
                    topicId: 't_code',
                    content: '建议先看空值合并的语义区别，再决定用哪个。',
                    author: demoUser,
                    createdAt: now - 900000
                }
            ],
            replies: [
                {
                    id: 'r_1',
                    postId: 'p_3',
                    content: '两者对 0 和空字符串的判断不同，?? 只看 null 和 undefined。',
                    author: null,
                    createdAt: now - 600000
                },
                {
                    id: 'r_2',
                    postId: 'p_3',
                    content: '刚试了 ??= 也很方便。',
                    author: null,
                    createdAt: now - 300000
                }
            ]
        });
    }

    /**
     * 以后接后端时，只需要把这些方法内部换成 fetch('/api/...')，
     * 页面渲染逻辑不用动。
     */
    var api = {
        listTopics: function () {
            return Promise.resolve(readStore().topics);
        },
        createTopic: function (title) {
            var data = readStore();
            var topic = { id: uid('t'), title: title, createdAt: Date.now() };
            data.topics.push(topic);
            writeStore(data);
            return Promise.resolve(topic);
        },
        listPosts: function (topicId) {
            return Promise.resolve(readStore().posts.filter(function (post) {
                return post.topicId === topicId;
            }));
        },
        createPost: function (topicId, content, author) {
            var data = readStore();
            var post = {
                id: uid('p'),
                topicId: topicId,
                content: content,
                author: authorOf(author),
                createdAt: Date.now()
            };
            data.posts.push(post);
            writeStore(data);
            return Promise.resolve(post);
        },
        listReplies: function (postId) {
            return Promise.resolve(readStore().replies.filter(function (reply) {
                return reply.postId === postId;
            }));
        },
        createReply: function (postId, content, author) {
            var data = readStore();
            var reply = {
                id: uid('r'),
                postId: postId,
                content: content,
                author: authorOf(author),
                createdAt: Date.now()
            };
            data.replies.push(reply);
            writeStore(data);
            return Promise.resolve(reply);
        },
        listNotifications: function (userId) {
            if (!userId) return Promise.resolve([]);
            var data = readStore();
            return Promise.resolve(data.posts.filter(function (post) {
                return post.author && post.author.id === userId;
            }).map(function (post) {
                var replies = data.replies.filter(function (reply) {
                    return reply.postId === post.id;
                });
                if (!replies.length) return null;
                var topic = data.topics.find(function (item) {
                    return item.id === post.topicId;
                });
                return { topic: topic, post: post, replies: replies };
            }).filter(Boolean));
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
        return state.replies.filter(function (reply) {
            return reply.postId === postId;
        }).length;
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
            post.__x = 12 + (col + 0.5) * (76 / cols) - 38 / cols * 0 + jitterX * 0.4;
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
        var replies = state.replies.filter(function (reply) {
            return reply.postId === state.activePostId;
        });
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
        });
    }

    /* ---------------- 交互 ---------------- */

    function selectTopic(topicId) {
        state.topicId = topicId;
        renderTopics();
        Promise.all([api.listPosts(topicId), refreshReplies()]).then(function (result) {
            state.posts = result[0];
            renderPosts(false);
        });
    }

    function refreshReplies() {
        var data = readStore();
        state.replies = data ? data.replies : [];
        return Promise.resolve();
    }

    function openDialog(postId) {
        state.activePostId = postId;
        el.postDialog.hidden = false;
        renderDialogPost();
        renderReplyList();
        el.replyContent.value = '';
        el.replyContent.focus();
    }

    function closeDialog() {
        el.postDialog.hidden = true;
        state.activePostId = null;
    }

    function bindEvents() {
        el.topicList.addEventListener('click', function (event) {
            var chip = event.target.closest('.topic-chip');
            if (chip) selectTopic(chip.dataset.topic);
        });

        el.topicForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var title = el.topicTitle.value.trim();
            if (!title) return;
            api.createTopic(title).then(function (topic) {
                return api.listTopics().then(function (topics) {
                    state.topics = topics;
                    el.topicTitle.value = '';
                    selectTopic(topic.id);
                });
            });
        });

        el.postForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var content = el.postContent.value.trim();
            if (!content || !state.topicId) return;
            api.createPost(state.topicId, content, getCurrentUser()).then(function () {
                el.postContent.value = '';
                return refreshReplies();
            }).then(function () {
                return api.listPosts(state.topicId);
            }).then(function (posts) {
                state.posts = posts;
                renderPosts(true);
            });
        });

        el.pond.addEventListener('click', function (event) {
            var leaf = event.target.closest('.leaf');
            if (leaf) openDialog(leaf.dataset.post);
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
            api.createReply(state.activePostId, content, getCurrentUser()).then(function () {
                el.replyContent.value = '';
                return refreshReplies();
            }).then(function () {
                renderReplyList();
                renderPosts(false);
                renderNotifications();
            });
        });

        el.refreshBtn.addEventListener('click', function () {
            state.refreshTick += 1;
            Promise.all([api.listTopics(), api.listPosts(state.topicId)]).then(function (result) {
                state.topics = result[0];
                state.posts = result[1];
                return refreshReplies();
            }).then(function () {
                renderTopics();
                renderPosts(false);
            });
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
        seedIfEmpty();
        var data = readStore();
        state.topics = data.topics;
        state.replies = data.replies;
        renderTopics();
        renderIdentity();

        var defaultTopic = state.topics[0];
        if (defaultTopic) {
            selectTopic(defaultTopic.id);
        } else {
            renderPosts(false);
        }

        bindEvents();
    }

    init();
})();
