import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { hasBusinessManagerAccess } from "@/lib/business-manager-access";
import "./workspace.css";
import WorkspaceOverview from "@/modules/freelancer-manager/workspace-overview";
import WorkspaceDashboard from "@/modules/freelancer-manager/workspace-dashboard";
import FinanceDashboard from "@/modules/freelancer-manager/finance-dashboard";
import TeamDashboard from "@/modules/freelancer-manager/team-dashboard";
import SettingsDashboard from "@/modules/freelancer-manager/settings-dashboard";

export default async function WorkspacePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  if (!(await hasBusinessManagerAccess(user))) {
    return (
      <main className="workspace-home workspace-locked" dir="rtl">
        <section className="locked-card">
          <Link href="/" className="workspace-brand"><span>H</span><b>HADAF</b><small>BUSINESS WORKSPACE</small></Link>
          <div className="locked-mark">✦</div>
          <p className="workspace-eyebrow">LICENSE REQUIRED</p>
          <h1>مساحة العمل متاحة لمشتري HADAF Business Manager.</h1>
          <p>الملف المجاني تجربة مستقلة، ولا يمنح ترخيص استخدام منصة إدارة الأعمال. يلزم وجود طلب مدفوع ومؤكد للمنتج الأساسي.</p>
          <div className="workspace-actions">
            <Link href="/">العودة إلى متجر HADAF</Link>
            <Link href="/account">عرض حسابي</Link>
            {user.role === "ADMIN" && <Link href="/workspace/preview">معاينة لوحة العمل التجريبية</Link>}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="workspace-home" dir="rtl">
      <div className="workspace-app">
        <aside className="workspace-sidebar">
          <Link href="/" className="workspace-brand">
            <span>H</span>
            <b>HADAF<small>BUSINESS MANAGER</small></b>
          </Link>
          <div className="sidebar-caption">مساحة العمل</div>
          <nav className="workspace-nav" aria-label="التنقل في مساحة العمل">
            <a href="#overview" className="nav-active"><i>◫</i><span>نظرة عامة</span><b>01</b></a>
            <a href="#workspace-dashboard"><i>▦</i><span>العملاء والمشروعات</span><b>02</b></a>
            <a href="#finance-dashboard"><i>◈</i><span>الإدارة المالية</span><b>03</b></a>
            <a href="#team-dashboard"><i>⌘</i><span>الفريق والصلاحيات</span><b>04</b></a>
            <a href="#settings-dashboard"><i>⚙</i><span>إعدادات المساحة</span><b>05</b></a>
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-license"><span className="license-dot" /><div><b>Business Manager</b><small>ترخيص المنصة نشط</small></div></div>
            <Link href="/" className="sidebar-store-link"><span>↗</span> العودة إلى المتجر</Link>
            <p>HADAF · Built for independent work</p>
          </div>
        </aside>

        <div className="workspace-main">
          <header className="workspace-head">
            <div className="workspace-head-title">
              <span className="workspace-eyebrow">HADAF / BUSINESS WORKSPACE</span>
              <h1>إدارة أعمالك بوضوح.</h1>
            </div>
            <div className="workspace-user">
              <span className="user-avatar">{user.email.slice(0,1).toUpperCase()}</span>
              <div><b>{user.email}</b><small>حساب مساحة العمل</small></div>
              <Link href="/account">حسابي</Link>
            </div>
          </header>

          <section className="workspace-welcome">
            <div className="welcome-copy">
              <span className="welcome-kicker"><i /> WORK SMARTER WITH HADAF</span>
              <h2>كل تفاصيل عملك،<br /><em>في مساحة واحدة.</em></h2>
              <p>تابع عملاءك ومشروعاتك وفواتيرك وتدفقاتك المالية من لوحة موحدة صُممت لتبقي عملك تحت السيطرة.</p>
              <a href="#workspace-dashboard" className="welcome-action">ابدأ بإدارة سجلاتك <span>←</span></a>
            </div>
            <div className="welcome-visual" aria-hidden="true">
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="visual-glass-card">
                <div className="visual-card-top"><span>HADAF / INSIGHTS</span><i>● ● ●</i></div>
                <div className="visual-chart-title"><b>Business overview</b><small>LIVE WORKSPACE</small></div>
                <div className="visual-bars"><i /><i /><i /><i /><i /><i /><i /></div>
                <div className="visual-card-bottom"><span>WORKSPACE HEALTH</span><b>ACTIVE <i /></b></div>
              </div>
              <span className="visual-spark spark-one">✦</span>
              <span className="visual-spark spark-two">✧</span>
            </div>
          </section>

          <WorkspaceOverview />
          <div id="workspace-dashboard" className="workspace-section-anchor"><WorkspaceDashboard /></div>
          <div id="finance-dashboard" className="workspace-section-anchor"><FinanceDashboard /></div>
          <div id="team-dashboard" className="workspace-section-anchor"><TeamDashboard /></div>
          <div id="settings-dashboard" className="workspace-section-anchor"><SettingsDashboard /></div>
          <footer className="workspace-foot"><span>HADAF — مساحة موحدة لإدارة الأعمال المستقلة.</span><span>BUSINESS WORKSPACE · 2026</span></footer>
        </div>
      </div>
    </main>
  );
}
