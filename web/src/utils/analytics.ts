import { BRAND } from '../brand';
import type { AdminDauResponse } from '../types';

const VISITOR_ID_KEY = 'jy_analytics_vid_v1';
const LAST_PING_KEY = 'jy_analytics_last_ping_v1';

interface LastPingRecord {
  day: string;
  courseId: string;
  loggedIn: boolean;
}

function getCstToday(): string {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY)?.trim();
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return '';
  }
}

let inFlightKey = '';

/**
 * 轻量无采样日活上报（按北京时间自然日节流，每天首次访问、切换板块或登录后上报一次）。
 * 不采集任何敏感个人信息，纯静态/离线环境静默降级。
 */
export async function reportDailyActive(courseId: string, loggedIn: boolean): Promise<void> {
  if (typeof window === 'undefined') return;
  const day = getCstToday();
  const normalizedCourse = courseId.trim();
  const reqKey = `${day}|${normalizedCourse}|${loggedIn ? '1' : '0'}`;

  try {
    const raw = localStorage.getItem(LAST_PING_KEY);
    if (raw) {
      const prev = JSON.parse(raw) as Partial<LastPingRecord>;
      if (
        prev.day === day &&
        prev.courseId === normalizedCourse &&
        Boolean(prev.loggedIn) === loggedIn
      ) {
        return;
      }
    }
  } catch {
    // ignore corrupted storage
  }

  if (inFlightKey === reqKey) return;
  inFlightKey = reqKey;

  try {
    const clientId = getOrCreateVisitorId();
    const res = await fetch(`${BRAND.analyticsApiUrl}/ping`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, courseId: normalizedCourse }),
      keepalive: true,
    });
    if (res.ok) {
      try {
        const record: LastPingRecord = { day, courseId: normalizedCourse, loggedIn };
        localStorage.setItem(LAST_PING_KEY, JSON.stringify(record));
      } catch {
        // ignore quota errors
      }
    }
  } catch {
    // 离线或静态部署模式静默忽略
  } finally {
    if (inFlightKey === reqKey) {
      inFlightKey = '';
    }
  }
}

export async function fetchAdminDauStats(
  token: string,
  days = 30
): Promise<
  | { ok: true; data: AdminDauResponse }
  | { ok: false; status: number; error: string }
> {
  try {
    const res = await fetch(`/api/admin/analytics/dau?days=${encodeURIComponent(String(days))}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const body = (await res.json().catch(() => ({}))) as Partial<AdminDauResponse> & {
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: body.error || `请求失败（HTTP ${res.status}）`,
      };
    }
    return {
      ok: true,
      data: body as AdminDauResponse,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: '无法连接统计接口，请检查网络或确认当前已部署全栈 Worker。',
    };
  }
}
