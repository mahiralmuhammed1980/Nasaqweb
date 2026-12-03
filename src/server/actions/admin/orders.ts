"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { emailTranslator } from "@/lib/email/i18n";
import { sendEmail } from "@/lib/email/send";
import { NotificationEmail } from "@/lib/email/templates/notification";
import {
  addNoteSchema,
  changeStatusSchema,
  confirmWhatsappConsentSchema,
  messageStatusSchema,
  replySchema,
} from "@/validators/admin-orders";
import { confirmConsent } from "@/server/consent";
import { recordEmailActivity } from "@/server/orders/notify";
import { ActionError, adminAction } from "./admin-action";

function refresh(id: string) {
  for (const locale of ["ar", "en"]) {
    revalidatePath(`/${locale}/admin/orders`);
    revalidatePath(`/${locale}/admin/orders/${id}`);
  }
}

/** تغيير الحالة + سطر في الخط الزمني (من → إلى). تغيير لنفس الحالة لا يُسجَّل. */
const changeStatus = adminAction(
  changeStatusSchema,
  async ({ id, status }, { admin }) => {
    const order = await db.orderRequest.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!order) throw new ActionError("NOT_FOUND");
    if (order.status === status) return { id, status, changed: false };
    await db.$transaction([
      db.orderRequest.update({ where: { id }, data: { status } }),
      db.requestActivity.create({
        data: {
          requestId: id,
          type: "STATUS_CHANGE",
          adminId: admin.id,
          payload: { from: order.status, to: status },
        },
      }),
    ]);
    refresh(id);
    return { id, status, changed: true };
  },
  { action: "STATUS_CHANGE", entity: "OrderRequest" },
);

const addNote = adminAction(
  addNoteSchema,
  async ({ id, text }, { admin }) => {
    if (
      !(await db.orderRequest.findUnique({
        where: { id },
        select: { id: true },
      }))
    )
      throw new ActionError("NOT_FOUND");
    await db.requestActivity.create({
      data: {
        requestId: id,
        type: "NOTE",
        adminId: admin.id,
        payload: { text },
      },
    });
    refresh(id);
    return { id };
  },
  { action: "ADD_NOTE", entity: "OrderRequest" },
);

/** ردّ بالبريد على الزبون: يُرسَل عبر Resend ويُسجَّل في الخط الزمني (نجاحاً أو فشلاً). */
const reply = adminAction(
  replySchema,
  async ({ id, subject, body }, { admin }) => {
    const order = await db.orderRequest.findUnique({
      where: { id },
      select: { email: true, locale: true },
    });
    if (!order) throw new ActionError("NOT_FOUND");
    if (!order.email) throw new ActionError("NO_CUSTOMER_EMAIL");

    const locale = order.locale === "en" ? "en" : "ar";
    const siteName = (await emailTranslator(locale, "Site"))("name");
    const footer = (await emailTranslator(locale, "Emails.Reply"))("footer");
    const result = await sendEmail({
      to: order.email,
      subject,
      kind: "ADMIN_REPLY",
      react: NotificationEmail({
        locale,
        siteName,
        preview: subject,
        heading: subject,
        body,
        footer,
      }),
    });
    await recordEmailActivity({
      requestId: id,
      kind: "ADMIN_REPLY",
      result,
      subject,
      adminId: admin.id,
    });
    refresh(id);
    if (!result.ok) throw new ActionError("EMAIL_FAILED");
    return { id };
  },
  { action: "EMAIL_REPLY", entity: "OrderRequest" },
);

/**
 * تأكيد يدوي لموافقة واتساب بعد أن ردّ الزبون «نعم» على رسالة التأكيد. يُضيف سجل موافقة جديداً
 * (لا تعديل لأي سجل قديم) ويُدوَّن في الخط الزمني للطلب. لا يعمل إلا إن كانت آخر موافقة للرقم «بانتظار التأكيد».
 */
const confirmWhatsapp = adminAction(
  confirmWhatsappConsentSchema,
  async ({ id }, { admin }) => {
    const order = await db.orderRequest.findUnique({
      where: { id },
      select: { phone: true, phoneHasWhatsapp: true },
    });
    if (!order) throw new ActionError("NOT_FOUND");
    const result = await confirmConsent({
      channel: "WHATSAPP",
      phone: order.phone,
      source: "ADMIN_CONFIRMATION",
      consentText:
        "Confirmed manually by admin after the customer replied on WhatsApp",
    });
    if (result === "NOT_PENDING") throw new ActionError("NOT_PENDING");
    if (result === "CONFIRMED")
      await db.requestActivity.create({
        data: {
          requestId: id,
          type: "NOTE",
          adminId: admin.id,
          payload: { text: "WhatsApp marketing consent confirmed manually" },
        },
      });
    refresh(id);
    return { id, already: result === "ALREADY" };
  },
  { action: "CONFIRM_WHATSAPP_CONSENT", entity: "OrderRequest" },
);

const changeMessageStatus = adminAction(
  messageStatusSchema,
  async ({ id, status }) => {
    const message = await db.contactMessage.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!message) throw new ActionError("NOT_FOUND");
    await db.contactMessage.update({ where: { id }, data: { status } });
    for (const locale of ["ar", "en"]) {
      revalidatePath(`/${locale}/admin/messages`);
      revalidatePath(`/${locale}/admin/messages/${id}`);
    }
    return { id, status };
  },
  { action: "STATUS_CHANGE", entity: "ContactMessage" },
);

export async function changeOrderStatus(input: unknown) {
  return changeStatus(input);
}
export async function addOrderNote(input: unknown) {
  return addNote(input);
}
export async function replyToOrder(input: unknown) {
  return reply(input);
}
export async function changeContactMessageStatus(input: unknown) {
  return changeMessageStatus(input);
}
export async function confirmWhatsappConsentAction(input: unknown) {
  return confirmWhatsapp(input);
}
