"""Questionnaire adaptatif « parcours » : contenu de départ, moteur explicable, ajout à une base
existante."""

from app.models import Questionnaire, Rule
from app.seed import seed_missing


async def test_parcours_is_featured_and_has_at_most_12_questions(client):
    data = (await client.get("/api/content")).json()
    featured = [q["key"] for q in data["questionnaires"] if q["featured"]]
    assert featured == ["parcours"]
    parcours = (await client.get("/api/questionnaires/parcours")).json()
    questions = [q for s in parcours["sections"] for q in s["questions"]]
    assert len(questions) <= 12
    # Toutes les questions sont passables
    assert not any(q["required"] for q in questions)


async def test_parcours_rules_are_explained_sourced_and_validated(client):
    parcours = (await client.get("/api/questionnaires/parcours")).json()
    for rule in parcours["rules"]:
        assert rule["explanation"]["fr"] and rule["explanation"]["en"], rule["key"]
        assert rule["source"]["fr"] and rule["source"]["en"], rule["key"]
        assert rule["validated_on"], rule["key"]


async def test_parcours_never_concludes_negatively(client):
    """Le résultat par défaut (aucune difficulté) ne doit pas dire « ne vous concerne pas »."""
    parcours = (await client.get("/api/questionnaires/parcours")).json()
    default = next(o for o in parcours["outcomes"] if o["min_score"] is not None)
    assert default["key"] == "info"
    for outcome in parcours["outcomes"]:
        body = (outcome["title"]["fr"] + outcome["body"]["fr"]).lower()
        assert "ne vous concerne pas" not in body
        assert "pas éligible" not in body


async def test_rule_source_can_be_edited(admin):
    rule = next(r for r in (await admin.get("/api/admin/rules")).json() if r["key"] == "R_ACA_01")
    body = {
        "key": rule["key"],
        "condition": rule["condition"],
        "explanation": rule["explanation"],
        "source": {"fr": "Nouvelle source", "en": "New source"},
        "source_url": "https://example.org/source",
        "validated_on": "2027-01-15",
        "flags": rule["flags"],
        "suggestions": rule["suggestions"],
        "contacts": rule["contacts"],
    }
    response = await admin.put(f"/api/admin/rules/{rule['id']}", json=body)
    assert response.status_code == 200, response.text
    saved = response.json()
    assert saved["source"]["fr"] == "Nouvelle source"
    assert saved["source_url"] == "https://example.org/source"
    assert saved["validated_on"] == "2027-01-15"


async def test_seed_missing_is_idempotent():
    assert await seed_missing() == []


async def test_seed_missing_adds_a_new_questionnaire_to_an_existing_base():
    await Questionnaire.filter(key="parcours").delete()
    await Rule.filter(key="R_ACA_01").delete()
    await Questionnaire.filter(key="pole").update(featured=True)
    assert await seed_missing() == ["parcours"]
    added = await Questionnaire.get(key="parcours")
    assert added.featured and added.published_number == 1
    assert not (await Questionnaire.get(key="pole")).featured
    assert await Rule.exists(key="R_ACA_01")
