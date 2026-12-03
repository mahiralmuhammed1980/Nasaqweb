import "@/lib/zod-jitless";
import { z } from "zod";
import { normalizePhone } from "@/lib/phone";
import { CONSENT_CHANNELS } from "@/lib/consent";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const optionalPhone = z
  .string()
  .trim()
  .max(40)
  .nullish()
  .transform((value, ctx) => {
    if (!value) return null;
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "invalidPhone" });
      return null;
    }
    return normalized;
  });

export const profileSchema = z.object({
  name: z.string().trim().min(2, "required").max(120),
  phone: optionalPhone,
  company: optionalText(120),
  locale: z.enum(["ar", "en"]),
});
export type ProfileInput = z.input<typeof profileSchema>;

export const consentChoiceSchema = z.object({
  channel: z.enum(CONSENT_CHANNELS),
  granted: z.boolean(),
});

/** شاشة الترحيب: الاسم والهاتف اختياريان، وكل قناة خانة مستقلة غير محددة مسبقاً. */
export const onboardingSchema = z.object({
  name: z.string().trim().min(2, "required").max(120),
  phone: optionalPhone,
  email: z.boolean(),
  whatsapp: z.boolean(),
  locale: z.enum(["ar", "en"]),
});

export const deleteAccountSchema = z.object({ confirm: z.literal(true) });
