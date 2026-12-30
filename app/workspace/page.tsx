import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { hasBusinessManagerAccess } from "@/lib/business-manager-access";
import "./workspace.css";
import WorkspaceDashboard from "@/modules/freelancer-manager/workspace-dashboard";
import FinanceDashboard from "@/modules/freelancer-manager/finance-dashboard";
import TeamDashboard from "@/modules/freelancer-manager/team-dashboard";
import SettingsDashboard from "@/modules/freelancer-manager/settings-dashboard";

const modules = [
  { title: "العملاء", description: "ملفات العملاء وبيانات التواصل وسجل التعامل.", status: "ضمن المرحلة الأولى" },
  { title: "المشروعات", description: "متابعة المشروعات والحالات والميزانيات والمواعيد.", status: "ضمن المرحلة الأولى" },
  { title: "الفواتير", description: "إنشاء الفواتير ومتابعة المستحقات.", status: "تم بناء الواجهة وواجهات API" },
  { title: "المدفوعات والمصروفات", description: "تسجيل الحركة المالية وعرضها حسب العملة.", status: "تم بناء الواجهة وواجهات API" },
  { title: "التقارير", description: "ملخص الإيرادات والمستحقات والمصروفات.", status: "تم بناء الواجهة وواجهات API" },
  { title: "الفريق والصلاحيات", description: "دعوات الأعضاء والأدوار وسجل أنشطة الفريق.", status: "تم بناء الواجهة وواجهات API" },
  { title: "إعدادات مساحة العمل", description: "تحديث اسم مساحة العمل والعملة الافتراضية.", status: "تم بناء الواجهة وواجهات API" },
];

export default async function WorkspacePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!(await hasBusinessManagerAccess(user))) {
    return (
      <main className="workspace-home" dir="rtl">
        <header className="workspace-head">
          <Link href="/" className="workspace-brand"><span>H</span><b>HADAF</b><small>BUSINESS WORKSPACE</small></Link>
          <div className="workspace-user"><span>{user.email}</span><Link href="/account">حساب المتجر</Link></div>
        </header>
        <section className="workspace-welcome">
          <p className="workspace-kicker">LICENSE REQUIRED</p>
          <h1>مساحة العمل متاحة لمشتري HADAF Business Manager.</h1>
          <p>الملف المجاني تجربة مستقلة، ولا يمنح ترخيص استخدام منصة إدارة الأعمال. يلزم وجود طلب مدفوع ومؤكد للمنتج الأساسي.</p>
          <div className="workspace-actions"><Link href="/">العودة إلى متجر HADAF</Link><Link href="/account">عرض حسابي</Link></div>
        </section>
      </main>
    );
  }

  return (
    <main className="workspace-home" dir="rtl">
      <header className="workspace-head">
        <Link href="/" className="workspace-brand"><span>H</span><b>HADAF</b><small>BUSINESS WORKSPACE</small></Link>
        <div className="workspace-user"><span>{user.email}</span><Link href="/account">حساب المتجر</Link></div>
      </header>
      <section className="workspace-welcome">
        <p className="workspace-kicker">HADAF BUSINESS MANAGER</p>
        <h1>مساحة عملك تبدأ من هنا.</h1>
        <p>ننقل أدوات إدارة العمل الحر إلى حساب HADAF موحد، مع الحفاظ على المتجر وطلباته وتنزيلاته.</p>
        <div className="workspace-actions"><Link href="/account">العودة إلى حسابي</Link><Link href="/">العودة إلى المتجر</Link></div>
      </section>
      <section className="workspace-modules">
        <WorkspaceDashboard />
        <FinanceDashboard />
        <TeamDashboard />
        <SettingsDashboard />
        <div className="workspace-section-title"><div><span>WORKSPACE TOOLS</span><h2>وحدات إدارة الأعمال</h2></div><small>إعادة البناء المرحلية</small></div>
        <div className="workspace-grid">
          {modules.map((item) => <article className="workspace-card" key={item.title}>
            <span className="workspace-card-mark">H</span>
            <h3>{item.title}</h3><p>{item.description}</p>
            <small>{item.status}</small>
          </article>)}
        </div>
      </section>
      <footer className="workspace-foot">HADAF — متجر واحد ومساحة عمل موحدة.</footer>
    </main>
  );
}
