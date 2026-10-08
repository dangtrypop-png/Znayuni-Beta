import reiEat from "@/assets/characters/rei-eat-paper.png.asset.json";
import reiHappy from "@/assets/characters/rei-happy-paper.png.asset.json";
import reiListen from "@/assets/characters/rei-listen-paper.png.asset.json";
import reiNails from "@/assets/characters/rei-nails-paper.png.asset.json";
import reiSad from "@/assets/characters/rei-sad-paper.png.asset.json";
import reiSing from "@/assets/characters/rei-sing-paper.png.asset.json";
import reiTalk from "@/assets/characters/rei-talk-paper.png.asset.json";
import reiWait from "@/assets/characters/rei-wait-paper.png.asset.json";
import yuniEat from "@/assets/characters/yuni-eat-paper.png.asset.json";
import yuniHappy from "@/assets/characters/yuni-happy-paper.png.asset.json";
import yuniListen from "@/assets/characters/yuni-listen-paper.png.asset.json";
import yuniNails from "@/assets/characters/yuni-nails-paper.png.asset.json";
import yuniSad from "@/assets/characters/yuni-sad-paper.png.asset.json";
import yuniSing from "@/assets/characters/yuni-sing-paper.png.asset.json";
import yuniTalk from "@/assets/characters/yuni-talk-paper.png.asset.json";
import yuniWait from "@/assets/characters/yuni-wait-paper.png.asset.json";

export type Teacher = "yuni" | "rei";
export type Mood = "wait" | "talk" | "listen" | "happy" | "sad" | "sing" | "eat" | "nails";

export const characterImages: Record<Teacher, Record<Mood, string>> = {
  yuni: {
    wait: yuniWait.url, talk: yuniTalk.url, listen: yuniListen.url, happy: yuniHappy.url,
    sad: yuniSad.url, sing: yuniSing.url, eat: yuniEat.url, nails: yuniNails.url,
  },
  rei: {
    wait: reiWait.url, talk: reiTalk.url, listen: reiListen.url, happy: reiHappy.url,
    sad: reiSad.url, sing: reiSing.url, eat: reiEat.url, nails: reiNails.url,
  },
};