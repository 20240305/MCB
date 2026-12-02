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

    // 子分支：暂只做选中态，内容后续补充
    document.querySelectorAll('.subtabs').forEach(function (group) {
        group.addEventListener('click', function (event) {
            const button = event.target.closest('.subtab');
            if (!button) return;
            group.querySelectorAll('.subtab').forEach(function (item) {
                item.classList.remove('active');
            });
            button.classList.add('active');

            // 有对应子面板时切换显示，没有则只保留选中态
            const sub = button.dataset.sub;
            const view = group.closest('.view');
            if (sub && view) {
                view.querySelectorAll('.subpanel').forEach(function (panel) {
                    panel.classList.toggle('is-active', panel.dataset.sub === sub);
                });
            }
        });
    });
})();
