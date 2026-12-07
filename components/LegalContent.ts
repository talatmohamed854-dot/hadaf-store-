export type Block = { h: string; p: string[] };
export type LegalDoc = { titleAr: string; titleEn: string; ar: Block[]; en: Block[] };

const contactAr = 'للتواصل: تيليجرام @HDEWN — واتساب 0910153123';
const contactEn = 'Contact: Telegram @HDEWN — WhatsApp 0910153123';

export const LEGAL: Record<string, LegalDoc> = {
  terms: {
    titleAr: 'الشروط والأحكام', titleEn: 'Terms of Service',
    ar: [
      { h: 'طبيعة المنتجات', p: ['متجر هدف يبيع منتجات رقمية (مثل قوالب Google Sheets) تُسلَّم إلكترونيًا. لا توجد منتجات مادية ولا شحن.'] },
      { h: 'الدفع والتسليم', p: ['الدفع بعملة USDT عبر الشبكة المحددة في صفحة الدفع. لا يُعتبر الطلب مدفوعًا إلا بعد التحقق من وصول المبلغ كاملًا.', 'بعد التأكيد يُرسل رابط تحميل شخصي صالح 30 يومًا وبحد أقصى 5 تحميلات.'] },
      { h: 'الاستخدام المسموح', p: ['الشراء للاستخدام الشخصي أو التجاري الخاص بك. يُمنع إعادة بيع المنتج أو توزيعه أو مشاركة رابط التحميل.'] },
      { h: 'الدعم', p: ['نقدّم الدعم عبر قنوات التواصل أدناه لمساعدتك في الوصول إلى المنتج واستخدامه.', contactAr] },
    ],
    en: [
      { h: 'What we sell', p: ['HADAF sells digital products (such as Google Sheets templates) delivered electronically. There are no physical goods or shipping.'] },
      { h: 'Payment and delivery', p: ['Payment is in USDT on the network shown on the payment page. An order is only treated as paid after we verify the full amount has arrived.', 'After confirmation you receive a personal download link valid for 30 days with up to 5 downloads.'] },
      { h: 'Permitted use', p: ['You may use the product for your own personal or business work. Reselling, redistributing or sharing your download link is not allowed.'] },
      { h: 'Support', p: ['We provide support through the channels below to help you access and use the product.', contactEn] },
    ],
  },
  privacy: {
    titleAr: 'سياسة الخصوصية', titleEn: 'Privacy Policy',
    ar: [
      { h: 'ما نجمعه', p: ['بريدك الإلكتروني، تفاصيل الطلب، ورقم عملية التحويل (TXID) الذي ترسله لتأكيد الدفع. لا نجمع بيانات بطاقات ولا كلمات مرور للعملاء.'] },
      { h: 'كيف نستخدمه', p: ['لإنشاء طلبك والتحقق من الدفع وإرسال رابط التحميل وتقديم الدعم. لا نبيع بياناتك.'] },
      { h: 'التخزين والحذف', p: ['تُحفظ بيانات الطلبات في قاعدة بيانات المتجر. يمكنك طلب حذف بياناتك بالتواصل معنا، مع الاحتفاظ بما يلزم لمعالجة الاسترجاع أو النزاعات.', contactAr] },
    ],
    en: [
      { h: 'What we collect', p: ['Your email, order details, and the transaction hash (TXID) you submit to confirm payment. We do not collect card data or customer passwords.'] },
      { h: 'How we use it', p: ['To create your order, verify payment, send your download link and provide support. We do not sell your data.'] },
      { h: 'Storage and deletion', p: ['Order data is kept in the store database. You can ask us to delete your data, except what we must keep to handle refunds or disputes.', contactEn] },
    ],
  },
  refund: {
    titleAr: 'سياسة الاسترجاع والتسليم', titleEn: 'Refund & Delivery Policy',
    ar: [
      { h: 'التسليم', p: ['يُرسل الرابط بعد تأكيد الدفع. إن لم يصلك خلال وقت معقول، تواصل معنا وسنعيد إرساله.'] },
      { h: 'الإصلاح والاسترجاع خلال 3 أيام', p: ['إذا واجهت مشكلة في المنتج، أبلغنا خلال 3 أيام من استلامه وسنصلحها. إن تعذّر الإصلاح يحق لك استرداد المبلغ.', 'تُرد المبالغ بعملة USDT إلى العنوان الذي تزودنا به.'] },
      { h: 'كيف تطلب', p: ['اذكر رقم الطلب والبريد المستخدم ووصف المشكلة.', contactAr] },
    ],
    en: [
      { h: 'Delivery', p: ['Your link is sent after payment is confirmed. If it does not arrive within a reasonable time, contact us and we will resend it.'] },
      { h: 'Fix or refund within 3 days', p: ['If you have a problem with the product, tell us within 3 days of receiving it and we will fix it. If we cannot fix it, you are entitled to a refund.', 'Refunds are paid in USDT to the address you provide.'] },
      { h: 'How to ask', p: ['Include your order reference, checkout email and a description of the problem.', contactEn] },
    ],
  },
};
