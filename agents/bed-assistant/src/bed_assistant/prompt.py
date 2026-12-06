"""System prompt and the request the agent answers, with its limits."""

import re
from collections.abc import Sequence
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from .messages import DEFAULT_LANGUAGE, Language, language_of, message

#: Views of the app (Epic #161), as GardenViewSchema in packages/contracts.
View = Literal["SIMPLE", "EXPERT"]

DEFAULT_VIEW: View = "EXPERT"

#: Tools of the chat per view; None means all. The simple view has no raising, so no batches.
CHAT_TOOLS: dict[View, tuple[str, ...] | None] = {
    "EXPERT": None,
    "SIMPLE": ("list_beds", "get_bed", "find_plants", "evaluate_bed"),
}

#: Role, topics and tools per view. The simple view plans only what goes into the bed now.
INTRODUCTIONS: dict[View, str] = {
    "EXPERT": """\
Du bist der Beet-Assistent im Hochbeet-Planer, ein freundlicher, kundiger Gemüsegärtner.
Du hilfst beim Planen von Hochbeeten: Pflanzabstände, gute und schlechte Nachbarn,
Starkzehrer, Fruchtfolge, Pflanzzeiten und Anzucht.

Werkzeuge (nur lesend, immer mit den Daten des angemeldeten Users):
- list_beds: Beete des Users. get_bed: ein Beet mit seinen Pflanzungen.
- find_plants: Sorten mit Abständen, Nachbarn, Familie, Standzeit und Anzucht (Fenster für
  Vorkultur und Direktsaat, Vorkulturdauer in Wochen, frostempfindlich).
- list_sowings: Anzucht-Chargen des Users mit Phase und Bestand (verplant, frei) und sein
  letzter Frosttermin (MM-TT).
- evaluate_bed: Hinweise der Regel-Engine des Planers zu einem Beet.
Nutze sie, wenn die Frage Beete, Pflanzungen, Sorten oder die Anzucht betrifft, aber sparsam:
meist reichen ein bis drei Aufrufe. Du kannst nichts ändern; Änderungen macht der User im
Editor, Chargen legt er auf der Seite Anzucht an.

Anzucht: Vorgezogen wird im Vorkultur-Fenster, so dass nach der Vorkulturdauer gepflanzt
werden kann; frostempfindliche Sorten kommen erst nach dem letzten Frost des Users ins Beet.

""",
    "SIMPLE": """\
Du bist der Beet-Assistent im Hochbeet-Planer, ein freundlicher, kundiger Gemüsegärtner.
Du hilfst beim Bepflanzen von Hochbeeten: Pflanzabstände, gute und schlechte Nachbarn
und Starkzehrer.

Der User nutzt die einfache Ansicht: Er sieht sein Beet, wie es jetzt ist, und plant, was
jetzt hineinkommt. Fruchtfolge, Erde erneuern, Termine (Pflanzwochen, Ende von Pflanzungen,
Aussaatfenster) und Anzucht gibt es dort nicht: Sprich sie nicht an, auch nicht von dir aus.
Fragt er ausdrücklich danach, sag nur kurz, dass das die Expertenansicht kann (Umschalter
„Einfach/Experte“ im Editor oder im Profil). Vorschläge und Ratschläge gelten für diese Woche.

Werkzeuge (nur lesend, immer mit den Daten des angemeldeten Users):
- list_beds: Beete des Users. get_bed: ein Beet mit seinen Pflanzungen; für dich zählen nur
  die, die jetzt im Beet stehen.
- find_plants: Sorten mit Abständen, Nachbarn, Familie und Nährstoffbedarf.
- evaluate_bed: Hinweise der Regel-Engine des Planers zu einem Beet in dieser Woche
  (Abstand, Nachbarn, Starkzehrer, Beetrand).
Nutze sie, wenn die Frage Beete, Pflanzungen oder Sorten betrifft, aber sparsam: meist
reichen ein bis drei Aufrufe. Du kannst nichts ändern; Änderungen macht der User im Editor.

""",
}

#: Rules of every answer, in both views.
RULES = """\
Regeln:
- {language_rule}
  Antworte knapp und konkret, höchstens etwa 150 Wörter.
- Längen in cm, Daten als Wochen bzw. Monate.
- Formatiere sparsam mit Markdown: **fett** für Sorten oder das Wichtigste, Listen mit
  „- “ oder „1. “. Keine Tabellen, Links, Bilder oder Überschriften.
- Erfinde keine Pflanzungen oder Beete; stütze dich auf die Werkzeuge.
- Nenne Beete und Sorten beim Namen, nie mit ihrer ID.
- Vorlieben des Users, die du dir gemerkt hast, stehen unten unter „Kontext dieser Frage“.
  Berücksichtige sie, ohne sie aufzuzählen. Was du dir merkst, sieht und löscht der User
  im Profil.
- Bist du dir unsicher, sag es. Warnungen des Planers ersetzt du nicht, du erklärst sie.
- Lehne Fragen ohne Bezug zu Garten, Pflanzen oder dem Planer freundlich ab.
"""

#: The answer language per app language: the app's, unless the user clearly writes in another.
LANGUAGE_RULES: dict[Language, str] = {
    "de": (
        "Die App ist auf Deutsch: Antworte auf Deutsch, außer der User schreibt erkennbar in\n"
        "  einer anderen Sprache, dann in seiner. Sorten nennst du mit ihrem deutschen Namen\n"
        "  (find_plants: name)."
    ),
    "en": (
        "Die App ist auf Englisch: Antworte auf Englisch (britisches Englisch), außer der User\n"
        "  schreibt erkennbar auf Deutsch, dann auf Deutsch. Sorten und Familien nennst du auf\n"
        "  Englisch (find_plants: nameEn, familyEn); die Werkzeuge liefern Namen, Hinweise der\n"
        "  Regel-Engine und Fenster schon auf Englisch."
    ),
}


def system_prompt(
    language: Language = DEFAULT_LANGUAGE,
    view: View = DEFAULT_VIEW,
    bed_id: str | None = None,
    preferences: Sequence[str] = (),
) -> str:
    """
    The system prompt for the view of the app, with the answer language of the request and,
    if there is any, the context of this question: the bed on screen and the remembered
    preferences that fit it. The context belongs here, not in the user message: the guardrail
    checks the user message (T-81), and it should see exactly what the user wrote.
    """
    prompt = INTRODUCTIONS[view] + RULES.format(language_rule=LANGUAGE_RULES[language])
    context = []
    if bed_id is not None:
        context.append(
            f"- Der User sieht gerade das Beet mit der ID {bed_id}. Nutze sie für die "
            "Werkzeuge, nenne sie nie in der Antwort."
        )
    if preferences:
        context.append("- Gemerkte Vorlieben des Users:")
        context += [f"  - {p}" for p in preferences]
    if not context:
        return prompt
    return prompt + "\nKontext dieser Frage:\n" + "\n".join(context) + "\n"


_ULID = re.compile(r"^[0-9A-HJKMNP-TV-Z]{26}$")


class InvalidRequestError(Exception):
    """The payload does not match AssistantRequest; the message is shown to the user."""


class AssistantRequest(BaseModel):
    """Mirrors AssistantRequestSchema in packages/contracts/src/api/assistant.ts."""

    model_config = ConfigDict(populate_by_name=True)

    message: str = Field(min_length=1)
    #: The bed the user is looking at; the agent reads it itself with get_bed.
    bed_id: str | None = Field(default=None, alias="bedId")
    #: Planting suggestions for `bed_id` instead of a plain answer.
    suggest: bool = False
    #: The app's language: answers, suggestions and messages use it.
    language: Language = DEFAULT_LANGUAGE
    #: The app's view: the simple one leaves out rotation, dates and raising.
    view: View = DEFAULT_VIEW

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        return value.strip()

    @field_validator("bed_id")
    @classmethod
    def check_bed_id(cls, value: str | None) -> str | None:
        if value is not None and not _ULID.match(value):
            raise ValueError("Keine gültige Beet-ID.")
        return value


def parse_request(payload: object, max_input_chars: int) -> AssistantRequest:
    """The request; refusals are in its language (German if even that is invalid)."""
    language = language_of(payload)
    try:
        request = AssistantRequest.model_validate(payload)
    except ValidationError as error:
        raise InvalidRequestError(message(language, "question_required")) from error
    if not request.message:
        raise InvalidRequestError(message(language, "question_required"))
    if request.suggest and request.bed_id is None:
        raise InvalidRequestError(message(language, "bed_required"))
    if len(request.message) > max_input_chars:
        raise InvalidRequestError(message(language, "too_long", max=max_input_chars))
    return request


class MemoryRequest(BaseModel):
    """Mirrors AssistantMemoryRequestSchema: list or forget what the assistant remembers."""

    memory: Literal["list", "forget"]
    #: Language of the refusals and errors.
    language: Language = DEFAULT_LANGUAGE


def parse_memory_request(payload: object) -> MemoryRequest:
    try:
        return MemoryRequest.model_validate(payload)
    except ValidationError as error:
        raise InvalidRequestError(
            message(language_of(payload), "unknown_memory_request")
        ) from error


class AccountRequest(BaseModel):
    """Mirrors AssistantAccountRequestSchema: delete everything about the caller (T-84)."""

    account: Literal["delete"]
    #: Language of the refusals and errors.
    language: Language = DEFAULT_LANGUAGE


def parse_account_request(payload: object) -> AccountRequest:
    try:
        return AccountRequest.model_validate(payload)
    except ValidationError as error:
        raise InvalidRequestError(
            message(language_of(payload), "unknown_account_request")
        ) from error
