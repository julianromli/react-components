import type { HTMLAttributes, ReactNode } from "react";
import { SwipeToConfirm, type SwipeToConfirmProps } from "./SwipeToConfirm";
import "./swipe-to-confirm.css";

export interface PaymentSwipeCardProps
  extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: ReactNode;
  subtitle?: ReactNode;
  price?: ReactNode;
  /** Props passed straight to the SwipeToConfirm inside the card. */
  swipeProps: SwipeToConfirmProps;
}

export function PaymentSwipeCard({
  title,
  subtitle,
  price,
  swipeProps,
  className,
  ...rest
}: PaymentSwipeCardProps) {
  return (
    <section
      {...rest}
      className={["psc", className].filter(Boolean).join(" ")}
    >
      <header className="psc-header">
        <div className="psc-heading">
          <h2 className="psc-title">{title}</h2>
          {subtitle !== undefined && subtitle !== null && (
            <p className="psc-subtitle">{subtitle}</p>
          )}
        </div>
        {price !== undefined && price !== null && (
          <p className="psc-price">{price}</p>
        )}
      </header>
      <SwipeToConfirm {...swipeProps} />
    </section>
  );
}
