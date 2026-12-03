# نسق (Nasaq)

موقع لعرض التطبيقات التي أبيعها (تطبيقات سطح مكتب EXE، وتطبيقات ويب SaaS، وتطبيقات أندرويد APK) والأجهزة المرتبطة بها. لا يوجد دفع إلكتروني: الزبون يرسل طلباً وأتواصل معه.

- المواصفات: [`docs/SPEC.md`](docs/SPEC.md) · سجل التقدم والقرارات: [`docs/PROGRESS.md`](docs/PROGRESS.md) · مراجعة الأمان: [`docs/SECURITY-REVIEW.md`](docs/SECURITY-REVIEW.md)
- التقنيات: Next.js (App Router) + TypeScript، Tailwind، next-intl (العربية افتراضية RTL)، PostgreSQL + Prisma، Auth.js v5، Resend، PostHog، Cloudflare R2 وTurnstile، Upstash.

## التشغيل المحلي

المتطلبات: Node 22، pnpm، وPostgreSQL 16 يعمل محلياً.

```bash
pnpm install
cp .env.example .env        # ثم عبّئ المتغيرات (انظر الجدول أدناه)
pnpm prisma migrate deploy  # يطبّق كل الـ migrations
pnpm db:seed                # بيانات تجريبية (3 منتجات، عرض، أجهزة، فيديو ومقال)
pnpm dev                    # http://localhost:3000
```

الحد الأدنى للتشغيل: `DATABASE_URL` و`AUTH_SECRET` و`NEXT_PUBLIC_SITE_URL`. غياب أي خدمة اختيارية (Google، Resend، R2، Turnstile، Upstash، PostHog) يعطّل ميزتها فقط ولا يكسر الموقع. بلا `RESEND_API_KEY` يُطبع رابط الدخول في الطرفية خارج الإنتاج.

حساب المدير: ضع بريدك في `ADMIN_EMAIL` ثم سجّل الدخول بالبريد (أو Google)؛ يُرقّى حسابك إلى `ADMIN` تلقائياً.

### الأوامر

| الأمر                                | الوظيفة                                        |
| ------------------------------------ | ---------------------------------------------- |
| `pnpm dev` / `pnpm build`            | تشغيل محلي / بناء الإنتاج                      |
| `pnpm lint` · `pnpm typecheck`       | ESLint · فحص الأنواع                           |
| `pnpm test`                          | اختبارات الوحدات (Vitest)                      |
| `pnpm test:e2e`                      | اختبارات Playwright (تحتاج بناءً وقاعدة بيانات) |
| `pnpm db:migrate` · `pnpm db:studio` | migration جديدة محلياً · Prisma Studio          |

قبل أي commit: `pnpm lint && pnpm typecheck && pnpm test`.

## متغيرات البيئة

القائمة الكاملة مع الوصف في [`.env.example`](.env.example) (يُحدَّث مع كل متغير جديد). الأسرار في متغيرات البيئة فقط، ولا تُرفع إلى git.

| المجموعة       | المتغيرات                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| الموقع         | `NEXT_PUBLIC_SITE_URL`، `ADMIN_EMAIL`، `IP_HASH_SALT` (سلسلة عشوائية طويلة مستقلة عن `AUTH_SECRET`)     |
| قاعدة البيانات | `DATABASE_URL`، `DIRECT_URL` (اختياري للـ migrations)                                                   |
| الدخول         | `AUTH_SECRET`، و`AUTH_GOOGLE_*`، `AUTH_FACEBOOK_*`، `AUTH_MICROSOFT_ENTRA_ID_*`                         |
| البريد         | `RESEND_API_KEY`، `EMAIL_FROM`                                                                          |
| التحليلات      | `NEXT_PUBLIC_POSTHOG_KEY`، `NEXT_PUBLIC_POSTHOG_HOST`، `POSTHOG_PERSONAL_API_KEY`، `POSTHOG_PROJECT_ID` |
| التخزين        | `R2_*`، `NEXT_PUBLIC_R2_PUBLIC_URL`                                                                     |
| الحماية        | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`، `TURNSTILE_SECRET_KEY`، `UPSTASH_REDIS_REST_URL/TOKEN`                |

## النشر (Vercel)

1. اربط المستودع بمشروع Vercel (المنطقة `fra1` في `vercel.json`، وNode 22).
2. أضف المتغيرات أعلاه في Settings ← Environment Variables (الإنتاج والمعاينة).
3. `vercel-build` (في `scripts/vercel-build.mjs`) يطبّق الـ migrations المعلّقة **في فرع الإنتاج فقط**، ولا يغيّر قاعدة البيانات في المعاينات.
4. كل Pull Request يجب أن ينجح فيه CI (`lint` و`typecheck` و`test` ثم بناء واختبارات E2E) قبل الدمج إلى `main`.
5. بعد تغيير أي متغير `NEXT_PUBLIC_*` أعد النشر (تُدمج وقت البناء).

أي تغيير في المخطط = migration جديدة (`pnpm db:migrate`)؛ لا تُعدَّل migrations قديمة.

### الأمان

ترويسات الأمان في `next.config.ts` وسياسة CSP في `src/proxy.ts` (تبنيها `src/lib/security/csp.ts`). `frame-src` يسمح بـ YouTube وBunny وTurnstile ونطاقات `demoUrl` للمنتجات المنشورة فقط (تتأخر دقيقة كحد أقصى بعد نشر نطاق جديد). `script-src` يحتاج `'unsafe-inline'` لسكربتات Next.js المضمَّنة. عند إضافة خدمة خارجية جديدة (سكربت أو اتصال) أضف نطاقها إلى `csp.ts`؛ يلتقط اختبار `e2e/security.spec.ts` أي انتهاك.

## النسخ الاحتياطي لقاعدة البيانات

1. **من مزوّد القاعدة (الأساس):** فعّل النسخ التلقائي/الاستعادة لنقطة زمنية في لوحة Prisma Postgres (أو مزوّدك) وتحقق من مدة الاحتفاظ. جرّب استعادة حقيقية مرة على الأقل قبل الاعتماد عليها.
2. **نسخة يدوية مستقلة:** شغّل أسبوعياً (أو قبل أي migration كبيرة):

   ```bash
   DIRECT_URL="postgresql://..." ./scripts/backup-db.sh
   ```

   ينتج ملف `backups/nasaq-<الوقت>.dump` (مستبعد من git؛ يحوي بيانات الزبائن فخزّنه مشفّراً).

3. **الاستعادة** إلى قاعدة فارغة:

   ```bash
   pg_restore --no-owner --no-privileges --dbname "postgresql://..." backups/nasaq-XXXX.dump
   ```

ملاحظة: جدول `ConsentRecord` للإضافة فقط (مشغّل في قاعدة البيانات يمنع التعديل والحذف)، وهو إثبات الموافقات، فاحرص على بقائه ضمن النسخ.

## هيكل المشروع

```
src/app/[locale]/(public|account)/, admin/   الصفحات
src/server/actions|queries/                  الكتابة (Server Actions) والقراءة
src/validators/                              مخططات Zod
src/lib/                                     أدوات (auth، analytics، email، security، storage)
messages/ar.json, en.json                    النصوص (كل نص عبر next-intl)
prisma/                                      المخطط والـ migrations والـ seed
e2e/                                         اختبارات Playwright
```
