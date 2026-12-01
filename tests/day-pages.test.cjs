const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');

function makeElement() {
    const matches = new Map();
    const groups = new Map();
    const classes = new Set();
    return {
        children: [],
        attributes: new Map(),
        dataset: {},
        events: new Map(),
        clientWidth: 600,
        offsetWidth: 40,
        style: { setProperty(name, value) { this[name] = value; } },
        classList: {
            toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
            contains: (name) => classes.has(name),
        },
        append(...children) { this.children.push(...children); },
        add(child) { this.append(child); },
        prepend(child) { this.children.unshift(child); },
        focus() {},
        setAttribute(name, value) { this.attributes.set(name, value); },
        addEventListener(event, listener) { this.events.set(event, listener); },
        fire(event) { this.events.get(event)(); },
        querySelector(selector) {
            if (!matches.has(selector)) matches.set(selector, makeElement());
            return matches.get(selector);
        },
        querySelectorAll(selector) {
            if (!groups.has(selector)) groups.set(selector, [makeElement(), makeElement()]);
            return groups.get(selector);
        },
    };
}

function loadPage(file) {
    const root = makeElement();
    const get = (id) => root.querySelector('#' + id);
    const document = {
        createElement: makeElement,
        getElementById: get,
        querySelector: (selector) => selector.startsWith('#alex-') ? root.querySelector(selector) : null,
        querySelectorAll: () => [],
    };
    for (const id of ['day-activity-template', 'day-comparison-template', 'alex-activity-row']) {
        get(id).content = { firstElementChild: { cloneNode: makeElement } };
    }
    get('alex-event').content = { cloneNode: makeElement };
    get('alex-time-energy-row').content = {
        firstElementChild: {
            cloneNode() {
                const row = makeElement();
                for (const cell of row.querySelectorAll('.alex-metric')) cell.lastElementChild = makeElement();
                return row;
            },
        },
    };

    const context = createContext({
        document,
        CSS: { supports: () => true },
        ResizeObserver: class { observe() {} },
        Option: class {
            constructor(label, value) {
                Object.assign(this, makeElement(), { label, value });
            }
        },
    });
    for (const script of ['activites.js', 'pollution.js', 'script.js', file]) {
        const filename = join(__dirname, '..', 'scripts', script);
        runInContext(readFileSync(filename, 'utf8'), context, { filename });
    }

    function steps(list, name, direction, count = 1) {
        const row = get(list).children.find((item) => item.querySelector('strong').textContent === name);
        assert.ok(row, `Activité introuvable : ${name}`);
        const button = row.querySelectorAll('button')[direction === '+' ? 1 : 0];
        for (let index = 0; index < count; index++) {
            if (!button.disabled) button.fire('click');
        }
        return row;
    }

    return {
        get,
        text: (id) => get(id).textContent.replace(/\s+/g, ' '),
        click(id) { assert.ok(!get(id).disabled); get(id).fire('click'); },
        select(id, value) { get(id).value = value; get(id).fire('change'); },
        digital: (name, direction, count) => steps('day-digital-list', name, direction, count),
        ai: (name, direction, count) => steps('day-ai-list', name, direction, count),
    };
}

test('le bilan d’Alex agrège les séances répétées et sépare les activités IA', () => {
    const page = loadPage('journee.js');
    assert.equal(page.get('alex-timeline').children.length, 15);
    const digital = page.get('alex-activity-list').children;
    const ai = page.get('alex-ai-list').children;
    assert.equal(digital.length, 5);
    assert.equal(ai.length, 4);
    const roblox = digital.find((row) => row.querySelector('strong').textContent === 'Roblox');
    assert.equal(roblox.querySelector('.day-activity-duration').textContent, '1\u00a0h 30\u00a0min');
    assert.equal(roblox.querySelector('.day-activity-energy').textContent, '14,3\u00a0Wh');
    assert.equal(page.text('alex-energy'), '567 Wh');
    assert.equal(page.text('alex-emissions'), '14 g CO₂e');
    assert.equal(page.text('alex-connected-time'), '6 h');
    assert.equal(page.text('alex-connected-fill'), '46 %');
});

test('le graphique d’Alex utilise une échelle indépendante pour chaque mesure', () => {
    const page = loadPage('journee.js');
    const rows = page.get('alex-time-energy-rows').children;
    assert.equal(rows.length, 9);
    const netflix = rows.find((row) => row.querySelector('.alex-comparison-activity span').textContent === 'Netflix');
    assert.equal(netflix.querySelector('.alex-comparison-activity img').src, 'images/WEB-02.png');
    const [time, energy] = netflix.querySelectorAll('.alex-metric');
    assert.equal(time.style['--metric-width'], '100%');
    assert.equal(energy.lastElementChild.textContent, '186\u00a0Wh');
    assert.ok(parseFloat(energy.style['--metric-width']) < 100);
    assert.equal(Math.max(...rows.map((row) => parseFloat(row.querySelectorAll('.alex-metric')[1].style['--metric-width']))), 100);
});

test('Ma journée démarre à zéro avec des sources illustrées, puis calcule les activités au prorata', () => {
    const page = loadPage('ma-journee.js');
    assert.equal(page.text('day-energy'), '0 Wh');
    assert.equal(page.text('day-time'), '0 min');
    assert.equal(page.get('day-budget').value, 'Infinity');
    assert.equal(page.get('day-source').value, 'HYDRO');
    assert.equal(page.get('day-offer').disabled, true);
    const hydro = page.get('day-source').children.find((option) => option.value === 'HYDRO');
    assert.equal(hydro.children[0].src, 'images/HYDRO.png');
    page.digital('Netflix', '+');
    assert.equal(page.text('day-energy'), '46,5 Wh');
    assert.equal(page.text('day-ges'), '1,1 g CO₂e');
    page.select('day-source', 'CHARBON');
    assert.equal(page.text('day-ges'), '38,1 g CO₂e');
    const row = page.ai('Générer des vidéos de 3 secondes', '+');
    assert.equal(row.querySelector('.day-activity-quantity').textContent, '1\u00a0fois');
    assert.equal(row.querySelector('.day-activity-duration').textContent, '20\u00a0min');
    assert.equal(page.text('day-energy'), '306,5 Wh');
    assert.equal(page.text('day-time'), '50 min');
});

test('le défi verrouille la source, compare à la moitié du total et restaure les choix', () => {
    const page = loadPage('ma-journee.js');
    page.digital('Netflix', '+', 2);
    page.click('day-offer');
    assert.equal(page.text('day-confirm-budget'), '46,5 Wh');
    assert.equal(page.text('day-confirm-ges'), '2,23 g CO₂e');
    page.click('day-cancel');
    assert.equal(page.get('day-confirmation').hidden, true);
    page.click('day-offer');
    page.click('day-accept');
    assert.equal(page.get('day-source').disabled, true);
    assert.equal(page.get('day-finish').disabled, true);
    for (const id of ['day-energy-meter', 'day-ges-meter']) {
        assert.equal(page.get(id).style['--day-target'], '50%');
    }

    page.digital('Netflix', '-');
    assert.equal(page.get('day-finish').disabled, false);
    page.click('day-finish');
    assert.equal(page.get('day-summary').hidden, false);
    assert.equal(page.get('day-comparisons').children.length, 3);
    page.digital('Netflix', '+');
    assert.equal(page.get('day-summary').hidden, true);
    page.digital('Netflix', '-');
    page.click('day-reset');
    assert.equal(page.text('day-energy'), '93 Wh');
    assert.equal(page.get('day-source').disabled, true);
    page.click('day-free');
    assert.equal(page.get('day-source').disabled, false);
    assert.equal(page.get('day-budget').value, 'Infinity');
});

test('les contrôles plafonnent les activités et bloquent un défi au-delà du temps disponible', () => {
    const page = loadPage('ma-journee.js');
    page.select('day-budget', '100');
    const row = page.digital('Netflix', '+', 12);
    assert.equal(row.querySelectorAll('button')[1].disabled, true);
    assert.equal(row.querySelector('.day-activity-quantity').textContent, '4\u00a0h');
    assert.match(page.text('day-budget-status'), /dépassé/);
    for (const activity of ['YouTube', 'Roblox', 'TikTok']) page.digital(activity, '+', 20);
    const meter = page.get('day-time-meter');
    assert.equal(meter.querySelector('.day-meter-fill').style.width, '100%');
    assert.equal(meter.querySelector('.day-time-percent').textContent, '123\u00a0%');
    assert.equal(page.get('day-time-warning').hidden, false);
    assert.equal(page.get('day-offer').disabled, true);
    page.click('day-reset');
    assert.equal(page.text('day-time'), '0 min');
    assert.equal(page.get('day-budget').value, '100');
});
