'use strict';

window.DRFilterPanel = ({kind, applied, entries, commit, interrupt, returnTo}) => {
    const {keys, dimensions, normalize, defaults, select, relax, supported} = DRFilters;
    const dialog = document.getElementById('preset-filters');
    const mainTrigger = document.getElementById('open-filters');
    const holidayTrigger = document.getElementById('open-holiday-filters');
    const groups = document.getElementById('filter-groups');
    const extra = document.getElementById('filter-advanced');
    const extras = document.getElementById('filter-extra-groups');
    const status = document.getElementById('sheet-count');
    const feedback = document.getElementById('filter-feedback');
    const help = document.getElementById('filter-duration-help');
    const advancedLabel = document.getElementById('filter-advanced-label');
    const apply = document.getElementById('filters-apply');
    const reset = document.getElementById('filters-reset');
    const scroll = dialog.querySelector('.filter-scroll');
    let draft;
    let scope;

    const names = {
        budget:'бюджету',location:'месту',mood:'настроению',season:'сезону',
        duration:'времени',preparation:'подготовке',format:'формату',
    };

    const ideaCount = n => n + ' ' + ruPlural(n,'идея','идеи','идей');

    function button(label) {
        const node = document.createElement('button');
        node.type = 'button';
        node.textContent = label;
        return node;
    }

    function renderGroups() {
        groups.replaceChildren();
        extras.replaceChildren();
        const allowed = supported(scope);
        for (const [i,key] of keys.entries()) {
            if (allowed[key].length < 2) continue;
            const field = document.createElement('fieldset');
            field.className = 'filter-group';
            const name = document.createElement('legend');
            name.textContent = dimensions[key].label;
            const options = document.createElement('div');
            options.className = 'filter-options';
            for (const value of allowed[key]) {
                const option = button(dimensions[key].values[value]);
                option.className = 'filter-btn';
                option.dataset.filter = key;
                option.dataset.value = value;
                options.append(option);
            }
            field.append(name,options);
            if (key === 'duration') field.append(help);
            (i < 4 ? groups : extras).append(field);
        }
    }

    function paint() {
        const available = entries(scope);
        const count = select(available,draft,scope).length;
        dialog.dataset.count = count;
        dialog.dataset.size = count === 0 ? 'empty' : count <= 2 ? 'few' : 'many';
        const label = count === 0 ? 'Подходящих идей нет' : 'Подходит ' + ideaCount(count);
        if (status.textContent !== label) status.textContent = label;
        apply.disabled = count === 0;
        apply.textContent = count ? 'Применить' : 'Выдача недоступна';
        const used = keys.filter(key => draft[key] !== 'all');
        const advanced = used.filter(key => keys.indexOf(key) >= 4).length;
        advancedLabel.textContent = 'Дополнительные условия' + (advanced ? ' · ' + advanced : '');
        reset.disabled = used.length === 0;
        for (const option of dialog.querySelectorAll('[data-filter]')) {
            const {filter:key,value} = option.dataset;
            option.setAttribute('aria-pressed',String(draft[key] === value));
        }
        const suggestions = count === 0 ? relax(available,draft,scope) : [];
        const feedbackKey = JSON.stringify([count,available.length,scope,suggestions]);
        if (feedback.dataset.revision === feedbackKey) return count;
        feedback.dataset.revision = feedbackKey;
        const displacedFocus = feedback.contains(document.activeElement);
        feedback.replaceChildren();
        feedback.hidden = count > 2;
        if (count > 0 && count <= 2) {
            feedback.textContent = count === 1 ? 'По этим условиям нашлась одна идея.' : 'По этим условиям нашлись две идеи.';
        } else if (count === 0) {
            for (const {keys,count:n} of suggestions.slice(0,2)) {
                const suggestion = button('Без ограничения по ' + keys.map(key=>names[key]).join(' и ') + ' · ' + ideaCount(n));
                suggestion.className = 'filter-link';
                suggestion.dataset.clear = keys.join(',');
                feedback.append(suggestion);
            }
            if (!suggestions.length) {
                feedback.textContent = available.length
                    ? 'Снимите несколько условий или сбросьте фильтры. Без фильтров доступно ' + ideaCount(available.length) + '.'
                    : scope === 'newyear'
                        ? 'Сейчас в подарке нет доступных записок. Проверьте дату и удалённые идеи.'
                        : 'Проверьте удалённые идеи.';
            }
        }
        if (displacedFocus) (feedback.querySelector('button') || (count ? apply : dialog.querySelector('#filters-close'))).focus({preventScroll:true});
        return count;
    }

    function prepare() {
        scope = kind();
        draft = normalize(applied(scope),scope);
        interrupt(scope);
        renderGroups();
        extra.open = false;
        scroll.scrollTop = 0;
        dialog.querySelector('#filter-title').textContent = scope === 'newyear' ? 'Фильтры подарка' : 'Фильтры';
        paint();
        (scope === 'newyear' ? holidayTrigger : mainTrigger).setAttribute('aria-expanded','true');
    }

    dialog.addEventListener('click',event => {
        if (dialog.dataset.sheet === 'closing') return;
        const option = event.target.closest('button');
        if (!option) return;
        if (option.dataset.filter) draft[option.dataset.filter] = option.dataset.value;
        else if (option.dataset.clear) {
            for (const key of option.dataset.clear.split(',')) draft[key] = 'all';
        }
        else if (option === reset) draft = {...defaults};
        else return;
        paint();
        if (option.dataset.filter) option.scrollIntoView({block:'nearest',inline:'nearest'});
    });

    apply.addEventListener('click',event => {
        // The minute boundary can invalidate a previously non-empty holiday draft.
        if (dialog.dataset.sheet === 'closing' || !paint()) {
            event.stopImmediatePropagation();
            return;
        }
        commit(scope,draft);
    });
    const controller = DRMotion.createSheet(dialog,mainTrigger,{
        beforeOpen:prepare,
        onClose:() => {
            holidayTrigger.setAttribute('aria-expanded','false');
            returnTo(scope,scope === 'newyear' ? holidayTrigger : mainTrigger);
        },
    });
    holidayTrigger.addEventListener('click',controller.open);
    return {
        open:controller.open, close:controller.close,
        update:() => { if (dialog.open && dialog.dataset.sheet !== 'closing') paint(); },
    };
};
