"""ЛЗ-15: презентация защиты (15 минут, 13 слайдов) из артефактов проекта.

Запуск: python make_presentation.py  → Презентация_Qalam.pptx
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Emu, Inches, Pt

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
LAB = {n: next((ROOT / "labs").glob(f"ЛЗ-{n:02d}_*")) for n in range(1, 16)}
TEAL, INK, GREY = RGBColor(0x1F, 0x8A, 0x7E), RGBColor(0x1D, 0x24, 0x33), RGBColor(0x66, 0x66, 0x66)

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide(title: str, bullets: list[str] | None = None, image: Path | None = None, note: str = "", img_left=True):
    s = prs.slides.add_slide(BLANK)
    tb = s.shapes.add_textbox(Inches(0.6), Inches(0.35), Inches(12), Inches(0.9))
    p = tb.text_frame.paragraphs[0]
    p.text = title
    p.font.size, p.font.bold, p.font.color.rgb = Pt(32), True, INK
    s.shapes.add_shape(1, Inches(0.6), Inches(1.2), Inches(1.2), Emu(50000)).fill.solid()
    x_text = Inches(0.6)
    w_text = Inches(12)
    if image and image.exists():
        pic_w = Inches(7.2)
        left = Inches(0.6) if img_left else Inches(5.6)
        pic = s.shapes.add_picture(str(image), left, Inches(1.5), width=pic_w)
        if pic.height > Inches(5.6):
            ratio = Inches(5.6) / pic.height
            pic.height, pic.width = Inches(5.6), int(pic.width * ratio)
        x_text = Inches(8.1) if img_left else Inches(0.6)
        w_text = Inches(4.7)
    if bullets:
        box = s.shapes.add_textbox(x_text, Inches(1.5), w_text, Inches(5.5)).text_frame
        box.word_wrap = True
        for i, b in enumerate(bullets):
            para = box.paragraphs[0] if i == 0 else box.add_paragraph()
            para.text = "• " + b
            para.font.size = Pt(18 if image else 22)
            para.font.color.rgb = INK
            para.space_after = Pt(10)
    if note:
        n = s.shapes.add_textbox(Inches(0.6), Inches(6.9), Inches(12), Inches(0.4)).text_frame.paragraphs[0]
        n.text = note
        n.font.size, n.font.color.rgb = Pt(12), GREY
    return s


s = slide("Qalam — маркетплейс дизайнеров Казахстана",
          ["Зият Нұркен Еркінұлы — PM / PO, UI/UX, фронтенд", "Бекмағанбет Әлібек — Tech Lead, backend, DevOps",
           "Группа АЖ-43 · «Управление ИТ-проектами» · ЕНУ им. Л.Н. Гумилёва · 2026/2027"],
          ROOT / "portfolio" / "Главная_Qalam.png", img_left=False)
slide("Проблема и решение",
      ["Малый бизнес ищет дизайнеров в Instagram и Telegram: нет рейтингов, гарантий, цен в ₸",
       "Qalam: каталог с рейтингом, биржа заказов, сделка со статусами, kk/ru",
       "Оплата в MVP — демо-имитация (ADR-002): реальные платежи вне скоупа",
       "Гипотеза спроса ещё не проверена интервью — это главный риск (R-01)"])
slide("Демо: сквозной путь заказа", ["Отклик → выбор исполнителя → демо-оплата → «Оплачен, в работе» → чат и файлы → сдача → отзыв",
                                      "docker compose up → http://localhost:8080", "Покрыто e2e-тестом Playwright"],
      ROOT / "portfolio" / "Страница_заказа.png")
slide("Бизнес-кейс: стоит ли делать", ["TCO 3 года: 16,1 млн ₸ (открытый стек)", "ROI 131 %, окупаемость 24 мес. (база)",
                                       "Эффект 50 % → NPV < 0: проект чувствителен к спросу", "Открытый стек дешевле на 13,6 %"],
      LAB[3] / "Денежный_поток.png")
slide("План: инкременты и прогноз", ["3 инкремента, вехи — недели 6 / 10 / 14", "Монте-Карло: P50 = 16, P85 = 25 недель на весь бэклог",
                                     "План по SP (9,5 нед.) сбывается в 25 % случаев", "Решение: гарантируем MVP (И1+И2), остальное по WSJF"],
      LAB[6] / "Монте_Карло.png")
slide("Прогноз vs факт", ["Прогноз (ЛЗ 6, референсный класс): P85 = 25 недель",
                          "Факт: код MVP написан ИИ-ассистентом за 2 дня → прогноз по чужому throughput не отражает поставку с ИИ",
                          "Урок: прогноз пересчитываем на своих данных; ИИ ускоряет код, но не интервью, UAT и вычитку kk",
                          "Факт по вехам недели 15: на 10.12.2026 ещё не наступил"])
slide("Безопасность и риски", ["24 риска в RAID-логе, у каждого — владелец и наблюдаемый триггер",
                               "Trivy нашёл CRITICAL в PyJWT (обход аутентификации) → обновлено",
                               "Образ фронтенда: 75 HIGH/CRITICAL → 0 (новый базовый образ)",
                               "STRIDE для входа и оплаты: лимит попыток входа, реквизиты карт не покидают браузер"],
      LAB[7] / "DFD_оплата_и_вход.png", img_left=False)
slide("Качество и поставка", ["CI: ruff → pytest (15) → tsc/build → Trivy/OSV/gitleaks → e2e (4) → образы",
                              "Нагрузка: p95 2,86 с → 8 мс по данным профилирования (воркеры, N+1, кэш) — NFR-1 выполнено",
                              "DORA: 1 релиз (v0.1.0), lead time 26 ч — данных мало, уровень не присваиваем",
                              "Реальный инцидент: стенд падал с Docker → postmortem, Uptime Kuma"])
slide("Бюджет и юнит-экономика", ["Бюджет года 1: 7,84 млн ₸ (модель); факт: 0 ₸ — бесплатный стек",
                                  "Безубыточность: 90 заказов/мес ≈ 210 активных пользователей",
                                  "Хостинг: VPS в РК — 1,23 млн ₸ за 3 года (дешевле облака на 31 %, данные в РК)"],
      LAB[8] / "Хостинг_3_года.png")
slide("ИИ-функция: решение по данным", ["Eval 35 примеров ru/kk: baseline 91,4 % → qwen2.5:3b 97,1 %",
                                       "Локально (Ollama): данные не уходят наружу; API дешевле, но выбран self-hosted",
                                       "ADR-003: категоризация — да, LLM-подбор людей — нет (прозрачная формула)",
                                       "ИИ-ассистент PM: 8 из 9 пунктов отчёта с ошибками — только черновик"])
slide("Приоритеты: WSJF", ["Топ-3: согласие ПДн, мониторинг, удаление аккаунта", "Реальные платежи ценнее всех, но размер 20 → WSJF 1,65",
                           "При срыве на 4 недели — режем скоуп, а не дату защиты"], LAB[14] / "WSJF.png", img_left=False)
slide("Извлечённые уроки", ["Сначала проверка спроса, потом масштабирование (чувствительность ЛЗ 3)",
                            "Сканеры и нагрузочный тест находят реальные дефекты — запускать рано и в CI",
                            "Мониторинг до инцидента, а не после",
                            "ИИ ускоряет код в разы, но каждую цифру и вывод проверяет человек",
                            "Финальная ретроспектива на 10.12.2026 не проведена"])
slide("Спасибо! Вопросы", ["Репозиторий: https://github.com/Nurkeeeen/qalam", "Портфолио: portfolio/README.md — 15 артефактов",
                           "Демо: docker compose up → http://localhost:8080"])

out = HERE / "Презентация_Qalam.pptx"
prs.save(out)
print("Сохранено:", out, "слайдов:", len(prs.slides))
