// ماشین وضعیت پروژه: انتقال نامعتبر رد میشود و قابل ثبت است.
export const STATES = {
  DRAFT: 'DRAFT', PLANNING: 'PLANNING', GENERATING: 'GENERATING', GENERATED: 'GENERATED',
  VALIDATING: 'VALIDATING', TESTING: 'TESTING', PREVIEW_READY: 'PREVIEW_READY',
  PACKAGING: 'PACKAGING', READY: 'READY', PUBLISHED: 'PUBLISHED',
  FAILED: 'FAILED', BLOCKED: 'BLOCKED', CANCELLED: 'CANCELLED', NEEDS_APPROVAL: 'NEEDS_APPROVAL',
};

const MAIN = ['DRAFT', 'PLANNING', 'GENERATING', 'GENERATED', 'VALIDATING', 'TESTING', 'PREVIEW_READY', 'PACKAGING', 'READY', 'PUBLISHED'];

const EDGES = new Map([
  ['DRAFT', ['PLANNING', 'BLOCKED', 'CANCELLED']],
  ['PLANNING', ['NEEDS_APPROVAL', 'GENERATING', 'DRAFT', 'BLOCKED', 'CANCELLED']],
  ['NEEDS_APPROVAL', ['GENERATING', 'PLANNING', 'CANCELLED']],
  ['GENERATING', ['GENERATED', 'FAILED', 'BLOCKED', 'CANCELLED']],
  ['GENERATED', ['VALIDATING', 'TESTING', 'PREVIEW_READY', 'FAILED', 'BLOCKED', 'CANCELLED']],
  ['VALIDATING', ['TESTING', 'GENERATED', 'FAILED', 'BLOCKED']],
  ['TESTING', ['PREVIEW_READY', 'GENERATED', 'FAILED', 'BLOCKED']],
  ['PREVIEW_READY', ['PACKAGING', 'TESTING', 'FAILED', 'BLOCKED']],
  ['PACKAGING', ['READY', 'FAILED', 'BLOCKED']],
  ['READY', ['PUBLISHED', 'TESTING', 'PACKAGING', 'FAILED']],
  ['PUBLISHED', ['READY']],
  ['FAILED', ['GENERATED', 'TESTING', 'DRAFT', 'PLANNING', 'BLOCKED']],
  ['BLOCKED', ['DRAFT', 'PLANNING', 'GENERATED', 'FAILED']],
  ['CANCELLED', ['DRAFT', 'PLANNING']],
]);

export function isState(s) { return Object.values(STATES).includes(s); }
export function canTransition(from, to) {
  if (!isState(from) || !isState(to)) return false;
  if (from === to) return true;
  return (EDGES.get(from) || []).includes(to);
}
export function assertTransition(from, to) {
  if (!canTransition(from, to)) throw new Error(`انتقال وضعیت نامعتبر: ${from} → ${to}`);
  return true;
}
export function mainPath() { return [...MAIN]; }
export function isTerminal(s) { return s === STATES.PUBLISHED || s === STATES.CANCELLED; }
