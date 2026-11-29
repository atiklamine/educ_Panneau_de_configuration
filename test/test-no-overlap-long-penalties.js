/**
 * Test: Zero Overlap for Long Penalties & Signature Box (Image 2 Verification)
 * Ensures that when Section B and Section C have numerous penalties and entries,
 * the signature box never overlaps Section C rows, and instead cleanly uses Page 2.
 */
const assert = require('assert');

// Mock browser environment
global.window = global;
var canvasCalls = [];
var canvasesCreated = 0;
global.document = {
    createElement: function (tag) {
        if (tag === 'canvas') {
            canvasesCreated++;
            return {
                width: 1240,
                height: 1754,
                getContext: function () {
                    return {
                        save: function () {},
                        restore: function () {},
                        beginPath: function () {},
                        moveTo: function () {},
                        lineTo: function () {},
                        closePath: function () {},
                        drawImage: function () {},
                        rect: function () {},
                        clip: function () {},
                        fillText: function (txt, x, y) {
                            canvasCalls.push({ txt: txt, x: x, y: y, canvasId: canvasesCreated });
                        },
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
        return { style: {} };
    },
    querySelector: function () { return null; },
    getElementById: function () { return null; }
};

global.atob = function (str) { return Buffer.from(str, 'base64').toString('binary'); };
global.btoa = function (str) { return Buffer.from(str, 'binary').toString('base64'); };

global.Image = function () {
    this.naturalWidth = 100;
    this.naturalHeight = 80;
    this.complete = true;
};

require('../js/compat/compat.js');
require('../js/i18n/ar.js');
require('../js/core/state.js');
require('../js/pedagogy/quiz-bank.js');
require('../js/pedagogy/quiz.js');
require('../js/pedagogy/assessment.js');
require('../js/pedagogy/report.js');

console.log('=== TEST 1: SETUP 6 TASKS + 7 PENALTIES (IMAGE 2 SCENARIO) ===');
global.Win11Assessment.startSession({
    lastName: 'فرشاني',
    firstName: 'هويس',
    participants: [{ lastName: 'فرشاني', firstName: 'هويس' }],
    classGroup: '1',
    pcNumber: '05',
    mode: 'training',
    quizOptIn: true
});

// Record 7 penalties (exactly as in Image 2)
for (var p = 1; p <= 7; p++) {
    global.Win11Assessment.recordMistake(
        'تعديل غير مطلوب رقم ' + p,
        'قام التلميذ بتعديل غير مطلوب أثناء المحاكاة',
        0.25,
        'إعدادات النظام العامة'
    );
}

canvasCalls = [];
canvasesCreated = 0;
var pdfBytes = global.Win11Report.generateReportPdfUint8();
assert.ok(pdfBytes && pdfBytes.length > 500, 'PDF bytes generated');

console.log('Canvases created:', canvasesCreated);
assert.strictEqual(canvasesCreated, 2, 'Must create 2 pages when Section C + penalties exceed single page');

var sigCalls = canvasCalls.filter(function (c) {
    return c.txt && String(c.txt).indexOf('توقيع وختم الأستاذ') !== -1;
});
assert.strictEqual(sigCalls.length, 1, 'Signature box must be drawn');
var sigCall = sigCalls[0];
console.log('Signature box drawn on canvas page:', sigCall.canvasId, 'at Y =', sigCall.y);
assert.strictEqual(sigCall.canvasId, 2, 'Signature box must be drawn on Page 2');
assert.ok(sigCall.y >= 1500, 'Signature box must be anchored comfortably near bottom (>1500)');

// Verify that Card 6 (العلامة النهائية) and Signature Box are NOT on the same Y
var finalGradeCalls = canvasCalls.filter(function (c) {
    return c.txt && String(c.txt).indexOf('العلامة النهائية') !== -1;
});
assert.ok(finalGradeCalls.length >= 1, 'Final grade card must be drawn');
var fgY = finalGradeCalls[0].y;
console.log('Final grade card Y =', fgY, 'Signature Box Y =', sigCall.y);
assert.ok(Math.abs(sigCall.y - fgY) > 80, 'Signature box must have ample clearance from final grade card');

console.log('✓ TEST 1 PASSED: Long penalties scenario cleanly spans 2 pages with ZERO collision and ample clearance.');
process.exit(0);
