export const CONSENT_CHANNELS = ["EMAIL", "WHATSAPP", "SMS"] as const;
export type ConsentChannelId = (typeof CONSENT_CHANNELS)[number];

/** رقم إصدار نص الموافقة. يُرفع عند تغيير الصياغة (الأقدم يبقى محفوظاً بنصه). */
export const CONSENT_POLICY_VERSION = 1;

export type ConsentRow = {
  channel: ConsentChannelId;
  granted: boolean;
  /** موافقة مؤكَّدة (انظر ConsentRecord.verified) */
  verified?: boolean;
  createdAt: Date;
};

/** الحالة الحالية = آخر سجل لكل قناة؛ غياب السجل يعني «لم يوافق». */
export function currentConsent(
  records: readonly ConsentRow[],
): Record<ConsentChannelId, boolean> {
  const state: Record<ConsentChannelId, boolean> = {
    EMAIL: false,
    WHATSAPP: false,
    SMS: false,
  };
  const latest = new Map<ConsentChannelId, Date>();
  for (const record of records) {
    const seen = latest.get(record.channel);
    if (!seen || record.createdAt.getTime() >= seen.getTime()) {
      latest.set(record.channel, record.createdAt);
      state[record.channel] = record.granted;
    }
  }
  return state;
}

/**
 * القنوات التي تشملها خانة الموافقة الواحدة في نموذجي الطلب والتواصل:
 * البريد إن قدّم بريداً، وواتساب إن أكد أن رقمه عليه واتساب. SMS لا يُمنح من النماذج العامة.
 */
export function channelsForForm(input: {
  email?: string | null;
  phoneHasWhatsapp?: boolean;
}): ConsentChannelId[] {
  const channels: ConsentChannelId[] = [];
  if (input.email) channels.push("EMAIL");
  if (input.phoneHasWhatsapp) channels.push("WHATSAPP");
  return channels;
}

/**
 * الموافقة السارية للتسويق = آخر سجل لكل قناة يكون granted وverified معاً.
 * موافقة غير مؤكَّدة (بريد لم يُنقر رابط تأكيده، أو رقم واتساب لم يؤكده المدير) لا تدخل التصدير التسويقي.
 * (currentConsent أعلاه يبقى للإلغاء: نُسجّل الانسحاب حتى للموافقة غير المؤكدة.)
 */
export function activeConsent(
  records: readonly ConsentRow[],
): Record<ConsentChannelId, boolean> {
  const state: Record<ConsentChannelId, boolean> = {
    EMAIL: false,
    WHATSAPP: false,
    SMS: false,
  };
  const latest = new Map<ConsentChannelId, Date>();
  for (const record of records) {
    const seen = latest.get(record.channel);
    if (!seen || record.createdAt.getTime() >= seen.getTime()) {
      latest.set(record.channel, record.createdAt);
      state[record.channel] = record.granted && record.verified === true;
    }
  }
  return state;
}

export type ConsentStatus = "NONE" | "PENDING" | "ACTIVE" | "REVOKED";

/**
 * حالة كل قناة للعرض في الإدارة: NONE لا سجلات، PENDING موافقة بانتظار التأكيد،
 * ACTIVE موافقة مؤكَّدة سارية، REVOKED آخر سجل انسحاب.
 */
export function consentStatus(
  records: readonly ConsentRow[],
): Record<ConsentChannelId, ConsentStatus> {
  const out: Record<ConsentChannelId, ConsentStatus> = {
    EMAIL: "NONE",
    WHATSAPP: "NONE",
    SMS: "NONE",
  };
  const latest = new Map<ConsentChannelId, Date>();
  for (const record of records) {
    const seen = latest.get(record.channel);
    if (!seen || record.createdAt.getTime() >= seen.getTime()) {
      latest.set(record.channel, record.createdAt);
      out[record.channel] = !record.granted
        ? "REVOKED"
        : record.verified === true
          ? "ACTIVE"
          : "PENDING";
    }
  }
  return out;
}

export type ContactIdentity = { email: string | null; phone: string | null };

/**
 * هويات الاتصال التي يجب أن تُسجَّل لها سجلات السحب عند حذف الحساب:
 * بريد/هاتف الحساب، وكل بريد أو هاتف مختلف استُخدم في طلباته (قد تكون الموافقة مرتبطة به).
 * بلا تكرار، وبلا هوية فارغة.
 */
export function withdrawalIdentities(
  user: ContactIdentity,
  orders: readonly ContactIdentity[],
): ContactIdentity[] {
  const seen = new Set<string>();
  const out: ContactIdentity[] = [];
  for (const item of [user, ...orders]) {
    const email = item.email?.trim().toLowerCase() || null;
    const phone = item.phone?.trim() || null;
    if (!email && !phone) continue;
    const key = `${email ?? ""}|${phone ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ email, phone });
  }
  return out;
}

export type HolderRow = ConsentRow & {
  email: string | null;
  phone: string | null;
  userId: string | null;
  source: string;
};

/** مفتاح الهوية لقناة: البريد للبريد، والهاتف لواتساب وSMS. */
export function consentKey(
  row: Pick<HolderRow, "channel" | "email" | "phone">,
): string | null {
  const key =
    row.channel === "EMAIL"
      ? row.email?.trim().toLowerCase()
      : row.phone?.trim();
  return key || null;
}

/**
 * من موافقتهم الحالية سارية على قناة (التصدير التسويقي): آخر سجل لكل هوية يجب أن يكون
 * granted وverified معاً. من انسحب بعد موافقته، أو لم يؤكّد، لا يظهر.
 */
export function activeConsentHolders(
  records: readonly HolderRow[],
  channel: ConsentChannelId,
): HolderRow[] {
  const latest = new Map<string, HolderRow>();
  for (const record of records) {
    if (record.channel !== channel) continue;
    const key = consentKey(record);
    if (!key) continue;
    const seen = latest.get(key);
    if (!seen || record.createdAt.getTime() >= seen.createdAt.getTime())
      latest.set(key, record);
  }
  return [...latest.values()].filter((r) => r.granted && r.verified === true);
}
