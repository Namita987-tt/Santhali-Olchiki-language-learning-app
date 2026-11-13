import { Link } from "react-router-dom";
import { MessagesSquare, Mic, Landmark, HandHelping, ShieldCheck, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";

const FEATURES = {
  speak: { icon: MessagesSquare, char: ["jili", "happy"], title: ["Speak with Jili", "জিলির সাথে কথা"],
    body: ["Role-play everyday scenes with Jili — greetings, the market, family and more.", "জিলির সাথে প্রতিদিনের দৃশ্যের অভিনয় — শুভেচ্ছা, বাজার, পরিবার ও আরও অনেক কিছু।"] },
  speaking: { icon: Mic, char: ["jili", "neutral"], title: ["Speaking practice", "কথা বলার অনুশীলন"],
    body: ["Listen, record your own voice and compare. Recordings will stay only on this phone.", "শোনো, নিজের কণ্ঠ রেকর্ড করো, তুলনা করো। রেকর্ডিং শুধু এই ফোনেই থাকবে।"] },
  heritage: { icon: Landmark, char: ["marang", "happy"], title: ["Our Language, Our Heritage", "আমাদের ভাষা, আমাদের ঐতিহ্য"],
    body: ["Stories about Ol Chiki, Santhali culture and the people keeping the language alive.", "অল চিকি, সাঁওতালি সংস্কৃতি ও ভাষা বাঁচিয়ে রাখা মানুষদের গল্প।"] },
  contribute: { icon: HandHelping, char: ["piku", "happy"], title: ["Contribute", "অবদান রাখো"],
    body: ["Suggest new words, corrections and example sentences for review.", "পর্যালোচনার জন্য নতুন শব্দ, সংশোধন ও উদাহরণ বাক্য প্রস্তাব করো।"] },
  admin: { icon: ShieldCheck, char: ["marang", "neutral"], title: ["Admin Content Dashboard", "অ্যাডমিন ড্যাশবোর্ড"],
    body: ["Manage words, lessons and conversations, and verify Santhali entries.", "শব্দ, পাঠ ও কথোপকথন পরিচালনা করো এবং সাঁওতালি শব্দ যাচাই করো।"] },
};

export default function ComingSoon({ feature }) {
  const { t } = useAuth();
  const f = FEATURES[feature];
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 py-10 text-center" data-testid={`coming-soon-${feature}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white"><f.icon className="h-7 w-7" /></span>
      <h1 className="font-display text-3xl font-extrabold text-stone-900 sm:text-4xl">{t(...f.title)}</h1>
      <p className="text-base text-stone-600">{t(...f.body)}</p>
      <Character name={f.char[0]} mood={f.char[1]} size="lg" bubble={t("This part is coming in the next update!", "এই অংশটি পরের আপডেটে আসছে!")} />
      <Link to="/home" data-testid="coming-soon-home-link"
        className="btn-3d flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700">
        <ArrowLeft className="h-5 w-5" /> {t("Back to home", "হোমে ফেরো")}
      </Link>
    </div>
  );
}
