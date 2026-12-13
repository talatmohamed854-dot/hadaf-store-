"use client";
import {useState, type FormEvent} from "react";
import {useRouter} from "next/navigation";
type Workspace={id:string;name:string;currency:string;timezone:string};
export default function WorkspaceSettingsPanel({workspace}:{workspace:Workspace|null}){
 const router=useRouter();const [name,setName]=useState(workspace?.name??"");const [currency,setCurrency]=useState(workspace?.currency??"USD");const [timezone,setTimezone]=useState(workspace?.timezone??"UTC");const [newName,setNewName]=useState("");const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);const [currentPassword,setCurrentPassword]=useState("");const [newPassword,setNewPassword]=useState("");const [confirmPassword,setConfirmPassword]=useState("");
 async function save(e:FormEvent){e.preventDefault();if(!workspace)return;setBusy(true);setError("");setNotice("");try{const r=await fetch(`/api/workspaces/${encodeURIComponent(workspace.id)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,currency,timezone})});const d=await r.json();if(!r.ok)throw new Error(d.error||"تعذر حفظ الإعدادات");setNotice("تم حفظ إعدادات مساحة العمل.");router.refresh();}catch(e){setError(e instanceof Error?e.message:"حدث خطأ");}finally{setBusy(false);}}
 async function create(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/workspaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:newName,currency:"USD",timezone:"UTC"})});const d=await r.json();if(!r.ok)throw new Error(d.error||"تعذر إنشاء مساحة العمل");setNewName("");setNotice("تم إنشاء مساحة العمل. حدّثت القائمة.");router.refresh();}catch(e){setError(e instanceof Error?e.message:"حدث خطأ");}finally{setBusy(false);}}
 async function changePassword(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{if(newPassword!==confirmPassword)throw new Error("تأكيد كلمة المرور غير متطابق");const r=await fetch("/api/account/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currentPassword,newPassword})});const d=await r.json();if(!r.ok)throw new Error(d.error==="CURRENT_PASSWORD_INVALID"?"كلمة المرور الحالية غير صحيحة":d.error==="PASSWORD_POLICY"?"كلمة المرور الجديدة يجب أن تكون 12 حرفاً على الأقل":"تعذر تحديث كلمة المرور");setCurrentPassword("");setNewPassword("");setConfirmPassword("");setNotice("تم تحديث كلمة المرور بنجاح.");}catch(e){setError(e instanceof Error?e.message:"حدث خطأ");}finally{setBusy(false);}}
 return <div className="workspace-settings">
  {error&&<p className="record-message error" role="alert">{error}</p>}{notice&&<p className="record-message success" role="status">{notice}</p>}
  {workspace?<form className="record-form" onSubmit={save}><h3>إعدادات مساحة العمل الحالية</h3><div className="record-form-fields">
   <label>اسم مساحة العمل<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>العملة الأساسية<select value={currency} onChange={e=>setCurrency(e.target.value)}>{["USD","EUR","GBP","SAR","AED","SDG","EGP"].map(c=><option key={c}>{c}</option>)}</select></label>
   <label>المنطقة الزمنية (IANA)<input required maxLength={80} value={timezone} onChange={e=>setTimezone(e.target.value)} placeholder="Africa/Khartoum"/></label>
   <button className="primary-button" disabled={busy}>حفظ الإعدادات</button>
  </div></form>:<div className="panel info-panel"><h3>لا توجد مساحة عمل محددة</h3><p>أنشئ مساحة عمل للبدء.</p></div>}
  <form className="record-form" onSubmit={create}><h3>إنشاء مساحة عمل جديدة</h3><div className="record-form-fields"><label>اسم مساحة العمل<input required maxLength={120} value={newName} onChange={e=>setNewName(e.target.value)} placeholder="مثال: أعمالي المستقلة"/></label><button className="primary-button" disabled={busy}>إنشاء مساحة العمل</button></div><p className="settings-note">تُنشأ مساحة العمل مع دور المالك لحسابك. العملة الافتراضية USD والمنطقة الزمنية UTC ويمكن تعديلهما بعد الإنشاء.</p></form>
  <form className="record-form" onSubmit={changePassword}><h3>أمان الحساب — تغيير كلمة المرور</h3><div className="record-form-fields">
   <label>كلمة المرور الحالية<input required type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
   <label>كلمة المرور الجديدة<input required type="password" minLength={12} maxLength={200} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label>
   <label>تأكيد كلمة المرور الجديدة<input required type="password" minLength={12} maxLength={200} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>
   <button className="primary-button" disabled={busy}>تحديث كلمة المرور</button>
  </div><p className="settings-note">يلزم إدخال كلمة المرور الحالية. الحد الأدنى لكلمة المرور الجديدة 12 حرفاً.</p></form>
 </div>;
}
