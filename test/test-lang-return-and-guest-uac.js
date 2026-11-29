/**
 * Test: Language Return Without Deductions & Universal Guest UAC Validation
 */
const assert = require('assert');

// Setup mock browser globals
global.window = global;
global.document = {
    getElementById: function () { return null; },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    createElement: function (tag) {
        return {
            tagName: tag,
            style: {},
            className: '',
            setAttribute: function () {},
            getAttribute: function () { return null; },
            appendChild: function () {},
            addEventListener: function () {},
            innerHTML: ''
        };
    },
    body: {
        appendChild: function () {},
        setAttribute: function () {},
        getAttribute: function () { return null; },
        className: '',
        style: {}
    }
};

require('../assets/icons/icons.js');
require('../js/compat/compat.js');
require('../js/i18n/ar.js');
require('../js/i18n/i18n.js');
require('../js/core/session-manager.js');
require('../js/core/state.js');
require('../js/core/config-crypto.js');
require('../js/core/permission-gate.js');
require('../js/pedagogy/quiz-bank.js');
require('../js/pedagogy/assessment.js');
require('../js/pedagogy/report.js');

console.log('=== TEST 1: DISPLAY LANGUAGE RETURN PERMISSION ===');
global.Win11Assessment.startSession({
    lastName: 'خرفاوي',
    firstName: 'محمود',
    participants: [{ lastName: 'خرفاوي', firstName: 'محمود' }],
    classGroup: '01',
    pcNumber: '01',
    mode: 'training',
    quizOptIn: false
});

// Step 1: Student starts on Task 1 (Display Language)
assert.strictEqual(global.Win11Assessment.getActiveTaskIndex(), 0, 'Initial task must be Task 1');

// Student changes display language to 'fr'
global.Win11State.setDisplayLanguage('fr', true);
global.Win11Assessment.evaluate();

var t1 = global.Win11Assessment.getTasks()[0];
assert.strictEqual(t1.completed, true, 'Task 1 must be completed');
assert.strictEqual(t1.earnedPoints, 1.0, 'Task 1 must have full score');

// With Task 1 completed and quizOptIn false, it auto-advances to Task 2
assert.strictEqual(global.Win11Assessment.getActiveTaskIndex(), 1, 'Active task must now be Task 2');

var mistakesBefore = global.Win11Assessment.getMistakes().length;

// Student chooses to switch back to Arabic to continue simulation in Arabic
global.Win11State.setDisplayLanguage('ar', true);
global.Win11Assessment.evaluate();

var mistakesAfter = global.Win11Assessment.getMistakes().length;
assert.strictEqual(mistakesAfter, mistakesBefore, 'Switching back to Arabic must NEVER add any mistake or deduction');

var t1After = global.Win11Assessment.getTasks()[0];
assert.strictEqual(t1After.completed, true, 'Task 1 must remain completed');
assert.strictEqual(t1After.earnedPoints, 1.0, 'Task 1 must keep full score');
console.log('✔ TEST 1 PASSED: Switching back to Arabic after fulfilling Task 1 incurs ZERO deductions and preserves full score.');

console.log('=== TEST 2: GUEST ACCOUNT & UAC TRIGGER VALIDATION ===');
// Reset state for Task 6 test
global.Win11Assessment.startSession({
    lastName: 'خرفاوي',
    firstName: 'محمود',
    participants: [{ lastName: 'خرفاوي', firstName: 'محمود' }],
    classGroup: '01',
    pcNumber: '01',
    mode: 'training',
    quizOptIn: false
});

// Advance to Task 6 (Account Management)
while (global.Win11Assessment.getActiveTaskIndex() < 5) {
    global.Win11Assessment.skipActiveTask();
}
assert.strictEqual(global.Win11Assessment.getActiveTaskIndex(), 5, 'Active task must now be Task 6');

// Enable Guest account (Step C part 1)
global.Win11State.toggleGuestEnabled(true);
assert.strictEqual(global.Win11State.get().accountScenario.guestEnabledOnce, true, 'Guest account must be enabled');

// Switch to Guest account (Step C part 2)
global.Win11State.switchUser('Invité');
assert.strictEqual(global.Win11State.isCurrentGuest(), true, 'Current user must be Guest');

// Test restricted action 1: attempting apps.uninstall as Guest
var uninstallGuarded = global.Win11Permissions.guard('apps.uninstall', function () {}, { silent: true });
assert.strictEqual(uninstallGuarded, false, 'Uninstall must be denied for Guest');
assert.strictEqual(global.Win11State.get().accountScenario.stepC, true, 'Attempting app uninstall as Guest must validate Step C');
console.log('✔ Guest attempting app uninstall validated Step C.');

// Reset stepC to test other actions
global.Win11State.update(function (d) { d.accountScenario.stepC = false; });
assert.strictEqual(global.Win11State.get().accountScenario.stepC, false);

// Test restricted action 2: attempting system.rename as Guest
var renameGuarded = global.Win11Permissions.guard('system.rename', function () {}, { silent: true });
assert.strictEqual(renameGuarded, false, 'Rename PC must be denied for Guest');
assert.strictEqual(global.Win11State.get().accountScenario.stepC, true, 'Attempting system rename as Guest must validate Step C');
console.log('✔ Guest attempting PC rename validated Step C.');

// Reset stepC to test UAC prompt as Standard user
global.Win11State.update(function (d) { d.accountScenario.stepC = false; });

// Switch to Standard user and test action requiring UAC (e.g. apps.uninstall)
global.Win11State.createAccount({ name: 'AmineStd', type: 'Standard', password: 'pass123' });
global.Win11State.switchUser('AmineStd');
assert.strictEqual(global.Win11State.isCurrentStandard(), true, 'Current user must be Standard');

// Guard apps.uninstall as Standard user (triggers UAC)
global.Win11Permissions.guard('apps.uninstall', function () {}, { noPrompt: true });
assert.strictEqual(global.Win11State.get().accountScenario.stepC, true, 'Triggering UAC as Standard user must validate Step C');
console.log('✔ Triggering UAC elevation validated Step C.');

// Final assessment evaluation check for Step C
global.Win11Assessment.evaluate();
var t6 = global.Win11Assessment.getTasks()[5];
var subStepC = t6.subSteps.filter(function (s) { return s.labelAr && s.labelAr.indexOf('(C)') !== -1; })[0];
assert.ok(subStepC && subStepC.ok, 'Task 6 Sub-step C must evaluate to OK');
console.log('✔ TEST 2 PASSED: Any restricted/UAC action attempted under Guest or Standard validates Step C.');

console.log('\n======================================================');
console.log('ALL DISPLAY LANGUAGE & GUEST UAC VALIDATION TESTS PASSED 100%!');
console.log('======================================================');
process.exit(0);
