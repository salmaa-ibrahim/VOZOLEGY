/* =========================================================
   ChristmasCartDiscount
   Shows the Christmas gift on the CART page when a coupon is applied:
   the discount line and the total after the gift.

   Props (all come from the cart, nothing is calculated here):
     subtotal - the cart subtotal
     shipping - the cart's normal shipping cost

   The amounts come from the SERVER preview (useChristmasCheckout).
   The cart always assumes Standard Delivery (the delivery choice is made
   at checkout, where the final amounts are shown).
   Renders nothing when Christmas is off or no valid coupon is applied.
========================================================= */

import useChristmasCheckout from "../hooks/useChristmasCheckout";

const ChristmasCartDiscount = ({ subtotal, shipping }) => {
  const christmas = useChristmasCheckout({
    subtotal,
    deliveryMethod: "standard",
  });

  if (!christmas.isValid) return null;

  const totalDiscount = christmas.discountAmount + christmas.shippingDiscount;
  const totalAfterGift = Number(subtotal) + Number(shipping) - totalDiscount;

  return (
    <>
      <div className="christmas-summary-row">
        <span>
          🎁 Christmas gift
          {christmas.freeShippingApplied ? " (free shipping)" : ""}
        </span>
        <strong>-{totalDiscount} LE</strong>
      </div>
      <div className="christmas-summary-row christmas-summary-row--total">
        <span>Total with gift</span>
        <strong>{totalAfterGift} LE</strong>
      </div>
    </>
  );
};

export default ChristmasCartDiscount;
