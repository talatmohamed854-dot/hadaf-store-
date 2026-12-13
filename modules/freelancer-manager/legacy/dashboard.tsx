"use client";

import TeamManagement from "@/components/team-management";
import WorkspaceRecordsPanel from "@/components/workspace-records-panel";
import FinanceRecordsPanel from "@/components/finance-records-panel";
import WorkspaceSettingsPanel from "@/components/workspace-settings-panel";
import SubscriptionPanel from "@/components/subscription-panel";
import { useEffect, useState } from "react";
import SignOutButton from "@/components/sign-out-button";

type Section = "overview" | "clients" | "projects" | "invoices" | "payments" | "expenses" | "reports" | "assistant" | "settings" | "team" | "subscription";
const nav: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "نظرة عامة", icon: "⌂" },
  { id: "clients", label: "العملاء", icon: "♙" },
  { id: "projects", label: "المشروعات", icon: "▦" },
  { id: "invoices", label: "الفواتير", icon: "▤" },
  { id: "payments", label: "المدفوعات", icon: "↙" },
  { id: "expenses", label: "المصروفات", icon: "↗" },
  { id: "reports", label: "التقارير", icon: "▥" },
  { id: "assistant", label: "مساعد HADAF AI", icon: "✳" },
  { id: "settings", label: "الإعدادات", icon: "⚙" },
  { id: "subscription", label: "الاشتراك", icon: "◇" },
  { id: "team", label: "الفريق والصلاحيات", icon: "♧" }
];

type DashboardWorkspace = { id: string; name: string; role: "OWNER" | "ADMIN" | "MEMBER"; currency: string; timezone: string };
type OverviewData = {
  currency: string;
  revenue: number;
  receivables: number;
  expenses: number;
  netCash: number;
  overdueCount: number;
  activeProjects: number;
  invoiceCount: number;
  recentInvoices: { id: string; client: string; dueDate: string | null; total: number; paid: number; status: string }[];
};

const money = (amount: number, currencyCode: string) =>
  new Intl.NumberFormat("ar", { style: "currency", currency: currencyCode, maximumFractionDigits: 2 }).format(amount);
const dateLabel = (value: string | null) =>
  value ? new Intl.DateTimeFormat("ar", { year: "numeric", month: "short", day: "numeric" }).format(new Date(value)) : "غير محدد";

export default function Dashboard({
  workspaces,
  initialOverview
}: {
  workspaces: DashboardWorkspace[];
  initialOverview: OverviewData | null;
}) {
  const [section, setSection] = useState<Section>("overview");
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(workspaces[0]?.id ?? "");
  const [overview, setOverview] = useState<OverviewData | null>(initialOverview);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState("");
  const [showNotice, setShowNotice] = useState(true);
  const activeWorkspace = workspaces.find(workspace => workspace.id === activeWorkspaceId) ?? null;
  const canManageTeam = activeWorkspace?.role === "OWNER" || activeWorkspace?.role === "ADMIN";
  const visibleNav = nav.filter(item => item.id !== "team" || canManageTeam);
  const title = visibleNav.find((item) => item.id === section)?.label ?? "نظرة عامة";

  useEffect(() => {
    if (!activeWorkspaceId) {
      setOverview(null);
      return;
    }
    if (workspaces[0]?.id === activeWorkspaceId) {
      setOverview(initialOverview);
      setOverviewError("");
      return;
    }
    let cancelled = false;
    setOverviewLoading(true);
    setOverviewError("");
    fetch(`/api/workspaces/${encodeURIComponent(activeWorkspaceId)}/overview`, { cache: "no-store" })
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "تعذر تحميل ملخص مساحة العمل");
        return body.overview as OverviewData;
      })
      .then(data => { if (!cancelled) setOverview(data); })
      .catch(() => { if (!cancelled) { setOverview(null); setOverviewError("تعذر تحميل بيانات مساحة العمل. حدّث الصفحة وحاول مجدداً."); } })
      .finally(() => { if (!cancelled) setOverviewLoading(false); });
    return () => { cancelled = true; };
  }, [activeWorkspaceId, initialOverview, workspaces]);

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark">H</span><span><b>HADAF</b><small>BUSINESS MANAGER</small></span></a>
      <div className="workspace-switch"><span className="workspace-avatar">ح</span><span className="workspace-select-wrap"><select className="workspace-select" aria-label="اختيار مساحة العمل" value={activeWorkspaceId} onChange={event => { setActiveWorkspaceId(event.target.value); setSection("overview"); }} disabled={!workspaces.length}>{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select><small>{activeWorkspace ? roleLabel(activeWorkspace.role) : "لا توجد مساحة عمل"}</small></span><span className="chevron">⌄</span></div>
      <p className="nav-caption">القائمة الرئيسية</p>
      <nav aria-label="القائمة الرئيسية">{visibleNav.map((item) => <button key={item.id} onClick={() => setSection(item.id)} className={section === item.id ? "nav-item active" : "nav-item"}><span className="nav-icon">{item.icon}</span>{item.label}{item.id === "assistant" && <i className="new-tag">AI</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span>هل تحتاج إلى مساعدة؟</span><small>مركز المساعدة والإرشادات</small><button onClick={() => setSection("assistant")}>اسأل مساعد HADAF ←</button></div><div className="profile"><span className="profile-avatar">H</span><span><b>{activeWorkspace?.name ?? "مساحة العمل"}</b><small>{activeWorkspace ? roleLabel(activeWorkspace.role) : "لا توجد مساحة عمل"}</small></span><span className="more">•••</span></div></div>
    </aside>
    <section className="main-area">
      <header className="app-topbar"><div className="breadcrumbs">HADAF <span>/</span> {title}</div><div className="topbar-tools"><SignOutButton/><span className="demo-pill"><i/> بيانات فعلية</span></div></header>
      <div className="page-content">
        {showNotice && <div className="demo-notice"><span className="notice-icon">ⓘ</span><span><b>مصدر البيانات:</b> يعرض الملخص أرقام مساحة العمل المحددة من قاعدة البيانات، ويفصل العملات دون إجراء تحويل صرف.</span><button onClick={() => setShowNotice(false)} aria-label="إغلاق">×</button></div>}
        <div className="page-heading"><div><p className="eyebrow">{new Intl.DateTimeFormat("ar", { dateStyle: "full" }).format(new Date())}</p><h1>{section === "overview" ? "مرحباً بك في مساحة عملك" : title}</h1><p className="page-subtitle">{section === "overview" ? "إليك ملخصاً مباشراً لأداء أعمالك وما يستحق انتباهك." : "تابع ونظّم تفاصيل عملك من لوحة HADAF الموحدة."}</p></div><button className="primary-button" onClick={() => setSection(section === "overview" ? "projects" : "overview")}>{section === "overview" ? "+ مشروع جديد" : "العودة إلى الملخص"}</button></div>
        {section === "overview" && (overviewLoading ? <div className="panel info-panel"><p>جارٍ تحميل بيانات مساحة العمل…</p></div> : overviewError ? <div className="panel info-panel"><p>{overviewError}</p></div> : overview ? <Overview summary={overview} setSection={setSection}/> : <InfoPanel title="نظرة عامة" description="لا توجد مساحة عمل مرتبطة بهذا الحساب حتى الآن." items={["أنشئ مساحة عمل أو اطلب إضافتك إلى مساحة موجودة."]}/>)}
        {section === "clients" && (activeWorkspace ? <WorkspaceRecordsPanel workspaceId={activeWorkspace.id} mode="clients" currency={activeWorkspace.currency}/> : <InfoPanel title="العملاء" description="لا توجد مساحة عمل متاحة لهذا الحساب." items={["أنشئ مساحة عمل أو اطلب إضافتك إلى مساحة موجودة."]}/>)}
        {section === "projects" && (activeWorkspace ? <WorkspaceRecordsPanel workspaceId={activeWorkspace.id} mode="projects" currency={activeWorkspace.currency}/> : <InfoPanel title="المشروعات" description="لا توجد مساحة عمل متاحة لهذا الحساب." items={["أنشئ مساحة عمل أو اطلب إضافتك إلى مساحة موجودة."]}/>)}
        {section === "invoices" && (activeWorkspace ? <FinanceRecordsPanel workspaceId={activeWorkspace.id} mode="invoices" defaultCurrency={activeWorkspace.currency}/> : <InfoPanel title="الفواتير" description="لا توجد مساحة عمل." items={["اختر مساحة عمل أولاً."]}/>)}
        {section === "payments" && (activeWorkspace ? <FinanceRecordsPanel workspaceId={activeWorkspace.id} mode="payments" defaultCurrency={activeWorkspace.currency}/> : <InfoPanel title="المدفوعات" description="لا توجد مساحة عمل." items={["اختر مساحة عمل أولاً."]}/>)}
        {section === "expenses" && (activeWorkspace ? <FinanceRecordsPanel workspaceId={activeWorkspace.id} mode="expenses" defaultCurrency={activeWorkspace.currency}/> : <InfoPanel title="المصروفات" description="لا توجد مساحة عمل." items={["اختر مساحة عمل أولاً."]}/>)}
        {section === "reports" && (activeWorkspace ? <FinanceRecordsPanel workspaceId={activeWorkspace.id} mode="reports" defaultCurrency={activeWorkspace.currency}/> : <InfoPanel title="التقارير" description="لا توجد مساحة عمل." items={["اختر مساحة عمل أولاً."]}/>)}
        {section === "assistant" && <InfoPanel title="مساعد HADAF AI" description="واجهة المساعد جاهزة للربط، لكن خدمة AI غير مفعلة حالياً." items={["تحليل الفواتير المستحقة ومواعيد المشروعات.","تلخيص الإيرادات والمصروفات وشرح التغيرات.","اقتراح البيانات الناقصة التي قد تؤثر في التقارير.","يتطلب التشغيل الفعلي إعداد مزود AI ومفتاح API وحدود استخدام آمنة.","لن يرسل رسائل أو ينفذ إجراءات خارجية دون موافقة صريحة."]}/>}
        {section === "settings" && <WorkspaceSettingsPanel workspace={activeWorkspace}/>}
        {section === "subscription" && (activeWorkspace ? <SubscriptionPanel workspaceId={activeWorkspace.id}/> : <InfoPanel title="الاشتراك" description="لا توجد مساحة عمل." items={["اختر مساحة عمل أولاً."]}/>)}
        {section === "team" && canManageTeam && activeWorkspace && <TeamManagement workspaceId={activeWorkspace.id} actorRole={activeWorkspace.role === "OWNER" ? "OWNER" : "ADMIN"}/>}
        {section === "team" && !canManageTeam && <InfoPanel title="إدارة الفريق" description="هذه الصفحة متاحة لمالك مساحة العمل والمديرين فقط." items={["تواصل مع مالك مساحة العمل إذا كنت تحتاج إلى إدارة الفريق."]}/>}
        <footer className="app-footer"><span>© 2026 HADAF Business Manager</span><span>إدارة أعمالك بوضوح وثقة</span></footer>
      </div>
    </section>
  </main>;
}

function Overview({ summary, setSection }: { summary: OverviewData; setSection: (section: Section) => void }) {
  const format = (value: number) => money(value, summary.currency);
  return <>
    <div className="metric-grid">
      <Metric label="الإيرادات المحصلة" value={format(summary.revenue)} delta="إجمالي الدفعات المسجلة"/>
      <Metric label="المبالغ المستحقة" value={format(summary.receivables)} delta="الفواتير غير المحصلة بالكامل"/>
      <Metric label="المشروعات النشطة" value={String(summary.activeProjects)} delta="مشروعات بحالة نشطة"/>
      <Metric label="المصروفات المسددة" value={format(summary.expenses)} delta="المصروفات المدفوعة المسجلة"/>
    </div>
    <div className="content-grid">
      <div className="panel chart-panel">
        <div className="panel-heading"><div><h2>صافي التدفق النقدي</h2><p>الإيرادات المحصلة ناقص المصروفات المسددة</p></div><span className="period-select">{summary.currency}</span></div>
        <strong className="overview-net-value">{format(summary.netCash)}</strong>
        <p className="overview-note">عدد الفواتير المسجلة: {summary.invoiceCount}</p>
      </div>
      <div className="panel attention-panel">
        <div className="panel-heading"><div><h2>ما يستحق انتباهك</h2><p>من السجلات المالية الحالية</p></div><span className="alert-count">{summary.overdueCount}</span></div>
        <div className="attention-item"><span className="attention-icon amber">!</span><div><b>فواتير متأخرة</b><p>{summary.overdueCount ? `توجد ${summary.overdueCount} فاتورة غير مسددة تجاوزت تاريخ الاستحقاق.` : "لا توجد فواتير متأخرة حالياً."}</p></div></div>
        <div className="attention-item"><span className="attention-icon green">✓</span><div><b>متابعة المشروعات</b><p>{summary.activeProjects} مشروع نشط في مساحة العمل.</p></div></div>
        <button className="text-link" onClick={() => setSection("invoices")}>عرض الفواتير ←</button>
      </div>
    </div>
    <div className="panel recent-panel">
      <div className="panel-heading"><div><h2>أحدث الفواتير</h2><p>آخر الفواتير المسجلة في مساحة العمل</p></div><button className="text-link" onClick={() => setSection("invoices")}>عرض الكل ←</button></div>
      <div className="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>تاريخ الاستحقاق</th><th>الإجمالي</th><th>المتبقي</th></tr></thead><tbody>
        {summary.recentInvoices.length ? summary.recentInvoices.map(invoice => <tr key={invoice.id}><td><b>{invoice.id}</b></td><td>{invoice.client}</td><td>{dateLabel(invoice.dueDate)}</td><td>{format(invoice.total)}</td><td><span className={invoice.total - invoice.paid <= 0 ? "status-tag" : "warning-tag"}>{format(Math.max(0, invoice.total - invoice.paid))}</span></td></tr>) : <tr><td colSpan={5}>لا توجد فواتير مسجلة بعد.</td></tr>}
      </tbody></table></div>
    </div>
    <div className="ai-strip"><span className="ai-spark">✳</span><div><b>رؤى HADAF AI</b><p>الربط البرمجي مؤجل حتى إعداد خدمة AI وحدود استخدامها واعتماد تشغيلها.</p></div><button onClick={() => setSection("assistant")}>تفاصيل المساعد ←</button></div>
  </>;
}

function roleLabel(role: string) { return role === "OWNER" ? "مالك مساحة العمل" : role === "ADMIN" ? "مدير مساحة العمل" : "عضو مساحة العمل"; }
function Metric({label,value,delta}:{label:string;value:string;delta?:string}) { return <article className="metric-card"><span>{label}</span><strong>{value}</strong>{delta && <small>{delta}</small>}</article>; }
function InfoPanel({title,description,items}:{title:string;description:string;items:string[]}) { return <div className="panel info-panel"><h2>{title}</h2><p>{description}</p><ul>{items.map(item=><li key={item}>{item}</li>)}</ul><span className="feature-state">هذه الوحدة غير مفعلة خارج نطاق الإعداد الحالي.</span></div>; }
