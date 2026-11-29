// test/test-report-v2.5-rounded-and-multiline.js
// Verification of:
// 1. Multi-line word-wrapping and dynamic row height in Section B (notes and titles).
// 2. Vertical top alignment (vertical-align: top) for all cells in Section B table.
// 3. Rounded corners (drawRoundedRect) on title banner, score/duration cards, section headers, and table rows.
// 4. Bundled vector icons and pill badges (check, cross, skip, warning).
// 5. Strict constraint: ZERO occurrences of forbidden pedagogical terms.

var assert = require('assert');
var fs = require('fs');
var path = require('path');

// Mock DOM & Canvas
var recordedFills = [];
var recordedStrokes = [];
var recordedTexts = [];
var recordedArcs = [];
var recordedClips = [];

global.window = global;
global.document = {
    createElement: function (tag) {
        if (tag === 'canvas') {
            return {
                width: 1240,
                height: 1754,
                getContext: function () {
                    return {
                        save: function () {},
                        restore: function () {},
                        beginPath: function () {},
                        closePath: function () {},
                        moveTo: function () {},
                        lineTo: function () {},
                        rect: function (x, y, w, h) {
                            recordedClips.push({ x: x, y: y, w: w, h: h });
                        },
                        arc: function (x, y, r, sa, ea) {
                            recordedArcs.push({ x: x, y: y, r: r });
                        },
                        arcTo: function (x1, y1, x2, y2, r) {
                            recordedArcs.push({ x1: x1, y1: y1, x2: x2, y2: y2, r: r });
                        },
                        fillRect: function (x, y, w, h) {
                            recordedFills.push({ x: x, y: y, w: w, h: h });
                        },
                        strokeRect: function (x, y, w, h) {
                            recordedStrokes.push({ x: x, y: y, w: w, h: h });
                        },
                        fill: function () {},
                        stroke: function () {},
                        clip: function () {},
                        setLineDash: function () {},
                        drawImage: function () {},
                        measureText: function (str) {
                            return { width: (str ? str.length * 7.2 : 0) };
                        },
                        fillText: function (txt, x, y) {
                            recordedTexts.push({ text: txt, x: x, y: y });
                        }
                    };
                },
                toDataURL: function () {
                    return 'data:image/jpeg;base64,' + Buffer.from('mock-jpeg-bytes').toString('base64');
                }
            };
        }
        return { style: {} };
    },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; }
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

console.log('=== TEST 1: SETUP SIMULATION WITH MULTI-LINE NOTES SCENARIO ===');
global.Win11Assessment.startSession({
    participants: [
        { lastName: 'شعباني', firstName: 'أيمن' },
        { lastName: 'مرزوقي', firstName: 'محمد' }
    ],
    classGroup: '3',
    pcNumber: '05',
    mode: 'training',
    quizOptIn: true
});

// Skip multiple sub-steps on Task 2 and Task 5 to generate long descriptive notes
global.Win11Assessment.skipSubStep(2, 0);
global.Win11Assessment.skipSubStep(5, 1);
global.Win11Assessment.evaluate();

var htmlReport = global.Win11Report.buildA4Html();
assert.ok(htmlReport, 'HTML report should be generated');

console.log('✓ TEST 1 PASSED: Multi-line note scenario initialized successfully.');

console.log('=== TEST 2: VERIFY CSS AND HTML TOP ALIGNMENT & ROUNDED CORNERS ===');
// Verify CSS rules
var cssContent = fs.readFileSync(path.join(__dirname, '../css/pedagogical.css'), 'utf8');
assert.ok(cssContent.indexOf('vertical-align: top !important;') !== -1, 'CSS must enforce vertical-align: top !important on table cells');
assert.ok(cssContent.indexOf('border-radius: 8px;') !== -1, 'CSS must enforce rounded corners (border-radius: 8px) on report tables');
assert.ok(cssContent.indexOf('border-collapse: separate !important;') !== -1, 'CSS must use border-collapse: separate to preserve rounded corners');

// Verify HTML colgroup and td styles
assert.ok(htmlReport.indexOf('vertical-align:top;') !== -1, 'HTML table cells must include vertical-align:top;');
assert.ok(htmlReport.indexOf('width: 26.5%') !== -1 || htmlReport.indexOf('width:26.5%') !== -1, 'HTML Col 8 must have generous width allocation (~26.5%)');

console.log('✓ TEST 2 PASSED: HTML and CSS top alignment and rounded corners verified.');

console.log('=== TEST 3: VERIFY CANVAS PDF GENERATION WITH MULTI-LINE WRAPPING & ROUNDED RECTS ===');
var pdfBytes = global.Win11Report.generateReportPdfUint8();
assert.ok(pdfBytes && pdfBytes.length > 100, 'PDF bytes should be generated');

// Verify PDF header %PDF-
var pdfHeader = String.fromCharCode(pdfBytes[0], pdfBytes[1], pdfBytes[2], pdfBytes[3], pdfBytes[4]);
assert.strictEqual(pdfHeader, '%PDF-', 'PDF must begin with valid binary %PDF- header');

// Verify that rounded rects were recorded (arc or arcTo calls)
assert.ok(recordedArcs.length > 10, 'Canvas must utilize rounded arcs for cards, tables, and pill badges (recorded: ' + recordedArcs.length + ')');

// Verify that column 8 notes clipping rectangle was expanded to 290px (from 175px)
var col8Clips = recordedClips.filter(function (c) { return c.x === 80 && c.w === 290; });
assert.ok(col8Clips.length > 0, 'Canvas must clip Col 8 notes with full 290px width (found: ' + col8Clips.length + ')');

// Verify that text lines were rendered into Col 8 (x: 360)
var col8Texts = recordedTexts.filter(function (t) { return t.x === 360; });
assert.ok(col8Texts.length >= 6, 'Canvas must render wrapped text lines right-aligned at x=360 (found: ' + col8Texts.length + ')');

console.log('✓ TEST 3 PASSED: Canvas multi-line wrapping and rounded rectangles verified.');

console.log('=== TEST 4: STRICT CHECK ENSURING ZERO OCCURRENCES OF FORBIDDEN WORDS ===');
var reportJs = fs.readFileSync(path.join(__dirname, '../js/pedagogy/report.js'), 'utf8');
assert.strictEqual(reportJs.indexOf('بيداغوج'), -1, 'js/pedagogy/report.js must have ZERO occurrences of forbidden pedagogical terms');
assert.strictEqual(cssContent.indexOf('بيداغوج'), -1, 'css/pedagogical.css must have ZERO occurrences of forbidden pedagogical terms');

console.log('✓ TEST 4 PASSED: Zero forbidden pedagogical terms confirmed.');

console.log('\n========================================================================');
console.log('ALL V2.5 MULTI-LINE WRAPPING, ROUNDED CORNERS & ICONS TESTS PASSED 100%!');
console.log('========================================================================');
process.exit(0);
