"use client";

import { useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; currency: string };
type Report = { currency: string; revenue: number; receivables: number; expenses: number; netCash: number; overdueCount: number };
type Summary = { clients: number; projects: number; activeProjects: number; completedProjects: number; invoices: number; openInvoices: number; overdueInvoices: number };
type Activity = { id: string; action: string; actorEmail: string; targetType: string; createdAt: string };
type Overview = { summary: Summary; reports: Report[]; recentActivity: Activity[] };

const activityName: Record<string, string> = {
  WORKSPACE_CREATED: "تم إنشاء مساحة العمل",
  WORKSPACE_SETTINGS_UPDATED: "تم تحديث إعدادات المساحة",
  CLIENT_CREATED: "تمت إضافة عميل",
  CLIENT_UPDATED: "تم تعديل بيانات عميل",
  CLIENT_ARCHIVED: "تمت أرشفة عميل",
  PROJECT_CREATED: "تم إنشاء مشروع",
  PROJECT_UPDATED: "تم تحديث مشروع",
  INVOICE_CREATED: "تم إنشاء فاتورة",
  INVOICE_CANCELLED: "تم إلغاء فاتورة",
  PAYMENT_RECORDED: "تم تسجيل دفعة",
  EXPENSE_CREATED: "تم تسجيل مصروف",
  EXPENSE_UPDATED: "تم تعديل مصروف",
  INVITATION_CREATED: "تم إنشاء دعوة فريق",
  INVITATION_ACCEPTED: "تم قبول دعوة",
  MEMBER_ROLE_CHANGED: "تم تحديث صلاحية عضو",
  MEMBER_REMOVED: "تمت إزالة عضو",
  INVITATION_REVOKED: "تم إلغاء دعوة"
};

const money = (value: number, currency: string) =>
  value.toLocaleString("ar", { maximumFractionDigits: 2 }) + " " + currency;

export default function WorkspaceOverview() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWorkspaces = useCallback(async () => {
    try {
      const response = await fetch("/api/workspaces", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل مساحات العمل");
      const list: Workspace[] = data.workspaces ?? [];
      setWorkspaces(list);
      setWorkspaceId(current => list.some(item => item.id === current) ? current : list[0]?.id ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل مساحة العمل");
      setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!workspaceId) {
      setOverview(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/overview", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل ملخص الأعمال");
      setOverview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل ملخص الأعمال");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);
  useEffect(() => { void loadOverview(); }, [loadOverview]);

  const stats = overview?.summary;
  const cards = [
    { label: "العملاء النشطون", value: stats?.clients ?? 0, foot: "ملفات العملاء", icon: "01", tone: "blue" },
    { label: "المشروعات", value: stats?.projects ?? 0, foot: (stats?.activeProjects ?? 0) + " قيد التنفيذ", icon: "02", tone: "cyan" },
    { label: "الفواتير المفتوحة", value: stats?.openInvoices ?? 0, foot: (stats?.invoices ?? 0) + " إجمالي الفواتير", icon: "03", tone: "violet" },
    { label: "الفواتير المتأخرة", value: stats?.overdueInvoices ?? 0, foot: "تحتاج إلى متابعة", icon: "04", tone: "amber" }
  ];

  return (
    <section className="overview-panel" id="overview" dir="rtl">
      <div className="overview-heading">
        <div>
          <span className="workspace-eyebrow">BUSINESS OVERVIEW</span>
          <h2>نظرة عامة على أعمالك</h2>
          <p>مؤشرات فورية للعملاء والمشروعات والحركة المالية.</p>
        </div>
        <label className="overview-workspace-select">مساحة العمل
          <select value={workspaceId} onChange={e => setWorkspaceId(e.target.value)} disabled={!workspaces.length}>
            {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>

      {error && <p className="workspace-error" role="alert">{error}</p>}
      {loading ? <div className="overview-loading"><span className="overview-pulse" /> جارٍ تحديث المؤشرات…</div> :
        !workspaces.length ? <div className="overview-empty">أنشئ مساحة عملك الأولى من قسم العملاء والمشروعات بالأسفل لبدء عرض المؤشرات.</div> :
        <>
          <div className="overview-stats">
            {cards.map(card => (
              <article className={"overview-stat tone-" + card.tone} key={card.label}>
                <div className="overview-stat-top"><span>{card.label}</span><i>{card.icon}</i></div>
                <strong>{card.value.toLocaleString("ar")}</strong>
                <small>{card.foot}</small>
                <span className="overview-stat-glow" />
              </article>
            ))}
          </div>

          <div className="overview-bottom">
            <section className="overview-finance">
              <div className="overview-subheading">
                <div><span className="workspace-eyebrow">CASH FLOW SNAPSHOT</span><h3>ملخص الحركة المالية</h3></div>
                <small>حسب العملة دون تحويل بينها</small>
              </div>
              {!overview?.reports.length ? <p className="overview-empty">ستظهر المؤشرات المالية بعد تسجيل الفواتير أو المدفوعات أو المصروفات.</p> :
                overview.reports.map(report => {
                  const maximum = Math.max(report.revenue, report.expenses, 1);
                  return (
                    <div className="overview-currency" key={report.currency}>
                      <div className="overview-currency-head"><b>{report.currency}</b><strong>{money(report.netCash, report.currency)}</strong><small>صافي التدفق النقدي</small></div>
                      <div className="overview-bars">
                        <div><span>الإيرادات</span><div className="overview-bar-track"><i className="overview-bar-revenue" style={{ width: Math.max(3, report.revenue / maximum * 100) + "%" }} /></div><b>{money(report.revenue, report.currency)}</b></div>
                        <div><span>المصروفات</span><div className="overview-bar-track"><i className="overview-bar-expense" style={{ width: Math.max(report.expenses ? 3 : 0, report.expenses / maximum * 100) + "%" }} /></div><b>{money(report.expenses, report.currency)}</b></div>
                      </div>
                      <div className="overview-receivable">المبالغ المستحقة: <b>{money(report.receivables, report.currency)}</b> <span>· متأخرة: {report.overdueCount}</span></div>
                    </div>
                  );
                })}
            </section>

            <section className="overview-activity">
              <div className="overview-subheading"><div><span className="workspace-eyebrow">RECENT ACTIVITY</span><h3>آخر النشاطات</h3></div></div>
              {!overview?.recentActivity.length ? <p className="overview-empty">سيظهر سجل النشاط هنا عند إضافة سجلات جديدة.</p> :
                <ol>{overview.recentActivity.map(item => (
                  <li key={item.id}>
                    <i className="activity-dot" />
                    <div><b>{activityName[item.action] ?? item.action}</b><small>{item.actorEmail}</small><time>{new Date(item.createdAt).toLocaleString("ar")}</time></div>
                  </li>
                ))}</ol>}
            </section>
          </div>
        </>
      }
    </section>
  );
}
