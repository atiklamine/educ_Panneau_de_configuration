/**
 * Test Suite: Guest Login Safety, Penalty Deduplication, Context & Margin Clipping
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Setup mock browser environment
global.window = global;
global.document = {
    createElement: function (tag) {
        if (tag === 'canvas') {
            return {
                width: 1240,
                height: 1754,
                getContext: function () {
                    return {
                        fillRect: function () {},
                        strokeRect: function () {},
                        beginPath: function () {},
                        closePath: function () {},
                        moveTo: function () {},
                        lineTo: function () {},
                        arc: function () {},
                        arcTo: function () {},
                        fill: function () {},
                        stroke: function () {},
                        rect: function (x, y, w, h) {
                            clipRects.push({ x: x, y: y, w: w, h: h });
                        },
                        clip: function () {},
                        save: function () {},
                        restore: function () {},
                        setLineDash: function () {},
                        fillText: function (text, x, y) {
                            renderedTexts.push({ text: text, x: x, y: y });
                        },
                        measureText: function (str) {
                            return { width: (str || '').length * 7 };
                        },
                        drawImage: function () {},
                        createPattern: function () { return {}; }
                    };
                },
                toDataURL: function () {
                    return 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg').toString('base64');
                }
            };
        }
        return {
            id: '',
            style: {},
            className: '',
            setAttribute: function () {},
            appendChild: function () {},
            removeChild: function () {},
            parentNode: null
        };
    },
    getElementById: function () { return null; },
    body: { appendChild: function () {}, removeChild: function () {} }
};

var clipRects = [];
var renderedTexts = [];

// Load core files
require('../js/compat/compat.js');
require('../assets/icons/icons.js');
require('../js/i18n/ar.js');
require('../js/i18n/i18n.js');
require('../js/core/session-manager.js');
require('../js/core/state.js');
require('../js/pedagogy/quiz-bank.js');
require('../js/pedagogy/assessment.js');
require('../js/pedagogy/report.js');

console.log('=== TEST 1: GUEST SWITCH ZERO FALSE DEDUCTIONS ===');
global.Win11Assessment.startSession({
    lastName: 'منيعي',
    firstName: 'أيوب',
    participants: [{ lastName: 'منيعي', firstName: 'أيوب' }],
    classGroup: '01',
    pcNumber: '01',
    mode: 'survey',
    quizOptIn: true
});

// Start session
var st = global.Win11State.get();
assert.strictEqual(st.currentUser, 'MENIAI', 'Initial user is MENIAI');
global.Win11Assessment.evaluate();

var initMistakes = global.Win11Assessment.getMistakes();
assert.strictEqual(initMistakes.length, 0, 'Zero mistakes initially');

// Switch to Guest (Invité)
global.Win11State.switchUser('Invité');
global.Win11Assessment.evaluate();

var afterGuestMistakes = global.Win11Assessment.getMistakes();
assert.strictEqual(afterGuestMistakes.length, 0, 'Switching to Guest must NEVER trigger unrequested change deductions (especially gameMode)');
console.log('✓ TEST 1 PASSED: Zero false deductions on Guest switch.');

console.log('=== TEST 2: SINGLE ACTION DEDUPLICATION (WI-FI & AIRPLANE MODE) ===');
// Switch back to MENIAI
global.Win11State.switchUser('MENIAI');
global.Win11Assessment.evaluate();

// Trigger Wi-Fi change
global.Win11Assessment.recordUnrequestedChange('شبكة Wi-Fi', null, 'wifiEnabled');
global.Win11Assessment.recordUnrequestedChange('شبكة Wi-Fi', null, 'wifiEnabled');
global.Win11Assessment.evaluate();

var wifiMistakes = global.Win11Assessment.getMistakes().filter(function (m) {
    return m.settingCategory === 'wifi' || m.title.indexOf('Wi-Fi') !== -1;
});
assert.strictEqual(wifiMistakes.length, 1, 'Wi-Fi tampering must record exactly ONE penalty, not duplicates');
console.log('✓ Wi-Fi single deduction verified: ' + wifiMistakes[0].title);

// Trigger Airplane Mode change (which cascade modifies wifi and bluetooth)
global.Win11State.setAirplaneMode(true);
global.Win11Assessment.evaluate();

var airplaneMistakes = global.Win11Assessment.getMistakes().filter(function (m) {
    return m.settingCategory === 'airplane' || m.title.indexOf('طيران') !== -1;
});
assert.strictEqual(airplaneMistakes.length, 1, 'Airplane mode change must record exactly ONE penalty');

// Check that bluetooth was not penalized as a secondary cascade of airplane mode
var btMistakes = global.Win11Assessment.getMistakes().filter(function (m) {
    return m.settingCategory === 'bluetooth' || m.title.indexOf('بلوتوث') !== -1;
});
assert.strictEqual(btMistakes.length, 0, 'Secondary cascade bluetooth change must NOT trigger duplicate penalty when airplane mode changed');
console.log('✓ TEST 2 PASSED: Penalties cleanly deduplicated and cascade changes suppressed.');

console.log('=== TEST 3: CONTEXT FORMATTING WITH TASK & SUB-STEP ===');
var allMistakes = global.Win11Assessment.getMistakes();
for (var i = 0; i < allMistakes.length; i++) {
    var m = allMistakes[i];
    assert.ok(m.contextStr, 'Every mistake must have a contextStr');
    assert.ok(m.contextStr.indexOf('المهمة') !== -1, 'Context must name the active task: ' + m.contextStr);
    assert.ok(m.contextStr.indexOf('الخطوة') !== -1, 'Context must name the active sub-step: ' + m.contextStr);
    console.log('   Mistake ' + (i + 1) + ': [' + m.time + '] ' + m.contextStr + ' — ' + (m.violationType || m.title) + ' -> ' + (m.observedAction || m.desc));
}
console.log('✓ TEST 3 PASSED: Context contains exact task and sub-step.');

console.log('=== TEST 4: SECTION B NOTES MARGIN AND CLIP RECT SAFEGUARD ===');
clipRects = [];
renderedTexts = [];
var pdfUint8 = global.Win11Report.generateReportPdfUint8();
assert.ok(pdfUint8 && pdfUint8.length > 0, 'PDF Uint8 generated');

// Verify that Col 8 notes clip rectangle is 290px wide starting at 80
var col8Clips = clipRects.filter(function (c) { return c.x === 80 && c.w === 290; });
assert.ok(col8Clips.length > 0, 'Col 8 notes clip rect must be present');

// Verify that text is drawn at x = 360 with safe left margin
var col8Texts = renderedTexts.filter(function (t) { return t.x === 360; });
assert.ok(col8Texts.length > 0, 'Col 8 text must be drawn at x = 360');
console.log('✓ TEST 4 PASSED: Safe horizontal margins prevent Arabic letter clipping.');

console.log('=== TEST 5: STRICT FORBIDDEN WORDS CHECK ===');
var reportCode = fs.readFileSync(path.join(__dirname, '../js/pedagogy/report.js'), 'utf8');
var assessCode = fs.readFileSync(path.join(__dirname, '../js/pedagogy/assessment.js'), 'utf8');
assert.strictEqual(reportCode.indexOf('بيداغوج'), -1, 'ZERO occurrences of forbidden terms in report.js');
assert.strictEqual(assessCode.indexOf('بيداغوج'), -1, 'ZERO occurrences of forbidden terms in assessment.js');
console.log('✓ TEST 5 PASSED: Strict zero occurrence of forbidden terms confirmed.');

console.log('\n========================================================================');
console.log('ALL GUEST SAFETY, DEDUPLICATION, CONTEXT & MARGIN TESTS PASSED 100%!');
console.log('========================================================================\n');
process.exit(0);
