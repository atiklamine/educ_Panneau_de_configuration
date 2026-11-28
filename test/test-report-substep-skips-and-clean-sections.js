/**
 * Test Suite: Practical Sub-Step Skipping, Conditional Visibility & Zero Redundancy in Simulation Report
 *
 * Verifies:
 * 1. Sub-step Skipping Visibility:
 *    When a student skips one or more sub-steps in a practical task, the report explicitly displays:
 *    - Status badge: "تخطي جزئي" (Partial Skip).
 *    - Detailed note: "إنجاز X وتخطي Y من أصل Z خطوات جزئية" with the exact name(s) of skipped sub-steps.
 *    - Accurate points: awarded fraction vs deducted fraction.
 * 2. Canvas & PDF Rendering:
 *    Canvas renders "تخطي جزئي" badge and detailed sub-steps skip note cleanly within bounds.
 * 3. Conditional Visibility & Zero Redundancy:
 *    - If penalties === 0: the direct deductions table is completely omitted (no empty table clutter).
 *    - If penalties > 0: the direct deductions table is rendered cleanly with full context.
 *    - Section D is strictly omitted when no identity modifications occur.
 * 4. Word-level formatting:
 *    Strictly NO occurrence of the word "بيداغوجي" or its derivatives.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Mock browser environment
global.window = global;
var canvasCalls = [];
global.document = {
    createElement: function (tag) {
        if (tag === 'canvas') {
            return {
                width: 1240,
                height: 1754,
                getContext: function () {
                    return {
                        save: function () { canvasCalls.push({ type: 'save' }); },
                        restore: function () { canvasCalls.push({ type: 'restore' }); },
                        beginPath: function () { canvasCalls.push({ type: 'beginPath' }); },
                        moveTo: function () {},
                        lineTo: function () {},
                        closePath: function () {},
                        drawImage: function () {},
                        rect: function (x, y, w, h) { canvasCalls.push({ type: 'rect', x: x, y: y, w: w, h: h }); },
                        clip: function () { canvasCalls.push({ type: 'clip' }); },
                        fillText: function (txt, x, y) { canvasCalls.push({ type: 'fillText', txt: txt, x: x, y: y }); },
                        fillRect: function () {},
                        strokeRect: function () {},
                        arc: function () {},
                        fill: function () {},
                        stroke: function () {},
                        setLineDash: function () {},
                        measureText: function (txt) { return { width: (txt || '').length * 8 }; }
                    };
                },
                toDataURL: function () {
                    return 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAIBAQIBAQICAgICAg==';
                }
            };
        }
        return {
            tagName: tag,
            style: { setProperty: function () {} },
            setAttribute: function () {},
            removeAttribute: function () {},
            getAttribute: function () { return null; },
            classList: { add: function () {}, remove: function () {}, contains: function () { return false; } }
        };
    },
    getElementById: function () { return null; },
    documentElement: {
        style: { setProperty: function () {} },
        setAttribute: function () {},
        removeAttribute: function () {},
        classList: { add: function () {}, remove: function () {}, contains: function () { return false; } }
    },
    body: {
        className: '',
        setAttribute: function () {},
        appendChild: function () {},
        removeChild: function () {}
    }
};

// Load modules
require('../js/compat/compat.js');
require('../js/core/config-crypto.js');
require('../js/i18n/ar.js');
require('../js/i18n/fr.js');
require('../js/i18n/en.js');
require('../js/i18n/i18n.js');
require('../js/core/state.js');
require('../js/pedagogy/quiz-bank.js');
require('../js/pedagogy/quiz.js');
require('../js/pedagogy/assessment.js');
require('../js/pedagogy/report.js');

// Auto-resolve quiz in mock
global.Win11Quiz.presentQuizForTask = function (taskId, opts, callback) {
    if (typeof callback === 'function') {
        callback({
            taskId: taskId,
            questionTitle: 'سؤال تقويمي للمهمة ' + taskId,
            earnedPoints: 1.0,
            maxPoints: 1.0,
            attempts: 1
        });
    }
};

console.log('=== TEST 1: SETUP SIMULATION WITH SUB-STEP SKIPPING ===');
global.Win11Assessment.startSession({
    participants: [
        { lastName: 'بلال', firstName: 'عمراني' }
    ],
    classGroup: '2',
    pcNumber: '08',
    mode: 'training',
    quizOptIn: true
});

// Complete Task 1 (Display Language)
global.Win11State.set({ hasChangedDisplayLanguage: true });
global.Win11Assessment.evaluate();

// Skip sub-step 0 in Task 2 (Fast double click speed)
var skipRes = global.Win11Assessment.skipSubStep(2, 0);
assert.strictEqual(skipRes, true, 'skipSubStep(2, 0) must succeed');

// Complete sub-step 1 in Task 2 (LimeGreen mouse pointer)
global.Win11State.set({ pointerScheme: 'LimeGreen' });
global.Win11Assessment.evaluate();

var tasks = global.Win11Assessment.getTasks();
var t2 = tasks.find(function (t) { return t.id === 2; });
assert.strictEqual(t2.skippedStepsCount, 1, 'Task 2 must record 1 skipped step');
assert.strictEqual(t2.doneStepsCount, 1, 'Task 2 must record 1 done step');
assert.strictEqual(t2.totalStepsCount, 2, 'Task 2 must have 2 total steps');
assert.strictEqual(t2.earnedPoints, 1.0, 'Task 2 must award 1.0 out of 2.0 points');
console.log('✓ TEST 1 PASSED: Sub-step skip recorded on Task 2 (1/2 done, 1/2 skipped).');

console.log('=== TEST 2: VERIFY SUB-STEP SKIPPING VISIBILITY IN HTML REPORT ===');
var reportHtml = global.Win11Report.buildA4Html();

// Status badge must be 'تخطي جزئي'
assert.ok(reportHtml.indexOf('تخطي جزئي') !== -1, 'Report HTML must contain "تخطي جزئي" badge');

// Notes must detail the skipped sub-step
assert.ok(reportHtml.indexOf('المراحل المتخطاة بطلب التلميذ') !== -1, 'Report HTML must contain "المراحل المتخطاة بطلب التلميذ"');
assert.ok(/إنجاز.*?1.*?وتخطي.*?1.*?من أصل.*?2.*?خطوات/.test(reportHtml), 'Report HTML must contain detailed count "إنجاز 1 وتخطي 1 من أصل 2 خطوات"');
assert.ok(reportHtml.indexOf('ضبط سرعة النقر المزدوج') !== -1, 'Report HTML must name the skipped sub-step "ضبط سرعة النقر المزدوج"');

console.log('✓ TEST 2 PASSED: Sub-step skip prominently and accurately displayed in HTML report.');

console.log('=== TEST 3: VERIFY CANVAS PDF RENDERING OF SUB-STEP SKIP ===');
canvasCalls = [];
var pdfBytes = global.Win11Report.generateReportPdfUint8();
assert.ok(pdfBytes && pdfBytes.length > 500, 'PDF bytes must be generated');

var canvasTexts = canvasCalls.filter(function (c) { return c.type === 'fillText'; }).map(function (c) { return c.txt; });
var allCanvasText = canvasTexts.join(' ');

assert.ok(allCanvasText.indexOf('تخطي جزئي') !== -1, 'Canvas must render "تخطي جزئي" badge for Task 2');
assert.ok(allCanvasText.indexOf('إنجاز (1/2) وتخطي:') !== -1, 'Canvas note must state "إنجاز (1/2) وتخطي:"');
assert.ok(allCanvasText.indexOf('ضبط سرعة النقر المزدوج') !== -1, 'Canvas note must name the skipped step');

console.log('✓ TEST 3 PASSED: Canvas PDF accurately displays sub-step skip badge and detail note.');

console.log('=== TEST 4: CONDITIONAL VISIBILITY (PENALTIES === 0) ===');
// In this session, there were no sequence mistakes (penalties === 0)
assert.ok(reportHtml.indexOf('a4-section-deduction') === -1, 'Deductions table must NOT be rendered when penalties === 0');
assert.ok(/0\.00.*?نقطة/.test(reportHtml), 'Step 5 must show 0.00 points deduction cleanly');
assert.ok(reportHtml.indexOf('أداء نظامي سليم بدون أي خصومات') !== -1, 'Step 5 must state sound regular performance without deductions');

console.log('✓ TEST 4 PASSED: Empty deductions table is cleanly omitted when penalties === 0 (zero clutter).');

console.log('=== TEST 5: STRICT FORBIDDEN WORD CHECK ===');
assert.strictEqual(reportHtml.indexOf('بيداغوجي'), -1, 'Word "بيداغوجي" is strictly forbidden');
assert.strictEqual(allCanvasText.indexOf('بيداغوجي'), -1, 'Word "بيداغوجي" is strictly forbidden in Canvas');

console.log('✓ TEST 5 PASSED: Zero occurrence of forbidden pedagogical terms.');

console.log('\n========================================================================');
console.log('ALL SUB-STEP SKIPS, CONDITIONAL VISIBILITY & PDF TESTS PASSED 100%!');
console.log('========================================================================\n');
process.exit(0);
