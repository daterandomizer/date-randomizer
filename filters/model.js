'use strict';

globalThis.DRFilters = (() => {
    const dimensions = {
        budget: { label:'Бюджет', clear:'Любой', values:{all:'Любой',free:'Без трат',paid:'С тратами'} },
        location: { label:'Место', clear:'Любое', values:{all:'Любое',home:'Дома',outdoor:'На улице',venue:'В заведениях',mixed:'В нескольких местах'} },
        mood: { label:'Настроение и занятие', clear:'Любое', values:{all:'Любое',romantic:'Романтика',active:'Активное',cozy:'Уютное',creative:'Творчество',food:'Гастрономия'} },
        season: { label:'Время года', values:{all:'Любое',spring:'Весна',summer:'Лето',autumn:'Осень',winter:'Зима'} },
        duration: { label:'Продолжительность', values:{all:'Любая',up30:'До 30 минут',up60:'31–60 минут',up120:'1–2 часа',over120:'Более 2 часов',overnight:'С ночёвкой'} },
        preparation: { label:'Подготовка', values:{all:'Любая',now:'Прямо сейчас',short:'Небольшая подготовка',book:'Нужна бронь'} },
        format: { label:'Формат', values:{all:'Любой',simple:'Простая идея',guided:'Сценарий',interactive:'Интерактивная игра'} },
    };
    const keys = Object.keys(dimensions);
    const defaults = Object.fromEntries(keys.map(key => [key, 'all']));
    const rawValues = Object.fromEntries(keys.map(key => [key, Object.keys(dimensions[key].values)]));
    const bits = keys.map(key => Object.fromEntries(rawValues[key].map((value, i) => [value, 1 << i])));
    const freeClasses = new Set(['free','equipment','equipment_paid','alternative']);
    const paidClasses = new Set(['paid','equipment_paid','alternative']);
    const supported = kind => Object.fromEntries(keys.map(key => [key,
        kind === 'newyear' && key === 'season' ? ['all'] :
        kind === 'newyear' && key === 'duration' ? rawValues[key].filter(value => value !== 'overnight') : rawValues[key]]));
    const holidayValues = supported('newyear');
    const normalize = (filters, kind) => Object.fromEntries(keys.map(key => {
        const value = filters?.[key];
        const allowed = kind === 'newyear' ? holidayValues : rawValues;
        return [key, allowed[key].includes(value) ? value : 'all'];
    }));
    const now = () => new Date();

    function durationBucket(duration) {
        if (duration?.overnight === true) return 'overnight';
        if (duration?.basis !== 'date_time') return null;
        const {minMinutes: min, maxMinutes: max} = duration;
        if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min) return null;
        if (max <= 30) return 'up30';
        if (max <= 60) return 'up60';
        if (max <= 120) return 'up120';
        return 'over120';
    }

    function compile(card, kind) {
        const f = card.facets || {};
        const budget = kind === 'newyear' ? f.budget?.kind : card.budgetClass;
        const moods = [
            (f.mood === 'romantic' || f.mood === 'cozy') && f.mood,
            (f.mood === 'active' || f.category === 'movement') && 'active',
            (f.category === 'creative' || f.category === 'food') && f.category,
        ];
        const accepted = [
            [freeClasses.has(budget) && 'free', paidClasses.has(budget) && 'paid'],
            [f.location], moods, f.seasons || [], [durationBucket(f.duration)],
            [f.preparation], [card.format],
        ];
        const masks = accepted.map((values, i) => values.reduce((mask, value) => mask | (bits[i][value] || 0), 1));
        return {id: card.id, card, masks};
    }

    function maskFor(filters, kind) {
        const expected = normalize(filters, kind);
        return keys.map((key,i) => bits[i][expected[key]]);
    }

    function eligible(entries, kind, excluded, date) {
        return entries.filter(entry => !excluded.has(entry.id) &&
            (kind !== 'newyear' || Seasonal.available(entry.card, date)));
    }

    function select(entries, filters, kind) {
        const mask = maskFor(filters, kind);
        return entries.filter(entry => mask.every((bit,i) => entry.masks[i] & bit));
    }

    function relax(entries,filters,kind) {
        const active = normalize(filters,kind);
        const selected = keys.filter(key => active[key] !== 'all');
        function suggest(groups) {
            return groups.map(keys => ({
                keys, count:select(entries,{...active,...Object.fromEntries(keys.map(key=>[key,'all']))},kind).length,
            })).filter(item=>item.count>0).sort((a,b)=>b.count-a.count);
        }
        const single = suggest(selected.map(key=>[key]));
        if (single.length) return single;
        return suggest(selected.flatMap((first,i)=>selected.slice(i+1).map(second=>[first,second])));
    }

    function legacyMatch(idea, filters) {
        return keys.slice(0,4).every(key => !filters[key] || filters[key] === 'all' || idea[key] === filters[key]);
    }

    function paper(entry, kind) {
        const card = entry.card;
        if (kind === 'newyear') return card;
        const classes = {
            equipment:'Со своим инвентарём',
            equipment_paid:'Свои материалы или покупка',
            alternative:'Есть вариант без трат',
            unverified:'Расходы по месту',
        };
        const hint = classes[card.budgetClass];
        if (!hint) return card;
        return {
            ...card,
            hints:card.hints.map((label,i) => card.hintKeys[i] === 'budget' ? hint : label),
            filterBudgetCondition:card.facets.budget.condition,
        };
    }

    return {dimensions, keys, defaults, supported, normalize, now, durationBucket, compile,
        eligible, select, relax, legacyMatch, paper};
})();
