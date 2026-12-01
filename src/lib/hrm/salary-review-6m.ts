import { HRM_CONFIG } from './config';
import {
  computeCompaRatio,
  computeNextReviewDate,
  computeRangePenetration,
  isNearSalaryBandCeiling,
  resolveGradeStepForSalary,
  resolvePositionGradeSteps,
  validateSalaryInBand,
} from './salary-band';
import type {
  DailyAttendanceRecord,
  Employee,
  MonthlyAttendanceSummary,
  OnboardingRecord,
  PerformanceReview,
  Position,
  SalaryGradeStepCode,
  WorkItem,
} from '../../mock/types';

export type SalaryReview6mDecision =
  | 'RECOMMEND_RAISE'
  | 'BONUS_OR_PROMOTION'
  | 'HOLD_SALARY'
  | 'PIP_REVIEW'
  | 'NOT_DUE_YET'
  | 'WAIT_PROBATION';

export interface AttendanceDisciplineBreakdown {
  score: number;
  hasData: boolean;
  workRatioPercent: number;
  totalLate: number;
  totalEarlyLeave: number;
  totalUnpaidDays: number;
  missingPunchCount: number;
  totalOtHours: number;
  burnoutWarning: boolean;
  notes: string[];
}

export interface OnboardingIntegrationBreakdown {
  score: number | null;
  applicable: boolean;
  checklistPercent: number | null;
  probationScore: number | null;
  notes: string[];
}

export interface KpiWorkBreakdown {
  score: number;
  reviewScore: number | null;
  workItemsWeightedScore: number | null;
  totalWorkItems: number;
  doneWorkItems: number;
  blockedWorkItems: number;
  notes: string[];
}

export interface SalaryReview6mInput {
  employee: Employee;
  position: Position | null;
  monthlyAttendances: MonthlyAttendanceSummary[];
  dailyAttendances?: DailyAttendanceRecord[];
  onboardingRecord?: OnboardingRecord | null;
  workItems?: WorkItem[];
  performanceReviews?: PerformanceReview[];
  referenceDateIso?: string;
}

export interface SalaryReview6mEvaluation {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  departmentName: string;
  positionName: string;
  officialDate: string | null;
  nextReviewDate: string | null;
  isSixMonthEligible: boolean;
  weights: { kpi: number; attendance: number; onboarding: number };
  attendance: AttendanceDisciplineBreakdown;
  onboarding: OnboardingIntegrationBreakdown;
  kpi: KpiWorkBreakdown;
  totalScore: number;
  grade: 'A+' | 'A' | 'B+' | 'B' | 'C';
  currentStep: SalaryGradeStepCode;
  proposedStep: SalaryGradeStepCode | null;
  currentSalaryVnd: number;
  proposedSalaryVnd: number | null;
  raisePercent: number | null;
  compaRatio: number;
  rangePenetration: number;
  isNearCeiling: boolean;
  decision: SalaryReview6mDecision;
  decisionLabel: string;
  summaryReason: string;
  evidenceLines: string[];
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function matchEmployee<T extends { employee_id?: string; employee_code?: string }>(
  row: T,
  emp: Employee
): boolean {
  return (
    row.employee_id === emp.id ||
    (Boolean(row.employee_code) && row.employee_code === emp.employee_code)
  );
}

/** Score attendance & discipline from monthly summaries and daily missing punches. */
export function computeAttendanceDisciplineScore(params: {
  employee: Employee;
  monthlyAttendances: MonthlyAttendanceSummary[];
  dailyAttendances?: DailyAttendanceRecord[];
}): AttendanceDisciplineBreakdown {
  const { employee, monthlyAttendances, dailyAttendances = [] } = params;
  const empMonthly = monthlyAttendances.filter((m) => matchEmployee(m, employee));
  const missingPunchCount = dailyAttendances.filter(
    (d) => matchEmployee(d, employee) && d.status === 'MISSING_PUNCH'
  ).length;

  if (empMonthly.length === 0) {
    const fallbackScore = clampScore(85 - missingPunchCount * 5);
    return {
      score: fallbackScore,
      hasData: false,
      workRatioPercent: 100,
      totalLate: 0,
      totalEarlyLeave: 0,
      totalUnpaidDays: 0,
      missingPunchCount,
      totalOtHours: 0,
      burnoutWarning: false,
      notes: [
        missingPunchCount > 0
          ? `Chưa có tổng hợp công tháng; trừ ${missingPunchCount} ca quên chấm công.`
          : 'Chưa có bảng công tháng trong kỳ, tạm lấy mức chuẩn 85/100.',
      ],
    };
  }

  let sumMonthScore = 0;
  let sumWorkRatio = 0;
  let totalLate = 0;
  let totalEarlyLeave = 0;
  let totalUnpaidDays = 0;
  let totalOtHours = 0;
  let maxOtHours = 0;

  for (const m of empMonthly) {
    const stdDays = Math.max(1, m.standard_work_days);
    const workRatio = Math.min(1, (m.actual_work_days + m.paid_leave_days) / stdDays);
    const base = Math.round(workRatio * 100);
    const penalty =
      Math.max(0, m.late_occurrences - 1) * 4 +
      m.early_leave_occurrences * 4 +
      m.unpaid_leave_days * 6;
    sumMonthScore += base - penalty;
    sumWorkRatio += workRatio * 100;
    totalLate += m.late_occurrences;
    totalEarlyLeave += m.early_leave_occurrences;
    totalUnpaidDays += m.unpaid_leave_days;
    totalOtHours += m.total_overtime_hours;
    if (m.total_overtime_hours > maxOtHours) {
      maxOtHours = m.total_overtime_hours;
    }
  }

  const avgScore = sumMonthScore / empMonthly.length - missingPunchCount * 5;
  const score = clampScore(avgScore);
  const workRatioPercent = Math.round(sumWorkRatio / empMonthly.length);
  const BURNOUT_OT_WARNING_HOURS = 30;
  const burnoutWarning = maxOtHours > BURNOUT_OT_WARNING_HOURS;
  const notes: string[] = [
    `Tỷ lệ công hưởng lương ${workRatioPercent}% (${empMonthly.length} kỳ).`,
    `Đi muộn: ${totalLate} · Về sớm: ${totalEarlyLeave} · Nghỉ không lương: ${totalUnpaidDays} ngày · Quên chấm: ${missingPunchCount}.`,
  ];
  if (burnoutWarning) {
    notes.push(`Cảnh báo OT cao (${maxOtHours}h > ${BURNOUT_OT_WARNING_HOURS}h/tháng).`);
  }

  return {
    score,
    hasData: true,
    workRatioPercent,
    totalLate,
    totalEarlyLeave,
    totalUnpaidDays,
    missingPunchCount,
    totalOtHours,
    burnoutWarning,
    notes,
  };
}

/** Score onboarding integration from checklist completion & probation review. */
export function computeOnboardingIntegrationScore(params: {
  employee: Employee;
  onboardingRecord?: OnboardingRecord | null;
  performanceReviews?: PerformanceReview[];
}): OnboardingIntegrationBreakdown {
  const { employee, onboardingRecord, performanceReviews = [] } = params;
  const probationReview =
    performanceReviews
      .filter((r) => matchEmployee(r, employee) && r.cycle === 'PROBATION')
      .sort((a, b) => b.reviewed_at.localeCompare(a.reviewed_at))[0] ?? null;

  const hasChecklist = Boolean(onboardingRecord && onboardingRecord.checklist.length > 0);
  if (!hasChecklist && !probationReview) {
    return {
      score: null,
      applicable: false,
      checklistPercent: null,
      probationScore: null,
      notes: ['Nhân sự đã qua giai đoạn Onboarding; tự quy đổi trọng số sang 65% KPI + 35% Chấm công.'],
    };
  }

  const checklistPercent = hasChecklist && onboardingRecord
    ? Math.round(
        (onboardingRecord.checklist.filter((c) => c.completed).length /
          onboardingRecord.checklist.length) *
          100
      )
    : null;
  const probationScore = probationReview ? clampScore(probationReview.kpi_score) : null;

  const combined =
    checklistPercent !== null && probationScore !== null
      ? Math.round(checklistPercent * 0.5 + probationScore * 0.5)
      : (checklistPercent ?? probationScore ?? 0);

  const notes: string[] = [];
  if (checklistPercent !== null) notes.push(`Checklist Onboarding: ${checklistPercent}%.`);
  if (probationScore !== null) notes.push(`Đánh giá thử việc: ${probationScore}/100.`);

  return {
    score: clampScore(combined),
    applicable: true,
    checklistPercent,
    probationScore,
    notes,
  };
}

/** Score KPI & WorkItem execution using latest periodic review + weighted WorkItems. */
export function computeKpiWorkScore(params: {
  employee: Employee;
  workItems?: WorkItem[];
  performanceReviews?: PerformanceReview[];
}): KpiWorkBreakdown {
  const { employee, workItems = [], performanceReviews = [] } = params;
  const latestReview =
    performanceReviews
      .filter((r) => matchEmployee(r, employee) && r.cycle !== 'PROBATION')
      .sort((a, b) => b.reviewed_at.localeCompare(a.reviewed_at))[0] ?? null;

  const reviewScore = latestReview
    ? clampScore(latestReview.kpi_score * 0.7 + latestReview.okr_completion_percent * 0.3)
    : null;

  const empWorks = workItems.filter(
    (w) =>
      w.owner_employee_id === employee.id ||
      (Boolean(w.owner_employee_code) && w.owner_employee_code === employee.employee_code)
  );
  const doneWorkItems = empWorks.filter((w) => w.status === 'DONE').length;
  const blockedWorkItems = empWorks.filter((w) => w.status === 'BLOCKED').length;

  let workItemsWeightedScore: number | null = null;
  if (empWorks.length > 0) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const w of empWorks) {
      const weight = Math.max(1, w.weight);
      const progress = w.status === 'DONE' ? 100 : Math.min(100, Math.max(0, w.progress_percent));
      weightedSum += progress * weight;
      totalWeight += weight;
    }
    workItemsWeightedScore = clampScore(weightedSum / Math.max(1, totalWeight));
  }

  let score: number;
  const notes: string[] = [];
  if (reviewScore !== null && workItemsWeightedScore !== null) {
    score = clampScore(reviewScore * 0.6 + workItemsWeightedScore * 0.4);
    notes.push(`KPI/OKR (${latestReview?.period_label}): ${reviewScore}/100 · Đầu việc: ${workItemsWeightedScore}/100.`);
  } else if (reviewScore !== null) {
    score = reviewScore;
    notes.push(`Dùng điểm đánh giá ${latestReview?.period_label}: ${reviewScore}/100.`);
  } else if (workItemsWeightedScore !== null) {
    score = workItemsWeightedScore;
    notes.push(`Dùng tiến độ ${empWorks.length} đầu việc theo trọng số: ${workItemsWeightedScore}/100.`);
  } else {
    score = clampScore(employee.kpi_completion_rate);
    notes.push(`Dùng chỉ số KPI hồ sơ hiện tại: ${score}/100.`);
  }

  if (blockedWorkItems > 0) {
    notes.push(`Có ${blockedWorkItems} đầu việc đang vướng (BLOCKED).`);
  }

  return {
    score,
    reviewScore,
    workItemsWeightedScore,
    totalWorkItems: empWorks.length,
    doneWorkItems,
    blockedWorkItems,
    notes,
  };
}

function resolveGrade(totalScore: number): 'A+' | 'A' | 'B+' | 'B' | 'C' {
  if (totalScore >= 93) return 'A+';
  if (totalScore >= 85) return 'A';
  if (totalScore >= 78) return 'B+';
  if (totalScore >= 70) return 'B';
  return 'C';
}

/** Evaluate 6-month salary review eligibility, composite score and raise recommendation. */
export function evaluateSalaryReview6m(input: SalaryReview6mInput): SalaryReview6mEvaluation {
  const {
    employee,
    position,
    monthlyAttendances,
    dailyAttendances = [],
    onboardingRecord = null,
    workItems = [],
    performanceReviews = [],
    referenceDateIso = '2026-11-29',
  } = input;

  const attendance = computeAttendanceDisciplineScore({
    employee,
    monthlyAttendances,
    dailyAttendances,
  });
  const onboarding = computeOnboardingIntegrationScore({
    employee,
    onboardingRecord,
    performanceReviews,
  });
  const kpi = computeKpiWorkScore({ employee, workItems, performanceReviews });

  const weights =
    onboarding.applicable && onboarding.score !== null
      ? { kpi: 0.55, attendance: 0.3, onboarding: 0.15 }
      : { kpi: 0.65, attendance: 0.35, onboarding: 0 };

  const totalScore = clampScore(
    kpi.score * weights.kpi +
      attendance.score * weights.attendance +
      (onboarding.score ?? 0) * weights.onboarding
  );
  const grade = resolveGrade(totalScore);

  const officialDate = employee.official_date ?? (employee.employment_status !== 'PROBATION' ? employee.join_date : null);
  const nextReviewDate =
    employee.next_review_date ??
    (officialDate ? computeNextReviewDate(officialDate, HRM_CONFIG.SALARY_REVIEW_INTERVAL_MONTHS) : null);
  const isSixMonthEligible =
    employee.employment_status !== 'PROBATION' &&
    Boolean(nextReviewDate && referenceDateIso >= nextReviewDate);

  const band = position
    ? {
        salary_band_min_vnd: position.salary_band_min_vnd,
        salary_band_max_vnd: position.salary_band_max_vnd,
        grade_steps: position.grade_steps,
      }
    : {
        salary_band_min_vnd: Math.round(employee.base_salary_vnd * 0.8),
        salary_band_max_vnd: Math.round(employee.base_salary_vnd * 1.25),
      };

  const currentStep = employee.grade_step ?? resolveGradeStepForSalary(employee.base_salary_vnd, band);
  const steps = resolvePositionGradeSteps(band);
  const currentStepIdx = steps.findIndex((s) => s.step === currentStep);
  const nextStepObj = currentStepIdx >= 0 && currentStepIdx + 1 < steps.length ? steps[currentStepIdx + 1] : null;
  const compaRatio = computeCompaRatio(employee.base_salary_vnd, band);
  const rangePenetration = computeRangePenetration(employee.base_salary_vnd, band);
  const isNearCeiling = isNearSalaryBandCeiling(employee.base_salary_vnd, band);

  let decision: SalaryReview6mDecision;
  let decisionLabel: string;
  let proposedStep: SalaryGradeStepCode | null = null;
  let proposedSalaryVnd: number | null = null;
  let raisePercent: number | null = null;
  let summaryReason: string;

  if (employee.employment_status === 'PROBATION') {
    decision = 'WAIT_PROBATION';
    decisionLabel = 'Chờ hết thử việc';
    summaryReason = 'Nhân sự đang thử việc; cần hoàn tất đánh giá thử việc sang chính thức trước khi tính mốc 6 tháng.';
  } else if (!isSixMonthEligible) {
    decision = 'NOT_DUE_YET';
    decisionLabel = 'Chưa đến mốc 6 tháng';
    summaryReason = `Ngày xét nâng lương tiếp theo là ${nextReviewDate ?? 'chưa xác định'} (sau ${referenceDateIso}).`;
  } else if (totalScore < 70) {
    decision = 'PIP_REVIEW';
    decisionLabel = 'Giữ lương & Lập PIP';
    summaryReason = `Điểm tổng hợp ${totalScore}/100 (< 70) — chưa đạt chuẩn nâng bậc, cần kế hoạch cải thiện hiệu suất (PIP).`;
  } else if (totalScore < 85 || attendance.score < 70) {
    decision = 'HOLD_SALARY';
    decisionLabel = 'Giữ nguyên bậc lương';
    summaryReason =
      totalScore >= 85 && attendance.score < 70
        ? `KPI đạt tổng ${totalScore}/100 nhưng điểm Chấm công & Kỷ luật ${attendance.score}/100 (< 70) nên tạm giữ bậc lương.`
        : `Điểm tổng hợp ${totalScore}/100 (70–84): hoàn thành yêu cầu nhưng chưa đạt ngưỡng nâng bậc >= 85.`;
  } else if (isNearCeiling || currentStep === 'S4' || !nextStepObj) {
    decision = 'BONUS_OR_PROMOTION';
    decisionLabel = 'Sát trần — Xét thưởng / Thăng chức';
    summaryReason = `Đạt ${totalScore}/100 (${grade}) nhưng lương đang ở bậc ${currentStep} (Range Penetration ${Math.round(rangePenetration * 100)}%), nên thưởng KPI hoặc xét thăng chức thay vì tăng vượt trần.`;
  } else {
    decision = 'RECOMMEND_RAISE';
    decisionLabel = `Đề xuất nâng ${currentStep} → ${nextStepObj.step}`;
    proposedStep = nextStepObj.step;
    const targetCandidate = Math.min(
      band.salary_band_max_vnd,
      Math.max(nextStepObj.salary_vnd, Math.round((employee.base_salary_vnd * 1.08) / 100000) * 100000)
    );
    const bandCheck = validateSalaryInBand(targetCandidate, band);
    proposedSalaryVnd = bandCheck.valid ? targetCandidate : Math.min(band.salary_band_max_vnd, nextStepObj.salary_vnd);
    raisePercent =
      employee.base_salary_vnd > 0
        ? Math.round(((proposedSalaryVnd - employee.base_salary_vnd) / employee.base_salary_vnd) * 1000) / 10
        : null;
    summaryReason = `Đủ mốc 6 tháng (${nextReviewDate}), tổng điểm ${totalScore}/100 (${grade}): đề xuất nâng từ ${currentStep} lên ${proposedStep} (${raisePercent !== null ? `+${raisePercent}%` : 'trong dải'}).`;
  }

  const evidenceLines = [
    `Tổng hợp 6 tháng: ${totalScore}/100 (${grade}) — Trọng số KPI ${Math.round(weights.kpi * 100)}% / Chấm công ${Math.round(weights.attendance * 100)}% / Onboarding ${Math.round(weights.onboarding * 100)}%`,
    `KPI & Đầu việc: ${kpi.score}/100 (${kpi.notes[0] ?? 'Đạt'})`,
    `Chấm công & Kỷ luật: ${attendance.score}/100 (${attendance.notes[0] ?? ''})`,
    onboarding.applicable
      ? `Onboarding/Thử việc: ${onboarding.score}/100 (${onboarding.notes.join(' ')})`
      : 'Onboarding: Đã qua giai đoạn hội nhập (áp dụng trọng số 65/35)',
    `Dải lương: Bậc ${currentStep} · Compa-Ratio ${compaRatio.toFixed(2)} · Range Penetration ${Math.round(rangePenetration * 100)}%`,
  ];

  return {
    employeeId: employee.id,
    employeeCode: employee.employee_code,
    fullName: employee.full_name,
    departmentName: employee.department_name,
    positionName: employee.position_name,
    officialDate,
    nextReviewDate,
    isSixMonthEligible,
    weights,
    attendance,
    onboarding,
    kpi,
    totalScore,
    grade,
    currentStep,
    proposedStep,
    currentSalaryVnd: employee.base_salary_vnd,
    proposedSalaryVnd,
    raisePercent,
    compaRatio,
    rangePenetration,
    isNearCeiling,
    decision,
    decisionLabel,
    summaryReason,
    evidenceLines,
  };
}
