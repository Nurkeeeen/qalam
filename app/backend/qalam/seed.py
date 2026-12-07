"""Демо-данные. Все люди, компании и отзывы ВЫМЫШЛЕНЫ и нужны только для показа интерфейса.

Запуск: python -m qalam.seed  (пересоздаёт БД)
Демо-пароль для всех аккаунтов: demo12345 (только локальная разработка).
"""
from datetime import date, datetime, time, timedelta, timezone

from .db import Base, SessionLocal, engine
from .models import (
    CustomerReview,
    DemoPayment,
    DesignerProfile,
    Message,
    Order,
    OrderResponse,
    PortfolioItem,
    Review,
    Service,
    ServicePackage,
    User,
)
from .security import hash_password

DEMO_PASSWORD = "demo12345"  # noqa: S105 — демо-значение из seed, не секрет

DESIGNERS = [
    ("Айгерим С.", "Алматы", ["branding", "logo"], "Делаю фирменный стиль для кофеен и пекарен. 4 года в брендинге.",
     [("Логотип", "logo", 35000), ("Фирменный стиль под ключ", "branding", 150000)]),
    ("Дамир К.", "Астана", ["social"], "Сторис и посты для Instagram-магазинов, шаблоны в Figma/Canva.",
     [("Пакет из 10 сторис", "social", 20000), ("Оформление профиля Instagram", "social", 45000)]),
    ("Жанель Т.", "Шымкент", ["menu", "packaging"], "Меню для кафе и ресторанов, этикетки для локальных брендов.",
     [("Меню на 2 страницы", "menu", 30000), ("Этикетка", "packaging", 40000)]),
    ("Ерлан М.", "Алматы", ["web"], "Лендинги и интерфейсы, Figma + Tilda.",
     [("Лендинг (дизайн)", "web", 120000)]),
    ("Алия Б.", "Караганда", ["illustration", "social"], "Иллюстрации и персонажи для брендов, открытки.",
     [("Иллюстрация", "illustration", 25000), ("Маскот бренда", "illustration", 90000)]),
    ("Нурсултан Е.", "Астана", ["logo", "branding"], "Студент-дизайнер, логотипы для стартапов и ИП.",
     [("Логотип (3 варианта)", "logo", 15000)]),
    ("Мадина Ж.", "Актобе", ["packaging", "branding"], "Упаковка для handmade и косметики.",
     [("Дизайн коробки", "packaging", 60000), ("Наклейки на банки", "packaging", 18000)]),
    ("Арман Р.", "Алматы", ["menu", "social"], "Меню, прайсы и SMM-креативы для кофеен.",
     [("Меню + прайс на стену", "menu", 28000), ("10 постов", "social", 25000)]),
]

# Вымышленные кейсы для портфолио: (название, описание) по категориям, по два на категорию
CASES = {
    "branding": [("Фирменный стиль пекарни", "Задача: выделиться среди сетевых пекарен района. Сделали тёплую палитру, "
                  "шрифтовой логотип и носители: пакеты, стаканы, вывеска."),
                 ("Айдентика студии йоги", "Спокойный стиль для соцсетей и абонементов. Гайдлайн на 12 страниц.")],
    "logo": [("Логотип кофейни", "Три концепции, выбрали минималистичный знак-зерно. Версии для вывески и стаканов."),
             ("Знак для автосервиса", "Надёжность и скорость: геометрический знак, читается на расстоянии.")],
    "social": [("Сторис к запуску коллекции", "Серия из 15 сторис с единым шаблоном, редактируется в Canva."),
               ("Сетка постов для цветочного", "9 постов-сетка и обложки highlights в фирменных цветах.")],
    "menu": [("Меню летней веранды", "Две страницы, kk/ru, удобная навигация по разделам и ценам."),
             ("Меню-доска для кофейни", "Настенное меню и прайс, читается с 3 метров.")],
    "packaging": [("Этикетка для мёда", "Натуральный стиль, kk/ru, место под дату розлива и вес."),
                  ("Коробка для handmade-мыла", "Крафт-коробка с окном и наклейкой-пломбой.")],
    "web": [("Лендинг школы английского", "Прототип и дизайн в Figma, адаптив под телефон, форма записи."),
            ("Интерфейс доставки еды", "Каталог, корзина и оформление заказа: 14 экранов.")],
    "illustration": [("Маскот для детского кафе", "Персонаж в 6 эмоциях для меню, стикеров и вывески."),
                     ("Открытки к Наурызу", "Серия из 4 иллюстраций с национальным орнаментом.")],
}

# Что входит в пакеты (вымышленные демо-формулировки): базовый / стандарт / премиум
INCLUDES = {
    "branding": ("Логотип и 2 цвета; PNG, SVG",
                 "Логотип, палитра, шрифты; визитка и аватар для соцсетей",
                 "Полный фирменный стиль; гайдлайн 10+ страниц; макеты носителей"),
    "logo": ("1 концепция; PNG и SVG",
             "3 концепции; версии для светлого и тёмного фона",
             "5 концепций; фавикон и аватар; исходники AI/Figma"),
    "social": ("5 шаблонов в Canva",
               "10 шаблонов: сторис + посты",
               "20 шаблонов; обложки highlights; исходники Figma"),
    "menu": ("1 страница; PDF для печати",
             "2 страницы, kk/ru; PDF + PNG для соцсетей",
             "До 6 страниц, kk/ru; настенное меню; исходники"),
    "packaging": ("Этикетка 1 SKU; PDF для печати",
                  "Этикетка 3 SKU; 3D-визуализация",
                  "Линейка до 6 SKU; коробка + этикетка; подготовка к типографии"),
    "web": ("1 экран, десктоп",
            "Лендинг до 6 блоков; десктоп + мобильный",
            "Лендинг до 12 блоков; UI-кит; передача в разработку"),
    "illustration": ("1 иллюстрация; PNG",
                     "3 иллюстрации; PNG + SVG",
                     "Персонаж в 6 эмоциях; стикерпак; исходники"),
}
# Пункты разделены «; » — в БД храним по строке на пункт
INCLUDES = {k: tuple(x.replace("; ", "\n") for x in v) for k, v in INCLUDES.items()}

CUSTOMERS = [("Кофейня «Тестовая»", "customer1@qalam.demo"), ("Магазин «Демо-шоп»", "customer2@qalam.demo"),
             ("ИП Пример", "customer3@qalam.demo")]


def run() -> None:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    db = SessionLocal()
    pw = hash_password(DEMO_PASSWORD)

    db.add(User(email="admin@qalam.demo", password_hash=pw, name="Модератор", role="admin"))
    designers = []
    for i, (name, city, cats, bio, services) in enumerate(DESIGNERS, 1):
        u = User(email=f"designer{i}@qalam.demo", password_hash=pw, name=name, role="designer")
        db.add(u)
        db.flush()
        p = DesignerProfile(user_id=u.id, bio=bio, city=city, categories=",".join(cats))
        db.add(p)
        for k, c in enumerate(cats * 2, 1):
            title, desc = CASES[c][(k - 1) // len(cats) % 2]
            db.add(PortfolioItem(designer_id=u.id, title=title, description=desc,
                                 image_url=f"placeholder:{c}:{i * 10 + k}", category=c))
        for title, c, price in services:
            svc = Service(designer_id=u.id, title=title, category=c, price_kzt=price)
            # Демо-пакеты: стандарт ≈ ×1,7, премиум ≈ ×2,8 от базовой цены (допущение для демо)
            plan = zip(("basic", "standard", "premium"), (1, 1.7, 2.8), (3, 5, 10), (1, 2, 4), INCLUDES[c], strict=True)
            for tier, mult, days, revisions, inc in plan:
                svc.packages.append(ServicePackage(tier=tier, price_kzt=int(round(price * mult, -3)), delivery_days=days,
                                                   revisions=revisions, includes=inc))
            db.add(svc)
        designers.append(u)
    customers = []
    for name, email in CUSTOMERS:
        u = User(email=email, password_hash=pw, name=name, role="customer")
        db.add(u)
        customers.append(u)
    db.flush()

    today = date.today()
    c1, c2, c3 = customers
    d = designers
    orders = [
        Order(customer_id=c1.id, title="Логотип и вывеска для кофейни",
              description="Открываем кофейню в Астане, нужен логотип в тёплых тонах и макет вывески. Есть референсы.",
              category="logo", budget_kzt=50000, deadline=today + timedelta(days=14)),
        Order(customer_id=c2.id, title="Сторис для запуска коллекции",
              description="Нужно 15 сторис для Instagram-магазина одежды к запуску новой коллекции, шаблоны в Canva.",
              category="social", budget_kzt=30000, deadline=today + timedelta(days=7)),
        Order(customer_id=c3.id, title="Этикетка для мёда",
              description="Этикетка на банку 0,5 л, казахский и русский язык, натуральный стиль.",
              category="packaging", budget_kzt=40000, deadline=today + timedelta(days=21)),
        Order(customer_id=c1.id, title="Срочно: афиша на выходные",
              description="Афиша для живой музыки в кофейне в субботу. Формат А3 и сторис, kk/ru.",
              category="social", budget_kzt=15000, deadline=today + timedelta(days=2)),
        Order(customer_id=c1.id, title="Меню для летней веранды",
              description="Меню на 2 страницы, kk/ru, формат А4, печать.", category="menu", budget_kzt=35000,
              deadline=today + timedelta(days=10), designer_id=d[2].id, price_agreed_kzt=30000,
              status="in_progress", paid=True),
        Order(customer_id=c2.id, title="Оформление профиля Instagram",
              description="Обложки highlights и 9 постов-сетка для магазина.", category="social", budget_kzt=50000,
              deadline=today - timedelta(days=5), designer_id=d[1].id, price_agreed_kzt=45000,
              status="completed", paid=True),
        Order(customer_id=c3.id, title="Логотип для ИП",
              description="Простой логотип для ИП по ремонту техники.", category="logo", budget_kzt=20000,
              deadline=today - timedelta(days=12), designer_id=d[5].id, price_agreed_kzt=15000,
              status="completed", paid=True),
    ]
    for o in orders:
        if o.status == "completed":
            o.completed_at = datetime.combine(o.deadline - timedelta(days=2), time(12), tzinfo=timezone.utc)
    db.add_all(orders)
    db.flush()
    db.add(OrderResponse(order_id=orders[0].id, designer_id=d[0].id, message="Сделаю 3 варианта, срок 7 дней.", price_kzt=45000))
    db.add(OrderResponse(order_id=orders[0].id, designer_id=d[5].id, message="Есть похожие работы, посмотрите портфолио.", price_kzt=25000))
    db.add(OrderResponse(order_id=orders[1].id, designer_id=d[1].id, message="Шаблоны в Canva, 2 правки.", price_kzt=28000))
    for o in orders[4:]:
        db.add(DemoPayment(order_id=o.id, method="kaspi", amount_kzt=o.price_agreed_kzt))
        db.add(Message(order_id=o.id, author_id=o.customer_id, text="Здравствуйте! Отправляю референсы."))
        db.add(Message(order_id=o.id, author_id=o.designer_id, text="Спасибо, приступаю."))
    db.add(Review(order_id=orders[5].id, author_id=c2.id, designer_id=d[1].id, rating=5, text="Демо-отзыв: всё вовремя."))
    db.add(Review(order_id=orders[6].id, author_id=c3.id, designer_id=d[5].id, rating=4, text="Демо-отзыв: одна правка."))
    db.add(CustomerReview(order_id=orders[5].id, author_id=d[1].id, customer_id=c2.id, rating=5,
                          text="Демо-оценка: понятное ТЗ, быстрая обратная связь."))
    db.add(CustomerReview(order_id=orders[6].id, author_id=d[5].id, customer_id=c3.id, rating=4,
                          text="Демо-оценка: правки собраны одним списком."))
    db.get(DesignerProfile, d[1].id).rating_avg, db.get(DesignerProfile, d[1].id).rating_count = 5.0, 1
    db.get(DesignerProfile, d[5].id).rating_avg, db.get(DesignerProfile, d[5].id).rating_count = 4.0, 1
    db.commit()
    db.close()
    print(f"Демо-данные созданы. Пароль всех аккаунтов: {DEMO_PASSWORD}")


if __name__ == "__main__":
    run()
