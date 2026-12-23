// What the question before deleting a screen says of its dashboards (specs/007, FR-037): those
// that show only this screen are offered to go with it, never checked; the others are named
// and kept.
import { dashboardsOf, removableDashboards, type DashboardRef } from '@zellige/shared/dashboards';
import type { Say } from '@zellige/shared/strings';

export function dashboardQuestion(
  say: Say,
  dashboards: DashboardRef[] | undefined,
  screenId: string,
  list: (names: string[]) => string,
) {
  const all = dashboards ?? [];
  const removable = removableDashboards(all, screenId);
  const kept = dashboardsOf(all, screenId).filter((one) => removable.indexOf(one) < 0);
  const names = (some: DashboardRef[]) => list(some.map((one) => one.title));
  return {
    ids: removable.map((one) => one.id),
    option:
      removable.length === 0
        ? undefined
        : say(
            removable.length === 1 ? 'editor_delete_dashboard_one' : 'editor_delete_dashboard_many',
            { names: names(removable) },
          ),
    lines:
      kept.length === 0
        ? []
        : [
            say(
              kept.length === 1
                ? 'editor_delete_dashboard_kept_one'
                : 'editor_delete_dashboard_kept_many',
              { names: names(kept) },
            ),
          ],
  };
}
