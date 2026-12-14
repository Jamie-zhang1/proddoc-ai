import { NextResponse } from "next/server";
import type { TestAiResponse } from "@/lib/types";
import { checkRateLimit } from "@/lib/rate-limit";

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
};

const missingConfigMessage =
  "尚未配置模型服务，请联系管理员。";

function resolveChatCompletionUrl(baseUrl: string) {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  return trimmed.endsWith("/chat/completions") ? trimmed : `${trimmed}/chat/completions`;
}

function jsonError(message: string, status = 400) {
  return NextResponse.json<TestAiResponse>({ ok: false, error: message }, { status });
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  if (!checkRateLimit(ip, 10, 60000)) {
    return NextResponse.json<TestAiResponse>({ ok: false, error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }

  const deepSeekKey = process.env.DEEPSEEK_API_KEY;
  const apiKey = deepSeekKey || process.env.AI_API_KEY;
  const baseUrl = deepSeekKey ? "https://api.deepseek.com" : process.env.AI_BASE_URL;
  const model = deepSeekKey ? "deepseek-v4-pro" : process.env.AI_MODEL;

  if (!apiKey || !baseUrl || !model) {
    return jsonError(missingConfigMessage, 500);
  }

  try {
    new URL(baseUrl);
  } catch {
    return jsonError("AI_BASE_URL 不是合法 URL，请检查 .env.local 配置。", 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(resolveChatCompletionUrl(baseUrl), {
      redirect: "error",
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        ...(model === "deepseek-v4-pro" ? {thinking: {type:"disabled"}} : {}),
        temperature: 0,
        messages: [
          {
            role: "user",
            content: "请回复：连接正常",
          },
        ],
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as ChatCompletionResponse | null;

    if (!response.ok) {
      return jsonError(`模型服务连接失败，状态码：${response.status}`, response.status);
    }

    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return jsonError("模型服务已响应，但没有返回有效内容。", 502);
    }

    return NextResponse.json<TestAiResponse>({ ok: true, message: "API 连接正常" });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return jsonError("API 连接测试超时，请检查模型服务地址或网络。", 504);
    }

    return jsonError("API 连接测试失败。", 502);
  } finally {
    clearTimeout(timeout);
  }
}
