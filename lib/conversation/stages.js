// وضعیتهای روشن مکالمه. یک نگاشت واحد بین step فنی و وضعیت قابل فهم کاربر.
export const STAGES = Object.freeze({
  EMPTY: 'EMPTY',
  DISCOVERY: 'DISCOVERY',
  CLARIFICATION: 'CLARIFICATION',
  PLAN_READY: 'PLAN_READY',
  AWAITING_APPROVAL: 'AWAITING_APPROVAL',
  BUILDING: 'BUILDING',
  TESTING: 'TESTING',
  PREVIEW_READY: 'PREVIEW_READY',
  REVISION: 'REVISION',
  FINAL_APPROVAL: 'FINAL_APPROVAL',
  PUBLISHING: 'PUBLISHING',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
});

const BY_STEP = {
  intake: STAGES.DISCOVERY,
  clarifying: STAGES.CLARIFICATION,
  needs_decision: STAGES.CLARIFICATION,
  awaiting_plan: STAGES.AWAITING_APPROVAL,
  building: STAGES.BUILDING,
  preview: STAGES.PREVIEW_READY,
  change: STAGES.REVISION,
  awaiting_final: STAGES.FINAL_APPROVAL,
  delivered: STAGES.DELIVERED,
  stopped: STAGES.FAILED,
};

export function stageFromStep(step, conv = {}) {
  const failed = (conv.buildSteps || []).some((s) => s.status === 'FAIL');
  if (failed && step !== 'delivered') return STAGES.FAILED;
  if (conv.github?.status === 'RUNNING' || conv.github?.status === 'PUSHING') return STAGES.PUBLISHING;
  return BY_STEP[step] || STAGES.DISCOVERY;
}
