import { useState } from "react";
import { PaymentSwipeCard } from "../components/swipe-to-confirm";
import "./app.css";

function CheckBadge({ ok }: { ok: boolean }) {
  return (
    <span className={"demo-badge" + (ok ? " demo-badge-ok" : "")} aria-hidden="true">
      <svg viewBox="0 0 20 20" width="20" height="20">
        <circle cx="10" cy="10" r="10" fill="currentColor" />
        {ok ? (
          <path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M7 7l6 6M13 7l-6 6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    </span>
  );
}

function DemoColumn({ answer }: { answer: boolean }) {
  const [completed, setCompleted] = useState(false);
  return (
    <div className="demo-col">
      <PaymentSwipeCard
        title="Lisbon → Porto"
        subtitle="Tomorrow, 08:39 · 1 adult"
        price="€24.90"
        swipeProps={{
          label: "Swipe to pay €24.90",
          completedLabel: "Paid",
          resetLabel: "Book another",
          answerWrongGesture: answer,
          completed,
          onConfirm: () => setCompleted(true),
          onReset: () => setCompleted(false),
        }}
      />
      <p className="demo-caption">
        <CheckBadge ok={answer} />
        {answer ? "Tap it and it shows you how" : "Tap it and nothing happens"}
      </p>
      <pre className="demo-code">
        <code>
          <span className="c-comment">
            {answer ? "/* a tap: hop the way it swipes */" : "/* not a swipe, so ignore it */"}
          </span>
          {"\n"}
          <span className="c-kw">if</span> {"(moved < "}
          <span className="c-num">5</span>
          {") "}
          {answer ? (
            <>
              {"thumb.velocity = "}
              <span className="c-num">1240</span>;
            </>
          ) : (
            <span className="c-kw">return</span>
          )}
          {!answer && ";"}
        </code>
      </pre>
    </div>
  );
}

export default function App() {
  const [worst, setWorst] = useState(false);
  return (
    <main className="demo">
      {import.meta.env.DEV && (
        <div className="demo-toggle" role="group" aria-label="Demo data">
          <button type="button" aria-pressed={!worst} onClick={() => setWorst(false)}>
            Demo data
          </button>
          <button type="button" aria-pressed={worst} onClick={() => setWorst(true)}>
            Worst case
          </button>
        </div>
      )}
      {worst ? (
        <WorstCase />
      ) : (
        <div className="demo-grid">
          <DemoColumn answer={false} />
          <DemoColumn answer={true} />
        </div>
      )}
    </main>
  );
}

function WorstCase() {
  return (
    <div className="demo-grid">
      <PaymentSwipeCard
        title="Frankfurt am Main Hauptbahnhof → Wien Westbahnhof via Salzburg"
        subtitle="Mittwoch, 23. Dezember, 08:39 · 12 Erwachsene, 3 Kinder"
        price="€1.284,90"
        swipeProps={{
          label: "Swipe to pay €1.284,90 for Aleksandra Wiśniewska-Kowalczyk and 14 others",
          completedLabel: "Paid",
          resetLabel: "Book another journey to Wien Westbahnhof",
        }}
      />
      <div className="demo-narrow">
        <PaymentSwipeCard
          title="東京 → 京都"
          subtitle="明日、08:39 · 大人1名"
          price="¥24,900"
          swipeProps={{ label: "スワイプして ¥24,900 を支払う", resetLabel: "別の便を予約する" }}
        />
      </div>
    </div>
  );
}
