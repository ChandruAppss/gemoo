/**
 * APP EDGE — marketing homepage.
 * Design language adapted from the meetalfred-clone study (royal blue, Kalam
 * script hero, smoke sections, soft-shadow cards) — ALL content is Gemooo.
 * Honest numbers only (PRD §13): ~57% contactable, never "100%".
 * Isolated: this file + home.module.css only; no other page shares these styles.
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";
import { PLANS, type PlanId } from "@/contracts/customer";
import { HeroCanvas } from "./ui/hero-canvas";
import s from "./home.module.css";

export const dynamic = "force-dynamic";

const COUNTRIES = [
  "🇺🇸 New York", "🇰🇼 Kuwait City", "🇮🇹 Milan", "🇮🇳 Jaipur", "🇬🇧 London",
  "🇹🇭 Bangkok", "🇨🇭 Basel", "🇨🇳 Shenzhen", "🇨🇦 Vancouver", "🇦🇪 Dubai",
  "🇧🇷 São Paulo", "🇵🇰 Karachi", "🇱🇰 Colombo", "🇸🇬 Singapore",
];

const FEATURES: Array<{ icon: string; title: string; text: string; soon?: boolean }> = [
  { icon: "🔎", title: "Daily Buyer Discovery", text: "~100 new jewellery businesses found every day from maker hashtags — never sellers, never personal accounts" },
  { icon: "✉️", title: "Website Email Digging", text: "When the bio has no contact, we scrape their website for an email — tripling reachable leads" },
  { icon: "🌍", title: "Honest Country Tags", text: "5-signal country resolver with a confidence label. Unknown means unknown — never a guess" },
  { icon: "🥇", title: "Tier Before You Spend", text: "Gold, Silver or Bronze badge visible on every card before a single credit leaves your balance" },
  { icon: "🔓", title: "Credit Reveals", text: "WhatsApp and phone for 3 credits, email and website for 1 — and never charged twice for the same lead" },
  { icon: "🛡️", title: "Never Charged Twice", text: "Reveal a lead once and it stays unlocked forever — re-opening a contact you already bought is always free" },
  { icon: "📋", title: "Built-in Pipeline", text: "Mark every lead contacted, won or dead — your outreach history stays with the database" },
  { icon: "💬", title: "You Send, Not Us", text: "We never message anyone on your behalf. No spam risk, no account bans, no compliance headaches" },
  { icon: "📊", title: "Stone Demand Index", text: "See which stones buyers ask for vs. what dealers push — know what to buy before you commit capital", soon: true },
];

const FAQS: Array<[string, string]> = [
  [
    "What exactly is Gemooo?",
    "Gemooo is a searchable database of gem buyers — jewellery designers, custom jewellers, wholesalers and manufacturers — with their WhatsApp numbers, phones, emails and websites. Around 100 new buyers are added every day from public business profiles, tiered Gold, Silver or Bronze by how directly you can reach them.",
  ],
  [
    "Where do the contacts come from?",
    "From public business information only: the buyer's own public profile, bio and business website. We only include business accounts — never personal profiles, and never anything behind a login. If a business lists no contact anywhere, it stays a free Bronze lead.",
  ],
  [
    "Why do you say ~57% contactable instead of 100%?",
    "Because it's the truth. Only about 17% of jewellery businesses put a contact in their bio; our website email-scraping stage lifts the reachable share to roughly 57%. Anyone promising 100% WhatsApp coverage is guessing — and you'd churn the moment you noticed. Bronze leads are free precisely so you never pay for a contact that isn't there.",
  ],
  [
    "What happens if a number is dead?",
    "Mark it dead in your pipeline and it stays flagged in your history so you never work it twice. This is also why the tier badge is on every card before you spend: Gold means a WhatsApp or phone is on file, and Bronze leads — where no contact exists — are free, so you never pay for a contact that isn't there.",
  ],
  [
    "Do you send messages for me?",
    "Never — by design. Gemooo shows you the contact; you message from your own WhatsApp or email. That means zero automation bans, zero deliverability damage, and outreach that sounds like you.",
  ],
  [
    "Can I try it before paying?",
    "Yes. The Free plan includes 3 credits — enough for one Gold reveal (a real WhatsApp number) — and unlimited Bronze browsing forever. No card required.",
  ],
];

export default async function Home() {
  const app = wire();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const customer = await app.getCurrentCustomer(token);
  const isIn = !!customer;
  // every CTA routes by session: guests → register, customers → dashboard
  const ctaHref = isIn ? "/dashboard" : "/register";

  return (
    <div className={s.page}>
      <a href="#main" className={s.skip}>Skip to content</a>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Kalam:wght@700&display=swap"
        rel="stylesheet"
      />

      {/* announcement */}
      <div className={s.announce}>
        <div className={s.container}>
          <span>💎 Founding offer — the <b>Free plan</b> includes <b>3 credits</b>, enough for one real WhatsApp reveal</span>
          <Link href={ctaHref} className={s.announceSub}>{isIn ? "Open Dashboard" : "Claim It"}</Link>
        </div>
      </div>

      {/* header */}
      <header className={s.header}>
        <div className={`${s.container} ${s.nav}`}>
          <Link href="/" className={s.logo}>💎 Gem<span>ooo</span></Link>
          <nav className={s.navLinks} aria-label="Primary">
            <Link href="/leads">Database</Link>
            <a href="#how">How it works</a>
            <a href="#features">What&apos;s included</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className={s.navCta}>
            {customer ? (
              <Link href="/dashboard" className={s.btnPrimary}>Dashboard · {customer.credits} credits</Link>
            ) : (
              <>
                <Link href="/login" className={s.btnGhost}>Login</Link>
                <Link href="/register" className={s.btnPrimary}>Start Free</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        {/* hero — split: value on the left, the product's core moment on the right */}
        <section className={s.hero}>
          <HeroCanvas />
          <div className={`${s.container} ${s.heroGrid}`}>
            <div className={s.heroCopy}>
              <span className={s.eyebrow}>
                <span className={s.liveDot} aria-hidden="true" />
                Live · ~100 new gem buyers added today
              </span>
              <h1 className={s.heroH1} aria-label="Every gem buyer, one search away">
                <span aria-hidden="true">
                  {"Every gem buyer, one search away".split(" ").map((word, i) => (
                    <span key={i}>
                      <span className={s.w} style={{ animationDelay: `${i * 90}ms` }}>{word}</span>{" "}
                    </span>
                  ))}
                </span>
              </h1>
              <p className={s.lead}>
                A searchable database of jewellery designers, custom jewellers, wholesalers and
                manufacturers who buy loose stones — with the WhatsApp numbers, emails and websites
                to reach them. ~100 new buyers added daily, worldwide.
              </p>
              <div className={s.audience}>
                <span className={`${s.chip} ${s.c1}`}>Gemstone Dealers</span>
                <span className={`${s.chip} ${s.c2}`}>Lapidaries &amp; Cutters</span>
                <span className={`${s.chip} ${s.c3}`}>Mine-Direct Sellers</span>
                <span className={`${s.chip} ${s.c4}`}>Stone Wholesalers</span>
              </div>
              <div className={s.heroCta}>
                <Link href={ctaHref} className={`${s.btnPrimary} ${s.btnLg}`}>
                  {isIn ? `Open Your Dashboard · ${customer.credits} credits` : "Start Free — 3 Credits"}
                </Link>
                <Link href="/leads" className={`${s.btnGhost} ${s.btnLg}`}>Browse the Database</Link>
              </div>
              <p className={s.note}>No card required · Bronze contacts free forever · Tier shown before you spend</p>
            </div>

            {/* SIGNATURE — a live search result: the tier badge + the number that un-blurs */}
            <div className={s.searchPanel} aria-hidden="true">
              <div className={s.searchBar}>
                <span className={s.searchIcon}>🔍</span>
                <span className={s.searchQuery}>emerald buyers<span className={s.caret} /></span>
                <span className={s.searchCount}>127 found</span>
              </div>

              <div className={s.resultRow}>
                <span className={s.rAvatar} style={{ background: "#c85a12" }}>GD</span>
                <div className={s.rMeta}>
                  <div className={s.rName}>GreenDream Emeralds</div>
                  <div className={s.rSub}>Wholesaler · 🇺🇸 New York</div>
                </div>
                <div className={s.rRight}>
                  <span className={s.tGold}>🥇 GOLD</span>
                  <span className={s.rContact}>wa.me/19299197311</span>
                </div>
              </div>

              <div className={s.resultRow}>
                <span className={s.rAvatar} style={{ background: "#2f8a5b" }}>MA</span>
                <div className={s.rMeta}>
                  <div className={s.rName}>Marafiea Fine Jewels</div>
                  <div className={s.rSub}>Custom jeweller · 🇰🇼 Kuwait</div>
                </div>
                <div className={s.rRight}>
                  <span className={s.tGold}>🥇 GOLD</span>
                  <span className={s.rMaskedStatic}>wa.me/965••••••</span>
                </div>
              </div>

              <div className={s.resultRow}>
                <span className={s.rAvatar} style={{ background: "#6b31c9" }}>AM</span>
                <div className={s.rMeta}>
                  <div className={s.rName}>Atelier Mora</div>
                  <div className={s.rSub}>Designer · sapphire &amp; spinel</div>
                </div>
                <div className={s.rRight}>
                  <span className={s.tBronze}>🥉 BRONZE</span>
                  <span className={s.rFree}>DM link · free</span>
                </div>
              </div>

              <div className={s.panelFoot}>Showing 3 of 127 · tier badge shown before you spend</div>
            </div>
          </div>
        </section>

        {/* measured band + board preview + countries */}
        <section className={`${s.section} ${s.smoke}`}>
          <div className={s.container}>
            <div className={s.measured}>
              <span>Built on <b>measured data</b>, not promises — <b>~95%</b> verified business accounts, <b>84%</b> country-tagged, <b>~57%</b> with a direct email or WhatsApp</span>
            </div>

            <h2 className={s.h2center} style={{ marginTop: 48 }}>
              Your buyers aren&apos;t where <span className={s.hl}>your shop is.</span>
            </h2>
            <p className={s.subLeadCenter}>
              A Bangkok dealer&apos;s best buyers sit in New York, Kuwait and Milan. Gemooo scrapes
              globally and lets you filter by country — so geography becomes a filter, not a limit.
            </p>
            <div className={s.countriesWrap} aria-label="Cities where buyers in the database are located">
              <div className={s.countriesTrack}>
                {[...COUNTRIES, ...COUNTRIES].map((c, i) => (
                  <span className={s.countryPill} key={i}>{c}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* split — tiers */}
        <section className={s.section}>
          <div className={`${s.container} ${s.split}`}>
            <div>
              <h2 className={s.h2}>A database <span className={s.hl}>priced by reachability,</span> not padded with dead rows.</h2>
              <p className={s.subLead}>
                Every lead is tiered by how directly you can contact them — and the badge is visible
                before you spend anything. You only ever pay for a contact that exists, and Bronze
                browsing is free so you can judge the data quality yourself before paying a cent.
              </p>
              <ul className={s.points}>
                <li>🥇 Gold — a WhatsApp or phone number you can message today (3 credits)</li>
                <li>🥈 Silver — a working email or website (1 credit)</li>
                <li>🥉 Bronze — public DM link, free forever</li>
              </ul>
              <Link href="/leads" className={`${s.btnPrimary} ${s.btnLg}`} style={{ marginTop: 30 }}>See the Live Board</Link>
            </div>
            <div className={s.tierCard}>
              <div className={s.tRow}>
                <div className={s.tBadgeIcon}>🥇</div>
                <div className={s.tMeta}>
                  <div className={s.tName}>Gold — direct number on file</div>
                  <div className={s.bar}><span style={{ width: "38%", background: "#e0a92f" }} /></div>
                </div>
              </div>
              <div className={s.tRow}>
                <div className={s.tBadgeIcon}>🥈</div>
                <div className={s.tMeta}>
                  <div className={s.tName}>Silver — email or website</div>
                  <div className={s.bar}><span style={{ width: "19%", background: "#8fa1b8" }} /></div>
                </div>
              </div>
              <div className={s.tRow}>
                <div className={s.tBadgeIcon}>🥉</div>
                <div className={s.tMeta}>
                  <div className={s.tName}>Bronze — DM link, always free</div>
                  <div className={s.bar}><span style={{ width: "43%", background: "#b0723f" }} /></div>
                </div>
              </div>
              <div className={s.statBox}>
                <div className={s.statBig}>~57%</div>
                <div className={s.statLbl}>of leads carry a direct contact</div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 steps */}
        <section className={`${s.section} ${s.smoke}`} id="how">
          <div className={s.container}>
            <h2 className={s.h2center}>From open database <span className={s.hl}>to a live conversation,</span> in 3 steps</h2>
            <div className={s.steps}>
              <article className={s.step}>
                <div className={s.stepText}>
                  <span className={s.stepNum}>Step 1</span>
                  <h3>Search the buyer board.</h3>
                  <h4>Filter by contact tier, business type, stone and country</h4>
                  <p>
                    Wholesalers in Jaipur, custom jewellers in New York, emerald buyers anywhere —
                    stack the four filters and the board narrows to exactly the buyers you sell to.
                    Every card shows the bio, follower count and tier badge up front.
                  </p>
                </div>
                <div className={`${s.stepMock} ${s.stepMockWrap}`} aria-hidden="true">
                  <div className={s.mockChipRow}>
                    <span className={s.mockChipActive}>🥇 Gold</span>
                    <span className={s.mockChip}>Wholesaler</span>
                    <span className={s.mockChip}>emerald</span>
                    <span className={s.mockChip}>🇺🇸 US</span>
                  </div>
                  <div className={s.mockCard}>
                    <b>Emerald Wholesaler — NYC Diamond District</b><br />
                    <span style={{ color: "#5a6473", fontStyle: "italic" }}>“Colombian emeralds direct from source…”</span>
                  </div>
                </div>
              </article>

              <article className={`${s.step} ${s.stepFlip}`}>
                <div className={s.stepText}>
                  <span className={s.stepNum}>Step 2</span>
                  <h3>Reveal the contact.</h3>
                  <h4>Spend credits only when the badge says it&apos;s worth it</h4>
                  <p>
                    One click unlocks the WhatsApp, phone, email and website on file. Reveals are
                    permanent for your account and never double-charged — and if the number turns
                    out dead, your credits come straight back.
                  </p>
                </div>
                <div className={`${s.stepMock} ${s.stepMockWrap}`} aria-hidden="true">
                  <div className={s.mockCard}>
                    WhatsApp&nbsp;&nbsp;<span className={s.mockBlur}>+1 929 ••• ••••</span><br />
                    Email&nbsp;&nbsp;<span className={s.mockBlur}>hello@•••••••.com</span>
                    <div className={s.mockBtn}>Reveal contact · 3 credits</div>
                  </div>
                </div>
              </article>

              <article className={s.step}>
                <div className={s.stepText}>
                  <span className={s.stepNum}>Step 3</span>
                  <h3>Message them yourself.</h3>
                  <h4>Your number, your words, your relationship</h4>
                  <p>
                    Tap the wa.me link and say hello — Gemooo never sends a message for you, so
                    there&apos;s nothing to get banned and nothing that sounds like a robot. Mark each
                    lead contacted, won or dead and the board becomes your pipeline.
                  </p>
                </div>
                <div className={`${s.stepMock} ${s.stepMockWrap}`} aria-hidden="true">
                  <div className={s.mockCard}>
                    <span className={s.mockWa}>wa.me/19299197311 ↗</span><br />
                    <span style={{ color: "#5a6473" }}>“Hi — I saw you source Colombian emeralds. I have calibrated 1–2ct stock…”</span>
                    <div style={{ marginTop: 10 }}><span className={s.mockGreen}>✓ marked contacted</span></div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* what the data says + stats */}
        <section className={s.section}>
          <div className={s.container}>
            <h2 className={s.h2center}>We measured first. <span className={s.hl}>Then we built.</span></h2>
            <p className={s.subLeadCenter}>
              Gemooo exists because we tested the obvious approaches with real scrapes — and kept
              only what the numbers supported.
            </p>
            <div className={s.proofGrid}>
              <div className={s.proofCard}>
                <div className={s.proofNum}>0.0</div>
                <div className={s.proofTitle}>comments per post on gem-seller hashtags</div>
                <p>Scraping engagement on seller posts finds nobody. So we don&apos;t — we go where the buyers actually are: the maker side of the trade.</p>
              </div>
              <div className={s.proofCard}>
                <div className={s.proofNum}>~95%</div>
                <div className={s.proofTitle}>business accounts on maker hashtags</div>
                <p>Jewellery-maker hashtags are almost entirely real businesses that buy stones — designers, custom jewellers, wholesalers, manufacturers.</p>
              </div>
              <div className={s.proofCard}>
                <div className={s.proofNum}>17% → 57%</div>
                <div className={s.proofTitle}>contactable, after website email-digging</div>
                <p>Bios rarely carry contacts. Scraping each buyer&apos;s website for an email more than triples the reachable share — that stage is why the product works.</p>
              </div>
            </div>
            <div className={s.stats}>
              <div className={s.stat}><div className={s.statNum}>~100</div><div className={s.statCap}>new buyers added daily</div></div>
              <div className={s.stat}><div className={s.statNum}>~57%</div><div className={s.statCap}>with direct email or WhatsApp</div></div>
              <div className={s.stat}><div className={s.statNum}>84%</div><div className={s.statCap}>country-tagged with confidence</div></div>
              <div className={s.stat}><div className={s.statNum}>100%</div><div className={s.statCap}>have a public DM link</div></div>
            </div>
          </div>
        </section>

        {/* features */}
        <section className={`${s.section} ${s.smoke}`} id="features">
          <div className={s.container}>
            <h2 className={s.h2center}>Everything a stone seller needs to find buyers. <span className={s.hl}>Nothing they don&apos;t.</span></h2>
            <p className={s.subLeadCenter}>
              No sequences, no automation theatre, no 40-feature bloat — a clean database, honest
              tiers, and a guarantee that keeps every credit fair.
            </p>
            <div className={s.featuresGrid}>
              {FEATURES.map((f) => (
                <div className={s.fCard} key={f.title}>
                  {f.soon && <span className={s.soonBadge}>Coming</span>}
                  <div className={s.fTile}>{f.icon}</div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* pricing */}
        <section className={s.section} id="pricing">
          <div className={s.container}>
            <h2 className={s.h2center}>Simple pricing. <span className={s.hl}>Credits, not seats.</span></h2>
            <p className={s.subLeadCenter}>
              Gold reveal = 3 credits · Silver = 1 credit · Bronze always free. You see the tier
              before you spend, and never pay twice for the same lead.
            </p>
            <div className={s.pricingGrid}>
              {(Object.entries(PLANS) as [PlanId, (typeof PLANS)[PlanId]][]).map(([id, plan]) => (
                <div className={id === "pro" ? s.planFeatured : s.planCard} key={id}>
                  {id === "pro" && <div className={s.planFlag}>Most popular</div>}
                  <div className={s.planName}>{plan.label}</div>
                  <div className={s.planPrice}>${plan.priceUsd}<small>{id === "free" ? "" : "/mo"}</small></div>
                  <div className={s.planCr}>{plan.credits} credits{id === "free" ? " to try it" : " / month"}</div>
                  <ul className={s.planList}>
                    <li>{id === "free" ? "1 Gold reveal or 3 Silver" : `≈ ${Math.floor(plan.credits / 3)} Gold reveals`}</li>
                    <li>Unlimited Bronze browsing</li>
                    <li>Never charged twice for the same lead</li>
                    {id !== "free" && <li>All filters + pipeline tracking</li>}
                  </ul>
                  <Link href={ctaHref} className={id === "pro" ? s.btnPrimary : s.btnGhost}>
                    {isIn
                      ? id === "free" ? "Included Already" : `Upgrade to ${plan.label}`
                      : id === "free" ? "Start Free" : `Get ${plan.label}`}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA banner */}
        <section className={`${s.section} ${s.smoke}`} style={{ paddingTop: 0 }}>
          <div className={s.container}>
            <div className={s.ctaBanner}>
              <h2>Your next buyer posted their work an hour ago.</h2>
              <p>
                They&apos;re on the board right now — with a tier badge telling you exactly how to reach
                them. Start with 3 free credits and see for yourself.
              </p>
              <div className={s.heroCta}>
                <Link href={ctaHref} className={`${s.ctaWhite} ${s.btnLg}`}>
                  {isIn ? "Open Your Dashboard" : "Start Free — 3 Credits"}
                </Link>
                <Link href="/leads" className={`${s.ctaOutline} ${s.btnLg}`}>
                  {isIn ? "Open the Lead Board" : "Browse as a Guest"}
                </Link>
              </div>
              <p className={s.note}>No card · No messages sent on your behalf · Bronze free forever</p>
              <p className={s.ctaConsult}>
                Selling a large parcel and want a walkthrough first?{" "}
                <a href="mailto:hello@gemooo.com?subject=Gemooo%20consultation">Book a free consultation →</a>
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className={s.section} id="faq">
          <div className={s.container}>
            <h2 className={s.h2center}>Frequently asked questions</h2>
            <div className={s.faqWrap}>
              {FAQS.map(([q, a], i) => (
                <details className={s.faq} key={q} open={i === 0} name="faq">
                  <summary>
                    <span>{q}</span>
                    <span className={s.faqIc} aria-hidden="true" />
                  </summary>
                  <p className={s.faqAns}>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* footer */}
      <footer className={s.footer}>
        <div className={s.container}>
          <div className={s.footerTop}>
            <div>
              <div className={s.footerBrand}>💎 Gem<span>ooo</span></div>
              <p className={s.footerTag}>
                Gem buyers with a number you can message — never a message sent for you.
              </p>
            </div>
            <div className={s.fCol}>
              <h4>Product</h4>
              <ul>
                <li><Link href="/leads">Lead board</Link></li>
                <li><Link href="/dashboard">Dashboard</Link></li>
                <li><a href="#pricing">Pricing</a></li>
                <li><a href="#features">What&apos;s included</a></li>
              </ul>
            </div>
            <div className={s.fCol}>
              <h4>How it works</h4>
              <ul>
                <li><a href="#how">Search &amp; filters</a></li>
                <li><a href="#how">Credit reveals</a></li>
                <li><a href="#pricing">How credits work</a></li>
                <li><a href="#faq">FAQ</a></li>
              </ul>
            </div>
            <div className={s.fCol}>
              <h4>Account</h4>
              <ul>
                {isIn ? (
                  <>
                    <li><Link href="/dashboard">Dashboard</Link></li>
                  </>
                ) : (
                  <>
                    <li><Link href="/register">Start free</Link></li>
                    <li><Link href="/login">Log in</Link></li>
                  </>
                )}
              </ul>
            </div>
          </div>
          <div className={s.legal}>
            <span>Business-account data only · Nothing scraped behind a login</span>
            <span className={s.cp}>© 2026 Gemooo · gemooo.com</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
