export const DASHBOARD_PREVIEW_LIMIT = 5;
export function dashboardPreview<T>(rows: T[], full = false) {
  return full ? rows : rows.slice(0, DASHBOARD_PREVIEW_LIMIT);
}
