'use strict';

window.DRLinks = (() => {
    const historicalMainId = id => Number.isInteger(id) && id >= 1 && id <= 2233;
    let archive;
    let pending;

    function loadArchive() {
        if (archive) return Promise.resolve(archive);
        if (!pending) {
            pending = new Promise((resolve,reject) => {
                const script = document.createElement('script');
                script.src = 'date_ideas.js';
                script.integrity = 'sha384-UiCWZOHMWGHxTQBF7VsJAz8P8vnNgW5pqh3IZWDXeMG9/gOuDl0pFMmNKAWGo9a3';
                script.onload = () => {
                    script.remove();
                    if (typeof dateIdeas === 'undefined' || !Array.isArray(dateIdeas) || dateIdeas.length !== 2233) {
                        reject(new Error('Invalid historical main catalog'));
                        return;
                    }
                    archive = dateIdeas;
                    resolve(archive);
                };
                script.onerror = () => {
                    script.remove();
                    reject(new Error('Cannot load historical main catalog'));
                };
                document.head.append(script);
            }).finally(() => { pending = null; });
        }
        return pending;
    }

    // Same unsigned Mulberry32 first sample as 2.1.1, including its zero seed convention.
    function sample(seed) {
        let n = (((seed >>> 0) || 1) + 0x6D2B79F5) >>> 0;
        n = Math.imul(n ^ (n >>> 15), n | 1);
        n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
        return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }

    function parse(hash) {
        const match = /^#idea=(preset|custom|newyear|seasonal-v1|main-v1)\.(\d+)(?:\.([dcnm]):(\d+))?$/.exec(hash);
        if (!match) return null;
        return {kind:match[1],seed:Number(match[2]) >>> 0,prefix:match[3],id:match[4] && Number(match[4])};
    }

    function legacySettings(applied) {
        const out = {};
        for (const key of ['budget','location','mood','season']) out[key] = applied[key];
        if (!['all','home','outdoor'].includes(out.location)) out.location = 'all';
        return out;
    }

    const historicalItem = (source,kind) => ({
        kind,id:source.id,text:source.title,nyText:source.text || '',
    });

    function resolve(shared,context) {
        const {kind,seed,prefix,id} = shared;
        const {mainCards,seasonalCards,holidayArchive,excluded,date,applied} = context;
        const isHoliday = kind === 'newyear' || kind === 'seasonal-v1';
        if (isHoliday && !Seasonal.inSeason(date)) {
            return {error:'Новогодние идеи по ссылке доступны с 18 ноября по 14 января.'};
        }
        if (kind === 'custom') {
            return {error:'Старая ссылка на свою идею содержит только индекс. Откройте список «Свои».'};
        }

        function show(card,id,kind) {
            if (!card) return {error:'Идея из ссылки не найдена в каталоге.'};
            if (excluded(id)) return {error:'Идея из ссылки в «Удалённых». Верните её, чтобы открыть записку.'};
            if (kind === 'newyear' && card.facets && !Seasonal.available(card,date)) {
                return {error:'Эта записка доступна в другой праздничный день или время.'};
            }
            if (!card.facets) return historicalItem(card,kind);
            return {kind,id,text:card.title,card:DRFilters.paper({card},kind)};
        }

        if (kind === 'main-v1') {
            if (prefix && prefix !== 'm') return show();
            const order = window.DR_MAIN_V1_IDS || [];
            const target = prefix ? id : order[Math.floor(sample(seed) * order.length)];
            return show(mainCards.get(target),target,'preset');
        }
        if (kind === 'seasonal-v1') {
            if (prefix && prefix !== 'n') return show();
            const target = prefix ? id : Number(Seasonal.seedCardKey(sample(seed)).slice(2));
            if (!Seasonal.isV1Key('n:' + target)) return show();
            return show(seasonalCards.get(target),target,'newyear');
        }
        if (kind === 'preset') {
            if (prefix && (prefix !== 'd' || !historicalMainId(id))) return show();
            if (!archive) return {error:'Исторический каталог не загрузился. Повторите открытие ссылки.'};
            if (prefix) return show(archive.find(row=>row.id === id),id,'preset');
            const filters = legacySettings(applied);
            const pool = archive.filter(row=>!excluded(row.id) && DRFilters.legacyMatch(row,filters));
            if (!pool.length) return {error:'В архивной выборке нет идей. Проверьте прежние фильтры и исключения.'};
            const source = pool[Math.floor(sample(seed) * pool.length)];
            return show(source,source.id,'preset');
        }
        if (prefix) {
            if (prefix !== 'n') return show();
            return show(holidayArchive.get(id) || seasonalCards.get(id),id,'newyear');
        }
        const pool = [...holidayArchive.values()].filter(row=>!excluded(row.id));
        if (!pool.length) return {error:'В архивной праздничной выборке нет доступных идей.'};
        const source = pool[Math.floor(sample(seed) * pool.length)];
        return show(source,source.id,'newyear');
    }

    return {loadArchive,historicalMainId,archive:()=>archive || [],parse,resolve};
})();
