"""SupabaseRepository.save_result against a recording fake client (no network)."""

from uuid import uuid4

from app.config import Settings
from app.ml import analyze_checkin
from app.repository import RESULT_CONFLICT_KEY, SupabaseRepository
from tests.conftest import steady

PROFILE = str(uuid4())


class Query:
    def __init__(self, log: list, table: str) -> None:
        self.log, self.table = log, table

    def __getattr__(self, name):
        def call(*args, **kwargs):
            self.log.append((self.table, name, args, kwargs))
            return self

        return call

    def execute(self):
        self.log.append((self.table, "execute", (), {}))
        return type("Response", (), {"data": []})()


class FakeClient:
    def __init__(self) -> None:
        self.log: list = []

    def table(self, name: str) -> Query:
        return Query(self.log, name)


def repo_with_fake_client() -> tuple[SupabaseRepository, FakeClient]:
    repo = SupabaseRepository(Settings(supabase_url="http://x", supabase_secret_key="x"))
    fake = FakeClient()
    repo.__dict__["_client"] = fake  # replaces the cached_property, no network
    return repo, fake


def test_result_for_a_checkin_is_one_upsert_on_checkin_and_model():
    history = steady(15)
    result = analyze_checkin(history[-1], history[:-1])
    repo, fake = repo_with_fake_client()
    repo.save_result(PROFILE, result)

    ops = [(t, op) for t, op, *_ in fake.log]
    assert ops == [("anomaly_results", "upsert"), ("anomaly_results", "execute")]
    _, _, (row,), kwargs = fake.log[0]
    assert RESULT_CONFLICT_KEY == "checkin_id,model_version"
    assert kwargs["on_conflict"] == RESULT_CONFLICT_KEY
    assert row["checkin_id"] == history[-1].id
    assert row["profile_id"] == PROFILE
    assert row["review_label"] == result.label
    assert "created_at" in row  # the row shows when it was last analysed
    assert "id" not in row  # an update keeps the existing row id


def test_result_without_a_checkin_replaces_by_profile_and_model():
    result = analyze_checkin(None, [])
    repo, fake = repo_with_fake_client()
    repo.save_result(PROFILE, result)

    ops = [op for _, op, *_ in fake.log if op != "execute"]
    assert ops == ["delete", "eq", "eq", "is_", "insert"]
    assert ("anomaly_results", "is_", ("checkin_id", "null"), {}) in fake.log
