import { features } from "../config/features";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getChar, type CharId } from "../sprites";
import { backend, type Profile, type RoomData } from "../data/backend";
import { bedHint, check, hospitalText, inHospital, moodLabel, refusalText, sulkText, sulking, type PetAction } from "../data/rules";
import { traitOf } from "../data/traits";
import {
  FAVORITE,
  FAVORITE_BONUS,
  food,
  FOODS,
  type FoodId,
} from "../data/foods";
import Room from "./Room";
import type { Action, ActionType } from "./PetActor";
import { AssetIcon, Coin, FoodIcon } from "./Icons";
import { Panel, PixelButton, StatBars } from "./ui";
import { DonatePanel } from "./Race";
import { raceWinner, type Race } from "../data/race";

interface Props {
  roomId: CharId;
  room: RoomData;
  profile: Profile;
  race: Race;
}

const time = (t: number) =>
  new Date(t).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function RoomView({ roomId, room, profile, race }: Props) {
  const char = getChar(roomId);
  const [accentLight, accent, accentDark] = char.theme;
  const state = room.state;
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busyTimer = useRef(0);
  const toastTimer = useRef(0);
  const lastPet = useRef(0);
  const fav = FAVORITE[roomId];

  useEffect(
    () => () => {
      window.clearTimeout(busyTimer.current);
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  /** the pet shakes its head and says why */
  const refuse = (text: string) =>
    setAction({ pet: roomId, type: "refuse", say: text, id: Date.now() });

  /** start an animated action; it is saved when the animation finishes (onDone) */
  const start = (type: ActionType, a: PetAction, foodId?: FoodId) => {
    if (busy) return;
    const no = check(state, a);
    if (no) return refuse(refusalText(no, char.defaultName, state));
    setBusy(true);
    window.clearTimeout(busyTimer.current);
    // cleared when the animation finishes (onDone); the timer is only a safety net
    busyTimer.current = window.setTimeout(() => setBusy(false), 9000);
    setAction({ pet: roomId, type, food: foodId, id: Date.now() });
  };

  const feed = (f: FoodId) => {
    if ((room.stock[f] ?? 0) < 1)
      return say(`${food(f).name}ในคลังหมดแล้ว ซื้อเพิ่มก่อนนะ`);
    start("feed", { type: "feed", food: f }, f);
  };

  const onDone = async (
    _pet: CharId,
    type: ActionType | "pet",
    foodId?: FoodId,
  ) => {
    if (type === "pet") {
      if (Date.now() - lastPet.current < 1500) return;
      lastPet.current = Date.now();
      await backend.act(roomId, { type: "pet" });
      return;
    }
    window.clearTimeout(busyTimer.current);
    setBusy(false);
    const a: PetAction =
      type === "feed" ? { type: "feed", food: foodId ?? "grass" } : { type };
    const res = await backend.act(roomId, a);
    if (!res.ok) say(res.reason);
  };

  const toggleSleep = async () => {
    const a: PetAction = state.asleep ? { type: "wake" } : { type: "sleep" };
    const res = await backend.act(roomId, a);
    if (!res.ok) refuse(res.reason);
  };

  const buy = async (f: FoodId) => {
    const res = await backend.buy(roomId, f, 1);
    say(res.ok ? `ซื้อ${food(f).name}เข้าคลังแล้ว` : res.reason);
  };

  const actionsOff = busy || state.asleep;
  const hosp = inHospital(state);
  const sulk = !hosp && sulking(state);
  /** m:ss until a time */
  const clock = (until?: number | null) => {
    const sec = Math.max(0, Math.ceil(((until ?? 0) - Date.now()) / 1000));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 max-lg:gap-2">
      {/* the room. Phones / tablets (panels stacked below): it stays pinned to the top of the screen
          while the gauges and pantry scroll under it, so you can watch the kid eat, bathe, play */}
      <div className="max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:bg-[#e7d8bd] max-lg:pt-2 max-lg:pb-2">
      <section
        className="retro-box relative h-[46vh] min-h-[300px] overflow-hidden max-lg:h-[40svh] max-lg:min-h-[260px]"
        aria-label={`ห้องของ${char.defaultName}`}
      >
        <Room
          // at the hospital: nobody home
          pets={hosp ? [] : [{ room: state, name: char.defaultName, crown: raceWinner(race) === roomId }]}
          active={roomId}
          theme={char.theme}
          action={action}
          onDone={onDone}
          onSelect={() => {}}
        />
        <p className="pointer-events-none absolute right-3 top-3 z-[999] hidden bg-white/85 px-3 py-1 text-xs font-semibold text-ink shadow-sm sm:block">
          แตะที่น้องเพื่อลูบหัว
        </p>
        {/* sulking: won't be touched for a while */}
        {sulk && (
          <p role="status" className="pointer-events-none absolute left-1/2 top-3 z-[999] w-max max-w-[90%] -translate-x-1/2 border-2 border-ink bg-white px-3 py-1.5 text-center text-xs font-bold text-ink shadow-[3px_3px_0_#4a3530] sm:text-sm">
            💢 {sulkText(char.defaultName)} <span className="tabular-nums text-[#d9607e]">({clock(state.sulkUntil)})</span>
          </p>
        )}
        {/* passed out: the room is closed while it recovers at the hospital */}
        {hosp && (
          <div role="status" className="absolute inset-0 z-[1001] grid place-items-center bg-[#4a3530]/85 p-4 text-center text-white">
            <div className="retro-box max-w-sm bg-paper px-5 py-5 text-ink">
              <span aria-hidden="true" className="relative mx-auto mb-3 block size-10 text-[#d9607e]">
                <span className="absolute inset-x-[35%] inset-y-0 bg-current" />
                <span className="absolute inset-y-[35%] inset-x-0 bg-current" />
              </span>
              <p className="text-lg font-bold">ปิดห้องชั่วคราว</p>
              <p className="mt-2 text-sm leading-relaxed">{hospitalText(char.defaultName, state.hospitalFor)}</p>
              <p className="mt-3 text-xs opacity-70">กลับมาในอีก</p>
              <p className="text-2xl font-bold tabular-nums text-[#d9607e]">{clock(state.hospitalUntil)}</p>
            </div>
          </div>
        )}
        {toast && (
          <p
            role="status"
            className="absolute bottom-3 left-1/2 z-[1000] -translate-x-1/2 animate-pop border-2 border-ink bg-white px-4 py-2 text-sm font-semibold text-ink shadow-[3px_3px_0_#4a3530]"
          >
            {toast}
          </p>
        )}
      </section>
      </div>

      <div
        // closed while at the hospital: nothing to press
        {...(hosp ? ({ inert: "" } as object) : {})}
        className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${hosp ? "pointer-events-none opacity-50 grayscale" : ""} ${features.coRaising ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,0.8fr)]" : "lg:grid-cols-2"}`}
      >
        {/* the kids' race: drop silver for this kid (only while there is one) */}
        <div className="empty:hidden lg:col-span-full">
          <DonatePanel roomId={roomId} race={race} profile={profile} onSay={say} />
        </div>

        {/* status + care */}
        <Panel label={`สถานะของ${char.defaultName}`}>
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold leading-tight">{char.label}</h2>

              <p className="text-sm pt-1">
                <span className="opacity-70">อารมณ์ตอนนี้ : </span>
                <span className="font-semibold" style={{ color: accentDark }}>
                  {moodLabel(state)}
                </span>
              </p>
              {/* personality */}
              {traitOf(roomId).label && (
                <p className="text-sm">
                  <span className="opacity-70">นิสัย : </span>
                  <span className="font-semibold" style={{ color: accentDark }}>{traitOf(roomId).label}</span>
                  <span className="block text-xs opacity-60">{traitOf(roomId).desc}</span>
                </p>
              )}
            </div>
            {/* <span className="text-xs opacity-60">{char.label}</span> */}
          </div>
          <StatBars stats={state.stats} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <CareButton
              accent={accent}
              label="เล่นบอล"
              disabled={actionsOff}
              onClick={() => start("play", { type: "play" })}
            >
              <AssetIcon name="play" className="size-7 text-ink" />
            </CareButton>
            <CareButton
              accent={accent}
              label="อาบน้ำ"
              disabled={actionsOff}
              onClick={() => start("clean", { type: "clean" })}
            >
              <AssetIcon name="shower" className="size-7 text-ink" />
            </CareButton>
            <CareButton
              accent={accent}
              label={state.asleep ? "ปลุก" : "พาเข้านอน"}
              disabled={busy && !state.asleep}
              onClick={toggleSleep}
            >
              <AssetIcon
                name={state.asleep ? "wake" : "sleep"}
                className="size-7 text-ink"
              />
            </CareButton>
          </div>
          {bedHint(state) && (
            <p className="mt-2 text-right text-[11px] text-ink/55">
              <AssetIcon name={state.asleep ? "wake" : "sleep"} className="mr-1 inline size-3 align-[-1px]" />
              {bedHint(state)}
            </p>
          )}
        </Panel>

        {/* pantry: feed from the shared stock, buy into it with your own coins */}
        <Panel label={`คลังอาหารของ ${char.defaultName}`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">
              คลังอาหารของ {char.defaultName}
            </h3>
            <span className="flex items-center gap-1 text-sm font-semibold">
              <Coin className="w-4" /> {profile.coins}
            </span>
          </div>
          <p className="mb-2 text-xs opacity-70">
            ซื้อด้วยเหรียญของตัวเอง แต่เก็บอาหาเข้าคลังรวมให้กับ{" "}
            {char.defaultName}
          </p>
          <ul className="max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
            {FOODS.map((f) => {
              const n = room.stock[f.id] ?? 0;
              const isFav = f.id === fav;
              return (
                <li
                  key={f.id}
                  className="flex items-center gap-2 border-2 border-black/10 p-1.5"
                  style={isFav ? { background: `${accentLight}55` } : undefined}
                >
                  <FoodIcon food={f.id} className="w-8 shrink-0" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-sm font-semibold">
                      {f.name}{" "}
                      {isFav && (
                        // drops to its own line on narrow screens instead of widening the row
                        <span className="inline-block whitespace-nowrap text-xs" style={{ color: accentDark }}>
                          ♥ ของโปรด
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] opacity-70">
                      อิ่ม +{f.full}
                      {f.energy ? ` · พลัง +${f.energy}` : ""}
                      {f.love || isFav
                        ? ` · ความสุข +${f.love + (isFav ? FAVORITE_BONUS : 0)}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className="w-10 text-center text-sm font-bold"
                    aria-label={`มี ${n} ชิ้น`}
                  >
                    ×{n}
                  </span>
                  <PixelButton
                    className="!min-h-9 !px-2 text-xs"
                    disabled={actionsOff || n < 1}
                    onClick={() => feed(f.id)}
                    label={`ป้อน${f.name}`}
                  >
                    ป้อน
                  </PixelButton>
                  <PixelButton
                    className="!min-h-9 !px-2 text-xs"
                    tone="dark"
                    disabled={profile.coins < f.price}
                    onClick={() => buy(f.id)}
                    label={`ซื้อ${f.name} ${f.price} เหรียญ`}
                  >
                    <span className="flex items-center gap-1">
                      <Coin className="w-3.5" />
                      {f.price}
                    </span>
                  </PixelButton>
                </li>
              );
            })}
          </ul>
        </Panel>

        {/* who has been helping (switched off in src/config/features.ts) */}
        {features.coRaising && (
          <Panel label="กิจกรรมในห้อง">
            <h3 className="mb-2 text-lg font-bold">ใครมาช่วยเลี้ยงบ้าง</h3>
            {room.events.length ? (
              <ul className="max-h-[300px] space-y-1.5 overflow-y-auto text-sm">
                {room.events.map((e) => (
                  <li key={e.id} className="flex gap-2">
                    <span className="shrink-0 text-xs opacity-60">
                      {time(e.at)}
                    </span>
                    <span>
                      <b>{e.userName === profile.name ? "เรา" : e.userName}</b>{" "}
                      {e.text}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm opacity-70">
                ยังไม่มีใครมาเลย เป็นคนแรกที่ช่วยเลี้ยงสิ
              </p>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

function CareButton({
  label,
  onClick,
  disabled,
  accent,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  accent: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-w-0 cursor-pointer flex-col items-center gap-1 border-2 p-2 text-xs font-semibold transition enabled:hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
      style={{ background: `${accent}1c`, borderColor: `${accent}88` }}
    >
      <span className="grid h-11 w-11 place-items-center bg-white shadow-sm">
        {children}
      </span>
      {label}
    </button>
  );
}
