"""ЛЗ-12: реальный замер качества автокатегоризации на eval-наборе.

Сравнивает baseline (ключевые слова, без ИИ) и локальную модель через Ollama.
Требуется Ollama на OLLAMA_URL (по умолчанию http://localhost:11434) с моделью OLLAMA_MODEL.
Запуск: python run_eval.py
"""
import os
import sys
import time
from pathlib import Path

import pandas as pd

HERE = Path(__file__).parent
os.environ.setdefault("OLLAMA_URL", "http://localhost:11434")
os.environ.setdefault("OLLAMA_MODEL", "qwen2.5:3b")
sys.path.insert(0, str(HERE.parents[1] / "app" / "backend"))
from qalam import ai  # noqa: E402

try:
    import tiktoken

    enc = tiktoken.get_encoding("o200k_base")  # открытый токенизатор (семейство GPT-4o) — для оценки стоимости API
except ImportError:
    enc = None

df = pd.read_csv(HERE / "eval_набор.csv")
rows = []
for r in df.itertuples():
    t0 = time.perf_counter()
    b = ai.categorize_baseline(r.text)
    tb = (time.perf_counter() - t0) * 1000
    t0 = time.perf_counter()
    try:
        o = ai.categorize_ollama(r.text, timeout=120)
    except OSError as e:
        o = f"ERROR:{e}"
    to = (time.perf_counter() - t0) * 1000
    prompt_tokens = len(enc.encode(ai.PROMPT + r.text)) if enc else None
    rows.append(dict(id=r.id, lang=r.lang, expected=r.expected, baseline=b, ollama=o,
                     baseline_ms=round(tb, 2), ollama_ms=round(to), prompt_tokens=prompt_tokens))
    print(f"{r.id} {r.expected:12} base={b:12} llm={o:12} {to:6.0f} мс")

res = pd.DataFrame(rows)
res.to_csv(HERE / "eval_результаты.csv", index=False, encoding="utf-8-sig")

summary = []
for method in ("baseline", "ollama"):
    ok = res[method] == res.expected
    summary.append({
        "метод": method if method == "baseline" else f"ollama:{os.environ['OLLAMA_MODEL']}",
        "точность_всего": round(ok.mean() * 100, 1),
        "точность_ru": round(ok[res.lang == "ru"].mean() * 100, 1),
        "точность_kk": round(ok[res.lang == "kk"].mean() * 100, 1),
        "задержка_p50_мс": float(res[f"{method}_ms"].median()),
        "задержка_p95_мс": float(res[f"{method}_ms"].quantile(0.95)),
    })
summ = pd.DataFrame(summary)
summ.to_csv(HERE / "eval_сводка.csv", index=False, encoding="utf-8-sig")
print(summ.to_string(index=False))
per_class = res.assign(b_ok=res.baseline == res.expected, o_ok=res.ollama == res.expected).groupby("expected")[["b_ok", "o_ok"]].mean().round(2)
per_class.to_csv(HERE / "eval_по_классам.csv", encoding="utf-8-sig")
print(per_class.to_string())
if enc:
    print("Средняя длина промпта, токенов (o200k_base):", round(res.prompt_tokens.mean(), 1))
