# STATE — Quản trị Hành chính Nhân sự (AI-Powered HRM)
Cập nhật: 2026-11-27 13:15 (+07:00)

## Đã hoàn tất (`[QA PASS]` & `SECURITY: PASS`)
1. **Khóa cứng 1 model LLM duy nhất (`gemini-3.1-flash-lite`)**:
   - `src/app/api/hrm/copilot/route.ts`: khóa `LOCKED_COPILOT_MODEL = 'gemini-3.1-flash-lite'` (`https://generativelanguage.googleapis.com/v1beta/openai`), `ALLOWED_COPILOT_ENV_KEYS = ['GEMINI_API_KEY']` (không đọc `GEMINI_MODEL`/`ANTHROPIC_*`/`COPILOT_LLM_*`); gỡ toàn bộ auto-spawn `:8001` (`llama-server.exe`), Anthropic và multi-tier backup; lỗi/thiếu key rơi sạch về fallback deterministic kèm `isTrueLlmFallback: true` + `fallbackReason`.
   - `scripts/dev-all.mjs` & `package.json:13` & `.env.example:1-5`: bỏ tự bật `:8001` khi chạy `npm run dev` / `dev:3005`, giữ nguyên `:8002` Periocular ONNX & đồng bộ route `:3000`; `.env.example` chỉ giữ `HRM_SESSION_SECRET` và `GEMINI_API_KEY`. (`scripts/wake-copilot-space.mjs` và `models/` giữ nguyên trên đĩa, không xóa.)
2. **Kiểm chứng (`#304`)**: `:8001` không còn chạy (`false`), `:3000/app` (`layout.css` 151,981B) & `:8002/health` `200 OK`, `GET /api/hrm/copilot` trả `{ status: 'ONLINE', model: 'gemini-3.1-flash-lite', provider: 'gemini-cloud' }`; `npx tsc --noEmit` PASS, `test-copilot-router.mjs` **170/170**, `test-model-router-bridge.mjs` **9/9**, `npm test` **5/5**, Live PASS, `SECURITY: PASS`.

## Dịch vụ đang chạy local
- Next.js: `http://localhost:3000` (terminal `:3000`) · Periocular ONNX: `http://127.0.0.1:8002` (`200 ok`) · Copilot LLM: duy nhất `gemini-3.1-flash-lite` (Google AI Studio).

## Bước tiếp theo
- Chưa commit/push theo `§0`; người dùng nhớ thu hồi (revoke) key cũ từng dán trên chat và dùng key mới trong `.env`.
