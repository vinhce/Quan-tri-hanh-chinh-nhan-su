import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import assert from 'node:assert/strict';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

console.log('--- COMPILING AND RUNNING 6-MONTH SALARY REVIEW TESTS ---');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hrm-review6m-test-'));
const require = createRequire(import.meta.url);

try {
  fs.writeFileSync(
    path.join(tempDir, 'package.json'),
    JSON.stringify({ type: 'commonjs' }, null, 2),
    'utf8'
  );

  const filesToTranspile = [
    { src: 'src/mock/types.ts', dest: 'types.js' },
    { src: 'src/mock/employees.ts', dest: 'employees.js' },
    { src: 'src/mock/attendance.ts', dest: 'attendance.js' },
    { src: 'src/mock/onboarding.ts', dest: 'onboarding.js' },
    { src: 'src/mock/work-items.ts', dest: 'work-items.js' },
    { src: 'src/lib/hrm/config.ts', dest: 'config.js' },
    { src: 'src/lib/hrm/salary-band.ts', dest: 'salary-band.js' },
    { src: 'src/lib/hrm/salary-review-6m.ts', dest: 'salary-review-6m.js' },
  ];

  for (const { src, dest } of filesToTranspile) {
    const filePath = path.join(projectRoot, src);
    assert.ok(fs.existsSync(filePath), `Missing source file: ${src}`);
    let code = fs.readFileSync(filePath, 'utf8');
    code = code
      .replace(/['"]\.\.\/\.\.\/mock\/types['"]/g, "'./types'")
      .replace(/['"]\.\/types['"]/g, "'./types'")
      .replace(/['"]\.\/config['"]/g, "'./config'")
      .replace(/['"]\.\/salary-band['"]/g, "'./salary-band'")
      .replace(/@\/mock\/types/g, './types')
      .replace(/@\/lib\/hrm\/config/g, './config');

    const transpiled = ts.transpileModule(code, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
      },
      fileName: path.basename(src),
    });
    fs.writeFileSync(path.join(tempDir, dest), transpiled.outputText, 'utf8');
  }

  const review6m = require(path.join(tempDir, 'salary-review-6m.js'));
  const mockEmps = require(path.join(tempDir, 'employees.js'));
  const mockAtt = require(path.join(tempDir, 'attendance.js'));
  const mockOnb = require(path.join(tempDir, 'onboarding.js'));
  const mockWork = require(path.join(tempDir, 'work-items.js'));

  const posMap = new Map(mockEmps.MOCK_POSITIONS.map((p) => [p.id, p]));
  const basePos = posMap.get('pos-04'); // 19.6M - 29.4M

  const makeEmp = (overrides = {}) => ({
    id: 'emp-test-1',
    employee_code: 'NV-TEST-001',
    full_name: 'Nguyễn Kiểm Thử',
    department_id: 'dept-tech-swe',
    department_name: 'Phòng Kỹ thuật Phần mềm',
    position_id: 'pos-04',
    position_name: 'Kỹ sư Phần mềm',
    role_code: 'EMPLOYEE',
    join_date: '2025-01-01',
    official_date: '2025-03-01',
    next_review_date: '2025-09-01',
    grade_step: 'S2',
    employment_status: 'ACTIVE',
    base_salary_vnd: 22800000,
    kpi_completion_rate: 90,
    ...overrides,
  });

  const makeMonthly = (overrides = {}) => ({
    id: 'att-t1',
    employee_id: 'emp-test-1',
    employee_code: 'NV-TEST-001',
    month_period: '2026-11',
    standard_work_days: 22,
    actual_work_days: 22,
    paid_leave_days: 0,
    unpaid_leave_days: 0,
    late_occurrences: 0,
    early_leave_occurrences: 0,
    total_overtime_hours: 4,
    ...overrides,
  });

  let passed = 0;
  let failed = 0;
  const it = (name, fn) => {
    try {
      fn();
      console.log(`  ✓ ${name}`);
      passed += 1;
    } catch (err) {
      console.error(`  ✗ ${name}:`, err);
      failed += 1;
    }
  };

  it('Veteran without onboarding reweights to 65/35 and recommends S2 -> S3 raise', () => {
    const res = review6m.evaluateSalaryReview6m({
      employee: makeEmp(),
      position: basePos,
      monthlyAttendances: [makeMonthly()],
      performanceReviews: [
        {
          id: 'r1',
          employee_id: 'emp-test-1',
          employee_code: 'NV-TEST-001',
          cycle: 'QUARTERLY',
          period_label: '2026-Q3',
          kpi_score: 90,
          okr_completion_percent: 90,
          reviewed_at: '2026-10-05T09:00:00Z',
        },
      ],
      referenceDateIso: '2026-11-29',
    });
    assert.equal(res.onboarding.applicable, false);
    assert.deepEqual(res.weights, { kpi: 0.65, attendance: 0.35, onboarding: 0 });
    assert.equal(res.decision, 'RECOMMEND_RAISE');
    assert.equal(res.proposedStep, 'S3');
    assert.ok(res.proposedSalaryVnd >= 24600000 && res.proposedSalaryVnd <= basePos.salary_band_max_vnd);
  });

  it('Employee with Onboarding record uses 55/30/15 weights accurately', () => {
    const res = review6m.evaluateSalaryReview6m({
      employee: makeEmp(),
      position: basePos,
      monthlyAttendances: [makeMonthly()],
      onboardingRecord: {
        id: 'ONB-T1',
        employee_id: 'emp-test-1',
        employee_code: 'NV-TEST-001',
        checklist: [
          { id: 'c1', completed: true },
          { id: 'c2', completed: true },
          { id: 'c3', completed: true },
          { id: 'c4', completed: false },
        ],
      },
      performanceReviews: [
        {
          id: 'rp',
          employee_id: 'emp-test-1',
          employee_code: 'NV-TEST-001',
          cycle: 'PROBATION',
          kpi_score: 85,
          okr_completion_percent: 85,
          reviewed_at: '2026-05-01T09:00:00Z',
        },
        {
          id: 'rq',
          employee_id: 'emp-test-1',
          employee_code: 'NV-TEST-001',
          cycle: 'QUARTERLY',
          period_label: '2026-Q3',
          kpi_score: 90,
          okr_completion_percent: 90,
          reviewed_at: '2026-10-05T09:00:00Z',
        },
      ],
    });
    assert.equal(res.onboarding.applicable, true);
    assert.deepEqual(res.weights, { kpi: 0.55, attendance: 0.3, onboarding: 0.15 });
    assert.equal(res.onboarding.score, 80); // avg(75, 85)
    assert.equal(res.totalScore, Math.round(90 * 0.55 + 100 * 0.3 + 80 * 0.15));
  });

  it('Near-ceiling / S4 with high score returns BONUS_OR_PROMOTION (no over-band raise)', () => {
    const res = review6m.evaluateSalaryReview6m({
      employee: makeEmp({ base_salary_vnd: 29100000, grade_step: 'S4' }),
      position: basePos,
      monthlyAttendances: [makeMonthly()],
    });
    assert.equal(res.isNearCeiling, true);
    assert.equal(res.decision, 'BONUS_OR_PROMOTION');
    assert.equal(res.proposedSalaryVnd, null);
  });

  it('High KPI but poor attendance discipline (< 70) holds salary at HOLD_SALARY', () => {
    const res = review6m.evaluateSalaryReview6m({
      employee: makeEmp({ kpi_completion_rate: 95 }),
      position: basePos,
      monthlyAttendances: [
        makeMonthly({
          actual_work_days: 18,
          unpaid_leave_days: 4,
          late_occurrences: 5,
        }),
      ],
      dailyAttendances: [
        { employee_id: 'emp-test-1', employee_code: 'NV-TEST-001', status: 'MISSING_PUNCH' },
        { employee_id: 'emp-test-1', employee_code: 'NV-TEST-001', status: 'MISSING_PUNCH' },
      ],
    });
    assert.ok(res.attendance.score < 70);
    assert.equal(res.decision, 'HOLD_SALARY');
  });

  it('Low composite score (< 70) recommends PIP_REVIEW', () => {
    const res = review6m.evaluateSalaryReview6m({
      employee: makeEmp({ kpi_completion_rate: 55 }),
      position: basePos,
      monthlyAttendances: [makeMonthly({ actual_work_days: 17, unpaid_leave_days: 3, late_occurrences: 3 })],
    });
    assert.ok(res.totalScore < 70);
    assert.equal(res.decision, 'PIP_REVIEW');
  });

  it('PROBATION returns WAIT_PROBATION and pre-review date returns NOT_DUE_YET', () => {
    const emp11 = mockEmps.MOCK_EMPLOYEES.find((e) => e.id === 'emp-011');
    const probRes = review6m.evaluateSalaryReview6m({
      employee: emp11,
      position: posMap.get(emp11.position_id) ?? null,
      monthlyAttendances: mockAtt.MOCK_MONTHLY_ATTENDANCE,
    });
    assert.equal(probRes.decision, 'WAIT_PROBATION');

    const notDueRes = review6m.evaluateSalaryReview6m({
      employee: makeEmp({ official_date: '2026-08-01', next_review_date: '2027-02-01' }),
      position: basePos,
      monthlyAttendances: [makeMonthly()],
      referenceDateIso: '2026-11-29',
    });
    assert.equal(notDueRes.decision, 'NOT_DUE_YET');
  });

  it('Evaluates entire MOCK_EMPLOYEES dataset with zero NaN and valid proposed bands', () => {
    const onbMap = new Map();
    for (const r of mockOnb.MOCK_ONBOARDING_RECORDS) onbMap.set(r.employee_id, r);
    for (const emp of mockEmps.MOCK_EMPLOYEES) {
      const pos = posMap.get(emp.position_id) ?? null;
      const ev = review6m.evaluateSalaryReview6m({
        employee: emp,
        position: pos,
        monthlyAttendances: mockAtt.MOCK_MONTHLY_ATTENDANCE,
        onboardingRecord: onbMap.get(emp.id) ?? null,
        workItems: mockWork.MOCK_WORK_ITEMS,
      });
      assert.ok(Number.isFinite(ev.totalScore) && ev.totalScore >= 0 && ev.totalScore <= 100);
      assert.ok(Number.isFinite(ev.attendance.score));
      assert.ok(Number.isFinite(ev.kpi.score));
      if (ev.proposedSalaryVnd !== null && pos) {
        assert.ok(ev.proposedSalaryVnd <= pos.salary_band_max_vnd);
      }
    }
  });

  console.log(`\nSALARY_REVIEW_6M_TEST_SUMMARY: PASSED=${passed}, FAILED=${failed}, TOTAL=${passed + failed}`);
  if (failed > 0) process.exitCode = 1;
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
