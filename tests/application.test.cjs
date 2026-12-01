const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');

const root = join(__dirname, '..');
const browser = createContext({
    document: {
        querySelector: () => null,
        querySelectorAll: () => [],
    },
});

// Load the classic scripts in a shared context, as the HTML pages do.
for (const file of ['activites.js', 'duels.js', 'pollution.js', 'script.js']) {
    const filename = join(root, 'scripts', file);
    runInContext(readFileSync(filename, 'utf8'), browser, { filename });
}

const { activities, duelMatchups, electricitySources, pollutionMatchups } =
    runInContext('({ activities, duelMatchups, electricitySources, pollutionMatchups })', browser);

test('la conversion en GES utilise des kWh et conserve la précision', () => {
    assert.equal(browser.emissionsFromEnergy(1000, 24), 24);
    assert.equal(browser.emissionsFromEnergy(0, 820), 0);
    assert.ok(Math.abs(browser.emissionsFromEnergy(260, 24) - 6.24) < 1e-10);
    assert.ok(Math.abs(browser.emissionsFromEnergy(0.34, 24) - 0.00816) < 1e-10);
});

test('les durées changent de format au-delà de 60 minutes', () => {
    const display = browser.formatDayDuration;
    assert.equal(display(0), '0\u00a0min');
    assert.equal(display(59.6), '60\u00a0min');
    assert.equal(display(60), '60\u00a0min');
    assert.equal(display(61), '1\u00a0h 1\u00a0min');
    assert.equal(display(120), '2\u00a0h');
    assert.equal(display(566.45), '9\u00a0h 26\u00a0min');
});

test('chaque activité et source a un identifiant unique, une valeur valide et une icône', () => {
    for (const entries of [activities, electricitySources]) {
        const seen = new Set();
        for (const [label, value, , id] of entries) {
            assert.ok(label.trim() && id.trim());
            assert.ok(!seen.has(id), `Identifiant dupliqué : ${id}`);
            assert.ok(Number.isFinite(value) && value >= 0, `Valeur invalide : ${id}`);
            assert.ok(existsSync(join(root, browser.activityIconPath(id))), `Icône manquante : ${id}`);
            seen.add(id);
        }
    }
});

test('les variantes Wi-Fi et mobiles de la même activité partagent une couleur', () => {
    const color = browser.dayActivityColor;
    assert.equal(color('WEB-04a'), color('WEB-04'));
    assert.equal(color('WEB-06b'), color('WEB-06'));
    assert.notEqual(color('WEB-04'), color('WEB-06'));
    assert.equal(browser.activityIconPath('WEB-04a'), browser.activityIconPath('WEB-04'));
});

test('les scénarios de duel et de pollution référencent des entrées valides', () => {
    const activityIds = new Set(activities.map(([, , , id]) => id));
    const sourceIds = new Set(electricitySources.map(([, , , id]) => id));
    assert.ok(sourceIds.has('HYDRO'));
    for (const matchup of duelMatchups) {
        assert.equal(matchup.length, 2);
        assert.ok(matchup.every((id) => id === 'any' || activityIds.has(id)), matchup.join(', '));
    }
    for (const matchup of pollutionMatchups) {
        assert.equal(matchup.length, 3);
        const [activity, ...sources] = matchup;
        assert.ok(activity === 'any' || activityIds.has(activity), activity);
        assert.ok(sources.every((id) => id === 'any' || sourceIds.has(id)), sources.join(', '));
    }
});

test('une infobulle de segment s’affiche au survol et au focus', () => {
    const listeners = new Map();
    const attributes = new Map();
    const segment = {
        offsetLeft: 92,
        offsetWidth: 8,
        addEventListener: (event, handler) => listeners.set(event, handler),
        setAttribute: (name, value) => attributes.set(name, value),
    };
    const tooltip = { hidden: true, offsetWidth: 40, style: {} };
    browser.addEnergySegmentTooltip(segment, { clientWidth: 100 }, tooltip, 'Netflix');
    assert.equal(segment.tabIndex, 0);
    assert.equal(attributes.get('aria-label'), 'Netflix');

    listeners.get('pointerenter')();
    assert.equal(tooltip.hidden, false);
    assert.equal(tooltip.textContent, 'Netflix');
    assert.equal(tooltip.style.left, '80px', 'L’infobulle reste dans la largeur de la barre');
    listeners.get('pointerleave')();
    assert.equal(tooltip.hidden, true);
    listeners.get('focus')();
    assert.equal(tooltip.hidden, false);
    listeners.get('blur')();
    assert.equal(tooltip.hidden, true);
});

test('ouvrir un nouveau duel efface ses comparaisons sans toucher aux autres données de session', () => {
    const entries = new Map([
        ['apl-006:duel:1', 'résultat 1'],
        ['autre-page', 'à conserver'],
        ['apl-006:duel:2', 'résultat 2'],
    ]);
    let startDuel;
    const readyLink = {
        addEventListener(event, listener) {
            assert.equal(event, 'click');
            startDuel = listener;
        },
    };
    const sessionStorage = {
        get length() { return entries.size; },
        key: (index) => [...entries.keys()][index],
        removeItem: (key) => entries.delete(key),
    };
    const context = createContext({
        sessionStorage,
        document: {
            querySelector: (selector) => selector === '.duel-ready' ? readyLink : null,
            querySelectorAll: () => [],
        },
    });
    runInContext(readFileSync(join(root, 'scripts', 'script.js'), 'utf8'), context);
    startDuel();
    assert.deepEqual([...entries], [['autre-page', 'à conserver']]);
});
