# react-components

Copy-paste React components. Each folder under `components/` is self-contained and depends only on React.

## Available Components

| Component | Description | Dependencies | Path |
| --- | --- | --- | --- |
| swipe-to-confirm | Swipe-to-pay control. A tap on the thumb hops it in the swipe direction instead of doing nothing. Includes the ticket card from the reference video. | react | [components/swipe-to-confirm](components/swipe-to-confirm) |

## Quick start

```bash
npm install
npm run dev
```

The demo imports components from `../components/`, so it runs from the repo root.

## Copy-paste usage

1. Copy `components/<name>/` into your project.
2. Import the component from that folder. Styles are imported by the component itself.

```tsx
import { PaymentSwipeCard } from "./components/swipe-to-confirm";

<PaymentSwipeCard
  title="Lisbon → Porto"
  subtitle="Tomorrow, 08:39 · 1 adult"
  price="€24.90"
  swipeProps={{
    label: "Swipe to pay €24.90",
    completedLabel: "Paid",
    resetLabel: "Book another",
    onConfirm: () => console.log("paid"),
  }}
/>
```

See each component's README for its props.
