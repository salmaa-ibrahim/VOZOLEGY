/* =========================================================
   ChristmasCheckoutSummaryRows
   Adds the "Christmas gift" discount row to the checkout ORDER SUMMARY
   (placed between the Shipping row and the Total row).

   The shipping row itself shows FREE through the checkout's own shipping
   calculation (see README: FILES MODIFIED OUTSIDE THE CHRISTMAS FOLDER).
   This component only adds the product discount line (5% / 10%).
   Amounts come from the server preview.
========================================================= */

const ChristmasCheckoutSummaryRows = ({ christmas }) => {
  if (!christmas.isValid || christmas.discountAmount <= 0) return null;

  return (
    <div className="christmas-summary-row">
      <span>Christmas gift</span>
      <strong>-{christmas.discountAmount} LE</strong>
    </div>
  );
};

export default ChristmasCheckoutSummaryRows;
