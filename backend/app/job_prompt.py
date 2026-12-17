"""Is a hiring manager's prompt really about a job?

Checked before the AI job-description generator is called, so empty, meaningless or off-topic text never costs an AI
request or produces a made-up job post.

This is a vocabulary check, not an AI judgement. A prompt passes when it contains at least one recognisable job signal:
a role ("developer", "accountant"), a skill ("react", "sql"), or a hiring term ("hiring", "experience", "remote").
Random text, greetings and requests for recipes or jokes contain none, so they are refused. Limits worth knowing:

* A very rare job title with no other hiring word ("cobbler") is refused; adding "job" or "hiring" fixes it.
* A prompt that mixes a real job word into an off-topic request ("a joke about developers") may get through; a joke or
  recipe request is only refused when no hiring term ("job", "hiring", "position", "role"...) is present.
* Text that is mostly non-Latin script (Hindi, Arabic, Chinese...) cannot be judged by an English vocabulary, so it is
  passed on to the AI; only empty or letterless input is refused there.
"""

import re

EMPTY_MESSAGE = "Please enter a job description or job-related prompt."
INVALID_MESSAGE = "Please enter a valid job-related prompt to generate a job post."

_ROLES = """
developer engineer programmer architect designer analyst scientist manager director executive officer coordinator
specialist consultant administrator assistant associate accountant auditor bookkeeper cashier clerk receptionist
secretary recruiter marketer salesperson representative advisor adviser planner strategist copywriter writer editor
journalist producer technician mechanic electrician plumber carpenter welder operator driver courier supervisor
foreman inspector tester qa sdet admin sysadmin dba nurse doctor physician surgeon pharmacist dentist therapist
paramedic caregiver teacher tutor professor lecturer instructor trainer counselor counsellor lawyer attorney paralegal
chef cook baker barista waiter waitress bartender housekeeper cleaner janitor pilot attendant intern trainee
apprentice fresher graduate freelancer contractor worker employee founder ceo cto cfo coo vp hr devops sre
translator interpreter researcher economist statistician actuary underwriter broker agent buyer merchandiser
supervisor technologist pathologist radiologist optometrist veterinarian surveyor estimator draftsman
"""

_HIRING_AND_SENIORITY = """
hire hiring hired job vacancy opening position role career recruit recruiting recruitment candidate applicant
resume cv salary ctc lpa remote hybrid onsite fulltime parttime contract internship freelance temporary shift
experience qualification responsibilities requirement skill skills degree certification bachelor mba department
senior junior lead principal staff head chief entry mid manager jd
"""

_SKILLS = """
javascript typescript react reactjs angular vue node nodejs node.js python java golang rust php laravel django flask
fastapi spring kotlin swift flutter sql mysql postgres postgresql mongodb aws azure gcp docker kubernetes html css
c++ c# .net dotnet ruby rails scala tableau excel figma seo sap salesforce photoshop autocad ml ai nlp
selenium jira agile scrum erp crm gst tally accounting payroll finance sales marketing logistics warehouse
"""

# Words that, with no hiring term beside them, mean the request is about something other than a job.
_OFF_TOPIC = frozenset(
    "recipe recipes joke jokes poem poems lyrics song songs weather horoscope riddle riddles trivia".split()
)
# Words that make a mention of an off-topic word still a hiring request ("hire a chef", "job for a poet").
_HIRING = frozenset(
    """hire hiring hired job jobs vacancy vacancies opening openings position positions role roles recruit recruiting
    recruitment recruiter candidate candidates applicant responsibilities requirements qualifications salary ctc jd""".split()
)

_JOB_TERMS = frozenset((_ROLES + _HIRING_AND_SENIORITY + _SKILLS).split())

_JOIN_COMPOUNDS = re.compile(r"\b(full|part)[\s-]+time\b|\bon[\s-]+site\b")
_WORD = re.compile(r"[a-z0-9+#.]+")


def _tokens(text: str) -> set[str]:
    """Lower-case words, plus singular forms so "developers" matches "developer"."""
    text = _JOIN_COMPOUNDS.sub(lambda m: m.group(0).replace("-", "").replace(" ", ""), text.lower())
    out: set[str] = set()
    for raw in _WORD.findall(text):
        word = raw.strip(".")
        if not word:
            continue
        out.add(word)
        if len(word) > 3 and word.endswith("ies"):
            out.add(word[:-3] + "y")
        if len(word) > 3 and word.endswith("es"):
            out.add(word[:-2])
        if len(word) > 3 and word.endswith("s"):
            out.add(word[:-1])
    return out


def check(prompt: str | None) -> str | None:
    """None when the prompt may go to the AI, otherwise the message to show the user."""
    text = (prompt or "").strip()
    if not text:
        return EMPTY_MESSAGE
    letters = [c for c in text if c.isalpha()]
    if len(letters) < 2:  # digits or symbols only
        return INVALID_MESSAGE
    latin = sum(1 for c in letters if ord(c) < 0x250)
    if latin * 2 < len(letters):  # mostly non-Latin script: an English vocabulary cannot judge it
        return None
    words = _tokens(text)
    if not words & _JOB_TERMS:
        return INVALID_MESSAGE
    if words & _OFF_TOPIC and not words & _HIRING:
        return INVALID_MESSAGE
    return None
