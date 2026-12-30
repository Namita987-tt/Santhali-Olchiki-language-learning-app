import re

OLCHIKI_LETTERS = [chr(c) for c in range(0x1C5A, 0x1C78)]
LATIN_LETTERS = list("abcdefghijklmnopqrstuvwxyz")
FIELD = {"sat": "santali", "en": "english", "bn": "bengali"}
KNOWN_CHAIN = {"bn": ["bn", "en"], "en": ["en", "bn"], "sat": ["sat", "bn", "en"]}


def txt(e: dict, lang: str) -> str:
    return (e.get(FIELD[lang]) or "").strip()


def audio_for(e: dict, target: str) -> dict:
    return {"lang": target, "text": txt(e, target), "roman": e.get("roman") if target == "sat" else None,
            "vocab_id": e.get("vocab_id"), "variants": (e.get("audio") or {}).get(target) or []}


def has_native_sat(e: dict) -> bool:
    return bool((e.get("audio") or {}).get("sat"))


def explain(e: dict, target: str, alphabet: bool = False) -> dict:
    sat, rom, en, bn = (e.get(k) or "" for k in ("santali", "roman", "english", "bengali"))
    if alphabet and target == "sat":
        return {"en": f"{sat} is the Ol Chiki letter for the sound “{rom}”. {e.get('pronunciation_note') or ''}".strip(),
                "bn": f"{sat} অল চিকি অক্ষরটির ধ্বনি “{rom}” (প্রায় “{bn}”-এর মতো)।"}
    if alphabet:
        return {"en": f"The letter “{en}” is pronounced “{rom}”.", "bn": f"“{en}” অক্ষরটির উচ্চারণ “{bn}”।"}
    if target == "sat":
        return {"en": f"“{sat}” ({rom}) means “{en}”.", "bn": f"“{sat}” ({rom}) মানে “{bn}”।"}
    extra_en = f" In Santhali: {sat} ({rom})." if sat else ""
    extra_bn = f" সাঁওতালিতে: {sat} ({rom})।" if sat else ""
    return {"en": f"“{en}” means “{bn}” in Bengali.{extra_en}", "bn": f"“{en}” মানে “{bn}”।{extra_bn}"}


def make_options(correct: str, distractors: list, lang: str, rng, n: int = 4):
    uniq = []
    for t in distractors:
        if t and t != correct and t not in uniq:
            uniq.append(t)
    texts = [correct] + uniq[: n - 1]
    rng.shuffle(texts)
    options = [{"id": f"o{i}", "text": t, "lang": lang} for i, t in enumerate(texts)]
    return options, next(o["id"] for o in options if o["text"] == correct)


def public_entry(e: dict) -> dict:
    keys = ("vocab_id", "santali", "roman", "english", "bengali", "category", "picture", "image_file_id",
            "audio_file_id", "audio", "example", "pronunciation_note", "status", "region_note", "difficulty")
    return {k: e.get(k) for k in keys}


class Gen:
    def __init__(self, target, known, pool, rng, alphabet=False):
        self.target, self.known, self.pool, self.rng, self.alphabet = target, known, pool, rng, alphabet
        self.n = 0

    def _id(self):
        self.n += 1
        return f"ex{self.n}"

    def tgt(self, e):
        return txt(e, self.target)

    def kn(self, e):
        if self.alphabet:
            return (e.get("roman") or "").strip(), "roman"
        for lang in KNOWN_CHAIN[self.known]:
            if lang != self.target and txt(e, lang):
                return txt(e, lang), lang
        return "", self.known

    def distract(self, e, fn, k=6):
        cands = [x for x in self.pool if x["vocab_id"] != e["vocab_id"]]
        same = [x for x in cands if x.get("category") == e.get("category")]
        other = [x for x in cands if x.get("category") != e.get("category")]
        self.rng.shuffle(same)
        self.rng.shuffle(other)
        out = []
        for x in same + other:
            t = fn(x)
            if t and t not in out:
                out.append(t)
            if len(out) >= k:
                break
        return out

    def _choice(self, typ, e, prompt, correct, lang, dfn, character="marang"):
        if not correct:
            return None
        ds = self.distract(e, dfn)
        if not ds:
            return None
        options, answer = make_options(correct, ds, lang, self.rng)
        return {"id": self._id(), "type": typ, "character": character, "prompt": prompt, "options": options,
                "answer": answer, "vocab_ids": [e["vocab_id"]], "explanation": explain(e, self.target, self.alphabet)}

    def teach(self, e):
        return {"id": self._id(), "type": "teach", "character": "jili", "entry": public_entry(e),
                "alphabet": self.alphabet, "vocab_ids": [e["vocab_id"]]}

    def picture_match(self, e):
        if not (e.get("picture") or e.get("image_file_id")):
            return None
        prompt = {"picture": e.get("picture"), "image_file_id": e.get("image_file_id"), "ask": "picture"}
        return self._choice("picture_match", e, prompt, self.tgt(e), self.target, self.tgt, "jili")

    def meaning(self, e):
        k, kl = self.kn(e)
        typ = "mcq"
        if self.target == "sat" and not self.alphabet:
            typ = "olchiki_to_english" if kl == "en" else "olchiki_to_bengali"
        prompt = {"text": self.tgt(e), "lang": self.target, "audio": audio_for(e, self.target),
                  "ask": "sound" if self.alphabet else "meaning"}
        return self._choice(typ, e, prompt, k, kl, lambda x: self.kn(x)[0])

    def reverse(self, e):
        k, kl = self.kn(e)
        if not k:
            return None
        prompt = {"text": k, "lang": kl, "ask": "which_letter" if self.alphabet else "which_word"}
        return self._choice("mcq", e, prompt, self.tgt(e), self.target, self.tgt)

    def listen(self, e):
        if self.target == "sat" and not has_native_sat(e):
            return None
        return self._choice("listen_select", e, {"audio": audio_for(e, self.target), "ask": "listen"},
                            self.tgt(e), self.target, self.tgt, "piku")

    def missing_letter(self, e):
        w = self.tgt(e)
        letters = OLCHIKI_LETTERS if self.target == "sat" else LATIN_LETTERS
        idx = [i for i, ch in enumerate(w) if ch.lower() in letters]
        if len(idx) < 2 or len(w) > 16:
            return None
        i = self.rng.choice(idx)
        correct = w[i]
        others = [x for x in letters if x != correct.lower()]
        ds = self.rng.sample(others, 3)
        if correct.isupper():
            ds = [d.upper() for d in ds]
        options, answer = make_options(correct, ds, self.target, self.rng)
        k, kl = self.kn(e)
        prompt = {"text": w[:i] + "_" + w[i + 1:], "lang": self.target, "sub": k, "sub_lang": kl,
                  "picture": e.get("picture"), "ask": "missing"}
        return {"id": self._id(), "type": "missing_letter", "character": "marang", "prompt": prompt,
                "options": options, "answer": answer, "vocab_ids": [e["vocab_id"]],
                "explanation": explain(e, self.target)}

    def spelling(self, e):
        k, kl = self.kn(e)
        if self.target == "sat":
            answer = (e.get("roman") or "").strip()
            prompt = {"text": e.get("santali"), "lang": "sat", "sub": k, "sub_lang": kl, "ask": "type_roman",
                      "audio": audio_for(e, "sat")}
        else:
            answer = (e.get("english") or "").strip()
            prompt = {"picture": e.get("picture"), "sub": k, "sub_lang": kl, "ask": "type_english",
                      "audio": audio_for(e, "en")}
        if not answer or len(answer) > 30:
            return None
        return {"id": self._id(), "type": "spelling", "character": "jili", "prompt": prompt, "answer": answer,
                "accept": [answer] + list(e.get("accept_spellings") or []), "vocab_ids": [e["vocab_id"]],
                "explanation": explain(e, self.target)}

    def fill_blank(self, e):
        ex = e.get("example") or {}
        sent, w = (ex.get(FIELD[self.target]) or ""), self.tgt(e)
        if not sent or not w:
            return None
        m = re.search(re.escape(w), sent, re.I)
        if not m:
            return None
        sub = ""
        for lang in KNOWN_CHAIN[self.known]:
            if lang != self.target and ex.get(FIELD[lang]):
                sub = ex[FIELD[lang]]
                break
        prompt = {"text": sent[:m.start()] + "____" + sent[m.end():], "lang": self.target, "sub": sub, "ask": "fill"}
        return self._choice("fill_blank", e, prompt, sent[m.start():m.end()], self.target, self.tgt)

    def order(self, e):
        toks = self.tgt(e).split()
        if len(toks) < 2:
            return None
        k, kl = self.kn(e)
        shuffled = toks[:]
        for _ in range(5):
            self.rng.shuffle(shuffled)
            if shuffled != toks:
                break
        return {"id": self._id(), "type": "sentence_order", "character": "marang",
                "prompt": {"text": k, "lang": kl, "audio": audio_for(e, self.target)},
                "tokens": [{"id": f"t{i}", "text": t} for i, t in enumerate(shuffled)], "token_lang": self.target,
                "answer": toks, "vocab_ids": [e["vocab_id"]], "explanation": explain(e, self.target)}

    def translate(self, e):
        k, kl = self.kn(e)
        toks = k.split()
        if len(toks) < 2:
            return None
        extra = []
        for x in self.distract(e, lambda x: self.kn(x)[0], k=4):
            for t in x.split():
                if t not in toks and t not in extra and len(extra) < 2:
                    extra.append(t)
        allt = toks + extra
        self.rng.shuffle(allt)
        return {"id": self._id(), "type": "translation", "character": "jili",
                "prompt": {"text": self.tgt(e), "lang": self.target, "audio": audio_for(e, self.target)},
                "tokens": [{"id": f"t{i}", "text": t} for i, t in enumerate(allt)], "token_lang": kl,
                "answer": toks, "vocab_ids": [e["vocab_id"]], "explanation": explain(e, self.target)}

    def word_match(self, entries):
        pairs, lefts, rights = [], set(), set()
        for e in entries:
            left, (right, rl) = self.tgt(e), self.kn(e)
            if left and right and left not in lefts and right not in rights:
                lefts.add(left)
                rights.add(right)
                pairs.append((e, left, right, rl))
        if len(pairs) < 3:
            return None
        pairs = self.rng.sample(pairs, min(4, len(pairs)))
        return {"id": self._id(), "type": "word_match", "character": "marang",
                "pairs": [{"id": f"p{i}", "left": l, "left_lang": self.target, "right": r, "right_lang": rl}
                          for i, (_, l, r, rl) in enumerate(pairs)],
                "vocab_ids": [p[0]["vocab_id"] for p in pairs],
                "explanation": {"en": "Each word is matched with its meaning.", "bn": "প্রতিটি শব্দ তার অর্থের সাথে মেলানো হয়েছে।"}}

    def conversation(self, a, b):
        k, kl = self.kn(a)
        prompt = {"text": self.tgt(a), "lang": self.target, "sub": k, "sub_lang": kl,
                  "audio": audio_for(a, self.target), "ask": "reply"}
        ex = self._choice("complete_conversation", b, prompt, self.tgt(b), self.target,
                          lambda x: self.tgt(x) if x["vocab_id"] != a["vocab_id"] else "", "jili")
        if ex:
            ex["vocab_ids"] = [a["vocab_id"], b["vocab_id"]]
        return ex

    def makers_for(self, e):
        if self.alphabet:
            return [self.meaning, self.listen, self.reverse]
        if len(self.tgt(e).split()) >= 2:
            return [self.order, self.translate, self.listen, self.reverse]
        return [self.picture_match, self.meaning, self.reverse, self.listen, self.missing_letter, self.spelling,
                self.fill_blank]


def question_ex(q: dict, g: Gen) -> dict:
    t, lang, ans = q["type"], q.get("lang", "en"), q["answer"]
    base = {"id": g._id(), "type": t, "character": "marang", "question_id": q["question_id"], "vocab_ids": [],
            "prompt": {"text": q.get("prompt", ""), "lang": lang, "sub": q.get("prompt_translation") or {},
                       "passage": q.get("passage"), "passage_translation": q.get("passage_translation"),
                       "audio": {"lang": lang, "text": q["audio_text"], "variants": []}
                       if q.get("audio_text") and lang != "sat" else None,
                       "ask": "question"},
            "explanation": q.get("explanation") or {"en": f"The correct answer is “{ans}”.",
                                                    "bn": f"সঠিক উত্তর: “{ans}”।"}}
    if t in ("sentence_order", "translation"):
        toks = ans.split()
        allt = toks + list(q.get("distractors") or [])
        g.rng.shuffle(allt)
        base.update({"tokens": [{"id": f"t{i}", "text": x} for i, x in enumerate(allt)], "answer": toks,
                     "token_lang": q.get("answer_lang") or ("en" if t == "sentence_order" else "bn")})
    elif t == "spelling":
        base.update({"answer": ans, "accept": [ans] + list(q.get("accept") or [])})
    else:
        opts = list(dict.fromkeys(q.get("options") or []))
        if ans not in opts:
            opts.append(ans)
        g.rng.shuffle(opts)
        base["options"] = [{"id": f"o{i}", "text": o, "lang": lang} for i, o in enumerate(opts)]
        base["answer"] = next(o["id"] for o in base["options"] if o["text"] == ans)
    return base


def build_lesson(lesson, entries, questions, target, known, pool, seen, rng) -> list:
    alphabet = lesson.get("kind") == "alphabet"
    g = Gen(target, known, pool or entries, rng, alphabet)
    head = []
    if lesson.get("notes"):
        head.append({"id": g._id(), "type": "explain", "character": "jili", "notes": lesson["notes"],
                     "title": lesson.get("title"), "vocab_ids": []})
    usable = [e for e in entries if g.tgt(e)]
    by_id = {e["vocab_id"]: e for e in usable}
    for e in [e for e in usable if e["vocab_id"] not in seen][:6]:
        head.append(g.teach(e))
    body = []
    for e in usable:
        makers = g.makers_for(e)
        start, picked = rng.randrange(len(makers)), 0
        for j in range(len(makers)):
            ex = makers[(start + j) % len(makers)](e)
            if ex:
                body.append(ex)
                picked += 1
            if picked >= 2:
                break
    rng.shuffle(body)
    body = body[:10]
    wm = g.word_match(usable)
    if wm:
        body.insert(min(3, len(body)), wm)
    for pair in lesson.get("dialogues") or []:
        a, b = by_id.get(pair[0]), by_id.get(pair[1])
        ex = g.conversation(a, b) if a and b else None
        if ex:
            body.append(ex)
    qs = [question_ex(q, g) for q in questions if not (q["type"] == "listen_select" and q.get("lang") == "sat")]
    rng.shuffle(qs)
    return head + body + qs


def build_review(entries, target, known, pool, rng, limit=10, mode="review") -> list:
    g = Gen(target, known, pool or entries, rng)
    usable = [e for e in entries if g.tgt(e)]
    body = []
    for e in usable:
        makers = g.makers_for(e)
        rng.shuffle(makers)
        for m in makers:
            ex = m(e)
            if ex:
                body.append(ex)
                break
    rng.shuffle(body)
    body = body[:limit]
    wm = g.word_match(usable)
    if wm:
        body.insert(min(2, len(body)), wm)
    for ex in body:
        ex["mode"] = mode
    return body
