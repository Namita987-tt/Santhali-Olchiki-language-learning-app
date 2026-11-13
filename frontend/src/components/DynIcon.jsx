import {
  HandHeart, ScrollText, BookOpenCheck, GraduationCap, MessagesSquare, Flame, Target, ShieldCheck, BookOpen, RotateCcw, Mic,
  Languages, Hand, Sprout, BookHeart, Type, Hash, MessageCircle, Binary, Users, PawPrint, Bird, Apple, Carrot, Soup, Palette,
  Shirt, House, School, Trees, CloudSun, Smile, Briefcase, Bus, Clock, Drum, Tag, Sparkles,
} from "lucide-react";

const MAP = {
  HandHeart, ScrollText, BookOpenCheck, GraduationCap, MessagesSquare, Flame, Target, ShieldCheck, BookOpen, RotateCcw, Mic,
  Languages, Hand, Sprout, BookHeart, Type, Hash, MessageCircle, Binary, Users, PawPrint, Bird, Apple, Carrot, Soup, Palette,
  Shirt, Home: House, School, Trees, CloudSun, Smile, Briefcase, Bus, Clock, Drum, Tag,
};

export function DynIcon({ name, className }) {
  const C = MAP[name] || Sparkles;
  return <C className={className} />;
}
