import Link from "next/link";
import "./preview.css";

const stats = [
  { label: "إجمالي العملاء", value: "24", note: "+ 3 هذا الشهر", icon: "◉", tone: "blue" },
  { label: "المشروعات النشطة", value: "09", note: "3 تقترب من التسليم", icon: "▦", tone: "cyan" },
  { label: "فواتير قيد التحصيل", value: "$4,820", note: "6 فواتير مفتوحة", icon: "↗", tone: "violet" },
  { label: "صافي التدفق النقدي", value: "$6,240", note: "خلال هذا الشهر", icon: "◈", tone: "green" },
];

const activities = [
  { title: "تم تسجيل دفعة من شركة المدار", detail: "فاتورة INV-024 · قبل 18 دقيقة", icon: "✓", tone: "success" },
  { title: "تم تحديث حالة مشروع الهوية", detail: "مشروع Brand refresh · قبل ساعة", icon: "↻", tone: "info" },
  { title: "أُضيف عميل جديد", detail: "مؤسسة أفق الرقمية · أمس", icon: "+", tone: "violet" },
  { title: "اقترب موعد تسليم مشروع", detail: "متجر نواة · خلال يومين", icon: "!", tone: "warning" },
];

export default function WorkspacePreviewPage() {
  return (
    <main className="workspace-preview" dir="rtl">
      <aside className="pv-sidebar">
        <Link href="/" className="pv-brand"><span>H</span><b>HADAF<small>BUSINESS MANAGER</small></b></Link>
        <div className="pv-side-label">مساحة العمل</div>
        <nav className="pv-nav" aria-label="أقسام المعاينة">
          <a className="active" href="#pv-overview"><i>◫</i> نظرة عامة <b>01</b></a>
          <a href="#pv-projects"><i>▦</i> العملاء والمشروعات <b>02</b></a>
          <a href="#pv-finance"><i>◈</i> الإدارة المالية <b>03</b></a>
          <a href="#pv-team"><i>⌘</i> الفريق والصلاحيات <b>04</b></a>
          <a href="#pv-settings"><i>⚙</i> الإعدادات <b>05</b></a>
        </nav>
        <div className="pv-side-bottom">
          <span className="pv-dot" />
          <div><b>وضع المعاينة</b><small>لا يتم حفظ أي بيانات</small></div>
        </div>
      </aside>

      <section className="pv-main">
        <header className="pv-header">
          <div><span className="pv-overline">HADAF / BUSINESS WORKSPACE</span><h1>لوحة إدارة أعمالك</h1></div>
          <div className="pv-header-actions"><span className="pv-demo-badge">DEMO · بيانات افتراضية لا تخص حسابك</span><Link href="/account">حسابي ↗</Link></div>
        </header>

        <div className="pv-demo-notice" role="note"><b>معاينة تجريبية:</b> الأرقام والأسماء المعروضة أمثلة افتراضية وليست بيانات فعلية. هذه الصفحة للعرض فقط ولا تفتح وظائف Business Manager المدفوعة.</div>
        <section className="pv-hero" id="pv-overview">
          <div className="pv-hero-copy">
            <span className="pv-kicker"><i /> مساحة عملك في مكان واحد</span>
            <h2>رؤية أوضح.<br /><em>قرارات أذكى.</em></h2>
            <p>نظرة موحدة على العملاء والمشروعات والفواتير والتدفقات المالية، بواجهة مصممة لتسهيل إدارة أعمالك اليومية.</p>
            <span className="pv-readonly">واجهة توضيحية فقط · لا تحفظ بيانات ولا تمنح ترخيصًا</span>
          </div>
          <div className="pv-hero-art" aria-hidden="true">
            <div className="pv-orbit pv-orbit-one" /><div className="pv-orbit pv-orbit-two" />
            <div className="pv-glass-widget">
              <div className="pv-widget-top"><span>HADAF / INSIGHTS</span><b>● ● ●</b></div>
              <small>MONTHLY PERFORMANCE</small>
              <strong>+18.6%</strong>
              <div className="pv-widget-chart"><i/><i/><i/><i/><i/><i/><i/><i/></div>
              <div className="pv-widget-foot"><span>BUSINESS HEALTH</span><b><i/> STABLE</b></div>
            </div>
            <span className="pv-spark">✦</span>
          </div>
        </section>

        <section className="pv-section">
          <div className="pv-section-head"><div><span className="pv-overline">YOUR BUSINESS AT A GLANCE</span><h2>ملخص الأداء</h2><p>مؤشرات توضيحية لمساحة العمل.</p></div><span className="pv-period">هذا الشهر <b>⌄</b></span></div>
          <div className="pv-stats">{stats.map((s) => <article className={`pv-stat tone-${s.tone}`} key={s.label}><div className="pv-stat-top"><span>{s.label}</span><i>{s.icon}</i></div><strong>{s.value}</strong><small>{s.note}</small><span className="pv-stat-glow"/></article>)}</div>

          <div className="pv-quick-wrap">
            <div className="pv-quick-heading">
              <div><span className="pv-overline">WORKSPACE SHORTCUTS</span><h3>اختصارات مساحة العمل</h3></div>
              <span>أمثلة مرئية · غير مفعّلة في المعاينة</span>
            </div>
            <div className="pv-quick-actions">
              <div className="pv-quick-card"><i>＋</i><span><b>إضافة عميل</b><small>تسجيل عميل جديد</small></span><em>01</em></div>
              <div className="pv-quick-card"><i>▦</i><span><b>إنشاء مشروع</b><small>تنظيم مهمة جديدة</small></span><em>02</em></div>
              <div className="pv-quick-card"><i>▤</i><span><b>إصدار فاتورة</b><small>متابعة المستحقات</small></span><em>03</em></div>
              <div className="pv-quick-card"><i>↗</i><span><b>تسجيل مصروف</b><small>تحديث السجل المالي</small></span><em>04</em></div>
            </div>
          </div>
          <div className="pv-overview-grid">
            <article className="pv-panel pv-chart-panel">
              <div className="pv-panel-head"><div><span className="pv-overline">CASH FLOW</span><h3>نظرة على التدفقات المالية</h3></div><span className="pv-chart-legend"><i/> الإيرادات <i className="expense-dot"/> المصروفات</span></div>
              <div className="pv-chart">
                <div className="pv-y-labels"><span>$8k</span><span>$6k</span><span>$4k</span><span>$2k</span><span>$0</span></div>
                <div className="pv-chart-area"><div className="pv-grid-lines"><i/><i/><i/><i/><i/></div><div className="pv-bars"><span style={{height:"42%"}}/><span style={{height:"64%"}}/><span style={{height:"52%"}}/><span style={{height:"78%"}}/><span style={{height:"69%"}}/><span style={{height:"91%"}}/><span style={{height:"83%"}}/></div><div className="pv-months"><span>يونيو</span><span>يوليو</span><span>أغسطس</span><span>سبتمبر</span><span>أكتوبر</span><span>نوفمبر</span><span>ديسمبر</span></div></div>
              </div>
            </article>
            <article className="pv-panel pv-activity-panel">
              <div className="pv-panel-head"><div><span className="pv-overline">RECENT ACTIVITY</span><h3>النشاط الأخير</h3></div><span className="pv-live">● مباشر تجريبي</span></div>
              <div className="pv-activity-list">{activities.map((a) => <div className="pv-activity" key={a.title}><i className={`activity-${a.tone}`}>{a.icon}</i><div><b>{a.title}</b><small>{a.detail}</small></div></div>)}</div>
            </article>
          </div>
        </section>

        <section className="pv-section" id="pv-projects">
          <div className="pv-section-head"><div><span className="pv-overline">CLIENTS & PROJECTS</span><h2>العملاء والمشروعات</h2><p>تتبع مراحل العمل ومواعيد التسليم.</p></div><span className="pv-readonly">عرض فقط</span></div>
          <div className="pv-panel pv-table-panel"><div className="pv-table-wrap"><table><thead><tr><th>المشروع</th><th>العميل</th><th>الحالة</th><th>الميزانية</th><th>موعد التسليم</th></tr></thead><tbody>
            <tr><td><b>تطوير متجر نواة</b><small>PRJ-014</small></td><td>متجر نواة</td><td><span className="pv-status status-progress">قيد التنفيذ</span></td><td>$1,800</td><td>12 يناير</td></tr>
            <tr><td><b>تحديث الهوية البصرية</b><small>PRJ-013</small></td><td>شركة المدار</td><td><span className="pv-status status-review">مراجعة</span></td><td>$2,400</td><td>08 يناير</td></tr>
            <tr><td><b>موقع تعريفي</b><small>PRJ-012</small></td><td>أفق الرقمية</td><td><span className="pv-status status-done">مكتمل</span></td><td>$950</td><td>28 ديسمبر</td></tr>
          </tbody></table></div></div>
        </section>

        <section className="pv-bottom-grid">
          <article className="pv-panel" id="pv-finance"><span className="pv-overline">FINANCE</span><h3>الإدارة المالية</h3><div className="pv-finance-row"><span>إجمالي الفواتير</span><b>$8,420</b></div><div className="pv-finance-row"><span>المبالغ المحصلة</span><b>$5,160</b></div><div className="pv-finance-row"><span>المبالغ المستحقة</span><b>$3,260</b></div><div className="pv-finance-row"><span>المصروفات</span><b>$1,180</b></div><div className="pv-finance-total"><span>صافي التدفق</span><strong>$3,980</strong></div></article>
          <article className="pv-panel" id="pv-team"><span className="pv-overline">TEAM & PERMISSIONS</span><h3>الفريق والصلاحيات</h3><div className="pv-member"><span className="pv-avatar">A</span><div><b>مسؤول المساحة</b><small>OWNER · تحكم كامل</small></div><span className="pv-member-state">نشط</span></div><div className="pv-member"><span className="pv-avatar avatar-two">M</span><div><b>عضو الفريق</b><small>MEMBER · وصول محدود</small></div><span className="pv-member-state">نشط</span></div><p className="pv-muted">تُدار صلاحيات الأعضاء ودعوات الفريق من داخل مساحة العمل المرخصة.</p></article>
        </section>
        <section className="pv-panel pv-settings" id="pv-settings"><span className="pv-overline">WORKSPACE SETTINGS</span><h3>إعدادات مساحة العمل</h3><p>إعدادات العملة، بيانات مساحة العمل، وأدوات التحكم بالوصول. تظهر الخيارات الفعلية بعد تفعيل الترخيص.</p><Link href="/workspace">العودة إلى صفحة الترخيص ←</Link></section>
        <footer className="pv-footer"><span>HADAF · مساحة موحدة لإدارة الأعمال المستقلة</span><span>PREVIEW BUILD · SAMPLE DATA ONLY</span></footer>
      </section>
    </main>
  );
}
