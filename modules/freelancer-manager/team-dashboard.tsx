"use client";

import { useCallback, useEffect, useState } from "react";

type Member = { id: string; userId: string; email: string; role: "OWNER" | "ADMIN" | "MEMBER"; createdAt: string };
type Invitation = { id: string; email: string; role: "ADMIN" | "MEMBER"; expiresAt: string; createdAt: string };
type Audit = { id: string; actorUserId: string; actorEmail: string; action: string; targetType: string; targetId: string | null; details: unknown; createdAt: string };
type TeamData = { members: Member[]; invitations: Invitation[]; auditLogs: Audit[] };
const roleName = (role: string) => ({ OWNER: "المالك", ADMIN: "مدير", MEMBER: "عضو" } as Record<string,string>)[role] ?? role;
const actionName = (action: string) => ({
  INVITATION_CREATED: "إنشاء دعوة",
  INVITATION_ACCEPTED: "قبول دعوة",
  MEMBER_ROLE_CHANGED: "تغيير صلاحية عضو",
  MEMBER_REMOVED: "إزالة عضو",
  INVITATION_REVOKED: "إلغاء دعوة",
  WORKSPACE_CREATED: "إنشاء مساحة عمل",
  WORKSPACE_SETTINGS_UPDATED: "تحديث إعدادات المساحة",
  CLIENT_CREATED: "إضافة عميل",
  CLIENT_UPDATED: "تعديل بيانات عميل",
  CLIENT_ARCHIVED: "أرشفة عميل",
  PROJECT_CREATED: "إنشاء مشروع",
  PROJECT_UPDATED: "تحديث مشروع",
  INVOICE_CREATED: "إنشاء فاتورة",
  INVOICE_CANCELLED: "إلغاء فاتورة",
  PAYMENT_RECORDED: "تسجيل دفعة",
  EXPENSE_CREATED: "تسجيل مصروف",
  EXPENSE_UPDATED: "تعديل مصروف"
} as Record<string,string>)[action] ?? action;

export default function TeamDashboard() {
  const [workspaceId, setWorkspaceId] = useState("");
  const [role, setRole] = useState("");
  const [data, setData] = useState<TeamData>({ members: [], invitations: [], auditLogs: [] });
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [invitePath, setInvitePath] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const wr = await fetch("/api/workspaces", { cache: "no-store" });
      const wd = await wr.json();
      if (!wr.ok) throw new Error(wd.error || "تعذر تحميل مساحات العمل");
      const workspace = (wd.workspaces ?? []).find((w: {id:string; role:string}) => w.id === workspaceId) ?? wd.workspaces?.[0];
      if (!workspace) { setWorkspaceId(""); setData({members:[],invitations:[],auditLogs:[]}); return; }
      if (workspace.id !== workspaceId) setWorkspaceId(workspace.id);
      setRole(workspace.role);
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspace.id) + "/team", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر تحميل الفريق");
      setData(result);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل الفريق"); }
    finally { setLoading(false); }
  }, [workspaceId]);

  useEffect(() => { void load(); }, [load]);

  async function invite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice(""); setInvitePath("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/team", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role: inviteRole })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر إنشاء الدعوة");
      setInvitePath(window.location.origin + result.invitePath);
      setEmail(""); setNotice("تم إنشاء الدعوة. انسخ الرابط وأرسله إلى البريد المدعو؛ الإرسال التلقائي غير مفعّل حالياً.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر إنشاء الدعوة"); }
    finally { setSaving(false); }
  }

  async function updateMember(member: Member, nextRole: "ADMIN" | "MEMBER") {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/team/" + encodeURIComponent(member.id), {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: nextRole })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر تحديث الصلاحية");
      setNotice("تم تحديث صلاحية العضو."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث الصلاحية"); }
  }

  async function removeMember(member: Member) {
    if (!window.confirm("هل تريد إزالة هذا العضو من مساحة العمل؟")) return;
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/team/" + encodeURIComponent(member.id), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذرت إزالة العضو");
      setNotice("تمت إزالة العضو."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذرت إزالة العضو"); }
  }

  async function revokeInvitation(invitation: Invitation) {
    if (!window.confirm("هل تريد إلغاء الدعوة المرسلة إلى " + invitation.email + "؟")) return;
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(workspaceId) + "/team/invitations/" + encodeURIComponent(invitation.id), { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "تعذر إلغاء الدعوة");
      setNotice("تم إلغاء الدعوة."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر إلغاء الدعوة"); }
  }

  async function copyInvite() {
    try { await navigator.clipboard.writeText(invitePath); setNotice("تم نسخ رابط الدعوة."); }
    catch { setNotice("تعذر النسخ التلقائي؛ انسخ الرابط يدوياً."); }
  }

  return <section className="team-dashboard" dir="rtl">
    <div className="team-heading"><div><span>TEAM & ACCESS</span><h2>إدارة الفريق والصلاحيات</h2><p>أضف أعضاء إلى مساحة العمل وحدد مستوى وصولهم.</p></div></div>
    {loading ? <p>جارٍ تحميل الفريق…</p> : !workspaceId ? <p>أنشئ مساحة عمل أولاً لإدارة الفريق.</p> : <>
      {(role === "OWNER" || role === "ADMIN") && <form className="team-invite-form" onSubmit={invite}>
        <h3>دعوة عضو جديد</h3>
        <label>البريد الإلكتروني<input required type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com"/></label>
        <label>الصلاحية<select value={inviteRole} onChange={e => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}><option value="MEMBER">عضو</option>{role === "OWNER" && <option value="ADMIN">مدير</option>}</select></label>
        <button disabled={saving}>{saving ? "جارٍ إنشاء الدعوة…" : "إنشاء رابط الدعوة"}</button>
      </form>}
      {invitePath && <div className="team-invite-link"><strong>رابط الدعوة — صالح لمدة 7 أيام</strong><input readOnly value={invitePath}/><button type="button" onClick={() => void copyInvite()}>نسخ الرابط</button></div>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {notice && <p className="workspace-notice" role="status">{notice}</p>}
      <h3>أعضاء مساحة العمل ({data.members.length})</h3>
      <div className="workspace-table-wrap"><table><thead><tr><th>البريد الإلكتروني</th><th>الصلاحية</th><th>تاريخ الانضمام</th><th>إدارة</th></tr></thead><tbody>
        {data.members.map(member => <tr key={member.id}><td dir="ltr">{member.email}</td><td>{roleName(member.role)}</td><td>{new Date(member.createdAt).toLocaleDateString("ar")}</td><td>{member.role === "OWNER" ? "—" : role === "OWNER" || (role === "ADMIN" && member.role === "MEMBER") ? <div className="team-actions"><select aria-label="تغيير الصلاحية" value={member.role} disabled={role !== "OWNER"} onChange={e => void updateMember(member,e.target.value as "ADMIN"|"MEMBER")}><option value="MEMBER">عضو</option><option value="ADMIN" disabled={role !== "OWNER"}>مدير</option></select><button type="button" onClick={() => void removeMember(member)}>إزالة</button></div> : "—"}</td></tr>)}
        {!data.members.length && <tr><td colSpan={4}>لا يوجد أعضاء.</td></tr>}
      </tbody></table></div>
      <h3>الدعوات المعلّقة ({data.invitations.length})</h3>
      <div className="workspace-table-wrap"><table><thead><tr><th>البريد</th><th>الصلاحية</th><th>تنتهي في</th><th>إجراء</th></tr></thead><tbody>{data.invitations.map(inv => <tr key={inv.id}><td dir="ltr">{inv.email}</td><td>{roleName(inv.role)}</td><td>{new Date(inv.expiresAt).toLocaleDateString("ar")}</td><td><button type="button" onClick={() => void revokeInvitation(inv)}>إلغاء الدعوة</button></td></tr>)}{!data.invitations.length && <tr><td colSpan={4}>لا توجد دعوات معلّقة.</td></tr>}</tbody></table></div>
      {(role === "OWNER" || role === "ADMIN") && <><h3>سجل أنشطة الفريق</h3><div className="workspace-table-wrap"><table><thead><tr><th>النشاط</th><th>المنفذ</th><th>التاريخ</th></tr></thead><tbody>{data.auditLogs.map(log => <tr key={log.id}><td>{actionName(log.action)}</td><td>{log.actorEmail}</td><td>{new Date(log.createdAt).toLocaleString("ar")}</td></tr>)}{!data.auditLogs.length && <tr><td colSpan={3}>لا توجد أنشطة مسجلة بعد.</td></tr>}</tbody></table></div></>}
    </>}
    <p className="finance-disclaimer">لا يرسل النظام بريداً إلكترونياً تلقائياً حالياً. أنشئ رابط الدعوة وشاركه فقط مع الشخص المقصود.</p>
  </section>;
}
