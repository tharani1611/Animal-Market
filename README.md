# Animal Marketplace

A production‑ready full‑stack marketplace for pets (sale & adoption) built with:

- **Frontend**: Next.js 15, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: NestJS (TypeScript) with Prisma ORM
- **Database**: PostgreSQL (Supabase compatible)
- **Auth**: JWT + Google OAuth
- **Media**: Cloudinary
- **Realtime**: Socket.io
- **Payments**: Razorpay
- **Deploy**: Vercel (frontend) & Railway/AWS (backend)

The repository follows a monorepo layout:
```
animal-marketplace/
├─ frontend/          # Next.js app
├─ backend/           # NestJS API
├─ prisma/            # Prisma schema & migrations
├─ .env.example       # Example environment variables
├─ docker-compose.yml # Local dev stack
├─ README.md
└─ docs/api/openapi.json
```
