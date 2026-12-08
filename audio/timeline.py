# USS Squalus picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.074, 2: 8.917, 3: 12.717, 4: 16.682, 5: 18.48, 6: 22.006, 7: 26.108, 8: 30.265, 9: 32.364, 10: 35.342, 11: 39.553, 12: 42.915, 13: 46.66, 14: 48.733, 15: 50.64, 16: 53.837, 17: 56.952, 18: 58.339, 19: 60.823, 20: 63.581}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting off New Hampshire
SETTING_END = SENT[3]                    # valve sentence
HOOP = SENT[2]
SLIP = SENT[2]                           # eighteen routine dives
BURST = 30.265                           # Luckily, a rescue chamber existed
BURST_SENT = 32.364                      # Unluckily
BLAST = SENT[10]                         # Falcon lowers the chamber
WALL = 51.685                            # cable jammed
GALLONS = SENT[3]                        # valve fails, sea rushes in
WAVE = SENT[11]                          # divers guide it onto her hatch
TEA = 27.921                             # marker buoy
WAKE = SENT[18]                          # only rescue of its kind
SNAP = 51.685                            # jam moment, soft thud then quiet
DIED2 = SENT[19]
LUCKILY = SENT[8]
UNLUCKY = SENT[9]
VAT = SENT[12]                           # cup-on-bottle analogy
HOOPS = SENT[12]
STRAIN = 44.808                          # cup docks
BALLOON = 48.224                         # rode to daylight
POP = 56.603                             # hauled free
AFTER = SENT[18]                         # only rescue / chamber honoured
CENTURY = SENT[19]
THEATRE = SENT[19]                       # Sailfish sails
STILL = SENT[19]
END = DUR

# music dropout: silent through the valve failure and the plainly
# stated loss, returning as the 33 wait forward. Respectful.
QUAKE = 14.25                            # "failed to close"
DROPOUT_START = QUAKE
RETURN = SENT[5]                         # behind watertight doors, waiting
CRASH = SNAP
BOWL_ANALOGY = SENT[12]
LAKE = SENT[19]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
