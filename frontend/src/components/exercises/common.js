export const CHOICE_TYPES = ["picture_match", "olchiki_to_english", "olchiki_to_bengali", "mcq", "listen_select", "missing_letter",
  "fill_blank", "complete_conversation"];
export const ORDER_TYPES = ["sentence_order", "translation"];
export const isScorable = (ex) => ex && !["teach", "explain"].includes(ex.type);

export function normalize(s) {
  return (s || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[’'`ʼ.,!?;:"“”()]/g, "").replace(/\s+/g, " ").trim();
}

export function checkAnswer(ex, value) {
  if (CHOICE_TYPES.includes(ex.type)) return value === ex.answer;
  if (ORDER_TYPES.includes(ex.type)) return normalize((value || []).map((x) => x?.text ?? x).join(" ")) === normalize(ex.answer.join(" "));
  if (ex.type === "spelling") return (ex.accept || [ex.answer]).map(normalize).includes(normalize(value));
  if (ex.type === "word_match") return !!value?.done && value.mistakes <= 1;
  return true;
}

export function correctText(ex) {
  if (CHOICE_TYPES.includes(ex.type)) return ex.options?.find((o) => o.id === ex.answer)?.text;
  if (ORDER_TYPES.includes(ex.type)) return ex.answer.join(" ");
  if (ex.type === "spelling") return ex.answer;
  return null;
}

export function canCheck(ex, value) {
  if (CHOICE_TYPES.includes(ex.type)) return value != null;
  if (ORDER_TYPES.includes(ex.type)) return (value || []).length > 0;
  if (ex.type === "spelling") return !!(value || "").trim();
  return false;
}

export function instructionFor(ex, t) {
  const ask = ex.prompt?.ask;
  switch (ex.type) {
    case "picture_match": return t("Which word matches this picture?", "এই ছবির সঠিক শব্দ কোনটি?");
    case "olchiki_to_english": return t("What does this Ol Chiki word mean in English?", "এই অল চিকি শব্দটির ইংরেজি অর্থ কী?");
    case "olchiki_to_bengali": return t("What does this word mean in Bengali?", "এই শব্দটির বাংলা অর্থ কী?");
    case "listen_select": return ex.question_id ? t("Listen carefully, then answer.", "মন দিয়ে শোনো, তারপর উত্তর দাও।")
      : t("Listen and choose what you hear.", "শোনো এবং যা শুনলে সেটি বেছে নাও।");
    case "missing_letter": return t("Choose the missing letter.", "হারানো অক্ষরটি বেছে নাও।");
    case "fill_blank": return t("Fill in the blank.", "শূন্যস্থান পূরণ করো।");
    case "complete_conversation": return t("Choose the best reply.", "সবচেয়ে ভালো উত্তরটি বেছে নাও।");
    case "word_match": return t("Tap the matching pairs.", "মিলে যাওয়া জোড়াগুলিতে চাপ দাও।");
    case "sentence_order": return t("Put the words in the right order.", "শব্দগুলো সঠিক ক্রমে সাজাও।");
    case "translation": return t("Translate this sentence.", "বাক্যটি অনুবাদ করো।");
    case "spelling": return ask === "type_roman" ? t("Type how this word is said, in Roman letters.", "শব্দটির উচ্চারণ রোমান অক্ষরে লেখো।")
      : t("Spell the English word.", "ইংরেজি শব্দটির বানান লেখো।");
    case "teach": return t("New word! Listen and remember.", "নতুন শব্দ! শোনো আর মনে রাখো।");
    case "explain": return t("Let me explain first.", "আগে একটু বুঝিয়ে বলি।");
    default:
      if (ask === "sound") return t("Which sound does this letter make?", "এই অক্ষরটির ধ্বনি কোনটি?");
      if (ask === "which_letter") return t("Which letter makes this sound?", "কোন অক্ষরের এই ধ্বনি?");
      if (ask === "which_word") return t("Which word means this?", "কোন শব্দের এই অর্থ?");
      if (ask === "meaning") return t("What does this mean?", "এর অর্থ কী?");
      return t("Choose the correct answer.", "সঠিক উত্তরটি বেছে নাও।");
  }
}

export const PRAISE = [
  ["Wonderful!", "দারুণ!"], ["Correct!", "সঠিক!"], ["You got it!", "একদম ঠিক!"], ["Johar! Well done!", "জোহার! খুব ভালো!"], ["Keep it up!", "এভাবেই চালিয়ে যাও!"],
];
export const COMFORT = [
  ["Not quite — that's how we learn.", "পুরোপুরি হয়নি — এভাবেই তো শিখি।"], ["Almost! Let's look at it together.", "প্রায় হয়েছে! চলো একসাথে দেখি।"],
  ["Mistakes help you remember.", "ভুল থেকেই মনে থাকে।"],
];
