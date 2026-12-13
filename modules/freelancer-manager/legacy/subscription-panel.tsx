"use client";
import {useEffect,useState} from "react";
type Subscription={plan:"BUSINESS_MONTHLY"|"BUSINESS_AI_MONTHLY";status:string;billingInterval:string;currency:string;price:string|number;currentPeriodEnd:string|null;cancelAtPeriodEnd:boolean}|null;
export default function SubscriptionPanel({workspaceId}:{workspaceId:string}){
 const [subscription,setSubscription]=useState<Subscription>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let active=true;fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/subscription`,{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"تعذر تحميل الاشتراك");if(active)setSubscription(d.subscription);}).catch(e=>{if(active)setError(e instanceof Error?e.message:"حدث خطأ");}).finally(()=>{if(active)setLoading(false);});return()=>{active=false};},[workspaceId]);
 const planName=subscription?.plan==="BUSINESS_AI_MONTHLY"?"Business + AI Monthly":"Business Monthly";
 const statusLabel=subscription?.status==="ACTIVE"?"نشط":subscription?.status==="PENDING"?"بانتظار التفعيل":subscription?.status==="PAST_DUE"?"متأخر":subscription?.status==="CANCELLED"?"ملغى":subscription?.status==="EXPIRED"?"منتهي":"غير مشترك";
 return <div className="workspace-settings"><div className="panel info-panel"><h2>اشتراك مساحة العمل</h2><p>تتضمن المنصة خطتين مدفوعتين شهرياً، ولا توجد خطة مجانية للعملاء.</p>{loading?<p>جارٍ تحميل حالة الاشتراك…</p>:error?<p className="record-message error">{error}</p>:subscription?<><p><b>الخطة:</b> {planName}</p><p><b>الحالة:</b> {statusLabel}</p><p><b>السعر المسجل:</b> {Number(subscription.price).toLocaleString("ar",{maximumFractionDigits:2})} {subscription.currency} / شهرياً</p><p><b>نهاية الفترة:</b> {subscription.currentPeriodEnd?new Date(subscription.currentPeriodEnd).toLocaleDateString("ar"):"غير محددة"}</p><p><b>إلغاء عند نهاية الفترة:</b> {subscription.cancelAtPeriodEnd?"نعم":"لا"}</p></>:<><p><b>الحالة:</b> غير مشترك</p><p>لم يتم تحديد سعر الخطتين أو تفعيل بوابة الدفع بعد.</p></>}</div>
 <div className="panel info-panel"><h3>Business Monthly</h3><p>إدارة العملاء والمشروعات والفواتير والمدفوعات والمصروفات والتقارير.</p><span className="feature-state">السعر سيحدد بعد اعتماد تكلفة التشغيل.</span></div>
 <div className="panel info-panel"><h3>Business + AI Monthly</h3><p>كل مزايا الخطة الأساسية مع وكيل HADAF AI وحدود استخدام شهرية.</p><span className="feature-state">السعر سيحدد بعد دراسة تكلفة واجهة AI وحدود الاستخدام.</span></div>
 <p className="settings-note">لا توجد عملية شراء أو تحصيل من هذه الصفحة. تفعيل الاشتراك يجب أن يتم لاحقاً من خلال إشعار دفع موثّق من مزود الدفع، وليس عبر المتصفح.</p>
 </div>;
}
