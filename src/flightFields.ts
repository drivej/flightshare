export function fmtScheduled(s: string | undefined | null): string {
  if (!s) return '—';
  if (s.includes(',')) return s.split(',')[0]; // "18:30, Mar 18" → "18:30"
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

const STATUS_COLORS: Record<string, string> = {
  'on time': '#22c55e',
  scheduled: '#3b82f6',
  delayed: '#f59e0b',
  cancelled: '#ef4444',
  landed: '#8b5cf6',
  arrived: '#8b5cf6'
};

export function extractFlightFields(data: any, airline: string) {
  const f = data?.flight ?? {};
  const dep = f.departure ?? {};
  const arr = f.arrival ?? {};

  const fromCode = dep.airportCode ?? '—';
  const toCode = arr.airportCode ?? '—';
  const fromCity = dep.airportCity ?? dep.airport ?? fromCode;
  const toCity = arr.airportCity ?? arr.airport ?? toCode;
  // const depTime     = fmtScheduled(dep.estimatedTime ?? dep.scheduledTime);
  // const arrTime     = fmtScheduled(arr.estimatedTime ?? arr.scheduledTime);
  const depTime = dep.estimatedTime ?? dep.scheduledTime;
  const arrTime = arr.estimatedTime ?? arr.scheduledTime;
  const status = (f.status ?? 'Scheduled') as string;
  const airlineName = (f.titles?.main ?? '').split('(')[0].trim() || airline;
  const aircraft = f.aircraft?.name ?? '';
  const duration = (f.duration ?? '').toString().trim();
  const depTerminal = dep.terminal ? `Terminal ${dep.terminal}` : '';
  const arrTerminal = arr.terminal ? `Terminal ${arr.terminal}` : '';
  const depGate = dep.gate ? `Gate ${dep.gate}` : '';
  const arrGate = arr.gate ? `Gate ${arr.gate}` : '';
  const statusColor = STATUS_COLORS[status.toLowerCase()] ?? '#3b82f6';

  return { fromCode, toCode, fromCity, toCity, depTime, arrTime, status, airlineName, aircraft, duration, depTerminal, arrTerminal, depGate, arrGate, statusColor };
}
