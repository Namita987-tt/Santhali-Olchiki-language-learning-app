"""Starter content. Every Santhali entry is seeded as 'needs_review' until a fluent reviewer verifies it."""
import os

from core import db, utcnow, logger

SEED_KEY = "seed_v1"
STARTER_NOTE = "Starter entry from general reference material. Awaiting review by a fluent Santhali speaker."


def L(en, bn, sat=None):
    d = {"en": en, "bn": bn}
    if sat:
        d["sat"] = sat
    return d


def V(vid, sat, roman, en, bn, cat, pic=None, diff=1, ex=None, note="", order=0):
    return {"vocab_id": vid, "santali": sat, "roman": roman, "english": en, "bengali": bn, "category": cat,
            "picture": pic, "image_file_id": None, "audio_file_id": None, "difficulty": diff,
            "example": ex or {}, "pronunciation_note": note, "region_note": "", "status": "needs_review",
            "source": "starter", "source_note": STARTER_NOTE, "order": order, "suggestions": [],
            "status_history": [], "created_at": utcnow(), "updated_at": utcnow()}


def EX(sat="", roman="", en="", bn=""):
    return {"santali": sat, "roman": roman, "english": en, "bengali": bn}


CATEGORIES = [
    ("alphabet", "Alphabet", "বর্ণমালা", "Type"), ("digits", "Digits", "অঙ্ক", "Hash"),
    ("greetings", "Greetings", "শুভেচ্ছা", "Hand"), ("phrases", "Phrases", "বাক্যাংশ", "MessageCircle"),
    ("numbers", "Numbers", "সংখ্যা", "Binary"), ("family", "Family", "পরিবার", "Users"),
    ("animals", "Animals", "প্রাণী", "PawPrint"), ("birds", "Birds", "পাখি", "Bird"),
    ("fruits", "Fruits", "ফল", "Apple"), ("vegetables", "Vegetables", "সবজি", "Carrot"),
    ("food", "Food & drink", "খাবার ও পানীয়", "Soup"), ("colours", "Colours", "রং", "Palette"),
    ("body", "Body parts", "শরীরের অংশ", "Hand"), ("clothing", "Clothing", "পোশাক", "Shirt"),
    ("household", "Household", "ঘরের জিনিস", "Home"), ("school", "School", "বিদ্যালয়", "School"),
    ("nature", "Nature", "প্রকৃতি", "Trees"), ("weather", "Weather", "আবহাওয়া", "CloudSun"),
    ("emotions", "Emotions", "অনুভূতি", "Smile"), ("professions", "Professions", "পেশা", "Briefcase"),
    ("transport", "Transport", "যানবাহন", "Bus"), ("time", "Time & dates", "সময় ও তারিখ", "Clock"),
    ("culture", "Culture", "সংস্কৃতি", "Drum"),
]

LETTERS = [
    ("ᱚ", "LA", "ɔ", "অ", "Short 'aw' sound, as in 'hot'"), ("ᱟ", "LAA", "a", "আ", "'a' as in 'father'"),
    ("ᱤ", "LI", "i", "ই", "'i' as in 'sit'"), ("ᱩ", "LU", "u", "উ", "'u' as in 'put'"),
    ("ᱮ", "LE", "e", "এ", "'e' as in 'bed'"), ("ᱳ", "LO", "o", "ও", "'o' as in 'go'"),
    ("ᱛ", "AT", "t", "ত", ""), ("ᱜ", "AG", "g", "গ", ""), ("ᱝ", "ANG", "ŋ (ng)", "ঙ", ""),
    ("ᱞ", "AL", "l", "ল", ""), ("ᱠ", "AAK", "k", "ক", ""), ("ᱡ", "AAJ", "j", "জ", ""),
    ("ᱢ", "AAM", "m", "ম", ""), ("ᱣ", "AAW", "w", "ওয়", ""),
    ("ᱥ", "IS", "s", "স", ""), ("ᱦ", "IH", "h", "হ", ""), ("ᱧ", "INY", "ñ (ny)", "ঞ", ""),
    ("ᱨ", "IR", "r", "র", ""), ("ᱪ", "UC", "c (ch)", "চ", ""), ("ᱫ", "UD", "d", "দ", ""),
    ("ᱬ", "UNN", "ṇ (nn)", "ণ", ""), ("ᱭ", "UY", "y", "য়", ""),
    ("ᱯ", "EP", "p", "প", ""), ("ᱰ", "EDD", "ḍ (dd)", "ড", ""), ("ᱱ", "EN", "n", "ন", ""),
    ("ᱲ", "ERR", "ṛ (rr)", "ড়", ""), ("ᱴ", "OTT", "ṭ (tt)", "ট", ""), ("ᱵ", "OB", "b", "ব", ""),
    ("ᱶ", "OV", "v", "ভ়", ""), ("ᱷ", "OH", "ʰ (aspirate)", "হ (মহাপ্রাণ)", "Adds breathiness to the letter before it, e.g. ᱠᱷ = kh"),
]
DIGITS = [("᱐", "0", "zero", "০ (শূন্য)"), ("᱑", "1", "one", "১ (এক)"), ("᱒", "2", "two", "২ (দুই)"),
          ("᱓", "3", "three", "৩ (তিন)"), ("᱔", "4", "four", "৪ (চার)"), ("᱕", "5", "five", "৫ (পাঁচ)"),
          ("᱖", "6", "six", "৬ (ছয়)"), ("᱗", "7", "seven", "৭ (সাত)"), ("᱘", "8", "eight", "৮ (আট)"),
          ("᱙", "9", "nine", "৯ (নয়)")]
EN_LETTERS = [("A", "ay", "এ"), ("B", "bee", "বি"), ("C", "see", "সি"), ("D", "dee", "ডি"), ("E", "ee", "ই"),
              ("F", "ef", "এফ"), ("G", "jee", "জি"), ("H", "aitch", "এইচ"), ("I", "eye", "আই"), ("J", "jay", "জে"),
              ("K", "kay", "কে"), ("L", "el", "এল"), ("M", "em", "এম"), ("N", "en", "এন"), ("O", "oh", "ও"),
              ("P", "pee", "পি"), ("Q", "cue", "কিউ"), ("R", "ar", "আর"), ("S", "es", "এস"), ("T", "tee", "টি"),
              ("U", "you", "ইউ"), ("V", "vee", "ভি"), ("W", "double-u", "ডাবলিউ"), ("X", "ex", "এক্স"),
              ("Y", "why", "ওয়াই"), ("Z", "zed", "জেড")]


def build_vocab():
    out = []
    for i, (ch, name, snd, bn, note) in enumerate(LETTERS):
        out.append(V(f"ltr_{name.lower()}", ch, snd, f"Letter {name.title()}", bn, "alphabet", order=i,
                     note=note or f"Ol Chiki letter '{name}', sound '{snd}'"))
    for i, (ch, num, en, bn) in enumerate(DIGITS):
        out.append(V(f"dig_{num}", ch, num, en, bn, "digits", order=i))
    for i, (ch, name, bn) in enumerate(EN_LETTERS):
        e = V(f"en_ltr_{ch.lower()}", "", name, ch, bn, "alphabet", order=100 + i)
        e["accept_spellings"] = [ch.lower()]
        out.append(e)
    W = [
        ("g_johar", "ᱡᱚᱦᱟᱨ", "johar", "Hello", "জোহার (নমস্কার)", "greetings", "🙏",
         EX("ᱡᱚᱦᱟᱨ, ᱡᱤᱞᱤ!", "johar, Jili!", "Hello, Jili!", "জোহার, জিলি!"), "A respectful greeting used at any time of day."),
        ("g_sarhao", "ᱥᱟᱨᱦᱟᱣ", "sarhao", "Thank you", "ধন্যবাদ", "greetings", "🤲",
         EX("ᱥᱟᱨᱦᱟᱣ, ᱫᱟᱫᱟ!", "sarhao, dada!", "Thank you, elder brother!", "ধন্যবাদ, দাদা!"), ""),
        ("g_setak_johar", "ᱥᱮᱛᱟᱜ ᱡᱚᱦᱟᱨ", "setak' johar", "Good morning", "সুপ্রভাত", "greetings", "🌅", None,
         "Usage varies by region; reviewers please confirm."),
        ("ph_howareyou", "ᱪᱮᱫ ᱞᱮᱠᱟ ᱢᱮᱱᱟᱢᱟ?", "ced leka menama?", "How are you?", "তুমি কেমন আছ?", "phrases", None, None, ""),
        ("ph_fine", "ᱵᱮᱥ ᱢᱮᱱᱟᱧᱟ", "bes menaña", "I am fine", "আমি ভালো আছি", "phrases", None, None, ""),
        ("ph_yourname", "ᱟᱢᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱪᱮᱫ?", "amak' ñutum do ced?", "What is your name?", "তোমার নাম কী?", "phrases", None, None, ""),
        ("ph_myname", "ᱤᱧᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱡᱤᱞᱤ", "iñak' ñutum do Jili", "My name is Jili", "আমার নাম জিলি", "phrases", None, None, ""),
        ("n_1", "ᱢᱤᱫ", "mit'", "one", "এক", "numbers", "1️⃣", EX(en="I have one pen.", bn="আমার একটি কলম আছে।"), ""),
        ("n_2", "ᱵᱟᱨ", "bar", "two", "দুই", "numbers", "2️⃣", EX(en="I have two hands.", bn="আমার দুটি হাত আছে।"), ""),
        ("n_3", "ᱯᱮ", "pe", "three", "তিন", "numbers", "3️⃣", None, ""),
        ("n_4", "ᱯᱩᱱ", "pon", "four", "চার", "numbers", "4️⃣", EX(en="A cow has four legs.", bn="গরুর চারটি পা আছে।"), ""),
        ("n_5", "ᱢᱚᱬᱮ", "mõṛe", "five", "পাঁচ", "numbers", "5️⃣", None, ""),
        ("n_6", "ᱛᱩᱨᱩᱭ", "turui", "six", "ছয়", "numbers", "6️⃣", None, ""),
        ("n_7", "ᱮᱭᱟᱭ", "eae", "seven", "সাত", "numbers", "7️⃣", EX(en="A week has seven days.", bn="এক সপ্তাহে সাত দিন।"), ""),
        ("n_8", "ᱤᱨᱟᱹᱞ", "irạl", "eight", "আট", "numbers", "8️⃣", None, ""),
        ("n_9", "ᱟᱨᱮ", "are", "nine", "নয়", "numbers", "9️⃣", None, ""),
        ("n_10", "ᱜᱮᱞ", "gel", "ten", "দশ", "numbers", "🔟", None, ""),
        ("f_mother", "ᱟᱭᱚ", "ayo", "mother", "মা", "family", "👩",
         EX(en="My mother is kind.", bn="আমার মা দয়ালু।"), ""),
        ("f_father", "ᱟᱯᱟ", "apa", "father", "বাবা", "family", "👨",
         EX(en="My father works in the field.", bn="আমার বাবা মাঠে কাজ করেন।"), "'Baba' is also used in many families."),
        ("f_elder_brother", "ᱫᱟᱫᱟ", "dada", "elder brother", "দাদা", "family", "👦", None, ""),
        ("f_elder_sister", "ᱫᱟᱭ", "dai", "elder sister", "দিদি", "family", "👧", None, ""),
        ("f_younger_brother", "ᱵᱚᱭᱦᱟ", "boeha", "younger brother", "ভাই", "family", "🧒", None, ""),
        ("f_younger_sister", "ᱢᱤᱥᱮᱨᱟ", "misera", "younger sister", "ছোট বোন", "family", "👧🏽", None, ""),
        ("f_grandfather", "ᱜᱚᱲᱚᱢ", "goṛom", "grandfather", "দাদু", "family", "👴", None, ""),
        ("f_grandmother", "ᱵᱩᱰᱷᱤ", "buḍhi", "grandmother", "দিদিমা", "family", "👵", None, "Regional words vary."),
        ("f_friend", "ᱜᱟᱛᱮ", "gate", "friend", "বন্ধু", "family", "🤝",
         EX(en="Marang is my friend.", bn="মারাং আমার বন্ধু।"), ""),
        ("a_dog", "ᱥᱮᱛᱟ", "seta", "dog", "কুকুর", "animals", "🐕", EX(en="The dog is running.", bn="কুকুরটি দৌড়াচ্ছে।"), ""),
        ("a_cat", "ᱯᱩᱥᱤ", "pusi", "cat", "বিড়াল", "animals", "🐈", EX(en="The cat is sleeping.", bn="বিড়ালটি ঘুমাচ্ছে।"), ""),
        ("a_cow", "ᱜᱟᱹᱭ", "gạy", "cow", "গরু", "animals", "🐄", EX(en="The cow eats grass.", bn="গরুটি ঘাস খায়।"), ""),
        ("a_goat", "ᱢᱮᱨᱚᱢ", "merom", "goat", "ছাগল", "animals", "🐐", None, ""),
        ("a_elephant", "ᱦᱟᱹᱛᱤ", "hạti", "elephant", "হাতি", "animals", "🐘", EX(en="The elephant is very big.", bn="হাতিটি খুব বড়।"), ""),
        ("b_bird", "ᱪᱮᱬᱮ", "ceṛe", "bird", "পাখি", "birds", "🐦", EX(en="The bird sings in the morning.", bn="পাখিটি সকালে গান গায়।"), ""),
        ("b_hen", "ᱥᱤᱢ", "sim", "hen", "মুরগি", "birds", "🐔", None, ""),
        ("b_crow", "ᱠᱟᱦᱩ", "kahu", "crow", "কাক", "birds", None, None, ""),
        ("fr_mango", "ᱩᱞ", "ul", "mango", "আম", "fruits", "🥭", EX(en="I like to eat a mango.", bn="আমি আম খেতে ভালোবাসি।"), ""),
        ("fr_banana", "ᱠᱟᱫᱚᱞ", "kadal", "banana", "কলা", "fruits", "🍌", None, ""),
        ("fd_rice", "ᱫᱟᱠᱟ", "daka", "rice (cooked)", "ভাত", "food", "🍚", EX(en="We eat rice every day.", bn="আমরা প্রতিদিন ভাত খাই।"), ""),
        ("fd_water", "ᱫᱟᱜ", "dak'", "water", "জল", "food", "💧", EX(en="I drink water every day.", bn="আমি প্রতিদিন জল খাই।"), ""),
        ("c_red", "ᱟᱨᱟᱜ", "arak'", "red", "লাল", "colours", "🟥", EX(en="The apple is red.", bn="আপেলটি লাল।"), ""),
        ("c_white", "ᱯᱩᱸᱰ", "pũḍ", "white", "সাদা", "colours", "⬜", None, ""),
        ("c_black", "ᱦᱮᱸᱫᱮ", "hẽde", "black", "কালো", "colours", "⬛", None, ""),
        ("c_yellow", "ᱥᱟᱥᱟᱝ", "sasaŋ", "yellow", "হলুদ", "colours", "🟨", None, "'Sasang' is also the word for turmeric."),
        ("bd_eye", "ᱢᱮᱫ", "med", "eye", "চোখ", "body", "👁️", None, ""),
        ("bd_hand", "ᱛᱤ", "ti", "hand", "হাত", "body", "✋", None, ""),
        ("bd_head", "ᱵᱚᱦᱚᱜ", "bohok'", "head", "মাথা", "body", "🙂", None, ""),
        ("bd_ear", "ᱞᱩᱛᱩᱨ", "lutur", "ear", "কান", "body", "👂", None, ""),
        ("bd_nose", "ᱢᱩᱸ", "mũ", "nose", "নাক", "body", "👃", None, ""),
        ("bd_leg", "ᱡᱟᱝᱜᱟ", "jaŋga", "leg / foot", "পা", "body", "🦶", None, ""),
        ("nt_tree", "ᱫᱟᱨᱮ", "dare", "tree", "গাছ", "nature", "🌳", EX(en="The tree is tall.", bn="গাছটি লম্বা।"), ""),
        ("nt_sun", "ᱥᱤᱧ ᱪᱟᱸᱫᱚ", "siñ cãdo", "sun", "সূর্য", "nature", "☀️", EX(en="The sun is bright.", bn="সূর্য উজ্জ্বল।"), ""),
        ("nt_moon", "ᱧᱤᱫᱟᱹ ᱪᱟᱸᱫᱚ", "ñindạ cãdo", "moon", "চাঁদ", "nature", "🌙", None, ""),
        ("nt_star", "ᱤᱯᱤᱞ", "ipil", "star", "তারা", "nature", "⭐", None, ""),
        ("nt_hill", "ᱵᱩᱨᱩ", "buru", "hill / mountain", "পাহাড়", "nature", "⛰️", None, ""),
        ("nt_river", "ᱜᱟᱰᱟ", "gaḍa", "river", "নদী", "nature", "🏞️", None, ""),
        ("hh_house", "ᱚᱲᱟᱜ", "oṛak'", "house", "বাড়ি", "household", "🏠", EX(en="This is my house.", bn="এটা আমার বাড়ি।"), ""),
        ("cu_flower", "ᱵᱟᱦᱟ", "baha", "flower", "ফুল", "culture", "🌸", None, "Baha is also the name of a spring festival."),
        ("cu_sohrai", "ᱥᱚᱦᱨᱟᱭ", "sohrae", "Sohrai (harvest festival)", "সহরায় (ফসল উৎসব)", "culture", "🌾", None, ""),
        ("cu_drum", "ᱛᱩᱢᱫᱟᱜ", "tumdak'", "tumdak' (madal drum)", "মাদল", "culture", "🥁", None, ""),
        ("en_goodbye", "", "", "goodbye", "বিদায়", "greetings", "👋", EX(en="Goodbye, see you tomorrow!", bn="বিদায়, কাল দেখা হবে!"), ""),
        ("en_please", "", "", "please", "অনুগ্রহ করে", "greetings", "🙂", EX(en="Please sit down.", bn="অনুগ্রহ করে বসো।"), ""),
        ("en_sorry", "", "", "sorry", "দুঃখিত", "greetings", "😔", EX(en="I am sorry I am late.", bn="দেরি হওয়ার জন্য আমি দুঃখিত।"), ""),
        ("en_blue", "", "", "blue", "নীল", "colours", "🟦", EX(en="The sky is blue.", bn="আকাশ নীল।"), ""),
        ("en_green", "", "", "green", "সবুজ", "colours", "🟩", EX(en="The leaf is green.", bn="পাতাটি সবুজ।"), ""),
        ("en_book", "", "", "book", "বই", "school", "📖", EX(en="I read a book.", bn="আমি একটি বই পড়ি।"), ""),
        ("en_school", "", "", "school", "স্কুল", "school", "🏫", EX(en="I go to school.", bn="আমি স্কুলে যাই।"), ""),
        ("en_pen", "", "", "pen", "কলম", "school", "🖊️", EX(en="This pen is blue.", bn="এই কলমটি নীল।"), ""),
        ("en_s_student", "", "", "I am a student.", "আমি একজন ছাত্র।", "phrases", None, None, ""),
        ("en_s_mybook", "", "", "This is my book.", "এটা আমার বই।", "phrases", None, None, ""),
        ("en_s_water", "", "", "I drink water.", "আমি জল খাই।", "phrases", None, None, ""),
        ("en_s_sister", "", "", "She is my sister.", "সে আমার বোন।", "phrases", None, None, ""),
        ("en_s_hot", "", "", "The sun is hot.", "সূর্য গরম।", "phrases", None, None, ""),
        ("en_howareyou", "", "", "How are you?", "তুমি কেমন আছ?", "phrases", None, None, ""),
        ("en_fine", "", "", "I am fine, thank you.", "আমি ভালো আছি, ধন্যবাদ।", "phrases", None, None, ""),
    ]
    for i, (vid, sat, rom, en, bn, cat, pic, ex, note) in enumerate(W):
        out.append(V(vid, sat, rom, en, bn, cat, pic, ex=ex, note=note, order=i))
    return out


def unit(uid, course, order, en, bn, color, desc_en="", desc_bn=""):
    return {"unit_id": uid, "course_slug": course, "order": order, "title": L(en, bn), "color": color,
            "description": L(desc_en, desc_bn), "created_at": utcnow()}


def lesson(lid, uid, course, order, en, bn, kind="vocab", vocab=None, notes=None, dialogues=None, link=None):
    return {"lesson_id": lid, "unit_id": uid, "course_slug": course, "order": order, "title": L(en, bn),
            "kind": kind, "vocab_ids": vocab or [], "notes": notes, "dialogues": dialogues or [], "link": link,
            "created_at": utcnow()}


def build_course_structure():
    units = [
        unit("unit_sat_1", "santhali", 1, "Introduction to Ol Chiki", "অল চিকি পরিচিতি", "emerald",
             "Vowels, consonants and digits of the Ol Chiki script", "অল চিকি লিপির স্বর, ব্যঞ্জন ও অঙ্ক"),
        unit("unit_sat_2", "santhali", 2, "Basic Greetings", "প্রাথমিক শুভেচ্ছা", "terracotta"),
        unit("unit_sat_3", "santhali", 3, "Numbers", "সংখ্যা", "gold"),
        unit("unit_sat_4", "santhali", 4, "Family and Relationships", "পরিবার ও সম্পর্ক", "rose"),
        unit("unit_sat_5", "santhali", 5, "Everyday Vocabulary", "দৈনন্দিন শব্দ", "sky"),
        unit("unit_sat_6", "santhali", 6, "Everyday Sentences", "দৈনন্দিন বাক্য", "emerald"),
        unit("unit_sat_7", "santhali", 7, "Advanced Learning", "উন্নত শিক্ষা", "terracotta"),
        unit("unit_en_1", "english", 1, "Beginner", "প্রাথমিক", "emerald", "Alphabet, greetings, numbers and first words",
             "বর্ণমালা, শুভেচ্ছা, সংখ্যা ও প্রথম শব্দ"),
        unit("unit_en_2", "english", 2, "Elementary", "প্রারম্ভিক", "gold", "Parts of speech and basic grammar",
             "পদ ও প্রাথমিক ব্যাকরণ"),
        unit("unit_en_3", "english", 3, "Intermediate", "মাধ্যমিক", "sky", "Tenses, questions and reading",
             "কাল, প্রশ্ন ও পাঠ"),
        unit("unit_en_4", "english", 4, "Advanced", "উচ্চতর", "terracotta", "Conversation, stories and listening",
             "কথোপকথন, গল্প ও শোনা"),
    ]
    ltr = lambda names: [f"ltr_{n.lower()}" for n in names]  # noqa: E731
    S = "santhali"
    lessons = [
        lesson("l_sat_1_1", "unit_sat_1", S, 1, "Vowels", "স্বরবর্ণ", "alphabet", ltr(["LA", "LAA", "LI", "LU", "LE", "LO"]),
               notes=L("Ol Chiki has six vowel letters: ᱚ ᱟ ᱤ ᱩ ᱮ ᱳ. Listen, look closely at each shape and match it to its sound.",
                       "অল চিকিতে ছয়টি স্বরবর্ণ আছে: ᱚ ᱟ ᱤ ᱩ ᱮ ᱳ। প্রতিটি অক্ষরের আকার ভালো করে দেখো, শোনো এবং ধ্বনির সাথে মেলাও।")),
        lesson("l_sat_1_2", "unit_sat_1", S, 2, "Consonants I", "ব্যঞ্জনবর্ণ ১", "alphabet",
               ltr(["AT", "AG", "ANG", "AL", "AAK", "AAJ", "AAM", "AAW"])),
        lesson("l_sat_1_3", "unit_sat_1", S, 3, "Consonants II", "ব্যঞ্জনবর্ণ ২", "alphabet",
               ltr(["IS", "IH", "INY", "IR", "UC", "UD", "UNN", "UY"])),
        lesson("l_sat_1_4", "unit_sat_1", S, 4, "Consonants III", "ব্যঞ্জনবর্ণ ৩", "alphabet",
               ltr(["EP", "EDD", "EN", "ERR", "OTT", "OB", "OV", "OH"])),
        lesson("l_sat_1_5", "unit_sat_1", S, 5, "Ol Chiki digits", "অল চিকি অঙ্ক", "vocab", [f"dig_{i}" for i in range(10)]),
        lesson("l_sat_1_6", "unit_sat_1", S, 6, "First reading", "প্রথম পড়া", "vocab",
               ["fd_water", "bd_hand", "bd_eye", "fr_mango", "b_hen", "n_10"],
               notes=L("Now read real words! Combine the letters you know: ᱫ + ᱟ + ᱜ = ᱫᱟᱜ (dak').",
                       "এবার আসল শব্দ পড়ো! জানা অক্ষরগুলো মিলিয়ে: ᱫ + ᱟ + ᱜ = ᱫᱟᱜ (dak')।")),
        lesson("l_sat_2_1", "unit_sat_2", S, 1, "Johar! Hello & thanks", "জোহার! নমস্কার ও ধন্যবাদ", "vocab",
               ["g_johar", "g_sarhao", "g_setak_johar"]),
        lesson("l_sat_2_2", "unit_sat_2", S, 2, "How are you?", "তুমি কেমন আছ?", "vocab", ["ph_howareyou", "ph_fine", "g_johar"],
               dialogues=[["ph_howareyou", "ph_fine"]]),
        lesson("l_sat_2_3", "unit_sat_2", S, 3, "What is your name?", "তোমার নাম কী?", "vocab", ["ph_yourname", "ph_myname", "g_sarhao"],
               dialogues=[["ph_yourname", "ph_myname"]]),
        lesson("l_sat_2_4", "unit_sat_2", S, 4, "Welcome & goodbye", "স্বাগতম ও বিদায়", "vocab", []),
        lesson("l_sat_3_1", "unit_sat_3", S, 1, "Numbers 1–5", "সংখ্যা ১–৫", "vocab", ["n_1", "n_2", "n_3", "n_4", "n_5"]),
        lesson("l_sat_3_2", "unit_sat_3", S, 2, "Numbers 6–10", "সংখ্যা ৬–১০", "vocab", ["n_6", "n_7", "n_8", "n_9", "n_10"]),
        lesson("l_sat_3_3", "unit_sat_3", S, 3, "Numbers 11–20", "সংখ্যা ১১–২০", "vocab", []),
        lesson("l_sat_3_4", "unit_sat_3", S, 4, "Numbers 21–50", "সংখ্যা ২১–৫০", "vocab", []),
        lesson("l_sat_3_5", "unit_sat_3", S, 5, "Numbers 51–100", "সংখ্যা ৫১–১০০", "vocab", []),
        lesson("l_sat_4_1", "unit_sat_4", S, 1, "Mother & father", "মা ও বাবা", "vocab", ["f_mother", "f_father", "f_friend"]),
        lesson("l_sat_4_2", "unit_sat_4", S, 2, "Brothers & sisters", "ভাই ও বোন", "vocab",
               ["f_elder_brother", "f_elder_sister", "f_younger_brother", "f_younger_sister"]),
        lesson("l_sat_4_3", "unit_sat_4", S, 3, "Grandparents & friends", "দাদু-দিদিমা ও বন্ধু", "vocab",
               ["f_grandfather", "f_grandmother", "f_friend", "f_mother"]),
        lesson("l_sat_4_4", "unit_sat_4", S, 4, "Family relationships", "পারিবারিক সম্পর্ক", "vocab", []),
        lesson("l_sat_5_1", "unit_sat_5", S, 1, "Animals", "প্রাণী", "vocab", ["a_dog", "a_cat", "a_cow", "a_goat", "a_elephant"]),
        lesson("l_sat_5_2", "unit_sat_5", S, 2, "Birds", "পাখি", "vocab", ["b_bird", "b_hen", "b_crow"]),
        lesson("l_sat_5_3", "unit_sat_5", S, 3, "Fruits & food", "ফল ও খাবার", "vocab", ["fr_mango", "fr_banana", "fd_rice", "fd_water"]),
        lesson("l_sat_5_4", "unit_sat_5", S, 4, "Colours", "রং", "vocab", ["c_red", "c_white", "c_black", "c_yellow"]),
        lesson("l_sat_5_5", "unit_sat_5", S, 5, "Body parts", "শরীরের অংশ", "vocab",
               ["bd_eye", "bd_hand", "bd_head", "bd_ear", "bd_nose", "bd_leg"]),
        lesson("l_sat_5_6", "unit_sat_5", S, 6, "Nature", "প্রকৃতি", "vocab",
               ["nt_tree", "nt_sun", "nt_moon", "nt_star", "nt_hill", "nt_river"]),
        lesson("l_sat_5_7", "unit_sat_5", S, 7, "Home & culture", "ঘর ও সংস্কৃতি", "vocab",
               ["hh_house", "cu_flower", "cu_sohrai", "cu_drum"]),
    ]
    order = 8
    for en, bn in [("Vegetables", "সবজি"), ("Clothing", "পোশাক"), ("School objects", "স্কুলের জিনিস"), ("Weather", "আবহাওয়া"),
                   ("Emotions", "অনুভূতি"), ("Professions", "পেশা"), ("Transportation", "যানবাহন"), ("Time and dates", "সময় ও তারিখ")]:
        lessons.append(lesson(f"l_sat_5_{order}", "unit_sat_5", S, order, en, bn, "vocab", []))
        order += 1
    lessons.append(lesson("l_sat_6_1", "unit_sat_6", S, 1, "Introducing yourself", "নিজের পরিচয়", "vocab",
                          ["ph_yourname", "ph_myname", "g_johar", "ph_howareyou", "ph_fine"],
                          dialogues=[["ph_yourname", "ph_myname"], ["ph_howareyou", "ph_fine"]]))
    for i, (en, bn) in enumerate([("Talking about your family", "পরিবার নিয়ে কথা"), ("Talking about school", "স্কুল নিয়ে কথা"),
                                  ("Talking about hobbies", "শখ নিয়ে কথা"), ("Talking about food", "খাবার নিয়ে কথা"),
                                  ("Everyday activities", "দৈনন্দিন কাজ")], start=2):
        lessons.append(lesson(f"l_sat_6_{i}", "unit_sat_6", S, i, en, bn, "vocab", []))
    for i, (en, bn) in enumerate([("Sentence formation", "বাক্য গঠন"), ("Grammar", "ব্যাকরণ"),
                                  ("Reading comprehension", "পাঠ বোঝা"), ("Writing practice", "লেখার অনুশীলন"),
                                  ("Longer conversations", "দীর্ঘ কথোপকথন")], start=1):
        lessons.append(lesson(f"l_sat_7_{i}", "unit_sat_7", S, i, en, bn, "vocab", []))
    lessons.append(lesson("l_sat_7_6", "unit_sat_7", S, 6, "Vocabulary revision", "শব্দ পুনরাবৃত্তি", "link", link="/practice/review"))

    E = "english"
    lessons += [
        lesson("l_en_1_1", "unit_en_1", E, 1, "Alphabet A–M", "বর্ণমালা A–M", "alphabet", [f"en_ltr_{c}" for c in "abcdefghijklm"]),
        lesson("l_en_1_2", "unit_en_1", E, 2, "Alphabet N–Z", "বর্ণমালা N–Z", "alphabet", [f"en_ltr_{c}" for c in "nopqrstuvwxyz"]),
        lesson("l_en_1_3", "unit_en_1", E, 3, "Greetings", "শুভেচ্ছা", "vocab",
               ["g_johar", "g_setak_johar", "g_sarhao", "en_goodbye", "en_please", "en_sorry"]),
        lesson("l_en_1_4", "unit_en_1", E, 4, "Numbers", "সংখ্যা", "vocab", [f"n_{i}" for i in range(1, 11)]),
        lesson("l_en_1_5", "unit_en_1", E, 5, "Colours", "রং", "vocab", ["c_red", "c_white", "c_black", "c_yellow", "en_blue", "en_green"]),
        lesson("l_en_1_6", "unit_en_1", E, 6, "Everyday words", "দৈনন্দিন শব্দ", "vocab",
               ["fd_water", "hh_house", "nt_tree", "en_book", "en_school", "en_pen", "a_dog", "f_mother"]),
        lesson("l_en_1_7", "unit_en_1", E, 7, "Simple sentences", "সহজ বাক্য", "vocab",
               ["en_s_student", "en_s_mybook", "en_s_water", "en_s_sister", "en_s_hot", "en_howareyou", "en_fine"],
               dialogues=[["en_howareyou", "en_fine"]]),
    ]
    grammar = [
        ("l_en_2_1", "unit_en_2", 1, "Nouns", "বিশেষ্য (Noun)", L(
            "A noun is a naming word. It names a person (girl), a place (village), an animal (dog) or a thing (book).",
            "নাউন (বিশেষ্য) হলো নাম বোঝানোর শব্দ। এটি কোনো ব্যক্তি (girl), স্থান (village), প্রাণী (dog) বা বস্তুর (book) নাম বোঝায়।")),
        ("l_en_2_2", "unit_en_2", 2, "Pronouns", "সর্বনাম (Pronoun)", L(
            "A pronoun takes the place of a noun: I, you, he, she, it, we, they.",
            "প্রোনাউন (সর্বনাম) নাউনের বদলে বসে: I (আমি), you (তুমি), he (সে – ছেলে), she (সে – মেয়ে), it (এটা), we (আমরা), they (তারা)।")),
        ("l_en_2_3", "unit_en_2", 3, "Verbs", "ক্রিয়া (Verb)", L(
            "A verb is an action or doing word: eat, run, read, sing.",
            "ভার্ব (ক্রিয়া) হলো কাজ বোঝানোর শব্দ: eat (খাওয়া), run (দৌড়ানো), read (পড়া), sing (গান গাওয়া)।")),
        ("l_en_2_4", "unit_en_2", 4, "Adjectives", "বিশেষণ (Adjective)", L(
            "An adjective describes a noun: big, small, red, happy.",
            "অ্যাডজেক্টিভ (বিশেষণ) নাউনকে বর্ণনা করে: big (বড়), small (ছোট), red (লাল), happy (খুশি)।")),
        ("l_en_2_5", "unit_en_2", 5, "Articles", "আর্টিকেল (a, an, the)", L(
            "Use “a” before consonant sounds (a book), “an” before vowel sounds (an apple), and “the” for a specific thing (the sun).",
            "ব্যঞ্জনধ্বনির আগে “a” (a book), স্বরধ্বনির আগে “an” (an apple), আর নির্দিষ্ট কিছু বোঝাতে “the” (the sun) ব্যবহার করো।")),
        ("l_en_2_6", "unit_en_2", 6, "Prepositions", "পদান্বয়ী অব্যয় (Preposition)", L(
            "Prepositions show position or place: in, on, under, near, behind.",
            "প্রিপজিশন অবস্থান বোঝায়: in (ভিতরে), on (উপরে), under (নিচে), near (কাছে), behind (পিছনে)।")),
        ("l_en_2_7", "unit_en_2", 7, "Basic grammar: am, is, are", "প্রাথমিক ব্যাকরণ: am, is, are", L(
            "Use “am” with I, “is” with he/she/it, and “are” with you/we/they.",
            "I-এর সাথে am, he/she/it-এর সাথে is, আর you/we/they-এর সাথে are ব্যবহার করো।")),
        ("l_en_2_8", "unit_en_2", 8, "Sentence formation", "বাক্য গঠন", L(
            "Simple English sentences follow Subject + Verb + Object: “Jili (subject) reads (verb) a book (object).”",
            "সহজ ইংরেজি বাক্যের গঠন: কর্তা + ক্রিয়া + কর্ম — “Jili (কর্তা) reads (ক্রিয়া) a book (কর্ম)।” বাংলায় ক্রিয়া শেষে বসে, কিন্তু ইংরেজিতে ক্রিয়া কর্তার ঠিক পরে বসে।")),
        ("l_en_3_1", "unit_en_3", 1, "Present tense", "বর্তমান কাল", L(
            "The simple present is for habits and facts. Add -s/-es to the verb with he/she/it: “She walks”, “He goes”.",
            "সাধারণ বর্তমান কাল অভ্যাস ও সত্য বোঝায়। he/she/it-এর সাথে ক্রিয়ার শেষে -s/-es যোগ হয়: “She walks”, “He goes”।")),
        ("l_en_3_2", "unit_en_3", 2, "Past tense", "অতীত কাল", L(
            "The simple past tells about finished actions. Many verbs add -ed (play → played); some change (go → went, eat → ate).",
            "সাধারণ অতীত কাল শেষ হয়ে যাওয়া কাজ বোঝায়। অনেক ক্রিয়ায় -ed যোগ হয় (play → played); কিছু ক্রিয়া বদলে যায় (go → went, eat → ate)।")),
        ("l_en_3_3", "unit_en_3", 3, "Future tense", "ভবিষ্যৎ কাল", L(
            "Use will + verb for the future: “I will read.” “They will come tomorrow.”",
            "ভবিষ্যৎ বোঝাতে will + ক্রিয়া: “I will read.” (আমি পড়ব।) “They will come tomorrow.” (তারা আগামীকাল আসবে।)")),
        ("l_en_3_4", "unit_en_3", 4, "Asking questions", "প্রশ্ন তৈরি", L(
            "Make yes/no questions with Do/Does, or by moving is/are to the front: “You are happy.” → “Are you happy?”",
            "হ্যাঁ/না প্রশ্ন বানাতে Do/Does ব্যবহার করো বা is/are বাক্যের শুরুতে আনো: “You are happy.” → “Are you happy?”")),
        ("l_en_3_5", "unit_en_3", 5, "Negative sentences", "না-বোধক বাক্য", L(
            "Make negatives with not: “I am not tired.” Use do not / does not with other verbs: “He does not eat meat.”",
            "না-বোধক বাক্যে not বসে: “I am not tired.” অন্য ক্রিয়ার সাথে do not / does not: “He does not eat meat.”")),
        ("l_en_3_6", "unit_en_3", 6, "Reading comprehension", "পাঠ বোঝা", None),
        ("l_en_3_7", "unit_en_3", 7, "Writing practice", "লেখার অনুশীলন", L(
            "Build clear sentences: start with a capital letter, keep the Subject + Verb + Object order and end with a full stop.",
            "পরিষ্কার বাক্য লেখো: বড় হাতের অক্ষর দিয়ে শুরু করো, কর্তা + ক্রিয়া + কর্ম ক্রম মেনে চলো এবং শেষে দাঁড়ি (.) দাও।")),
        ("l_en_4_1", "unit_en_4", 1, "Everyday conversations", "দৈনন্দিন কথোপকথন", None),
        ("l_en_4_2", "unit_en_4", 2, "Communication skills", "যোগাযোগ দক্ষতা", L(
            "Polite English uses please, thank you, excuse me and sorry. “Could you…?” sounds more polite than an order.",
            "ভদ্র ইংরেজিতে please, thank you, excuse me, sorry ব্যবহার হয়। আদেশের চেয়ে “Could you…?” বেশি ভদ্র শোনায়।")),
        ("l_en_4_3", "unit_en_4", 3, "Paragraph writing", "অনুচ্ছেদ লেখা", L(
            "A paragraph has a topic sentence (the main idea), supporting sentences (details) and a closing sentence.",
            "একটি অনুচ্ছেদে থাকে মূল ভাবের বাক্য, সহায়ক বাক্য (বিস্তারিত) এবং একটি সমাপ্তি বাক্য।")),
        ("l_en_4_4", "unit_en_4", 4, "Story reading", "গল্প পড়া", None),
        ("l_en_4_5", "unit_en_4", 5, "Vocabulary development", "শব্দভান্ডার বৃদ্ধি", L(
            "Synonyms are words with similar meanings (happy – glad). Antonyms are opposites (big – small).",
            "সমার্থক শব্দের অর্থ প্রায় এক (happy – glad)। বিপরীত শব্দের অর্থ উল্টো (big – small)।")),
        ("l_en_4_6", "unit_en_4", 6, "Listening comprehension", "শুনে বোঝা", None),
    ]
    for lid, uid, order, en, bn, notes in grammar:
        lessons.append(lesson(lid, uid, E, order, en, bn, "grammar", [], notes=notes))
    lessons.append(lesson("l_en_4_7", "unit_en_4", E, 7, "Speaking practice", "কথা বলার অনুশীলন", "link", link="/speaking"))
    return units, lessons


def Q(lid, typ, prompt, answer, options=None, en=None, bn=None, sub=None, passage=None, passage_bn=None, audio=None,
      distractors=None):
    q = {"lesson_id": lid, "type": typ, "prompt": prompt, "answer": answer, "options": options or [],
         "prompt_translation": {"bn": sub} if sub else {}, "passage": passage, "passage_translation": passage_bn,
         "audio_text": audio, "distractors": distractors or [], "lang": "en", "status": "verified_by_editor",
         "created_at": utcnow()}
    if en:
        q["explanation"] = {"en": en, "bn": bn or en}
    return q


STORY_VILLAGE = ("Jili lives in a small village near a hill. Every morning she walks to school with her friend Marang. "
                 "After school, they help their families and play near the river. Jili's favourite bird is Piku, a little green bird.")
STORY_VILLAGE_BN = ("জিলি একটি পাহাড়ের কাছে ছোট্ট গ্রামে থাকে। প্রতিদিন সকালে সে তার বন্ধু মারাং-এর সাথে হেঁটে স্কুলে যায়। "
                    "স্কুলের পর তারা পরিবারকে সাহায্য করে এবং নদীর ধারে খেলে। জিলির প্রিয় পাখি পিকু, একটি ছোট্ট সবুজ পাখি।")
STORY_PIKU = ("One hot day, Piku was very thirsty. He found a pot with a little water at the bottom, but his beak could not reach it. "
              "Piku dropped small stones into the pot, one by one. Slowly the water came up, and Piku drank happily. "
              "He learned that patience and clever thinking can solve problems.")
STORY_PIKU_BN = ("এক গরমের দিনে পিকুর খুব তেষ্টা পেয়েছিল। সে একটি কলসি পেল, যার তলায় সামান্য জল ছিল, কিন্তু তার ঠোঁট সেখানে পৌঁছাচ্ছিল না। "
                 "পিকু একটি একটি করে ছোট পাথর কলসিতে ফেলল। ধীরে ধীরে জল উপরে উঠল, আর পিকু আনন্দে জল খেল। "
                 "সে শিখল, ধৈর্য আর বুদ্ধি দিয়ে সমস্যার সমাধান করা যায়।")


def build_questions():
    qs = [
        Q("l_en_2_1", "mcq", "Which word is a noun?", "book", ["book", "run", "happy", "quickly"],
          "“Book” names a thing, so it is a noun.", "“Book” একটি বস্তুর নাম, তাই এটি নাউন।"),
        Q("l_en_2_1", "mcq", "Find the noun: “The girl sings.”", "girl", ["girl", "sings", "The"],
          "“Girl” names a person.", "“Girl” একজন ব্যক্তির নাম।"),
        Q("l_en_2_1", "fill_blank", "I live in a small ____.", "village", ["village", "quickly", "sing", "blue"],
          "“Village” is a place, so it is a noun.", "“Village” একটি স্থান, তাই এটি নাউন।", sub="আমি একটি ছোট গ্রামে থাকি।"),
        Q("l_en_2_1", "mcq", "Which word names an animal?", "cow", ["cow", "eat", "green", "under"]),
        Q("l_en_2_2", "fill_blank", "Jili is my friend. ____ is kind.", "She", ["She", "He", "It", "They"],
          "Jili is a girl, so we use “She”.", "জিলি একজন মেয়ে, তাই “She” ব্যবহার হয়।", sub="জিলি আমার বন্ধু। সে দয়ালু।"),
        Q("l_en_2_2", "fill_blank", "Marang is a boy. ____ plays the drum.", "He", ["He", "She", "We", "It"],
          "Marang is a boy, so we use “He”.", "মারাং একজন ছেলে, তাই “He” ব্যবহার হয়।"),
        Q("l_en_2_2", "mcq", "Which word means “আমরা”?", "We", ["We", "They", "You", "I"]),
        Q("l_en_2_2", "fill_blank", "The bird is small. ____ can fly.", "It", ["It", "He", "She", "We"],
          "For an animal or thing we usually use “It”.", "প্রাণী বা বস্তুর জন্য সাধারণত “It” ব্যবহার হয়।"),
        Q("l_en_2_3", "mcq", "Which word is a verb?", "run", ["run", "tree", "red", "happy"],
          "“Run” is an action.", "“Run” একটি কাজ বোঝায়।"),
        Q("l_en_2_3", "fill_blank", "Birds ____ in the sky.", "fly", ["fly", "tree", "blue", "slowly"], sub="পাখিরা আকাশে ওড়ে।"),
        Q("l_en_2_3", "mcq", "Find the verb: “Jili reads a book.”", "reads", ["reads", "Jili", "book", "a"]),
        Q("l_en_2_3", "sentence_order", "আমরা প্রতিদিন ভাত খাই।", "We eat rice every day."),
        Q("l_en_2_4", "mcq", "Which word is an adjective?", "tall", ["tall", "walk", "river", "she"],
          "“Tall” describes how something looks.", "“Tall” কোনো কিছু দেখতে কেমন তা বর্ণনা করে।"),
        Q("l_en_2_4", "fill_blank", "The elephant is very ____.", "big", ["big", "eat", "quickly", "they"], sub="হাতিটি খুব বড়।"),
        Q("l_en_2_4", "mcq", "Find the adjective: “Piku is a green bird.”", "green", ["green", "Piku", "bird", "is"]),
        Q("l_en_2_4", "mcq", "What is the opposite of “hot”?", "cold", ["cold", "warm", "tall", "fast"]),
        Q("l_en_2_5", "fill_blank", "I eat ____ apple.", "an", ["an", "a", "the"],
          "“Apple” starts with a vowel sound, so we use “an”.", "“Apple” স্বরধ্বনি দিয়ে শুরু, তাই “an”।"),
        Q("l_en_2_5", "fill_blank", "She has ____ pen.", "a", ["a", "an"],
          "“Pen” starts with a consonant sound, so we use “a”.", "“Pen” ব্যঞ্জনধ্বনি দিয়ে শুরু, তাই “a”।"),
        Q("l_en_2_5", "fill_blank", "____ sun is bright.", "The", ["The", "A", "An"],
          "There is only one sun, so we use “the”.", "সূর্য একটাই, তাই “the” ব্যবহার হয়।"),
        Q("l_en_2_5", "fill_blank", "He is ____ honest boy.", "an", ["an", "a"],
          "In “honest” the h is silent, so it starts with a vowel sound: “an”.", "“honest”-এ h উচ্চারিত হয় না, তাই “an”।"),
        Q("l_en_2_6", "fill_blank", "The book is ____ the table.", "on", ["on", "in", "at"], sub="বইটি টেবিলের উপরে।"),
        Q("l_en_2_6", "fill_blank", "The cat is ____ the bed.", "under", ["under", "on", "in"], sub="বিড়ালটি খাটের নিচে।"),
        Q("l_en_2_6", "fill_blank", "We live ____ a village.", "in", ["in", "on", "under"], sub="আমরা একটি গ্রামে থাকি।"),
        Q("l_en_2_6", "mcq", "Which word means “কাছে”?", "near", ["near", "behind", "under", "on"]),
        Q("l_en_2_7", "fill_blank", "I ____ a student.", "am", ["am", "is", "are"]),
        Q("l_en_2_7", "fill_blank", "They ____ my friends.", "are", ["are", "is", "am"]),
        Q("l_en_2_7", "fill_blank", "Marang ____ happy.", "is", ["is", "am", "are"]),
        Q("l_en_2_8", "sentence_order", "জিলি একটি বই পড়ে।", "Jili reads a book."),
        Q("l_en_2_8", "sentence_order", "মারাং মাদল বাজায়।", "Marang plays the drum."),
        Q("l_en_2_8", "translation", "I go to school.", "আমি স্কুলে যাই।", distractors=["বই"]),
        Q("l_en_3_1", "fill_blank", "She ____ to school every day.", "goes", ["goes", "go", "going"]),
        Q("l_en_3_1", "fill_blank", "We ____ rice for lunch.", "eat", ["eat", "eats", "eating"]),
        Q("l_en_3_1", "fill_blank", "The sun ____ in the east.", "rises", ["rises", "rise", "rising"]),
        Q("l_en_3_1", "sentence_order", "সে প্রতিদিন সকালে জল খায়।", "He drinks water every morning."),
        Q("l_en_3_2", "fill_blank", "Yesterday I ____ football.", "played", ["played", "play", "playing"]),
        Q("l_en_3_2", "fill_blank", "She ____ to the market last week.", "went", ["went", "goes", "go"]),
        Q("l_en_3_2", "mcq", "What is the past form of “eat”?", "ate", ["ate", "eated", "eats", "eating"]),
        Q("l_en_3_2", "fill_blank", "We ____ a story last night.", "heard", ["heard", "hear", "hears"]),
        Q("l_en_3_3", "fill_blank", "Tomorrow I ____ visit my grandmother.", "will", ["will", "was", "did"]),
        Q("l_en_3_3", "sentence_order", "তারা আগামীকাল আসবে।", "They will come tomorrow."),
        Q("l_en_3_3", "mcq", "Which sentence is about the future?", "I will cook dinner.",
          ["I will cook dinner.", "I cooked dinner.", "I cook dinner."]),
        Q("l_en_3_4", "fill_blank", "____ you like mangoes?", "Do", ["Do", "Does", "Is"]),
        Q("l_en_3_4", "fill_blank", "____ she live in a village?", "Does", ["Does", "Do", "Are"]),
        Q("l_en_3_4", "sentence_order", "তোমার স্কুল কোথায়?", "Where is your school?"),
        Q("l_en_3_4", "mcq", "Which word asks about a place?", "Where", ["Where", "When", "Who", "What"]),
        Q("l_en_3_5", "fill_blank", "I ____ like cold tea.", "do not", ["do not", "does not", "am not"]),
        Q("l_en_3_5", "fill_blank", "She ____ play cricket.", "does not", ["does not", "do not", "not"]),
        Q("l_en_3_5", "sentence_order", "আমরা ক্লান্ত নই।", "We are not tired."),
        Q("l_en_3_6", "mcq", "Where does Jili live?", "In a small village", ["In a small village", "In a big city", "Near the sea"],
          passage=STORY_VILLAGE, passage_bn=STORY_VILLAGE_BN),
        Q("l_en_3_6", "mcq", "Who walks to school with Jili?", "Marang", ["Marang", "Piku", "Her grandmother"],
          passage=STORY_VILLAGE, passage_bn=STORY_VILLAGE_BN),
        Q("l_en_3_6", "mcq", "What colour is Piku?", "Green", ["Green", "Red", "Black"], passage=STORY_VILLAGE, passage_bn=STORY_VILLAGE_BN),
        Q("l_en_3_7", "sentence_order", "আমার পরিবার একটি গ্রামে থাকে।", "My family lives in a village."),
        Q("l_en_3_7", "sentence_order", "আমি বই পড়তে ভালোবাসি।", "I like to read books."),
        Q("l_en_3_7", "sentence_order", "পিকু প্রতিদিন সকালে গান গায়।", "Piku sings every morning."),
        Q("l_en_4_1", "complete_conversation", "“How are you?”", "I am fine, thank you.", ["I am fine, thank you.", "I am ten.", "It is a book."]),
        Q("l_en_4_1", "complete_conversation", "“What is your name?”", "My name is Jili.", ["My name is Jili.", "Yes, it is.", "I am going."]),
        Q("l_en_4_1", "complete_conversation", "“Thank you for your help!”", "You're welcome.", ["You're welcome.", "Good night.", "I am hungry."]),
        Q("l_en_4_1", "complete_conversation", "“Where are you going?”", "I am going to the market.",
          ["I am going to the market.", "I am a market.", "Going is good."]),
        Q("l_en_4_2", "mcq", "Which is the most polite?", "Could you help me, please?", ["Could you help me, please?", "Help me.", "You help."]),
        Q("l_en_4_2", "fill_blank", "____ me, where is the bus stop?", "Excuse", ["Excuse", "Sorry", "Thank"]),
        Q("l_en_4_2", "mcq", "Someone says “Thank you.” You reply:", "You're welcome.", ["You're welcome.", "Goodbye.", "Excuse me."]),
        Q("l_en_4_3", "mcq", "Which is the best topic sentence for a paragraph about your village?", "My village is a beautiful place.",
          ["My village is a beautiful place.", "I ate rice.", "The pen is blue."]),
        Q("l_en_4_3", "sentence_order", "আমাদের গ্রামে একটি বড় নদী আছে।", "There is a big river in our village."),
        Q("l_en_4_3", "sentence_order", "আমি আমার গ্রামকে ভালোবাসি।", "I love my village very much.", distractors=[]),
        Q("l_en_4_4", "mcq", "What was Piku's problem?", "He could not reach the water.",
          ["He could not reach the water.", "He lost his friend.", "He was too cold."], passage=STORY_PIKU, passage_bn=STORY_PIKU_BN),
        Q("l_en_4_4", "mcq", "What did Piku put into the pot?", "Small stones", ["Small stones", "Leaves", "Sand"],
          passage=STORY_PIKU, passage_bn=STORY_PIKU_BN),
        Q("l_en_4_4", "mcq", "What is the lesson of the story?", "Patience and thinking solve problems.",
          ["Patience and thinking solve problems.", "Birds do not drink water.", "Pots are always full."], passage=STORY_PIKU, passage_bn=STORY_PIKU_BN),
        Q("l_en_4_5", "mcq", "A word that means “happy”:", "glad", ["glad", "sad", "angry", "tired"]),
        Q("l_en_4_5", "mcq", "The opposite of “big”:", "small", ["small", "tall", "wide", "heavy"]),
        Q("l_en_4_5", "mcq", "A word that means “begin”:", "start", ["start", "stop", "end", "sleep"]),
        Q("l_en_4_5", "mcq", "The opposite of “early”:", "late", ["late", "soon", "fast", "first"]),
        Q("l_en_4_6", "listen_select", "Where is the speaker going?", "To the market", ["To the market", "To school", "To the river"],
          audio="I am going to the market to buy vegetables."),
        Q("l_en_4_6", "listen_select", "How old is the sister?", "Twelve", ["Twelve", "Ten", "Two"], audio="My sister is twelve years old."),
        Q("l_en_4_6", "listen_select", "Why should the window be closed?", "It is cold", ["It is cold", "It is hot", "It is raining"],
          audio="Please close the window, it is cold."),
    ]
    for i, q in enumerate(qs):
        q["question_id"] = f"q_{i + 1:03d}"
        q["order"] = i
        if q["type"] == "translation":
            q["answer_lang"] = "bn"
    return qs


def line(speaker, sat="", roman="", en="", bn="", options=None):
    return {"speaker": speaker, "santali": sat, "roman": roman, "english": en, "bengali": bn, "options": options or []}


def opt(en="", bn="", correct=False, sat="", roman=""):
    return {"santali": sat, "roman": roman, "english": en, "bengali": bn, "correct": correct}


def conv(cid, course, order, scenario, en, bn, lines, status="needs_review"):
    return {"conversation_id": cid, "course_slug": course, "order": order, "scenario": scenario, "title": L(en, bn),
            "lines": lines, "status": status, "created_at": utcnow()}


def build_conversations():
    J, ME = "jili", "learner"
    convs = [
        conv("cv_sat_meet", "santhali", 1, "meeting", "Meeting someone", "কারও সাথে দেখা", [
            line(J, "ᱡᱚᱦᱟᱨ!", "johar!", "Hello!", "জোহার!"),
            line(ME, options=[opt("Hello!", "জোহার!", True, "ᱡᱚᱦᱟᱨ!", "johar!"),
                              opt("Thank you", "ধন্যবাদ", False, "ᱥᱟᱨᱦᱟᱣ", "sarhao"),
                              opt("I am fine", "আমি ভালো আছি", False, "ᱵᱮᱥ ᱢᱮᱱᱟᱧᱟ", "bes menaña")]),
            line(J, "ᱪᱮᱫ ᱞᱮᱠᱟ ᱢᱮᱱᱟᱢᱟ?", "ced leka menama?", "How are you?", "তুমি কেমন আছ?"),
            line(ME, options=[opt("I am fine", "আমি ভালো আছি", True, "ᱵᱮᱥ ᱢᱮᱱᱟᱧᱟ", "bes menaña"),
                              opt("Hello!", "জোহার!", False, "ᱡᱚᱦᱟᱨ!", "johar!"),
                              opt("My name is Jili", "আমার নাম জিলি", False, "ᱤᱧᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱡᱤᱞᱤ", "iñak' ñutum do Jili")]),
            line(J, "ᱥᱟᱨᱦᱟᱣ!", "sarhao!", "Thank you!", "ধন্যবাদ!"),
        ]),
        conv("cv_sat_intro", "santhali", 2, "introduce", "Introducing yourself", "নিজের পরিচয় দেওয়া", [
            line(J, "ᱡᱚᱦᱟᱨ! ᱤᱧᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱡᱤᱞᱤ.", "johar! iñak' ñutum do Jili.", "Hello! My name is Jili.", "জোহার! আমার নাম জিলি।"),
            line(J, "ᱟᱢᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱪᱮᱫ?", "amak' ñutum do ced?", "What is your name?", "তোমার নাম কী?"),
            line(ME, options=[opt("My name is Marang", "আমার নাম মারাং", True, "ᱤᱧᱟᱜ ᱧᱩᱛᱩᱢ ᱫᱚ ᱢᱟᱨᱟᱝ", "iñak' ñutum do Marang"),
                              opt("How are you?", "তুমি কেমন আছ?", False, "ᱪᱮᱫ ᱞᱮᱠᱟ ᱢᱮᱱᱟᱢᱟ?", "ced leka menama?"),
                              opt("Thank you", "ধন্যবাদ", False, "ᱥᱟᱨᱦᱟᱣ", "sarhao")]),
            line(J, "ᱡᱚᱦᱟᱨ, ᱢᱟᱨᱟᱝ!", "johar, Marang!", "Hello, Marang!", "জোহার, মারাং!"),
        ]),
    ]
    en = [
        ("meeting", "Meeting someone", "কারও সাথে দেখা", [
            ("Hello! Nice to meet you.", "হ্যালো! তোমার সাথে দেখা হয়ে ভালো লাগলো।"),
            [("Nice to meet you too!", "তোমার সাথেও দেখা হয়ে ভালো লাগলো!"), ("I am going home.", "আমি বাড়ি যাচ্ছি।"), ("It is raining.", "বৃষ্টি হচ্ছে।")],
            ("How are you today?", "আজ তুমি কেমন আছ?"),
            [("I am fine, thank you.", "আমি ভালো আছি, ধন্যবাদ।"), ("I am a book.", "আমি একটি বই।"), ("Yes, it is.", "হ্যাঁ, তাই।")],
            ("Great! See you soon.", "দারুণ! শীঘ্রই দেখা হবে।")]),
        ("introduce", "Introducing yourself", "নিজের পরিচয়", [
            ("Hi! I am Jili. What is your name?", "হাই! আমি জিলি। তোমার নাম কী?"),
            [("My name is Marang.", "আমার নাম মারাং।"), ("I am ten o'clock.", "আমি দশটা বাজে।"), ("Name is good.", "নাম ভালো।")],
            ("Where do you live, Marang?", "মারাং, তুমি কোথায় থাকো?"),
            [("I live in a village near the hill.", "আমি পাহাড়ের কাছে একটি গ্রামে থাকি।"), ("I live a book.", "আমি একটি বই থাকি।"), ("Yes, I do.", "হ্যাঁ, করি।")],
            ("That sounds lovely!", "শুনে খুব ভালো লাগলো!")]),
        ("friends", "Talking with friends", "বন্ধুদের সাথে কথা", [
            ("Do you want to play after school?", "স্কুলের পরে খেলতে চাও?"),
            [("Yes, let's play football!", "হ্যাঁ, চলো ফুটবল খেলি!"), ("No, it is blue.", "না, এটা নীল।"), ("I am school.", "আমি স্কুল।")],
            ("Great! Meet me near the big tree.", "দারুণ! বড় গাছটার কাছে দেখা করো।"),
            [("Okay, see you there.", "ঠিক আছে, ওখানে দেখা হবে।"), ("The tree is me.", "গাছটা আমি।"), ("Sorry, thank you.", "দুঃখিত, ধন্যবাদ।")]]),
        ("family", "Talking with family", "পরিবারের সাথে কথা", [
            ("Did you finish your homework?", "তুমি কি বাড়ির কাজ শেষ করেছ?"),
            [("Yes, I finished it.", "হ্যাঁ, আমি শেষ করেছি।"), ("Yes, I am homework.", "হ্যাঁ, আমি বাড়ির কাজ।"), ("No, it is a cat.", "না, এটা একটা বিড়াল।")],
            ("Good! Dinner is ready.", "ভালো! রাতের খাবার তৈরি।"),
            [("Thank you! I am coming.", "ধন্যবাদ! আমি আসছি।"), ("Goodbye, dinner.", "বিদায়, খাবার।"), ("I am ready tree.", "আমি তৈরি গাছ।")]]),
        ("school", "At school", "স্কুলে", [
            ("Good morning! May I borrow your pen?", "সুপ্রভাত! তোমার কলমটা একটু নিতে পারি?"),
            [("Sure, here you are.", "অবশ্যই, এই নাও।"), ("Good night, pen.", "শুভ রাত্রি, কলম।"), ("I am a pen.", "আমি একটি কলম।")],
            ("Thank you! Which class is next?", "ধন্যবাদ! পরের ক্লাস কোনটা?"),
            [("Next is the English class.", "পরেরটা ইংরেজি ক্লাস।"), ("Next is yesterday.", "পরেরটা গতকাল।"), ("Class is eating.", "ক্লাস খাচ্ছে।")]]),
        ("market", "At the market", "বাজারে", [
            ("Hello! What would you like to buy?", "নমস্কার! তুমি কী কিনতে চাও?"),
            [("One kilo of potatoes, please.", "এক কিলো আলু দিন।"), ("I want to sleep.", "আমি ঘুমাতে চাই।"), ("Potatoes are me.", "আলু আমি।")],
            ("That will be thirty rupees.", "দাম ত্রিশ টাকা।"),
            [("Here is the money. Thank you!", "এই নিন টাকা। ধন্যবাদ!"), ("I am thirty.", "আমি ত্রিশ।"), ("Goodbye, potatoes.", "বিদায়, আলু।")]]),
        ("shopping", "Shopping", "কেনাকাটা", [
            ("Can I help you find something?", "আমি কি তোমাকে কিছু খুঁজে দিতে পারি?"),
            [("Yes, I am looking for a blue shirt.", "হ্যাঁ, আমি একটা নীল জামা খুঁজছি।"), ("Yes, I am a shirt.", "হ্যাঁ, আমি একটা জামা।"), ("No, blue eats.", "না, নীল খায়।")],
            ("What size do you need?", "তোমার কোন মাপ লাগবে?"),
            [("Medium, please.", "মাঝারি মাপ, দয়া করে।"), ("Tuesday, please.", "মঙ্গলবার, দয়া করে।"), ("Size is happy.", "মাপ খুশি।")]]),
        ("directions", "Asking for directions", "পথ জিজ্ঞাসা", [
            ("You look lost. Can I help?", "তোমাকে দেখে মনে হচ্ছে পথ হারিয়েছ। সাহায্য করব?"),
            [("Yes, please. Where is the post office?", "হ্যাঁ, দয়া করে। ডাকঘর কোথায়?"), ("Yes, I am lost office.", "হ্যাঁ, আমি হারানো অফিস।"), ("No, thank you rice.", "না, ধন্যবাদ ভাত।")],
            ("Go straight and turn left at the big pond.", "সোজা গিয়ে বড় পুকুরের কাছে বাঁদিকে ঘুরবে।"),
            [("Thank you very much!", "অনেক ধন্যবাদ!"), ("Turn me left.", "আমাকে বাঁদিকে ঘোরাও।"), ("The pond is straight.", "পুকুরটা সোজা।")]]),
        ("travel", "Travelling", "ভ্রমণ", [
            ("Where are you travelling to?", "তুমি কোথায় যাচ্ছ?"),
            [("I am going to Kolkata by train.", "আমি ট্রেনে কলকাতা যাচ্ছি।"), ("I am travelling yesterday.", "আমি গতকাল যাচ্ছি।"), ("The train is me.", "ট্রেনটা আমি।")],
            ("Do you have your ticket?", "তোমার টিকিট আছে?"),
            [("Yes, here it is.", "হ্যাঁ, এই যে।"), ("Yes, I am a ticket.", "হ্যাঁ, আমি একটা টিকিট।"), ("No, it is green.", "না, এটা সবুজ।")]]),
        ("daily", "Everyday activities", "দৈনন্দিন কাজ", [
            ("What do you do every morning?", "তুমি প্রতিদিন সকালে কী করো?"),
            [("I wake up early and help my mother.", "আমি ভোরে উঠি এবং মাকে সাহায্য করি।"), ("I am morning.", "আমি সকাল।"), ("Every is good.", "প্রতি ভালো।")],
            ("What do you do in the evening?", "সন্ধ্যায় তুমি কী করো?"),
            [("I study and then play with my friends.", "আমি পড়াশোনা করি, তারপর বন্ধুদের সাথে খেলি।"), ("The evening is a cat.", "সন্ধ্যা একটা বিড়াল।"), ("I evening study.", "আমি সন্ধ্যা পড়া।")]]),
    ]
    for i, (scen, ten, tbn, items) in enumerate(en, start=1):
        lines = []
        for it in items:
            if isinstance(it, tuple):
                lines.append(line(J, en=it[0], bn=it[1]))
            else:
                lines.append(line(ME, options=[opt(o[0], o[1], k == 0) for k, o in enumerate(it)]))
        convs.append(conv(f"cv_en_{scen}", "english", i, scen, ten, tbn, lines, status="verified"))
    return convs


def build_heritage():
    A = lambda aid, order, icon, en_t, bn_t, en_b, bn_b, src: {  # noqa: E731
        "article_id": aid, "order": order, "icon": icon, "title": L(en_t, bn_t), "body": L(en_b, bn_b), "sources": src}
    return [
        A("ol_chiki", 1, "ScrollText", "The Ol Chiki script", "অল চিকি লিপি",
          "Ol Chiki (ᱚᱞ ᱪᱤᱠᱤ) is the script created for the Santali language by Pandit Raghunath Murmu, who introduced it in 1925 according to widely cited sources. It has 30 letters, is written from left to right, and has its own ten digits (᱐–᱙). Ol Chiki was added to the Unicode Standard in 2008 (version 5.1), which is why it can be typed and displayed on phones and computers today.",
          "অল চিকি (ᱚᱞ ᱪᱤᱠᱤ) হলো সাঁওতালি ভাষার জন্য তৈরি লিপি। বহুল উদ্ধৃত সূত্র অনুযায়ী পণ্ডিত রঘুনাথ মুর্মু ১৯২৫ সালে এই লিপি প্রবর্তন করেন। এতে ৩০টি অক্ষর আছে, বাঁ দিক থেকে ডান দিকে লেখা হয় এবং এর নিজস্ব দশটি অঙ্ক (᱐–᱙) আছে। ২০০৮ সালে (সংস্করণ ৫.১) অল চিকি ইউনিকোড স্ট্যান্ডার্ডে যুক্ত হয়, তাই আজ ফোন ও কম্পিউটারে এটি লেখা ও দেখা যায়।",
          ["Unicode Standard 5.1 (2008), Ol Chiki block U+1C50–U+1C7F"]),
        A("santali_language", 2, "Languages", "The Santali language", "সাঁওতালি ভাষা",
          "Santali belongs to the Munda branch of the Austroasiatic language family. It is spoken mainly in the Indian states of Jharkhand, West Bengal, Odisha and Assam, and also in Bangladesh and Nepal. The Census of India 2011 recorded over 7 million Santali speakers in India. In 2003, Santali was included in the Eighth Schedule of the Constitution of India. Besides Ol Chiki, Santali has also been written in Bengali, Devanagari, Odia and Latin scripts.",
          "সাঁওতালি অস্ট্রো-এশীয় ভাষা পরিবারের মুন্ডা শাখার ভাষা। এটি মূলত ভারতের ঝাড়খণ্ড, পশ্চিমবঙ্গ, ওড়িশা ও আসামে এবং বাংলাদেশ ও নেপালেও বলা হয়। ২০১১ সালের ভারতের জনগণনায় ৭০ লক্ষেরও বেশি সাঁওতালি ভাষাভাষী নথিভুক্ত হয়েছে। ২০০৩ সালে সাঁওতালি ভারতের সংবিধানের অষ্টম তফসিলে অন্তর্ভুক্ত হয়। অল চিকি ছাড়াও সাঁওতালি বাংলা, দেবনাগরী, ওড়িয়া ও লাতিন লিপিতে লেখা হয়েছে।",
          ["Constitution (Ninety-second Amendment) Act, 2003", "Census of India 2011, language data"]),
        A("greetings", 3, "Hand", "Traditional greetings", "ঐতিহ্যবাহী শুভেচ্ছা",
          "“Johar” (ᱡᱚᱦᱟᱨ) is a widely used respectful greeting among Santal people and across the wider Jharkhand region. Greetings, forms of address and everyday expressions can differ between regions and families — our reviewers are collecting these regional variations, and you can help through the Contribute page.",
          "“জোহার” (ᱡᱚᱦᱟᱨ) সাঁওতাল মানুষ ও বৃহত্তর ঝাড়খণ্ড অঞ্চলে বহুল ব্যবহৃত একটি সম্মানসূচক শুভেচ্ছা। শুভেচ্ছা, সম্বোধন ও দৈনন্দিন কথাবার্তা অঞ্চল ও পরিবারভেদে আলাদা হতে পারে — আমাদের পর্যালোচকরা এই আঞ্চলিক রূপগুলো সংগ্রহ করছেন, আর তুমিও ‘অবদান রাখো’ পাতার মাধ্যমে সাহায্য করতে পারো।",
          []),
        A("preserve", 4, "Sprout", "Why preserve indigenous languages?", "আদিবাসী ভাষা কেন সংরক্ষণ করব?",
          "The United Nations proclaimed 2022–2032 the International Decade of Indigenous Languages to draw attention to the loss of indigenous languages and the need to preserve, revitalise and promote them. Every language carries knowledge about nature, music, stories and ways of living. Speaking Santali at home, teaching children, recording elders and writing in Ol Chiki all help keep the language alive.",
          "আদিবাসী ভাষা হারিয়ে যাওয়ার দিকে দৃষ্টি আকর্ষণ এবং সেগুলো সংরক্ষণ, পুনরুজ্জীবন ও প্রসারের জন্য জাতিসংঘ ২০২২–২০৩২ সালকে আন্তর্জাতিক আদিবাসী ভাষা দশক ঘোষণা করেছে। প্রতিটি ভাষা প্রকৃতি, সংগীত, গল্প ও জীবনযাপনের জ্ঞান বহন করে। বাড়িতে সাঁওতালি বলা, শিশুদের শেখানো, প্রবীণদের কথা রেকর্ড করা এবং অল চিকিতে লেখা — সবই ভাষাকে বাঁচিয়ে রাখে।",
          ["UN General Assembly resolution A/RES/74/135"]),
        A("stories", 5, "BookHeart", "Stories from the community", "সমাজের গল্প",
          "We are collecting stories, songs and sayings directly from Santali speakers. Nothing is published here until a fluent reviewer has checked it. If you know a story from your family or village, please share it through the Contribute page.",
          "আমরা সরাসরি সাঁওতালি ভাষাভাষীদের কাছ থেকে গল্প, গান ও প্রবাদ সংগ্রহ করছি। একজন দক্ষ পর্যালোচক যাচাই না করা পর্যন্ত এখানে কিছুই প্রকাশ হয় না। তোমার পরিবার বা গ্রামের কোনো গল্প জানা থাকলে ‘অবদান রাখো’ পাতায় পাঠাও।",
          []),
    ]


STORY_NOTE = "Educational introduction. Traditions vary by community and region; Santhali text and audio are added only after review by fluent speakers and community knowledge holders."
HERITAGE_STORIES = [
    {"article_id": "baha", "order": 1, "category": "Festival", "scene": "festival", "icon": "Sprout", "read_time": 3,
     "title": L("Baha: A festival of flowers", ""), "summary": L("A story-inspired introduction to Baha and the arrival of spring.", ""),
     "characters": ["Mina", "Biru", "Village friends"], "colors": ["green", "gold", "blue"],
     "body": L("When spring arrives, flowers and new leaves transform the landscape. Baha is widely known as a Santhali flower festival, with observances and details that can differ between communities.\n\nIn this story, Mina and Biru join their neighbors as they prepare to welcome the season. They listen to elders, share time with their community, and learn that a festival is not only a celebration—it can also carry memory, respect, and a connection to the natural world.\n\nTraditions are not identical everywhere. Ask local community members how Baha is observed in their area.", "")},
    {"article_id": "sohrai", "order": 2, "category": "Festival", "scene": "festival", "icon": "Drum", "read_time": 3,
     "title": L("Sohrai: Giving thanks together", ""), "summary": L("A family story about harvest time, care for animals, and community.", ""),
     "characters": ["Ayo", "Rani", "Grandparent"], "colors": ["gold", "green", "blue"],
     "body": L("In this story, a family gathers after the harvest. They care for their animals, prepare their home, and share food and time with neighbors.\n\nSohrai is associated in many places with harvest, cattle, and household or community celebrations. The way it is celebrated varies across regions and families. The story's characters are fictional; they help introduce themes of gratitude, care, and togetherness without claiming that every community follows the same customs.\n\nWhat does harvest time mean to your family or community?", "")},
    {"article_id": "hool", "order": 3, "category": "History", "scene": "hool", "icon": "Flame", "read_time": 4,
     "title": L("The Hool uprising: A story of resistance", ""), "summary": L("Meet the leaders and learn why the 1855–56 uprising is remembered.", ""),
     "characters": ["Sidhu Murmu", "Kanhu Murmu", "Community"], "colors": ["blue", "gold", "green"],
     "body": L("In 1855, Santhal people rose in a major uprising against colonial rule and systems of exploitation, including abuses connected with moneylenders, landlords, and colonial authorities. The uprising continued into 1856 and is remembered as the Santhal Hool (also commonly called the Santhal rebellion).\n\nSidhu Murmu and Kanhu Murmu are among its best-known leaders. Other people, including Chand and Bhairav Murmu and the sisters Phulo and Jhano Murmu, are also remembered in accounts of the resistance.\n\nThis short introduction cannot tell every person's story or represent every historical account. Learn more from Santhali historians, community knowledge holders, and reliable historical sources. The animated figures in this app are educational illustrations, not portraits of the historical people.", ""),
     "quiz": {"question": L("Which leaders are especially associated with the Santhal Hool uprising?", ""),
              "options": ["Sido and Rupa", "Sidhu and Kanhu Murmu", "Birsa and Jatra"], "answer": 1,
              "explain": L("Correct! Sidhu and Kanhu Murmu are among the best-known leaders.", "")}},
    {"article_id": "generations", "order": 4, "category": "Community", "scene": "community", "icon": "BookHeart", "read_time": 2,
     "title": L("Stories shared across generations", ""), "summary": L("A young learner listens, asks questions, and records a family story.", ""),
     "characters": ["Learner", "Storyteller", "Family"], "colors": ["green", "blue", "gold"],
     "body": L("A learner sits with an elder and asks about a story from their community. The elder shares what they remember, and the learner listens carefully before writing anything down.\n\nStories may have different versions. A respectful learner asks permission, credits the storyteller, and checks whether a story is appropriate to share publicly. Some knowledge is meant to stay within a family or community.\n\nUse this app as a starting point for learning—not as a replacement for listening to Santhali speakers and knowledge holders.", "")},
]
ARTICLE_EXTRAS = {
    "ol_chiki": {"category": "Language", "scene": "language", "glyph": "ᱚᱞ ᱪᱤᱠᱤ", "read_time": 2, "order": 5},
    "santali_language": {"category": "Language", "scene": "language", "glyph": "ᱥᱟᱱᱛᱟᱲᱤ", "read_time": 2, "order": 6},
    "greetings": {"category": "Language", "scene": "language", "glyph": "ᱡᱚᱦᱟᱨ", "read_time": 1, "order": 7},
    "preserve": {"category": "Language", "scene": "language", "read_time": 2, "order": 8},
    "stories": {"category": "Community", "scene": "community", "read_time": 1, "order": 9,
                "characters": ["Elder", "Learner", "Child"], "colors": ["gold", "green", "blue"]},
}


async def seed_heritage_stories():
    for s in HERITAGE_STORIES:
        await db.heritage.update_one({"article_id": s["article_id"]},
                                     {"$setOnInsert": {**s, "sources": [], "note": STORY_NOTE, "created_at": utcnow()}}, upsert=True)
    for aid, extra in ARTICLE_EXTRAS.items():
        await db.heritage.update_one({"article_id": aid, "category": {"$exists": False}}, {"$set": extra})
    await db.heritage.update_many({"status": {"$exists": False}}, {"$set": {"status": "published"}})


async def seed_all():
    if await db.meta.find_one({"key": SEED_KEY}):
        return
    await db.categories.insert_many([{"category_id": c, "name": L(en, bn), "icon": icon, "order": i}
                                     for i, (c, en, bn, icon) in enumerate(CATEGORIES)])
    await db.vocabulary.insert_many(build_vocab())
    await db.courses.insert_many([
        {"course_id": "course_santhali", "slug": "santhali", "target": "sat", "order": 1,
         "title": L("Santhali (Ol Chiki)", "সাঁওতালি (অল চিকি)", "ᱥᱟᱱᱛᱟᱲᱤ"),
         "description": L("Learn Santhali in the Ol Chiki script with Roman pronunciation support.",
                          "রোমান উচ্চারণ সহায়তা সহ অল চিকি লিপিতে সাঁওতালি শেখো।")},
        {"course_id": "course_english", "slug": "english", "target": "en", "order": 2, "title": L("English", "ইংরেজি"),
         "description": L("English for Bengali and Santhali speakers, from the alphabet to stories.",
                          "বাংলা ও সাঁওতালি ভাষাভাষীদের জন্য ইংরেজি — বর্ণমালা থেকে গল্প পর্যন্ত।")},
    ])
    units, lessons = build_course_structure()
    await db.units.insert_many(units)
    await db.lessons.insert_many(lessons)
    await db.questions.insert_many(build_questions())
    await db.conversations.insert_many(build_conversations())
    await db.heritage.insert_many(build_heritage())
    await db.meta.insert_one({"key": SEED_KEY, "created_at": utcnow()})
    logger.info("Seeded starter content")


async def secure_admin():
    owner = os.environ["ADMIN_EMAIL"].lower().strip()
    res = await db.users.update_many({"role": {"$in": ["admin", "reviewer"]}, "email": {"$ne": owner}}, {"$set": {"role": "learner"}})
    if res.modified_count:
        logger.info(f"Removed staff access from {res.modified_count} non-owner account(s)")
    await db.users.update_one({"email": owner}, {"$set": {"role": "admin", "password_hash": None, "auth_providers": ["google"]}})
