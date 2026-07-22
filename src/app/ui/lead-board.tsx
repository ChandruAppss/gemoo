"use client";

/**
 * APP EDGE (client) — lead board presentation. Pure display + API calls;
 * every rule it renders (tier badge before spending, blur, reveal cost) is
 * decided server-side by modules.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LeadCard } from "@/contracts/search";

const TIER_LABEL: Record<string, string> = { gold: "🥇 GOLD", silver: "🥈 SILVER", bronze: "🥉 BRONZE" };
const MAX_STONE_CHIPS = 3; // beyond this the row wraps and breaks the shared rails
const TYPE_LABEL: Record<string, string> = {
  wholesaler: "Wholesaler", custom_jeweler: "Custom jeweller", manufacturer: "Manufacturer",
  retailer: "Retailer", designer: "Designer", marketplace: "Marketplace", unknown: "Jewellery business",
};

/** What the button actually hands over — the whole reason to spend. */
function revealLabel(card: LeadCard): string {
  const got: string[] = [];
  if (card.masked.hasWhatsapp) got.push("WhatsApp");
  if (card.masked.hasPhone) got.push("phone");
  if (card.masked.hasEmail) got.push("email");
  if (card.masked.hasWebsite) got.push("website");
  if (got.length === 0) return "profile";
  return got.slice(0, 2).join(" + ");
}

/** Instagram glyph — inline so the card carries no icon dependency for one mark. */
function IgMark() {
  return (
    <svg className="ig-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.6" cy="6.4" r="1.3" className="ig-dot" />
    </svg>
  );
}
const STATUSES = ["contacted", "won", "dead"] as const;

export function LeadBoard(props: {
  initialCards: LeadCard[];
  initialTotal: number;
  initialCredits: number;
  initialPlan: string;
  loggedIn: boolean;
}) {
  const router = useRouter();
  const [cards, setCards] = useState<LeadCard[]>(props.initialCards);
  const [total, setTotal] = useState(props.initialTotal);
  const [credits, setCredits] = useState(props.initialCredits);
  const [tier, setTier] = useState("");
  const [type, setType] = useState("");
  const [stone, setStone] = useState("");
  const [country, setCountry] = useState("");
  const [q, setQ] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const firstRender = useRef(true);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (tier) params.set("tier", tier);
    if (type) params.set("type", type);
    if (stone) params.set("stone", stone);
    if (country) params.set("country", country);
    if (q) params.set("q", q);
    const res = await fetch(`/api/leads?${params.toString()}`);
    const data = await res.json();
    setCards(data.cards);
    setTotal(data.total);
    setCredits(data.credits);
  }, [tier, type, stone, country, q]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function reveal(card: LeadCard) {
    if (!props.loggedIn) {
      router.push("/login");
      return;
    }
    const res = await fetch("/api/reveal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ leadId: card.id }),
    });
    const data = await res.json();
    if (!data.ok) {
      if (data.error === "login_required") {
        router.push("/login");
        return;
      }
      showToast(data.error === "insufficient_credits" ? `Not enough credits — need ${data.needed}, you have ${data.balance}` : `Error: ${data.error}`);
      return;
    }
    setCredits(data.balance);
    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id ? { ...c, revealed: true, revealId: data.revealId, contact: data.contact } : c,
      ),
    );
    if (data.creditsSpent > 0) showToast(`Revealed for ${data.creditsSpent} credit${data.creditsSpent > 1 ? "s" : ""}`);
  }


  async function mark(card: LeadCard, status: string) {
    const res = await fetch("/api/lead-status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ leadId: card.id, status }),
    });
    const data = await res.json();
    if (data.ok) setStatuses((prev) => ({ ...prev, [card.id]: status }));
  }

  return (
    <div className="shell">
      <div className="topbar">
        <div>
          <div className="brand">Lead board</div>
          <div className="tagline">Gem buyers with a number you can message — never a message sent for you.</div>
        </div>
        <div className="credits-badge">
          {props.loggedIn ? <>Plan: {props.initialPlan} · <b>{credits}</b> credits</> : <>Browsing as guest — 🥉 Bronze is free</>}
        </div>
      </div>

      {/* Filter order is the PRD's: Contact tier → Type → Stone → Country */}
      <div className="filters">
        <select value={tier} onChange={(e) => setTier(e.target.value)} aria-label="Contact tier">
          <option value="">All tiers</option>
          <option value="gold">🥇 Gold — WhatsApp/phone</option>
          <option value="silver">🥈 Silver — email/website</option>
          <option value="bronze">🥉 Bronze — IG only (free)</option>
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Business type">
          <option value="">All types</option>
          <option value="wholesaler">Wholesaler</option>
          <option value="custom_jeweler">Custom jeweler</option>
          <option value="manufacturer">Manufacturer</option>
          <option value="designer">Designer</option>
          <option value="retailer">Retailer</option>
          <option value="marketplace">Marketplace</option>
        </select>
        <select value={stone} onChange={(e) => setStone(e.target.value)} aria-label="Stone">
          <option value="">Any stone</option>
          {["emerald", "sapphire", "ruby", "diamond", "pearl", "moss agate", "tourmaline", "spinel"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
          <option value="">Any country</option>
          {["US", "TH", "IN", "GB", "CH", "CA", "KW", "CN", "UNKNOWN"].map((c) => (
            <option key={c} value={c}>{c === "UNKNOWN" ? "Unknown" : c}</option>
          ))}
        </select>
        <input placeholder="Search name, handle, bio…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="result-count">{total} buyers</div>

      <div className="grid">
        {cards.map((card) => (
          <div className="card" key={card.id}>
            <div className="card-head">
              <div className="card-id">
                <div className="card-name" title={card.businessName ?? card.igHandle}>
                  {card.businessName ?? card.igHandle}
                </div>
                <a
                  className="card-handle"
                  href={`https://instagram.com/${card.igHandle}`}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open @${card.igHandle} on Instagram`}
                >
                  <IgMark />
                  <span className="handle-text">@{card.igHandle}</span>
                </a>
              </div>
              <span className={`badge tier-${card.tier}`}>{TIER_LABEL[card.tier]}</span>
            </div>

            <div className="bio">“{card.bioQuote}”</div>

            {/* One sentence a dealer can read, instead of `IN · high` */}
            <div className="who">
              <span className="who-line">
                {TYPE_LABEL[card.businessType] ?? "Jewellery business"}
                {card.country ? " in " : " · "}
                <b title={card.countryLabel.why}>
                  {card.countryLabel.flag} {card.countryLabel.text}
                </b>
                {card.countryLabel.verified && (
                  <span className="tick" title={card.countryLabel.why}>✓</span>
                )}
              </span>
              <span className="who-sub">{card.followers.toLocaleString()} followers</span>
            </div>

            <div className="badges">
              {card.stones.length > 0 ? (
                <>
                  <span className="buys-label">Buys</span>
                  {card.stones.slice(0, MAX_STONE_CHIPS).map((s) => (
                    <span className="badge stone" key={s}>{s}</span>
                  ))}
                  {card.stones.length > MAX_STONE_CHIPS && (
                    <span className="badge stone" title={card.stones.join(", ")}>
                      +{card.stones.length - MAX_STONE_CHIPS}
                    </span>
                  )}
                </>
              ) : (
                <span className="buys-none">No stones listed in their bio</span>
              )}
            </div>

            {card.revealed && card.contact ? (
              <div className="contact-zone">
                {card.contact.whatsapp && (
                  <div className="contact-row"><span className="k">WhatsApp</span><a href={`https://${card.contact.whatsapp.replace(/^https?:\/\//, "")}`} target="_blank" rel="noreferrer">{card.contact.whatsapp}</a></div>
                )}
                {card.contact.phone && <div className="contact-row"><span className="k">Phone</span><span>{card.contact.phone}</span></div>}
                {card.contact.email && <div className="contact-row"><span className="k">Email</span><a href={`mailto:${card.contact.email}`}>{card.contact.email}</a></div>}
                {card.contact.website && (
                  <div className="contact-row"><span className="k">Website</span><a href={`https://${card.contact.website.replace(/^https?:\/\//, "")}`} target="_blank" rel="noreferrer">{card.contact.website}</a></div>
                )}
                {!card.contact.whatsapp && !card.contact.phone && !card.contact.email && !card.contact.website && (
                  <div className="free-note">Instagram DM only — @{card.igHandle}</div>
                )}
              </div>
            ) : (
              <div className="contact-zone blurred">
                <div className="masked-fields">
                  {card.masked.hasWhatsapp && <span className="badge">📱 WhatsApp on file</span>}
                  {card.masked.hasPhone && <span className="badge">☎️ phone on file</span>}
                  {card.masked.hasEmail && <span className="badge">✉️ email on file</span>}
                  {card.masked.hasWebsite && <span className="badge">🌐 website on file</span>}
                </div>
                <button className="btn btn-reveal" onClick={() => reveal(card)}>
                  {/* name what you GET — "Reveal contact" told you nothing */}
                  Reveal {revealLabel(card)} · {card.revealCost === 0 ? "free" : `${card.revealCost} credit${card.revealCost > 1 ? "s" : ""}`}
                </button>
              </div>
            )}

            <div className="card-source">
              {card.sourceHashtag ? (
                <>Found on Instagram via <span className="src-tag">#{card.sourceHashtag}</span></>
              ) : (
                <>Found on Instagram</>
              )}
            </div>

            <div className="card-footer">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  className={`btn btn-status${statuses[card.id] === s ? " active" : ""}`}
                  onClick={() => mark(card, s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
