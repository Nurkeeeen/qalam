"""Собрать .docx-отчёты всех лабораторных, у которых есть Отчёт_ЛЗ-NN_источник.md.

Запуск: python scripts/build_reports.py [NN ...]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.stdout.reconfigure(encoding="utf-8")  # консоль Windows (cp1251) не печатает «✓»
from gost_docx import build  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
TOPICS = {
    1: "Реверс-инжиниринг рынка труда и разбор провального проекта",
    2: "Выбор модели поставки и развёртывание рабочего пространства проекта",
    3: "Бизнес-кейс, устав и финансовая модель проекта",
    4: "Story map, бэклог и спецификация НФТ",
    5: "WBS, план релизов и карта зависимостей",
    6: "Вероятностный прогноз сроков (Монте-Карло)",
    7: "Реестр рисков, моделирование угроз и чек-лист соответствия",
    8: "SoW, SLA и бюджет проекта",
    9: "Два спринта на реальном проекте: поток и метрики",
    10: "CI/CD-пайплайн и метрики DORA",
    11: "План тестирования, UAT и разбор инцидента",
    12: "План ИИ-функции: evals, стоимость, риски",
    13: "Собственный ИИ-ассистент менеджера проекта",
    14: "Приоритизация портфеля и статус-отчёт руководству",
    15: "Защита проекта и итоговое портфолио",
}

want = {int(a) for a in sys.argv[1:]} or set(TOPICS)
for lab_dir in sorted((ROOT / "labs").glob("ЛЗ-*")):
    n = int(lab_dir.name[3:5])
    if n not in want:
        continue
    src = lab_dir / f"Отчёт_ЛЗ-{n:02d}_источник.md"
    if not src.exists():
        continue
    suffix = lab_dir.name.split("_", 1)[1]
    out = lab_dir / f"Отчёт_ЛЗ-{n:02d}_{suffix}.docx"
    build(src, out, n, TOPICS[n])
    print("✓", out.relative_to(ROOT))
