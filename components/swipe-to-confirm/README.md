# swipe-to-confirm

A swipe-to-pay control. Drag the thumb to the end to confirm. If the user taps the thumb instead (pointer travel under 5px), the thumb hops in the swipe direction and springs back, so the tap shows how the control works.

This follows @bhaskarrbuilds's "answer the wrong gesture" tip: [x.com/bhaskarrbuilds/status/2135790040445829122](https://x.com/bhaskarrbuilds/status/2135790040445829122).

`PaymentSwipeCard` is the ticket card around the control. `SwipeToConfirm` works on its own.

The only dependency is React. Both components import `swipe-to-confirm.css`.

## Copy-paste

Copy this folder into your project, then:

```tsx
import { PaymentSwipeCard } from "./components/swipe-to-confirm";

export function Checkout() {
  return (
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
  );
}
```

Without the card:

```tsx
import { SwipeToConfirm } from "./components/swipe-to-confirm";

<SwipeToConfirm
  label="Swipe to pay €24.90"
  resetLabel="Book another"
  onConfirm={() => console.log("paid")}
/>
```

## Tap hop

`tapVelocity` defaults to `1240`. That hop peaks around 27px, which matches the reference video.

The post writes `thumb.velocity = 640`. That value hops about 12px. Pass `tapVelocity={640}` if you want the subtler hop.

```tsx
<SwipeToConfirm label="Swipe to pay €24.90" tapVelocity={640} />
```

## SwipeToConfirm props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | required | Text in the track, for example "Swipe to pay €24.90". |
| `completedLabel` | `ReactNode` | `"Paid"` | Text shown after confirm. Pass `null` to hide it. |
| `resetLabel` | `ReactNode` | | Link under the track that resets the control. Omit it to hide the link. |
| `completed` | `boolean` | | Controlled completed state. |
| `defaultCompleted` | `boolean` | `false` | Initial completed state when uncontrolled. |
| `onConfirm` | `() => void` | | Called when the swipe, flick, or keyboard confirms. |
| `onReset` | `() => void` | | Called when the reset link is pressed. |
| `answerWrongGesture` | `boolean` | `true` | Hop the thumb when the user taps it. |
| `tapThresholdPx` | `number` | `5` | Pointer travel under this distance counts as a tap. |
| `tapVelocity` | `number` | `1240` | Velocity in px/s given to the thumb on a tap. `1240` hops about 27px. `640` is the subtler hop from the post. |
| `confirmThreshold` | `number` | `0.85` | Fraction of the travel, from 0 to 1, past which releasing confirms. |
| `flickVelocity` | `number` | `800` | Release velocity in px/s that confirms a flick past 30% of the travel. |
| `disabled` | `boolean` | `false` | Disables dragging, keyboard confirm, and reset. |
| `thumbLabel` | `string` | `label` | Accessible name for the thumb. |

Other `div` attributes are passed to the root element.

## PaymentSwipeCard props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `ReactNode` | required | Card title. |
| `subtitle` | `ReactNode` | | Line under the title. |
| `price` | `ReactNode` | | Price on the right of the header. |
| `swipeProps` | `SwipeToConfirmProps` | required | Props passed to the `SwipeToConfirm` inside the card. |

Other `section` attributes are passed to the card.

## Theming

Override the CSS variables on a parent. Track and thumb values use the `--stc-*` prefix. Card values use `--psc-*`.

```css
.checkout {
  --stc-track-bg: #ececec;
  --stc-thumb-bg: #111;
  --psc-radius: 20px;
}
```

## Keyboard and motion

Focus the thumb and press Enter, Space, ArrowRight, or End to confirm. ArrowLeft and Home move it back.

With `prefers-reduced-motion: reduce`, the springs jump to their targets and the tap hop is skipped.
