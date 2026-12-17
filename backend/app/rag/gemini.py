"""Thin Gemini REST client (embeddings + JSON generation) over httpx; no SDK needed."""

from __future__ import annotations

import base64
import json
import logging
import math
import re
import threading
import time

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

_BASE = "https://generativelanguage.googleapis.com/v1beta"
_RETRY_STATUS = {429, 500, 502, 503, 504}
_EMBED_BATCH = 100


class GeminiError(RuntimeError):
    pass


class GeminiJSONError(GeminiError):
    """Gemini answered, but the text is not usable JSON.

    Carries diagnostics only (error category, position, finish reason, sizes); never any of the reply's content, because a
    reply can contain a candidate's name and other personal details.
    """

    def __init__(self, message: str, *, category: str, position: int | None = None, meta: dict | None = None):
        super().__init__(message)
        self.category = category
        self.position = position
        self.meta = meta or {}


# Token usage of the current screening run (per thread): {"parse_in": .., "parse_out": .., "embed_chars": ..}
_usage = threading.local()


def reset_usage() -> None:
    _usage.data = {}


def get_usage() -> dict:
    return dict(getattr(_usage, "data", {}))


def _track(key: str, amount: int) -> None:
    data = getattr(_usage, "data", None)
    if data is not None:
        data[key] = data.get(key, 0) + int(amount or 0)


def _key() -> str:
    key = get_settings().gemini_api_key.strip()
    if not key:
        raise GeminiError("GEMINI_API_KEY is not set")
    return key


# One pooled client: keeps TLS connections to Google alive across the 3-4 calls of a screening run
# instead of paying a fresh handshake for each.
_client = httpx.Client(limits=httpx.Limits(max_keepalive_connections=20, keepalive_expiry=60.0))


def _describe_error(resp: httpx.Response) -> str:
    """A short, readable reason for a Gemini error response (status code first, no raw JSON)."""
    try:
        detail = (resp.json().get("error") or {}).get("message") or ""
    except ValueError:
        detail = ""
    detail = " ".join(detail.split())[:200].rstrip(".") or resp.text[:200]
    code = resp.status_code
    if code in (400, 401, 403) and ("api key" in detail.lower() or "permission" in detail.lower() or code != 400):
        hint = "Check GEMINI_API_KEY in backend/.env"
    elif code == 404:
        hint = "Check GEMINI_CHAT_MODEL / GEMINI_EMBED_MODEL in backend/.env"
    elif code == 429:
        hint = "Gemini quota or rate limit reached, try again later"
    elif code >= 500:
        hint = "Gemini is temporarily unavailable, try again"
    else:
        hint = ""
    return f"{code}: {detail}" + (f". {hint}" if hint else "")


def _post(path: str, body: dict, timeout: float = 90.0, attempts: int = 4) -> dict:
    last = ""
    for attempt in range(attempts):
        try:
            resp = _client.post(
                f"{_BASE}/{path}",
                headers={"x-goog-api-key": _key(), "Content-Type": "application/json"},
                json=body,
                timeout=timeout,
            )
        except httpx.HTTPError as exc:
            last = "timed out waiting for Gemini" if isinstance(exc, httpx.TimeoutException) else f"{type(exc).__name__}: {exc}"
        else:
            if resp.status_code < 400:
                return resp.json()
            last = _describe_error(resp)
            if resp.status_code not in _RETRY_STATUS:
                break
        time.sleep(min(1.5 * (2**attempt), 6.0) if attempt else 0.5)
    raise GeminiError(f"Gemini request failed ({last})")


def _normalize(vec: list[float]) -> list[float]:
    # Gemini only returns unit-length vectors at full size; truncated (e.g. 768-d) ones must be normalised.
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def embed_texts(texts: list[str], task_type: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    """Embed texts; task_type is RETRIEVAL_QUERY for job requirements, RETRIEVAL_DOCUMENT for resume chunks."""
    settings = get_settings()
    model = settings.gemini_embed_model
    out: list[list[float]] = []
    for i in range(0, len(texts), _EMBED_BATCH):
        batch = texts[i : i + _EMBED_BATCH]
        data = _post(
            f"models/{model}:batchEmbedContents",
            {
                "requests": [
                    {
                        "model": f"models/{model}",
                        "content": {"parts": [{"text": t[:8000]}]},
                        "taskType": task_type,
                        "outputDimensionality": settings.embed_dim,
                    }
                    for t in batch
                ]
            },
        )
        embeddings = data.get("embeddings") or []
        if len(embeddings) != len(batch):
            raise GeminiError("Gemini returned an unexpected number of embeddings")
        _track("embed_chars", sum(len(t[:8000]) for t in batch))
        out.extend(_normalize(e["values"]) for e in embeddings)
    return out


def _generate(
    parts: list[dict], system: str | None, json_mode: bool, label: str = "llm", temperature: float = 0
) -> str:
    return _generate_ex(parts, system, json_mode, label, temperature)[0]


def _generate_ex(
    parts: list[dict], system: str | None, json_mode: bool, label: str = "llm", temperature: float = 0
) -> tuple[str, dict]:
    """One generateContent call. Returns the text and its diagnostics (finish reason, response length, token counts)."""
    body: dict = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": temperature, "maxOutputTokens": 8192},
    }
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"
    if system:
        body["systemInstruction"] = {"parts": [{"text": system}]}
    path = f"models/{get_settings().gemini_chat_model}:generateContent"
    # Extraction / report writing needs no deep reasoning; thinking tokens are the biggest latency cost.
    # Not every model accepts the field, so fall back to the plain request if it is rejected.
    fast = {**body, "generationConfig": {**body["generationConfig"], "thinkingConfig": {"thinkingLevel": "minimal"}}}
    try:
        data = _post(path, fast, timeout=120.0, attempts=1)
    except GeminiError as exc:
        if "400" in str(exc) or "thinking" in str(exc).lower():
            data = _post(path, body, timeout=120.0)
        else:
            data = _post(path, body, timeout=120.0, attempts=3)
    usage = data.get("usageMetadata") or {}
    _track(f"{label}_in", usage.get("promptTokenCount", 0))
    _track(f"{label}_out", (usage.get("candidatesTokenCount", 0) or 0) + (usage.get("thoughtsTokenCount", 0) or 0))
    try:
        candidate = data["candidates"][0]
        text = "".join(p.get("text", "") for p in candidate["content"]["parts"])
    except (KeyError, IndexError, TypeError) as exc:
        raise GeminiError(f"Gemini returned no content: {str(data)[:300]}") from exc
    meta = {
        "finish_reason": candidate.get("finishReason"),
        "response_chars": len(text),
        "prompt_tokens": usage.get("promptTokenCount"),
        "output_tokens": usage.get("candidatesTokenCount"),
        "thought_tokens": usage.get("thoughtsTokenCount"),
    }
    return text, meta


_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$")

# Added to the prompt for the single retry. The model is told what went wrong in general terms; the bad reply is never
# echoed back (it can contain personal details).
_JSON_RETRY_NOTE = (
    "\n\nIMPORTANT: your previous reply could not be parsed as JSON. Reply again with ONLY one valid JSON object that "
    "follows the structure requested above: no markdown, no comments, no text outside the JSON and no trailing commas."
)


def _strip_trailing_commas(text: str) -> str:
    """Drop a comma that sits directly before a closing ] or } (outside of strings). This is the only repair made."""
    out: list[str] = []
    in_string = escaped = False
    n = len(text)
    for i, ch in enumerate(text):
        if in_string:
            out.append(ch)
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
        elif ch == '"':
            in_string = True
            out.append(ch)
        elif ch == ",":
            j = i + 1
            while j < n and text[j] in " \t\r\n":
                j += 1
            if j < n and text[j] in "]}":
                continue  # a trailing comma: leave it out
            out.append(ch)
        else:
            out.append(ch)
    return "".join(out)


def _structure_problem(value: object, schema: dict[str, type] | None) -> str | None:
    """What is wrong with the shape of a parsed reply (field names only, never values), or None when it is right."""
    if not isinstance(value, dict):
        return "the JSON is not an object"
    if not schema:
        return None
    missing = [key for key in schema if key not in value]
    if missing:
        return "missing fields: " + ", ".join(missing)
    wrong = [key for key, kind in schema.items() if not isinstance(value[key], kind)]
    if wrong:
        return "fields of the wrong type: " + ", ".join(wrong)
    return None


def _parse_json(text: str, schema: dict[str, type] | None) -> tuple[dict | None, dict]:
    """Parse a reply: standard JSON first, then the trailing-comma repair. Returns (value or None, info).

    info always has "length"; on success "repaired"; on failure "category" (the parser's own wording, no content), "position"
    (where the first parse stopped) and, when the shape was wrong, "problem". A repaired reply must also match `schema`,
    and nothing is ever filled in: a missing field stays missing and fails the reply.
    """
    text = _FENCE.sub("", text.strip())
    info: dict = {"length": len(text), "repaired": False}
    try:
        value = json.loads(text)
    except json.JSONDecodeError as first:
        info.update(category=first.msg, position=first.pos)
        fixed = _strip_trailing_commas(text)
        if fixed == text:
            return None, info
        try:
            value = json.loads(fixed)
        except json.JSONDecodeError:
            return None, info
        problem = _structure_problem(value, schema)
        if problem:
            info.update(category="the repaired JSON has the wrong structure", problem=problem)
            return None, info
        info.pop("category"), info.pop("position")
        info["repaired"] = True
        return value, info
    if not isinstance(value, dict):
        info.update(category="the JSON is not an object")
        return None, info
    return value, info


def _json_failure(info: dict, meta: dict, attempts: int) -> GeminiJSONError:
    category = info.get("category") or "unreadable"
    if meta.get("finish_reason") == "MAX_TOKENS":
        category = f"reply cut off at the output limit, {category}"
    where = f" at character {info['position']} of {info['length']}" if info.get("position") is not None else ""
    problem = f": {info['problem']}" if info.get("problem") else ""
    facts = [f"finish reason {meta.get('finish_reason') or 'unknown'}", f"{meta.get('response_chars', 0)} characters"]
    if meta.get("output_tokens") is not None:
        facts.append(f"{meta['output_tokens']} output tokens")
    message = f"Gemini returned invalid JSON after {attempts} attempts ({category}{where}{problem}; {', '.join(facts)})"
    return GeminiJSONError(message, category=category, position=info.get("position"), meta={**meta, **info})


def generate_json(
    prompt: str,
    system: str | None = None,
    label: str = "llm",
    pdf: bytes | None = None,
    temperature: float = 0,
    schema: dict[str, type] | None = None,
) -> dict:
    """JSON generation; pass pdf to let the model read a (scanned) PDF directly in the same call.

    A reply that is not valid JSON is repaired only for trailing commas. If it still cannot be used, ONE retry is made with
    a JSON-only reminder; after that a GeminiJSONError is raised. `schema` ({field: type}) is checked on repaired replies.
    """

    def build(extra: str = "") -> list[dict]:
        parts: list[dict] = []
        if pdf is not None:
            parts.append({"inline_data": {"mime_type": "application/pdf", "data": base64.b64encode(pdf).decode()}})
        parts.append({"text": prompt + extra})
        return parts

    for attempt in (1, 2):
        # the retry changes the prompt and nudges the temperature, because an identical request at 0 gives the same reply
        text, meta = _generate_ex(
            build("" if attempt == 1 else _JSON_RETRY_NOTE),
            system,
            json_mode=True,
            label=label,
            temperature=temperature if attempt == 1 else max(temperature, 0.2),
        )
        value, info = _parse_json(text, schema)
        if value is not None:
            if info["repaired"]:
                _track("json_repaired", 1)
                logger.info("Gemini %s reply repaired (trailing comma), attempt %d, %s characters", label, attempt, info["length"])
            if attempt == 2:
                _track("json_retry_ok", 1)
            return value
        failure = _json_failure(info, meta, attempt)
        logger.warning(
            "Gemini %s reply is not usable JSON (attempt %d): %s | finish=%s chars=%s prompt_tokens=%s output_tokens=%s",
            label, attempt, failure.category, meta.get("finish_reason"), meta.get("response_chars"),
            meta.get("prompt_tokens"), meta.get("output_tokens"),
        )
        if attempt == 1:
            _track("json_retry", 1)
    raise failure


def ocr_pdf(data: bytes) -> str:
    """Read a scanned / image-only PDF with Gemini's multimodal input."""
    parts = [
        {"inline_data": {"mime_type": "application/pdf", "data": base64.b64encode(data).decode()}},
        {"text": "Transcribe all text in this resume exactly as written. Return plain text only."},
    ]
    return _generate(parts, None, json_mode=False, label="ocr").strip()
