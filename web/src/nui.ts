// FiveM NUI helpers. In a real game session, window.GetParentResourceName()
// is injected by FiveM. In the browser dev preview, we fall back to the
// resource name so the harness can be tested out-of-game.

export const resourceName = (): string => {
  // GetParentResourceName is injected by CEF in-game; absent in the browser.
  return (window as any).GetParentResourceName?.() ?? 'nexdev_bossmenu';
};

export async function fetchNui<T = unknown>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  try {
    const res = await fetch(`https://${resourceName()}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(data),
    });
    return (await res.json()) as T;
  } catch {
    return {} as T;
  }
}

export type Employee = {
  identifier: string;
  name: string;
  grade: number;
  grade_name: string;
  grade_label: string;
  online: boolean;
};

export type Grade = {
  grade: number;
  name: string;
  label: string;
  salary: number;
  isboss: boolean;
};

export type Candidate = {
  source: number;
  identifier: string;
  name: string;
  job: string;
};

export type BossData = {
  balance: number;
  employees: Employee[];
  grades: Grade[];
  options: { balance?: boolean; withdraw?: boolean; deposit?: boolean; employees?: boolean; hire?: boolean };
  maxTx: number;
};

export type JobOption = { name: string; label: string };
export type LocationRow = {
  id: number;
  job: string;
  label?: string;
  icon?: string;
  x: number;
  y: number;
  z: number;
  distance?: number;
};

export type AdminData = {
  jobs: JobOption[];
  locations: LocationRow[];
};

export type NuiMessage =
  | { action: 'show'; data: ({ view: 'boss'; title: string; job: string; icon?: string } | { view: 'admin'; title: string }) & { accent?: string; locale?: unknown } }
  | { action: 'hide'; data: Record<string, never> }
  | { action: 'boss:data'; data: BossData }
  | { action: 'admin:data'; data: AdminData };

export function onNuiMessage(handler: (msg: NuiMessage) => void): () => void {
  const listener = (event: MessageEvent) => {
    const msg = event.data as NuiMessage;
    if (!msg || typeof msg.action !== 'string') return;
    handler(msg);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
