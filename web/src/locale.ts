// ---------------------------------------------------------------------------
// UI localization. The Lua side sends the "ui" subtree of
// locales/<Config.Locale>.json inside every `show` NUI message; App.tsx feeds
// it to setLocale(). t(key, ...args) resolves dot-separated keys against that
// object, falling back to the embedded English defaults below (used in the
// browser dev preview and for any key missing from a translation), then to
// the key itself so nothing ever renders blank. `%s` / `%d` placeholders are
// substituted with the extra args in order — keep them in sync with en.json.
// Dependency-free on purpose; keep FALLBACK in sync with en.json → "ui".
// ---------------------------------------------------------------------------

type LocaleTree = { [key: string]: string | LocaleTree };

const FALLBACK: LocaleTree = {
  common: {
    refresh: 'Refresh',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    apply: 'Apply',
    working: 'Working…',
    online: 'Online',
    offline: 'Offline',
    select: 'Select…',
    no_options: 'No options.',
    close_esc: 'Close (Esc)',
    grade: 'Grade %s',
    boss: 'boss',
    max: 'Max',
  },
  boss: {
    subtitle: 'Society management',
    tabs: {
      overview: 'Overview',
      employees: 'Employees',
      hire: 'Hire',
    },
    balance: 'Society Balance',
    employees: 'Employees',
    max_tx: 'Max / Tx',
    withdraw: 'Withdraw',
    withdraw_hint: 'Society → your wallet · max %s per tx',
    deposit: 'Deposit',
    deposit_hint: 'Your wallet → the society account',
    no_employees_title: 'No employees',
    no_employees_body: 'Nobody is employed in this society yet.',
    select_employee: 'Select an employee to promote, demote, or fire them.',
    set_grade: 'Set Grade',
    no_change: 'No change',
    fire_employee: 'Fire Employee',
    fire_confirm_title: 'Fire %s?',
    fire_confirm_body: 'They will be set to unemployed. This cannot be undone from here.',
    fire: 'Fire',
    keep: 'Keep',
    hire_nearby: 'Players within hiring distance of you.',
    no_candidates_title: 'No nearby candidates',
    no_candidates_body: 'Have them stand next to you, then refresh.',
    hire: 'Hire',
    treasury: 'Treasury',
    salary: 'Salary',
    online_count: '%s online',
    search_employees: 'Search employees…',
    search_candidates: 'Search nearby players…',
    roster: 'Roster',
  },
  admin: {
    title: 'Boss Menu Admin',
    subtitle: 'Place & manage boss-menu access points',
    badge: 'Admin',
    place_title: 'Place at my position',
    place_desc: 'Drops a marker for the selected job here.',
    no_jobs: 'No jobs available',
    pick_job: 'Pick a job…',
    label_placeholder: 'Custom label (optional)',
    icon_placeholder: 'Icon URL (https://…)',
    host_icons: 'Host icons on FiveManage',
    place_here: 'Place Here',
    live_counts: 'Live counts',
    locations: 'Locations',
    eligible_jobs: 'Eligible jobs',
    existing: 'Existing Locations',
    filter_placeholder: 'Filter…',
    no_locations_title: 'No locations yet',
    no_locations_body: 'Place one above to get started.',
    no_matches_title: 'No matches',
    no_matches_body: 'Try a different filter.',
    distance_away: '%s m away',
    teleport: 'Teleport here',
    edit: 'Edit',
    close_editor: 'Close editor',
    delete_location: 'Delete location',
    delete_confirm_title: 'Delete location #%s?',
    delete_confirm_body: 'Job: %s\nCoords: %s',
    job: 'Job',
    label: 'Label',
    label_default_placeholder: '(default = job label)',
    icon_url: 'Icon URL',
    icon_clear_placeholder: 'https://…   (leave empty to clear)',
    move_coords: 'Move coords to my current position',
  },
};

let active: LocaleTree = {};

export function setLocale(tree: unknown): void {
  active = tree && typeof tree === 'object' && !Array.isArray(tree) ? (tree as LocaleTree) : {};
}

function lookup(tree: LocaleTree, key: string): string | undefined {
  let node: string | LocaleTree | undefined = tree;
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function t(key: string, ...args: Array<string | number>): string {
  const val = lookup(active, key) ?? lookup(FALLBACK, key);
  if (val === undefined) return key;
  if (args.length === 0) return val;
  let i = 0;
  return val.replace(/%[sd]/g, (m) => (i < args.length ? String(args[i++]) : m));
}
