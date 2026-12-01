'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  evaluateSalaryReview6m,
  type SalaryReview6mDecision,
  type SalaryReview6mEvaluation,
} from '@/lib/hrm/salary-review-6m';
import type {
  DailyAttendanceRecord,
  Employee,
  MonthlyAttendanceSummary,
  OnboardingRecord,
  PerformanceReview,
  Position,
  RoleCode,
  WorkItem,
} from '@/mock/types';

export interface SalaryReview6mPanelProps {
  role: RoleCode;
  actorEmployee: Employee | null;
  employees: Employee[];
  positions: Position[];
  monthlyAttendances: MonthlyAttendanceSummary[];
  dailyAttendances: DailyAttendanceRecord[];
  onboardingRecords: OnboardingRecord[];
  workItems: WorkItem[];
  performanceReviews: PerformanceReview[];
  canManageCareerDecisions: boolean;
  onApplyProposal: (proposal: {
    employee: Employee;
    defaultChangeType: 'SALARY_ADJUSTMENT' | 'PROMOTION';
    suggestedSalaryVnd?: number;
    customReason: string;
  }) => void;
}

const DECISION_BADGE: Record<SalaryReview6mDecision, BadgeVariant> = {
  RECOMMEND_RAISE: 'success',
  BONUS_OR_PROMOTION: 'teal',
  HOLD_SALARY: 'secondary',
  PIP_REVIEW: 'warning',
  NOT_DUE_YET: 'secondary',
  WAIT_PROBATION: 'warning',
};

function formatVndSafe(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

export function SalaryReview6mPanel({
  role,
  actorEmployee,
  employees,
  positions,
  monthlyAttendances,
  dailyAttendances,
  onboardingRecords,
  workItems,
  performanceReviews,
  canManageCareerDecisions,
  onApplyProposal,
}: SalaryReview6mPanelProps) {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | SalaryReview6mDecision>('ALL');

  const positionMap = useMemo(() => {
    const map = new Map<string, Position>();
    for (const pos of positions) map.set(pos.id, pos);
    return map;
  }, [positions]);

  const onboardingByEmp = useMemo(() => {
    const map = new Map<string, OnboardingRecord>();
    for (const rec of onboardingRecords) {
      map.set(rec.employee_id, rec);
      map.set(rec.employee_code, rec);
    }
    return map;
  }, [onboardingRecords]);

  const evaluations = useMemo<Array<{ emp: Employee; evalData: SalaryReview6mEvaluation }>>(() => {
    const orderRank: Record<SalaryReview6mDecision, number> = {
      RECOMMEND_RAISE: 1,
      BONUS_OR_PROMOTION: 2,
      PIP_REVIEW: 3,
      HOLD_SALARY: 4,
      WAIT_PROBATION: 5,
      NOT_DUE_YET: 6,
    };

    return employees
      .filter((emp) => emp.employment_status !== 'RESIGNED')
      .map((emp) => ({
        emp,
        evalData: evaluateSalaryReview6m({
          employee: emp,
          position: positionMap.get(emp.position_id) ?? null,
          monthlyAttendances,
          dailyAttendances,
          onboardingRecord:
            onboardingByEmp.get(emp.id) ?? onboardingByEmp.get(emp.employee_code) ?? null,
          workItems,
          performanceReviews,
        }),
      }))
      .sort((a, b) => {
        const rankDiff = orderRank[a.evalData.decision] - orderRank[b.evalData.decision];
        if (rankDiff !== 0) return rankDiff;
        return b.evalData.totalScore - a.evalData.totalScore;
      });
  }, [
    employees,
    positionMap,
    monthlyAttendances,
    dailyAttendances,
    onboardingByEmp,
    workItems,
    performanceReviews,
  ]);

  const summary = useMemo(() => {
    let eligible = 0;
    let raiseCount = 0;
    let promoOrBonusCount = 0;
    let holdOrPipCount = 0;
    for (const { evalData } of evaluations) {
      if (evalData.isSixMonthEligible) eligible += 1;
      if (evalData.decision === 'RECOMMEND_RAISE') raiseCount += 1;
      else if (evalData.decision === 'BONUS_OR_PROMOTION') promoOrBonusCount += 1;
      else if (evalData.decision === 'HOLD_SALARY' || evalData.decision === 'PIP_REVIEW') {
        holdOrPipCount += 1;
      }
    }
    return { eligible, raiseCount, promoOrBonusCount, holdOrPipCount };
  }, [evaluations]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return evaluations.filter(({ evalData }) => {
      if (decisionFilter !== 'ALL' && evalData.decision !== decisionFilter) return false;
      if (!q) return true;
      return (
        evalData.fullName.toLowerCase().includes(q) ||
        evalData.employeeCode.toLowerCase().includes(q) ||
        evalData.departmentName.toLowerCase().includes(q) ||
        evalData.positionName.toLowerCase().includes(q)
      );
    });
  }, [evaluations, searchTerm, decisionFilter]);

  const canSeeSalaryFor = (empId: string): boolean =>
    role === 'SUPER_ADMIN' ||
    role === 'DIRECTOR' ||
    role === 'HR_MANAGER' ||
    Boolean(actorEmployee && actorEmployee.id === empId);

  return (
    <div className="space-y-[1rem]">
      <div className="grid grid-cols-2 gap-[0.75rem] lg:grid-cols-4">
        <Card className="border-[1px] border-[#C6D9D3] bg-[#FCFEFD] dark:border-zinc-800 dark:bg-zinc-900/70">
          <CardContent className="flex items-center justify-between p-[0.875rem]">
            <div>
              <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-400">Đủ mốc 6 tháng</p>
              <p className="font-mono text-[1.25rem] font-bold tabular-nums text-[#11221E] dark:text-zinc-100">
                {summary.eligible}/{evaluations.length}
              </p>
            </div>
            <CalendarClock className="h-[1.25rem] w-[1.25rem] text-[#0F766E] dark:text-teal-400" />
          </CardContent>
        </Card>

        <Card className="border-[1px] border-[#C6D9D3] bg-[#FCFEFD] dark:border-zinc-800 dark:bg-zinc-900/70">
          <CardContent className="flex items-center justify-between p-[0.875rem]">
            <div>
              <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-400">Đề xuất nâng bậc</p>
              <p className="font-mono text-[1.25rem] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {summary.raiseCount}
              </p>
            </div>
            <TrendingUp className="h-[1.25rem] w-[1.25rem] text-emerald-600 dark:text-emerald-400" />
          </CardContent>
        </Card>

        <Card className="border-[1px] border-[#C6D9D3] bg-[#FCFEFD] dark:border-zinc-800 dark:bg-zinc-900/70">
          <CardContent className="flex items-center justify-between p-[0.875rem]">
            <div>
              <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-400">Sát trần · Thưởng/Thăng chức</p>
              <p className="font-mono text-[1.25rem] font-bold tabular-nums text-[#0F766E] dark:text-teal-400">
                {summary.promoOrBonusCount}
              </p>
            </div>
            <Award className="h-[1.25rem] w-[1.25rem] text-[#0F766E] dark:text-teal-400" />
          </CardContent>
        </Card>

        <Card className="border-[1px] border-[#C6D9D3] bg-[#FCFEFD] dark:border-zinc-800 dark:bg-zinc-900/70">
          <CardContent className="flex items-center justify-between p-[0.875rem]">
            <div>
              <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-400">Giữ lương · Cần PIP</p>
              <p className="font-mono text-[1.25rem] font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {summary.holdOrPipCount}
              </p>
            </div>
            <ShieldAlert className="h-[1.25rem] w-[1.25rem] text-amber-600 dark:text-amber-400" />
          </CardContent>
        </Card>
      </div>

      <Card className="border-[1px] border-[#C6D9D3] bg-[#FCFEFD] dark:border-zinc-800 dark:bg-zinc-900/70">
        <CardHeader className="flex flex-col gap-[0.75rem] border-b-[1px] border-[#E1ECE8] pb-[0.875rem] md:flex-row md:items-center md:justify-between dark:border-zinc-800">
          <div>
            <CardTitle className="flex items-center gap-[0.5rem] text-[1rem] font-semibold text-[#11221E] dark:text-zinc-100">
              <ClipboardCheck className="h-[1.125rem] w-[1.125rem] text-[#0F766E] dark:text-teal-400" />
              <span>Phiếu Thẩm Định Nâng Lương 6 Tháng (Chấm công + Onboarding + KPI)</span>
            </CardTitle>
            <CardDescription className="text-[0.8125rem] text-[#415A54] dark:text-zinc-400">
              Trọng số chuẩn 55% KPI &amp; Đầu việc + 30% Chấm công &amp; Kỷ luật + 15% Onboarding (nhân sự cũ tự quy đổi 65% KPI + 35% Chấm công).
            </CardDescription>
          </div>
          <div className="flex w-[100%] flex-col gap-[0.5rem] sm:flex-row md:w-[48%]">
            <div className="relative w-[100%]">
              <Search className="pointer-events-none absolute left-[0.625rem] top-[50%] h-[0.875rem] w-[0.875rem] -translate-y-[50%] text-[#5C7871]" />
              <Input
                id="salary-review-6m-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm tên, mã NV, phòng ban..."
                className="pl-[2rem] text-[0.8125rem]"
              />
            </div>
            <select
              id="salary-review-6m-filter"
              value={decisionFilter}
              onChange={(e) => setDecisionFilter(e.target.value as 'ALL' | SalaryReview6mDecision)}
              className="rounded-lg border-[1px] border-[#C6D9D3] bg-[#FFFFFF] px-[0.625rem] py-[0.375rem] text-[0.8125rem] text-[#11221E] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="ALL">Tất cả kết quả ({evaluations.length})</option>
              <option value="RECOMMEND_RAISE">Đề xuất nâng bậc ({summary.raiseCount})</option>
              <option value="BONUS_OR_PROMOTION">Sát trần · Thưởng/Thăng chức ({summary.promoOrBonusCount})</option>
              <option value="HOLD_SALARY">Giữ nguyên bậc lương</option>
              <option value="PIP_REVIEW">Cần lập PIP</option>
              <option value="WAIT_PROBATION">Chờ hết thử việc</option>
              <option value="NOT_DUE_YET">Chưa đến mốc 6 tháng</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="space-y-[0.75rem] p-[1rem]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-[0.5rem] rounded-xl border-[1px] border-dashed border-[#C6D9D3] py-[1.75rem] text-center dark:border-zinc-800">
              <CheckCircle2 className="h-[1.5rem] w-[1.5rem] text-[#0F766E] dark:text-teal-400" />
              <p className="text-[0.875rem] text-[#415A54] dark:text-zinc-400">
                Không có nhân sự nào khớp bộ lọc thẩm định 6 tháng.
              </p>
            </div>
          ) : (
            filtered.map(({ emp, evalData }) => {
              const showSalary = canSeeSalaryFor(emp.id);
              const isActionable =
                canManageCareerDecisions &&
                (evalData.decision === 'RECOMMEND_RAISE' ||
                  evalData.decision === 'BONUS_OR_PROMOTION');
              return (
                <div
                  key={emp.id}
                  className="flex flex-col gap-[0.75rem] rounded-xl border-[1px] border-[#D5E3DF] bg-[#F7FBF9] p-[0.875rem] dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex flex-col gap-[0.5rem] sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-[0.25rem]">
                      <div className="flex flex-wrap items-center gap-[0.5rem]">
                        <span className="text-[0.9375rem] font-semibold text-[#11221E] dark:text-zinc-100">
                          {evalData.fullName}
                        </span>
                        <span className="font-mono text-[0.75rem] text-[#415A54] dark:text-zinc-400">
                          {evalData.employeeCode}
                        </span>
                        <Badge variant={DECISION_BADGE[evalData.decision]} className="text-[0.75rem]">
                          {evalData.decisionLabel}
                        </Badge>
                        <Badge variant="outline" className="font-mono text-[0.75rem]">
                          {evalData.totalScore}/100 ({evalData.grade})
                        </Badge>
                      </div>
                      <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-400">
                        {evalData.positionName} · {evalData.departmentName} · Mốc review: {evalData.nextReviewDate ?? 'Chưa có'}
                      </p>
                    </div>

                    {isActionable && (
                      <Button
                        size="sm"
                        variant={evalData.decision === 'RECOMMEND_RAISE' ? 'primary' : 'outline'}
                        onClick={() =>
                          onApplyProposal({
                            employee: emp,
                            defaultChangeType:
                              evalData.decision === 'BONUS_OR_PROMOTION'
                                ? 'PROMOTION'
                                : 'SALARY_ADJUSTMENT',
                            suggestedSalaryVnd: evalData.proposedSalaryVnd ?? undefined,
                            customReason: `${evalData.summaryReason} | ${evalData.evidenceLines.join(' · ')}`,
                          })
                        }
                        className="shrink-0 text-[0.75rem]"
                      >
                        {evalData.decision === 'RECOMMEND_RAISE'
                          ? 'Lập QĐ nâng bậc'
                          : 'Xét thăng chức'}
                        <ArrowUpRight className="ml-[0.25rem] h-[0.875rem] w-[0.875rem]" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-[0.5rem] sm:grid-cols-3">
                    <div className="rounded-lg border-[1px] border-[#E1ECE8] bg-[#FFFFFF] p-[0.625rem] dark:border-zinc-800 dark:bg-zinc-900/70">
                      <p className="text-[0.75rem] font-medium text-[#415A54] dark:text-zinc-400">
                        KPI &amp; Đầu việc ({Math.round(evalData.weights.kpi * 100)}%)
                      </p>
                      <p className="font-mono text-[0.9375rem] font-bold text-[#11221E] dark:text-zinc-100">
                        {evalData.kpi.score}/100
                      </p>
                      <p className="mt-[0.125rem] text-[0.75rem] text-[#5C7871] dark:text-zinc-400">
                        {evalData.kpi.notes[0]}
                      </p>
                    </div>

                    <div className="rounded-lg border-[1px] border-[#E1ECE8] bg-[#FFFFFF] p-[0.625rem] dark:border-zinc-800 dark:bg-zinc-900/70">
                      <p className="text-[0.75rem] font-medium text-[#415A54] dark:text-zinc-400">
                        Chấm công &amp; Kỷ luật ({Math.round(evalData.weights.attendance * 100)}%)
                      </p>
                      <p className="font-mono text-[0.9375rem] font-bold text-[#11221E] dark:text-zinc-100">
                        {evalData.attendance.score}/100
                      </p>
                      <p className="mt-[0.125rem] text-[0.75rem] text-[#5C7871] dark:text-zinc-400">
                        {evalData.attendance.notes[0]}
                      </p>
                    </div>

                    <div className="rounded-lg border-[1px] border-[#E1ECE8] bg-[#FFFFFF] p-[0.625rem] dark:border-zinc-800 dark:bg-zinc-900/70">
                      <p className="text-[0.75rem] font-medium text-[#415A54] dark:text-zinc-400">
                        Onboarding ({Math.round(evalData.weights.onboarding * 100)}%) · Dải lương
                      </p>
                      <p className="font-mono text-[0.9375rem] font-bold text-[#11221E] dark:text-zinc-100">
                        {evalData.onboarding.applicable ? `${evalData.onboarding.score}/100` : 'Quy đổi 65/35'} · Bậc {evalData.currentStep}
                      </p>
                      <p className="mt-[0.125rem] text-[0.75rem] text-[#5C7871] dark:text-zinc-400">
                        Compa {evalData.compaRatio.toFixed(2)} · Penetration {Math.round(evalData.rangePenetration * 100)}%
                        {showSalary
                          ? ` · ${formatVndSafe(evalData.currentSalaryVnd)}${evalData.proposedSalaryVnd ? ` → ${formatVndSafe(evalData.proposedSalaryVnd)}` : ''}`
                          : ' · Lương ẩn theo phân quyền'}
                      </p>
                    </div>
                  </div>

                  <p className="text-[0.75rem] text-[#415A54] dark:text-zinc-300">
                    <strong className="text-[#11221E] dark:text-zinc-100">Kết luận:</strong>{' '}
                    {evalData.summaryReason}
                  </p>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
