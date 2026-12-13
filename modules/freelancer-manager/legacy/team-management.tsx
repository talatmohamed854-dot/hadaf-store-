"use client";

import { useCallback, useEffect, useState } from "react";

type Member = {
  id: string; role: "OWNER" | "ADMIN" | "MEMBER"; createdAt: string;
  user: { id: string; name: string | null; email: string };
};
type Invitation = { id: string; email: string; role: "ADMIN" | "MEMBER"; expiresAt: string; createdAt: string };
type AuditEntry = {
  id: string; action: string; targetType: string; targetId: string; metadata: unknown; createdAt: string;
  actor: { id: string; name: string | null; email: string };
};

const roleLabel = (role: string) => role === "OWNER" ? "مالك" : role === "ADMIN" ? "مدير" : "عضو";
const actionLabel = (action: string) => ({
  MEMBER_ROLE_CHANGED: "تغيير صلاحية عضو",
  MEMBER_REMOVED: "إزالة عضو",
  INVITATION_REVOKED: "إلغاء دعوة"
}[action] ?? action);

export default function TeamManagement({ workspaceId, actorRole }: { workspaceId: string; actorRole: "OWNER" | "ADMIN" }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviteLink, setInviteLink] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/team`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تحميل بيانات الفريق");
      setMembers(data.members);
      setInvitations(data.invitations);
      setAuditLog(data.auditLog);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function mutate(key: string, url: string, method: "PATCH" | "DELETE", body?: object) {
    setBusy(key); setError(""); setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر تنفيذ العملية");
      setNotice("تم تحديث بيانات الفريق.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally { setBusy(null); }
  }


  async function createInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("invite"); setError(""); setNotice(""); setInviteLink("");
    try {
      const response = await fetch(`${base}/invitations`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر إنشاء الدعوة");
      const link = `${window.location.origin}/invite/accept?token=${encodeURIComponent(data.token)}`;
      setInviteLink(link); setInviteEmail("");
      setNotice("تم إنشاء رابط دعوة صالح لمدة 7 أيام. لم يُرسل بالبريد؛ انسخه وشاركه مع الشخص المدعو.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع"); }
    finally { setBusy(null); }
  }

  const base = `/api/workspaces/${encodeURIComponent(workspaceId)}/team`;

  return <div className="team-page">
    <div className="team-intro panel">
      <div><span className="team-kicker">WORKSPACE ACCESS</span><h2>إدارة الفريق والصلاحيات</h2><p>تحكم في أعضاء مساحة العمل، وراجع الدعوات وسجل التغييرات الإدارية.</p></div>
      <span className="team-count">{members.length} أعضاء</span>
    </div>
    {error && <div className="team-message error" role="alert">{error}</div>}
    {notice && <div className="team-message success" role="status">{notice}</div>}
    <section className="panel team-panel">
      <div className="team-section-head"><div><h3>أعضاء مساحة العمل</h3><p>تُطبق الصلاحيات على الخادم قبل تنفيذ كل تغيير.</p></div><button className="outline-button" onClick={() => void refresh()} disabled={loading}>تحديث</button></div>
      {loading ? <p className="team-empty">جارٍ تحميل أعضاء الفريق...</p> : members.length === 0 ? <p className="team-empty">لا يوجد أعضاء لعرضهم.</p> :
        <div className="team-table-wrap"><table className="team-table"><thead><tr><th>العضو</th><th>الدور</th><th>تاريخ الانضمام</th><th>الإجراءات</th></tr></thead><tbody>
          {members.map(member => <tr key={member.id}>
            <td><b>{member.user.name || "مستخدم HADAF"}</b><small dir="ltr">{member.user.email}</small></td>
            <td><span className={`role-chip role-${member.role.toLowerCase()}`}>{roleLabel(member.role)}</span></td>
            <td>{new Date(member.createdAt).toLocaleDateString("ar")}</td>
            <td><div className="team-actions">
              {member.role !== "OWNER" && actorRole === "OWNER" && <select aria-label={`دور ${member.user.email}`} value={member.role} disabled={busy === member.id} onChange={e => void mutate(member.id, `${base}/members/${member.id}`, "PATCH", { role: e.target.value })}><option value="MEMBER">عضو</option><option value="ADMIN">مدير</option></select>}
              {member.role === "MEMBER" && <button className="danger-link" disabled={busy === member.id} onClick={() => { if (window.confirm("هل تريد إزالة هذا العضو من مساحة العمل؟")) void mutate(member.id, `${base}/members/${member.id}`, "DELETE"); }}>إزالة</button>}
              {member.role === "ADMIN" && actorRole === "OWNER" && <button className="danger-link" disabled={busy === member.id} onClick={() => { if (window.confirm("هل تريد إزالة هذا المدير من مساحة العمل؟")) void mutate(member.id, `${base}/members/${member.id}`, "DELETE"); }}>إزالة</button>}
              {member.role === "OWNER" && <span className="team-muted">المالك الأساسي</span>}
            </div></td>
          </tr>)}
        </tbody></table></div>}
    </section>
    <section className="panel team-panel">
      <div className="team-section-head"><div><h3>الدعوات المعلقة</h3><p>أنشئ رابطاً لمرة واحدة وشاركه يدوياً. خدمة البريد لم تُفعّل بعد.</p></div><span className="team-count">{invitations.length} دعوة</span></div>
      <form className="record-form" onSubmit={createInvite}>
        <h3>إنشاء دعوة جديدة</h3>
        <div className="record-form-fields">
          <label>البريد الإلكتروني<input required type="email" maxLength={254} dir="ltr" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="member@example.com"/></label>
          <label>الدور<select value={inviteRole} onChange={e => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}><option value="MEMBER">عضو</option>{actorRole === "OWNER" && <option value="ADMIN">مدير</option>}</select></label>
          <button className="primary-button" type="submit" disabled={busy === "invite"}>{busy === "invite" ? "جارٍ الإنشاء…" : "إنشاء رابط الدعوة"}</button>
        </div>
      </form>
      {inviteLink && <div className="team-provider-note"><b>رابط الدعوة (سري ولمرة واحدة):</b><p dir="ltr" className="invite-link-text">{inviteLink}</p><button className="outline-button" onClick={() => void navigator.clipboard.writeText(inviteLink)}>نسخ الرابط</button></div>}
      {loading ? <p className="team-empty">جارٍ التحميل...</p> : invitations.length === 0 ? <p className="team-empty">لا توجد دعوات معلقة.</p> :
        <div className="team-table-wrap"><table className="team-table"><thead><tr><th>البريد الإلكتروني</th><th>الدور</th><th>تنتهي في</th><th></th></tr></thead><tbody>
          {invitations.map(inv => <tr key={inv.id}><td dir="ltr">{inv.email}</td><td>{roleLabel(inv.role)}</td><td>{new Date(inv.expiresAt).toLocaleDateString("ar")}</td><td>{(actorRole === "OWNER" || inv.role === "MEMBER") ? <button className="danger-link" disabled={busy === inv.id} onClick={() => { if (window.confirm("هل تريد إلغاء هذه الدعوة؟")) void mutate(inv.id, `${base}/invitations/${inv.id}`, "DELETE"); }}>إلغاء الدعوة</button> : <span className="team-muted">صلاحية المالك مطلوبة</span>}</td></tr>)}
        </tbody></table></div>}
      <div className="team-provider-note">إضافة أعضاء جدد وإرسال الدعوات ستُفعّل بعد إعداد مزود بريد موثوق واختبار تسليم الرسائل. لم يتم إرسال أي دعوة من هذه الصفحة.</div>
    </section>
    <section className="panel team-panel">
      <div className="team-section-head"><div><h3>سجل النشاط الإداري</h3><p>آخر التغييرات المسجلة على الفريق والدعوات.</p></div><span className="team-count">{auditLog.length} سجل</span></div>
      {loading ? <p className="team-empty">جارٍ التحميل...</p> : auditLog.length === 0 ? <p className="team-empty">لا توجد تغييرات إدارية مسجلة بعد.</p> :
        <div className="audit-list">{auditLog.map(entry => <div className="audit-row" key={entry.id}><span className="audit-dot"/><div><b>{actionLabel(entry.action)}</b><p>{entry.actor.name || entry.actor.email} · {new Date(entry.createdAt).toLocaleString("ar")}</p></div></div>)}</div>}
    </section>
  </div>;
}
