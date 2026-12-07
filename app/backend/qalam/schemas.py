from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Category = Literal["branding", "logo", "social", "menu", "packaging", "web", "illustration"]


class Strict(BaseModel):
    # Лишние поля запрещены: например, в демо-оплату нельзя прислать номер карты
    model_config = ConfigDict(extra="forbid")


class RegisterIn(Strict):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=2, max_length=120)
    role: Literal["designer", "customer"]
    # RISK-3: регистрация без явного согласия на обработку ПДн невозможна (закон РК № 94-V)
    consent: Literal[True]


class DeleteAccountIn(Strict):
    password: str


class LoginIn(Strict):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str
    role: str
    is_blocked: bool = False


class TokenOut(BaseModel):
    access_token: str
    user: UserOut


class PortfolioIn(Strict):
    title: str = Field(min_length=1, max_length=160)
    image_url: str = Field(max_length=500)
    category: Category
    description: str = Field(default="", max_length=2000)


class PortfolioOut(PortfolioIn):
    model_config = ConfigDict(from_attributes=True, extra="ignore")
    id: int


class ServiceIn(Strict):
    title: str = Field(min_length=1, max_length=160)
    category: Category
    price_kzt: int = Field(gt=0, le=10_000_000)


class PackageIn(Strict):
    tier: Literal["basic", "standard", "premium"]
    price_kzt: int = Field(gt=0, le=10_000_000)
    delivery_days: int = Field(ge=1, le=90)
    revisions: int = Field(ge=0, le=10)
    includes: str = Field(default="", max_length=1000)


class PackageOut(PackageIn):
    model_config = ConfigDict(from_attributes=True, extra="ignore")
    id: int


class ServiceOut(ServiceIn):
    model_config = ConfigDict(from_attributes=True, extra="ignore")
    id: int
    packages: list[PackageOut] = []


class ProfileIn(Strict):
    bio: str = Field(default="", max_length=2000)
    city: str = Field(default="", max_length=80)
    categories: list[Category] = []


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    rating: int
    text: str
    author_name: str
    created_at: datetime


class DesignerCard(BaseModel):
    id: int
    name: str
    city: str
    categories: list[str]
    rating_avg: float
    rating_count: int
    min_price_kzt: int | None
    cover_url: str | None
    level: Literal["new", "level1", "level2", "top"] = "new"
    completed_orders: int = 0


class DesignerDetail(DesignerCard):
    bio: str
    portfolio: list[PortfolioOut]
    services: list[ServiceOut]
    reviews: list[ReviewOut]
    member_since: datetime
    rating_breakdown: dict[int, int]       # звёзды → число отзывов
    on_time_pct: int | None                # доля заказов, сданных не позже срока; None — нет данных
    response_hours: float | None           # среднее время ответа в чате заказа; None — нет данных


class OrderIn(Strict):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=10, max_length=5000)
    category: Category
    budget_kzt: int = Field(gt=0, le=10_000_000)
    deadline: date


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    category: str
    budget_kzt: int
    deadline: date
    status: str
    paid: bool
    price_agreed_kzt: int | None
    customer_id: int
    customer_name: str
    designer_id: int | None
    designer_name: str | None
    responses_count: int
    created_at: datetime
    package_tier: str | None = None
    revisions_allowed: int | None = None
    revisions_used: int = 0


class ResponseIn(Strict):
    message: str = Field(min_length=5, max_length=2000)
    price_kzt: int = Field(gt=0, le=10_000_000)


class ResponseOut(BaseModel):
    id: int
    designer_id: int
    designer_name: str
    designer_rating: float
    message: str
    price_kzt: int
    created_at: datetime


class MessageIn(Strict):
    text: str = Field(min_length=1, max_length=4000)


class MessageOut(BaseModel):
    id: int
    author_id: int
    author_name: str
    text: str
    created_at: datetime


class AttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    filename: str
    size: int
    uploader_id: int
    created_at: datetime


class StatusIn(Strict):
    status: Literal["review", "completed", "in_progress", "cancelled"]


class DemoPaymentIn(Strict):
    """Только способ оплаты. Реквизиты карты сюда НЕ передаются (extra=forbid вернёт 422)."""

    method: Literal["kaspi", "card", "halyk"]


class DemoPaymentOut(BaseModel):
    order_id: int
    method: str
    amount_kzt: int
    status: str
    demo: bool = True
    note: str = "Демо-режим. Реальные платежи не проводятся."


class ReviewIn(Strict):
    rating: int = Field(ge=1, le=5)
    text: str = Field(default="", max_length=2000)


class CategorizeIn(Strict):
    text: str = Field(min_length=3, max_length=5000)


class CategorizeOut(BaseModel):
    category: str
    method: str


class MatchOut(BaseModel):
    designer_id: int
    name: str
    score: float
    reason: str


class FavoriteIn(Strict):
    kind: Literal["designer", "order"]
    target_id: int = Field(gt=0)


class FavoriteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    kind: str
    target_id: int


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    order_id: int | None
    order_title: str
    actor_name: str
    status: str
    read: bool
    created_at: datetime


class NotificationsOut(BaseModel):
    unread: int
    items: list[NotificationOut]


class CustomerReviewIn(Strict):
    rating: int = Field(ge=1, le=5)
    text: str = Field(default="", max_length=2000)


class CustomerProfileOut(BaseModel):
    id: int
    name: str
    member_since: datetime
    orders_total: int
    orders_completed: int
    rating_avg: float
    rating_count: int
    reviews: list[ReviewOut]
    open_orders: list["OrderOut"]


class DirectOrderIn(Strict):
    """Заказ пакета напрямую у дизайнера: цена, срок и правки берутся из пакета, заказчик пишет только ТЗ."""

    package_id: int = Field(gt=0)
    description: str = Field(min_length=10, max_length=5000)
