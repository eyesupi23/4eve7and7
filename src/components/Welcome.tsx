import { createContext, useEffect, useRef } from "react";

/** true once the welcome window has been closed: a room's own window (PEACHY's lion) waits for it */
export const WelcomedContext = createContext(true);
/** localStorage key remembering the welcome window was seen (delete it to see the window again) */
export const WELCOME_SEEN = "bunny-pet:welcome-seen";
import { PixelButton } from "./ui";
import { AssetIcon, type AssetIconName } from "./Icons";

/** one door-sign icon and what it means (cross = the red hospital cross) */
type Sign = { icon: AssetIconName | "cross"; color: string; text: string };
/** a line of text, optionally with a small list of door signs under it */
type Line = string | { text: string; signs: Sign[] };

/**
 * Text of the welcome window shown before entering the site (edit freely).
 * Each section is a heading with a list of lines.
 * DRAFT: placeholder text, to be rewritten later.
 */
export const WELCOME: {
  title: string;
  subtitle: string;
  sections: { heading: string; lines: Line[] }[];
  button: string;
  buttonAgain: string;
} = {
  title: "ยินดีต้อนรับสู่ 4EVE HOME",
  subtitle: "มาช่วยเลี้ยงหลานๆ ด้วยกันเถอะ ૮₍ ˃ ⤙ ˂ ₎ა",
  sections: [
    {
      heading: "ข้อควรรู้",
      lines: [
        "ค่าพลังของหลานจะเป็นแบบออนไลน์ ทุกคนจะต้องช่วยกันเลี้ยงเพื่อไม่ให้ค่าพลังของหลานๆ ลดจนหมด",
        "หลานแต่ละตัวจะมีนิสัยแตกต่างกันไป บางตัวชอบนอน เล่น กินหรือรักสะอาด ข้อมูลพวกนี้จะบอกไว้ในห้องน้า",
        "เมื่อค่าพลังหลานลดจนหมด จะมีการ Recovery ในรูปแบบต่างๆ เพราะฉะนั้น ระวังด้วยนะคะ",
        "หวังว่าทุกคนจะสนุกน้า enjoy คับบ!"
      ],
    },
    {
      heading: "วิธีเลี้ยงหลาน",
      lines: [
        "กดประตูเข้าห้องเพื่อเข้าไปเลี้ยงหลานแต่ละตัว โดยที่ค่าพลังของหลานแต่ละตัวจะแยกกัน",
        "สามารถป้อนอาหารเพื่อเพิ่มหลอดความอิ่ม อาบน้ำเพื่อเพิ่มหลอดสะอาด แตะที่ตัวเพื่อลูบหัวหรือพาเล่นบอลเพื่อเพิ่มหลอดความสุข และพาเข้านอนเพื่อเพิ่มหลอดพลัง",
        "คลังอาหารจะเป็นคลังแยกของแต่ละห้อง ผู้เล่นสามารถเข้าร่วมเล่นมินิเกมเพื่อเก็บเหรียญมาซื้ออาหารกักตุนไว้ให้หลานๆ ได้ (เป็นคลังออนไลน์ ร่วมด้วยช่วยกันนะคะ)",
        {
          text: "สัญลักษณ์บนบานประตูบอกว่าตอนนี้หลานต้องการอะไร",
          signs: [
            { icon: "heart", color: "text-pine", text: "สบายดี" },
            { icon: "eat", color: "text-[#d9607e]", text: "หิว" },
            { icon: "power", color: "text-[#d9607e]", text: "ง่วง อยากนอน" },
            {
              icon: "heart",
              color: "text-[#d9607e]",
              text: "เหงา อยากให้เล่นด้วย",
            },
            {
              icon: "clean",
              color: "text-[#d9607e]",
              text: "ตัวเลอะ อยากอาบน้ำ",
            },
            { icon: "sleep", color: "text-[#8d88b5]", text: "หลับอยู่" },
            {
              icon: "heart",
              color: "text-ink/40",
              text: "งอนอยู่ อย่ามาจับ!!",
            },
            {
              icon: "cross",
              color: "text-[#d9607e]",
              text: "พักฟื้นที่โรงพยาบาล",
            },
          ],
        },
      ],
    },
    {
      heading: "มินิเกม",
      lines: [
        "สามารถเข้าเล่นมินิเกมได้ที่ไอค่อนเกมด้านขวาบนของหน้าจอ",
        "สะสมเหรียญจากการเล่นเกมได้สูงสุด 300 เหรียญต่อวัน",
        "สามารถนำเหรียญที่สะสมไปแลกซื้ออาหารเข้าคลังให้หลานแต่ละห้องได้",
      ],
    },
  ],
  button: "เข้าบ้านกันเลย",
  /** the button when opened again from the ? button */
  buttonAgain: "เข้าใจแล้ว",
};

/** the welcome / how-to window before entering the site; Esc can't close it, only the button */
export default function Welcome({
  open,
  onEnter,
  again = false,
}: {
  open: boolean;
  onEnter: () => void;
  /** opened again from the ? button in the hall: the button just closes it */
  again?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.focus(); // the window, not the button: no pink focus frame when it opens
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="welcome-title"
      tabIndex={-1}
      onCancel={(e) => e.preventDefault()}
      className="retro-box m-auto outline-none max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md bg-paper p-0 text-ink backdrop:bg-[#4a3530]/75"
    >
      <div className="flex flex-col p-5 sm:p-7">
        <h2
          id="welcome-title"
          className="text-center text-xl font-bold sm:text-2xl"
        >
          {WELCOME.title}
        </h2>
        <p className="mt-1 text-center text-sm opacity-70">
          {WELCOME.subtitle}
        </p>

        <div className="mt-5 flex flex-col gap-4">
          {WELCOME.sections.map((s) => (
            <section
              key={s.heading}
              className="border-2 border-ink/15 bg-white/60 p-3"
            >
              <h3 className="font-bold">{s.heading}</h3>
              <ul className="mt-1.5 flex flex-col gap-1 text-sm">
                {s.lines.map((l) => {
                  const text = typeof l === "string" ? l : l.text;
                  return (
                    <li key={text} className="flex gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[7px] size-1.5 shrink-0 bg-[#d9607e]"
                      />
                      <div>
                        <span>{text}</span>
                        {/* the door signs and what they mean */}
                        {typeof l !== "string" && (
                          <ul className="mt-1.5 grid grid-cols-1 gap-x-3 gap-y-1 text-xs sm:grid-cols-2">
                            {l.signs.map((g) => (
                              <li
                                key={g.text}
                                className="flex items-center gap-1.5"
                              >
                                <span
                                  className={`grid size-5 shrink-0 place-items-center border border-ink/20 bg-paper ${g.color}`}
                                >
                                  {g.icon === "cross" ? (
                                    <span
                                      aria-hidden="true"
                                      className="relative block size-3"
                                    >
                                      <span className="absolute inset-x-[35%] inset-y-0 bg-current" />
                                      <span className="absolute inset-y-[35%] inset-x-0 bg-current" />
                                    </span>
                                  ) : (
                                    <AssetIcon
                                      name={g.icon}
                                      className="size-3.5"
                                    />
                                  )}
                                </span>
                                <span>{g.text}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <PixelButton
          tone="dark"
          onClick={onEnter}
          className="mx-auto mt-6 w-full max-w-60 text-lg"
        >
          {again ? WELCOME.buttonAgain : WELCOME.button}
        </PixelButton>
        <p className="mt-2 text-center text-xs opacity-60">
          ♪ ในโถงมีทีวีเปิดเสียงอยู่ สามารถกดปุ่มที่ทีวีเพื่อเปิด/ปิดทีวีได้น้า
          ♪
        </p>
      </div>
    </dialog>
  );
}
