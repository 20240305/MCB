(function () {
    const VIEWS = ['about', 'tools', 'games', 'resources'];
    const entryLinks = document.querySelectorAll('.entries a[data-view]');
    const views = document.querySelectorAll('.view');

    function currentView() {
        const name = location.hash.replace('#', '');
        return VIEWS.includes(name) ? name : 'about';
    }

    function applyView() {
        const name = currentView();
        views.forEach(function (view) {
            view.classList.toggle('is-active', view.dataset.view === name);
        });
        entryLinks.forEach(function (link) {
            link.classList.toggle('active', link.dataset.view === name);
        });
    }

    window.addEventListener('hashchange', applyView);
    applyView();

    // 占位链接（href="#"）不触发路由跳转
    document.addEventListener('click', function (event) {
        const placeholder = event.target.closest('a[href="#"]');
        if (placeholder) event.preventDefault();
    });

    // 公告：定时翻页，翻页过程平滑过渡
    const announceTrack = document.querySelector('.announcement-track');
    if (announceTrack && announceTrack.children.length > 1) {
        const originals = Array.from(announceTrack.children);
        // 复制一份，便于从最后一条平滑翻回第一条
        originals.forEach(function (item) {
            announceTrack.appendChild(item.cloneNode(true));
        });
        const count = originals.length;
        const step = originals[0].offsetHeight;
        let index = 0;

        setInterval(function () {
            index += 1;
            announceTrack.style.transform = 'translateY(-' + index * step + 'px)';
            if (index === count) {
                // 翻到复制的第一条后，无动画复位
                setTimeout(function () {
                    announceTrack.style.transition = 'none';
                    announceTrack.style.transform = 'translateY(0)';
                    void announceTrack.offsetHeight;
                    announceTrack.style.transition = '';
                    index = 0;
                }, 650);
            }
        }, 3000);
    }

    // 计数图片加载失败时用文字显示具体次数，避免露出破图图标
    const visitCounter = document.querySelector('.visit-counter');
    if (visitCounter) {
        const showCounterFallback = async function () {
            const fallback = document.createElement('b');
            fallback.textContent = '-- 次';
            visitCounter.replaceWith(fallback);

            try {
                const url = new URL(visitCounter.src);
                const name = url.pathname.match(/@([^/]+)/);
                if (!name) return;
                const res = await fetch(url.origin + '/record/@' + name[1]);
                const data = await res.json();
                const num = Number(data.num);
                if (Number.isFinite(num)) fallback.textContent = num + ' 次';
            } catch (error) {
                // 读不到次数时保留占位
            }
        };
        visitCounter.addEventListener('error', showCounterFallback);
        if (visitCounter.complete && visitCounter.naturalWidth === 0) {
            showCounterFallback();
        }
    }

    // 基础介绍切换子面板；在线工具、在线游戏直接切换对应的工具/游戏
    document.querySelectorAll('.subtabs').forEach(function (group) {
        group.addEventListener('click', function (event) {
            const button = event.target.closest('.subtab');
            if (!button) return;
            group.querySelectorAll('.subtab').forEach(function (item) {
                item.classList.remove('active');
            });
            button.classList.add('active');

            const view = group.closest('.view');
            if (!view) return;

            const sub = button.dataset.sub;
            if (sub) {
                view.querySelectorAll('.subpanel').forEach(function (panel) {
                    panel.classList.toggle('is-active', panel.dataset.sub === sub);
                });
            }

            const tool = button.dataset.tool;
            if (tool) {
                view.querySelectorAll('.tool-panel').forEach(function (panel) {
                    panel.classList.toggle('is-active', panel.dataset.tool === tool);
                });
            }
        });
    });
})();
