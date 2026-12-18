# ژورنال معاملات آپشن بورس ایران و بورس کالا (Next.js + Prisma + PostgreSQL)

پروژه کامل آماده اجرا به صورت لوکال و انتشار روی **Vercel** با احراز هویت واقعی (کوکی امضاشده `HttpOnly` + `bcryptjs`)، دیتابیس PostgreSQL (پیشنهادی: Neon)، اطلاعات اکسل `Option Journal.xlsx`، پشتیبانی از ۱ تا ۱۰ پا، تقویم شمسی، نمادهای بورس کالا و سهام، و کسر خودکار کارمزد از سود/زیان.

## راه‌اندازی لوکال (macOS)

```bash
npm install
cp .env.example .env
# مقدار DATABASE_URL و AUTH_SECRET را در .env قرار دهید
npx prisma db push
npx prisma db seed
npm run dev
```

## انتشار روی Vercel

1. پروژه را در GitHub پوش کنید و در Vercel **Import** کنید.
2. در **Settings → Environment Variables** متغیرهای زیر را تنظیم کنید:
   - `DATABASE_URL`
   - `AUTH_SECRET` (رشته تصادفی حداقل ۳۲ کاراکتری)
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` (اختیاری برای seed)
3. پس از اولین Deploy، در ترمینال لوکال (با `DATABASE_URL` تولید) یک بار `npx prisma db seed` اجرا کنید تا کاربر اولیه و معاملات اکسل ساخته شوند.
