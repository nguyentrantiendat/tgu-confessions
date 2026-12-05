# TGU Confessions

An open-source community platform for students of Tien Giang University (TGU), Vietnam: an anonymous confession board, a moderation dashboard for volunteer admins, and a free toolbox of Vietnamese-language web tools that replace expensive paid software.

**Live site:** https://tgu-confessions.pages.dev

> 🇻🇳 Nền tảng cộng đồng mã nguồn mở cho sinh viên TGU: gửi confession ẩn danh, trang quản trị cho đội admin tình nguyện, và bộ công cụ web tiếng Việt miễn phí thay cho các phần mềm tính phí cao.

## Why

Design and engineering students are expected to use Adobe Creative Cloud, AutoCAD, Substance, Canva Pro, CapCut Pro, AI voice/image tools and more. Together that costs far more than most Vietnamese students can afford. This project builds affordable, Vietnamese-language alternatives that run in the browser. The core stays free; a very low-cost tier may later cover server and AI costs.

## Usage so far

- About 775 confessions processed and about 400 published posts tracked on the Facebook Page
- 605 accounts on the anonymous chat
- 8 volunteer student moderators using the admin dashboard
- About 700 page views in the first 3 days of built-in traffic counting (Dec 2026)

## Features

### Confessions
- Anonymous submission with image attachments
- Review workflow (pending, approved, rejected, edited), comments and feedback
- One-click "Copy" in the exact Fanpage format: `#number` / content / `#Category #TGUCFS`

### Admin dashboard (`admin.html`)
- Roles: Owner, deputy, moderator, with per-tab permissions checked on the server
- **Fanpage audit**: scans the Facebook Page through the Graph API, matches posts to confession numbers, shows what is live, and records which Page admin posted it (one-click marking, admin-name picker)
- **Points and leaderboards** for volunteer moderators (approving, image editing, Page posting)
- Audit log of every admin action

### Student toolbox (`/congcu/`)
20 live tools, free during the beta: AI video, AI image, AI copywriting, AI voice, summarize and translate, prompt library, video downloader, photo editor, graphic design, audio, 2D animation, motion effects, UI/UX design, vector drawing, Craft Anything, 2D CAD, PBR materials, 3D texture painting, Word-style editor, PDF tools. The tool list is data-driven (`cloudflare-site/congcu/danh-sach.json`) and managed from a tools admin page.

### Community
Anonymous end-to-end-encrypted chat, a photo library, a marketplace, job board, chess and Chinese chess, a PWA app shell and themes.

## Stack

| Layer | Tech |
|---|---|
| Hosting and frontend | Cloudflare Pages (static HTML/CSS/JS, no build step) |
| API | Cloudflare Pages Functions: `functions/api/[[path]].js` |
| Database | Cloudflare D1 (SQLite): `tgu-chat`, `tgu-thuvien`, `tgu-anh-cfs` |
| AI | Cloudflare Workers AI plus external providers (keys stored as secrets) |
| Confession store and admin auth | Google Apps Script plus Google Sheets (`apps-script/`) |
| Video downloader | Python (FastAPI and yt-dlp) on Render: [tgu-video-downloader](https://github.com/nguyentrantiendat/tgu-video-downloader) |

## Project layout

```
cloudflare-site/      Static site (pages, admin, tools in /congcu, themes, PWA)
functions/api/        Pages Functions API (chat, tools, admin, Fanpage audit, points)
apps-script/          Google Apps Script backends (staff permissions, marketplace)
schema.sql            D1 base schema (other tables are created on demand by the API)
wrangler.toml         Cloudflare Pages + D1 bindings
```

## Run it yourself

1. Install Node.js, then log in: `npx wrangler login`
2. Create D1 databases and put their IDs in `wrangler.toml`:
   `npx wrangler d1 create tgu-chat` (and the same for `tgu-thuvien`, `tgu-anh-cfs`)
3. Apply the schema: `npx wrangler d1 execute tgu-chat --remote --file schema.sql`
4. Local dev: `npx wrangler pages dev cloudflare-site`
5. Deploy: `npx wrangler pages deploy cloudflare-site --project-name <your-project>`
6. Deploy the Apps Script files and replace the Apps Script URLs in the HTML with your own.

Secrets (Facebook Page token, AI provider keys) are never committed. They are entered in the admin dashboard or set as Cloudflare secrets.

## Built with Claude

Most of this codebase is developed and maintained by a single student developer working with [Claude Code](https://claude.com/claude-code): features, debugging production issues, database migrations and deployments.

## License

[MIT](LICENSE). Feel free to fork it and run it for your own school.
