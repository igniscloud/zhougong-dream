use ignis_sdk::http::{Context, Router};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use wstd::http::{Body, Client, HeaderValue, Request, Response, Result, StatusCode};

const MAX_DREAM_CHARS: usize = 1200;
const MIN_DREAM_CHARS: usize = 8;

#[derive(Debug, Deserialize)]
struct InterpretRequest {
    dream: String,
    #[serde(default)]
    regenerate: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct DreamInterpretation {
    overview: String,
    traditional_meaning: String,
    emotional_clues: String,
    real_life_inspiration: String,
    gentle_reminder: String,
}

#[derive(Debug, Serialize)]
struct InterpretSuccess {
    ok: bool,
    source: &'static str,
    model: String,
    notice: Option<String>,
    result: DreamInterpretation,
}

#[derive(Debug, Serialize)]
struct ErrorPayload {
    ok: bool,
    code: &'static str,
    message: String,
    retryable: bool,
    fallback: Option<DreamInterpretation>,
}

#[wstd::http_server]
async fn main(req: Request<Body>) -> Result<Response<Body>> {
    let router = build_router();
    Ok(router.handle(req).await)
}

fn build_router() -> Router {
    let mut router = Router::new();

    router
        .get("/health", |_context: Context| async move {
            json_response(StatusCode::OK, &json!({ "ok": true, "service": "zhougong-dream-api" }))
        })
        .expect("register GET /health");

    router
        .options("/interpret", |_context: Context| async move {
            Response::builder()
                .status(StatusCode::NO_CONTENT)
                .header("access-control-allow-origin", "*")
                .header("access-control-allow-methods", "POST, OPTIONS")
                .header("access-control-allow-headers", "content-type")
                .body(Body::empty())
                .expect("options response")
        })
        .expect("register OPTIONS /interpret");

    router
        .post("/interpret", |context: Context| async move {
            match handle_interpret(context).await {
                Ok(response) => response,
                Err(error) => error_response(
                    StatusCode::BAD_REQUEST,
                    "bad_request",
                    error,
                    false,
                    None,
                ),
            }
        })
        .expect("register POST /interpret");

    router
}

async fn handle_interpret(context: Context) -> std::result::Result<Response<Body>, String> {
    let mut request = context.into_request();
    let payload: InterpretRequest = request
        .body_mut()
        .json()
        .await
        .map_err(|error| format!("请求内容不是有效 JSON：{error}"))?;

    let dream = normalize_dream(&payload.dream);
    validate_dream(&dream)?;

    let model = std::env::var("MINIMAX_MODEL").unwrap_or_else(|_| "MiniMax-M2.7".to_owned());
    let api_key = match std::env::var("MINIMAX_API_KEY") {
        Ok(value) if is_configured_api_key(&value) => value,
        _ => {
            let fallback = fallback_interpretation(&dream, payload.regenerate);
            let payload = InterpretSuccess {
                ok: true,
                source: "fallback",
                model,
                notice: Some("服务端未配置 MINIMAX_API_KEY，当前显示本地兜底解读。配置密钥后会改用异步 MiniMax 生成。".to_owned()),
                result: fallback,
            };
            return Ok(json_response(StatusCode::OK, &payload));
        }
    };

    match request_minimax_interpretation(&api_key, &model, &dream, payload.regenerate).await {
        Ok(result) => {
            let payload = InterpretSuccess {
                ok: true,
                source: "minimax",
                model,
                notice: None,
                result,
            };
            Ok(json_response(StatusCode::OK, &payload))
        }
        Err(error) => Ok(error_response(
            StatusCode::OK,
            "minimax_error",
            format!("MiniMax 解读暂时不可用：{error}"),
            true,
            Some(fallback_interpretation(&dream, payload.regenerate)),
        )),
    }
}

async fn request_minimax_interpretation(
    api_key: &str,
    model: &str,
    dream: &str,
    regenerate: bool,
) -> std::result::Result<DreamInterpretation, String> {
    let prompt = format!(
        "请解读以下梦境，必须只返回 JSON 对象，不要使用 Markdown。字段必须是 overview、traditional_meaning、emotional_clues、real_life_inspiration、gentle_reminder。每个字段用简体中文写 1 到 3 句，语气温和、克制，融合周公解梦式民俗寓意和自我反思，不要做绝对预测、医疗诊断、投资建议或重大人生决策承诺。\n\n梦境：{dream}\n\n{}",
        if regenerate {
            "这是一次重新解读，请换一个表达角度，但仍保持谨慎和温和。"
        } else {
            "这是首次解读，请先给清晰概览，再给传统寓意和现实启发。"
        }
    );

    let body = json!({
        "model": model,
        "messages": [
            {
                "role": "system",
                "name": "MiniMax AI",
                "content": "你是一位温和、克制的中文周公解梦助手。你的回答用于文化娱乐和自我反思，不用于现实预测、诊断或重大决策。"
            },
            {
                "role": "user",
                "name": "user",
                "content": prompt
            }
        ],
        "temperature": 0.9,
        "max_completion_tokens": 900
    });

    let base_url =
        std::env::var("MINIMAX_BASE_URL").unwrap_or_else(|_| "https://api.minimax.io/v1".to_owned());
    let endpoint = format!("{}/text/chatcompletion_v2", base_url.trim_end_matches('/'));

    let mut request = Request::post(endpoint)
        .header("authorization", format!("Bearer {api_key}"))
        .body(Body::from_json(&body).map_err(|error| error.to_string())?)
        .map_err(|error| error.to_string())?;

    request.headers_mut().insert(
        "content-type",
        HeaderValue::from_static("application/json; charset=utf-8"),
    );

    let mut response = Client::new()
        .send(request)
        .await
        .map_err(|error| error.to_string())?;
    let status = response.status();
    let response_text = response
        .body_mut()
        .str_contents()
        .await
        .map_err(|error| error.to_string())?
        .to_owned();

    if !status.is_success() {
        return Err(format!("HTTP {status}: {}", truncate(&response_text, 240)));
    }

    let value: Value = serde_json::from_str(&response_text)
        .map_err(|error| format!("MiniMax 返回非 JSON：{error}"))?;
    let output_text = value
        .get("choices")
        .and_then(Value::as_array)
        .and_then(|choices| choices.first())
        .and_then(|choice| choice.get("message"))
        .and_then(|message| message.get("content"))
        .and_then(Value::as_str)
        .ok_or_else(|| "MiniMax 响应中没有 choices[0].message.content".to_owned())?;
    let json_text = extract_json_object(output_text)
        .ok_or_else(|| "MiniMax 文本输出中没有 JSON 对象".to_owned())?;

    serde_json::from_str::<DreamInterpretation>(json_text)
        .map_err(|error| format!("结构化解读解析失败：{error}"))
}

fn extract_json_object(text: &str) -> Option<&str> {
    let start = text.find('{')?;
    let end = text.rfind('}')?;
    if end <= start {
        return None;
    }
    Some(&text[start..=end])
}

fn normalize_dream(input: &str) -> String {
    input
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .trim()
        .to_owned()
}

fn validate_dream(dream: &str) -> std::result::Result<(), String> {
    let count = dream.chars().count();
    if count < MIN_DREAM_CHARS {
        return Err("再补充一点梦境细节，会更容易解读。".to_owned());
    }
    if count > MAX_DREAM_CHARS {
        return Err(format!("梦境描述最多支持 {MAX_DREAM_CHARS} 字，请保留关键情节后再提交。"));
    }
    Ok(())
}

fn is_configured_api_key(value: &str) -> bool {
    let trimmed = value.trim();
    !trimmed.is_empty()
        && trimmed != "not-configured"
        && trimmed != "placeholder"
        && trimmed != "dummy"
}

fn fallback_interpretation(dream: &str, regenerate: bool) -> DreamInterpretation {
    let theme = if dream.contains('水') || dream.contains('河') || dream.contains('海') {
        "水与流动"
    } else if dream.contains("牙") || dream.contains("掉牙") {
        "变化与不安"
    } else if dream.contains("家") || dream.contains("屋") || dream.contains("房") {
        "归属与记忆"
    } else if dream.contains("追") || dream.contains("跑") {
        "压力与回避"
    } else {
        "近期心绪"
    };

    if regenerate {
        DreamInterpretation {
            overview: format!(
                "换一个角度看，这个梦也可以理解为你正在重新整理「{theme}」背后的期待。它不必被看成预告，更像是在提醒你给最近的心绪留一点空间。"
            ),
            traditional_meaning: "从传统解梦的表达来看，梦中显眼的场景常被视为气机转换、旧念浮动或新阶段将近的象征。这里更适合把它当作对生活节奏和人际牵挂的温和提示。".to_owned(),
            emotional_clues: "这一次可以把重点放在梦里最强烈的身体感受上：是放松、赶路、迟疑，还是被某件事牵引。那个感受往往比具体意象更贴近你当下的真实压力。".to_owned(),
            real_life_inspiration: "不妨挑一件最近反复想到的小事，先做一个很小的推进或整理。梦境里的画面可以作为提醒：把混杂的念头拆开，现实中的选择会更清楚。".to_owned(),
            gentle_reminder: "重新解读只是提供另一种阅读角度，并不代表确定答案。若梦境让你持续不安，优先照顾休息、情绪和可靠的现实支持。".to_owned(),
        }
    } else {
        DreamInterpretation {
            overview: format!(
                "这个梦的核心更像是在呈现「{theme}」相关的感受。梦里的情节未必指向具体预兆，更适合当作近期状态的一面镜子。"
            ),
            traditional_meaning: "按传统解梦的说法，梦中反复出现的人、地点或物象，常被视为心事浮现、旧事牵动或运势转换的象征。这里可以把它理解为提醒你留意近期关系、节奏和内在期待。".to_owned(),
            emotional_clues: "梦境中的紧张、迟疑、怀念或轻松感，比具体物象更值得留意。醒来后残留最久的情绪，通常提示你最近真正放在心上的事情。".to_owned(),
            real_life_inspiration: "可以回想一下：最近是否有一件事正在等待决定，或有一段关系需要更清楚地表达。把梦里最鲜明的画面写下来，可能会帮助你整理现实中的优先级。".to_owned(),
            gentle_reminder: "解梦只适合作为文化娱乐与自我反思参考，不代表确定预兆。若梦境持续造成困扰，优先照顾睡眠、情绪和现实支持。".to_owned(),
        }
    }
}

fn json_response<T: Serialize>(status: StatusCode, payload: &T) -> Response<Body> {
    let body = serde_json::to_vec(payload).expect("serialize response");
    Response::builder()
        .status(status)
        .header("content-type", "application/json; charset=utf-8")
        .header("access-control-allow-origin", "*")
        .body(Body::from(body))
        .expect("json response")
}

fn error_response(
    status: StatusCode,
    code: &'static str,
    message: String,
    retryable: bool,
    fallback: Option<DreamInterpretation>,
) -> Response<Body> {
    json_response(
        status,
        &ErrorPayload {
            ok: false,
            code,
            message,
            retryable,
            fallback,
        },
    )
}

fn truncate(value: &str, limit: usize) -> String {
    if value.chars().count() <= limit {
        value.to_owned()
    } else {
        format!("{}...", value.chars().take(limit).collect::<String>())
    }
}
