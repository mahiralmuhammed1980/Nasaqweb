import { describe, expect, it } from "vitest";
import {
  activeConsent,
  consentStatus,
  channelsForForm,
  currentConsent,
  activeConsentHolders,
  withdrawalIdentities,
  type HolderRow,
  type ConsentRow,
} from "./consent";

const at = (n: number) => new Date(2026, 0, n);
const row = (
  channel: ConsentRow["channel"],
  granted: boolean,
  day: number,
): ConsentRow => ({ channel, granted, createdAt: at(day) });

describe("currentConsent", () => {
  it("لا سجلات: لم يوافق على شيء", () => {
    expect(currentConsent([])).toEqual({
      EMAIL: false,
      WHATSAPP: false,
      SMS: false,
    });
  });
  it("آخر سجل لكل قناة هو الحاسم، بغض النظر عن ترتيب الإدخال", () => {
    const state = currentConsent([
      row("EMAIL", false, 5),
      row("EMAIL", true, 1),
      row("WHATSAPP", true, 2),
    ]);
    expect(state).toEqual({ EMAIL: false, WHATSAPP: true, SMS: false });
  });
  it("موافقة بعد سحب تعيد التفعيل", () => {
    expect(
      currentConsent([
        row("SMS", true, 1),
        row("SMS", false, 2),
        row("SMS", true, 3),
      ]).SMS,
    ).toBe(true);
  });
  it("القنوات مستقلة", () => {
    expect(currentConsent([row("EMAIL", false, 9)]).WHATSAPP).toBe(false);
  });
});

describe("channelsForForm", () => {
  it("البريد وواتساب حسب ما قدّمه الزائر فقط", () => {
    expect(channelsForForm({ email: "a@b.c", phoneHasWhatsapp: true })).toEqual(
      ["EMAIL", "WHATSAPP"],
    );
    expect(channelsForForm({ email: null, phoneHasWhatsapp: true })).toEqual([
      "WHATSAPP",
    ]);
    expect(channelsForForm({ email: "a@b.c" })).toEqual(["EMAIL"]);
    expect(channelsForForm({})).toEqual([]);
  });
});

describe("activeConsent (الموافقة السارية للتصدير التسويقي)", () => {
  const at = (n: number) => new Date(2026, 0, 1, 0, n);
  it("موافقة غير مؤكَّدة لا تُعدّ سارية", () => {
    const rows: ConsentRow[] = [
      { channel: "EMAIL", granted: true, verified: false, createdAt: at(1) },
    ];
    expect(activeConsent(rows).EMAIL).toBe(false);
    expect(currentConsent(rows).EMAIL).toBe(true);
  });
  it("تصير سارية بعد سجل تأكيد جديد (لا تعديل للقديم)", () => {
    const rows: ConsentRow[] = [
      { channel: "EMAIL", granted: true, verified: false, createdAt: at(1) },
      { channel: "EMAIL", granted: true, verified: true, createdAt: at(2) },
    ];
    expect(activeConsent(rows).EMAIL).toBe(true);
  });
  it("الانسحاب بعد التأكيد يُبطلها، والتأكيد لا يسبق الانسحاب", () => {
    const rows: ConsentRow[] = [
      { channel: "WHATSAPP", granted: true, verified: true, createdAt: at(1) },
      {
        channel: "WHATSAPP",
        granted: false,
        verified: false,
        createdAt: at(2),
      },
    ];
    expect(activeConsent(rows).WHATSAPP).toBe(false);
  });
  it("الحالة لكل قناة مستقلة، وغياب السجل = لا موافقة", () => {
    const rows: ConsentRow[] = [
      { channel: "EMAIL", granted: true, verified: true, createdAt: at(1) },
      { channel: "WHATSAPP", granted: true, verified: false, createdAt: at(1) },
    ];
    expect(activeConsent(rows)).toEqual({
      EMAIL: true,
      WHATSAPP: false,
      SMS: false,
    });
  });
});

describe("consentStatus", () => {
  const at = (n: number) => new Date(2026, 0, 1, 0, n);
  it("NONE ثم PENDING ثم ACTIVE ثم REVOKED", () => {
    const g = (verified: boolean, n: number): ConsentRow => ({
      channel: "EMAIL",
      granted: true,
      verified,
      createdAt: at(n),
    });
    expect(consentStatus([]).EMAIL).toBe("NONE");
    expect(consentStatus([g(false, 1)]).EMAIL).toBe("PENDING");
    expect(consentStatus([g(false, 1), g(true, 2)]).EMAIL).toBe("ACTIVE");
    expect(
      consentStatus([
        g(false, 1),
        g(true, 2),
        { channel: "EMAIL", granted: false, createdAt: at(3) },
      ]).EMAIL,
    ).toBe("REVOKED");
  });
});

describe("withdrawalIdentities", () => {
  it("يجمع هوية الحساب وهويات الطلبات بلا تكرار ويتجاهل الفارغ", () => {
    const out = withdrawalIdentities({ email: "A@x.com", phone: "+962791" }, [
      { email: "a@x.com", phone: "+962791" },
      { email: "b@x.com", phone: null },
      { email: null, phone: null },
    ]);
    expect(out).toEqual([
      { email: "a@x.com", phone: "+962791" },
      { email: "b@x.com", phone: null },
    ]);
  });
});

describe("activeConsentHolders", () => {
  const h = (
    over: Partial<HolderRow> & { createdAt: Date; granted: boolean },
  ): HolderRow => ({
    channel: "EMAIL",
    verified: true,
    email: "a@x.com",
    phone: null,
    userId: null,
    source: "ORDER_FORM",
    ...over,
  });
  it("يستبعد من انسحب بعد موافقته ومن لم يؤكّد", () => {
    const out = activeConsentHolders(
      [
        h({ createdAt: at(1), granted: true, email: "stay@x.com" }),
        h({ createdAt: at(1), granted: true, email: "left@x.com" }),
        h({ createdAt: at(2), granted: false, email: "left@x.com" }),
        h({
          createdAt: at(1),
          granted: true,
          verified: false,
          email: "pending@x.com",
        }),
      ],
      "EMAIL",
    );
    expect(out.map((r) => r.email)).toEqual(["stay@x.com"]);
  });
  it("يعيد من انسحب ثم وافق ثانية، ويفصل القنوات ويطابق البريد بلا حساسية للحروف", () => {
    const out = activeConsentHolders(
      [
        h({ createdAt: at(1), granted: true, email: "Back@x.com" }),
        h({ createdAt: at(2), granted: false, email: "back@x.com" }),
        h({ createdAt: at(3), granted: true, email: "BACK@x.com" }),
        h({
          createdAt: at(1),
          granted: true,
          channel: "WHATSAPP",
          email: null,
          phone: "+962791",
        }),
      ],
      "EMAIL",
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.createdAt).toEqual(at(3));
  });
});
