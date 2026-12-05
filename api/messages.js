import { neon } from "@neondatabase/serverless";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...headers
    }
  });
}

export default {
  async fetch(request) {
    const { method } = request;

    if (method !== "GET" && method !== "POST") {
      return json({ error: "許可されていないメソッドです。" }, 405, {
        Allow: "GET, POST"
      });
    }

    if (!process.env.DATABASE_URL) {
      return json({ error: "データベースが設定されていません。" }, 500);
    }

    const sql = neon(process.env.DATABASE_URL);

    try {
      if (method === "GET") {
        const messages = await sql`
          SELECT id, nickname, body, created_at AS "createdAt"
          FROM messages
          ORDER BY created_at DESC, id DESC
          LIMIT 50
        `;
        return json(messages);
      }

      let input;
      try {
        input = await request.json();
      } catch {
        return json({ error: "正しいJSONを送信してください。" }, 400);
      }

      if (
        input === null ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        typeof input.nickname !== "string" ||
        typeof input.body !== "string"
      ) {
        return json({ error: "nicknameとbodyを文字列で指定してください。" }, 400);
      }

      const nickname = input.nickname.trim();
      const body = input.body.trim();

      if (
        nickname.length < 1 ||
        nickname.length > 20 ||
        body.length < 1 ||
        body.length > 140
      ) {
        return json({
          error: "ニックネームは1〜20文字、ひとことは1〜140文字で入力してください。"
        }, 400);
      }

      const rows = await sql`
        INSERT INTO messages (nickname, body)
        VALUES (${nickname}, ${body})
        RETURNING id, nickname, body, created_at AS "createdAt"
      `;

      return json(rows[0], 201);
    } catch (error) {
      console.error("messages API error:", error);
      return json({ error: "サーバーでエラーが発生しました。" }, 500);
    }
  }
};
